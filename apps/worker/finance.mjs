import { z } from "zod";
import {
  monthlyPeriod,
  prorate,
  businessToday,
} from "../../packages/shared/finance.ts";
const id = z.uuid(),
  version = z.int().positive(),
  money = z.int().positive().max(999999999999);
const date = z.iso.date(),
  category = z.string().trim().min(1).max(100);
const op = { operation_id: id };
export const financeSchemas = {
  financeList: z.object({
    staff_user: id.optional(),
    type: z.enum(["salary", "expenses"]),
    limit: z.int().min(1).max(200).default(50),
    offset: z.int().min(0).max(1000000).default(0),
  }),
  financeDetail: z.object({ type: z.enum(["salary", "expenses"]), id }),
  financeOptions: z.object({}),
  salaryPreview: z.object({ staff_id: id, date }),
  salaryPost: z.object({
    ...op,
    staff_id: id,
    date,
    kind: z.enum(["accrual", "advance", "payment"]),
    amount: money.optional(),
    profile_version: version,
  }),
  expensePost: z.object({
    ...op,
    date,
    category,
    amount: money,
    method: z.enum(["cash", "upi", "bank"]),
    notes: z.string().trim().max(500).optional(),
  }),
  financeReverse: z.object({
    ...op,
    type: z.enum(["salary", "expenses"]),
    id,
    version,
    reason: z.string().trim().min(3).max(500),
    confirmed: z.literal(true),
  }),
  expenseCategory: z.object({ ...op, category, version }),
};
const stamp = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
export async function financeRequest({
  path,
  b,
  f,
  u,
  q,
  db,
  answer,
  fail,
  hash,
}) {
  const get = async (sql, ...args) => (await q(sql, ...args).all()).results;
  const one = (sql, ...args) => q(sql, ...args).first();
  const today = businessToday();
  const staff = () =>
    get(
      `SELECT p.id,p.salary_type,p.salary_paise,p.joining_date,p.version,u.name,u.status
 FROM staff_profiles p JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id WHERE p.franchise_id=? AND u.role='staff' ORDER BY u.name`,
      f,
    );
  if (path === "financeOptions") {
    const categories = await one(
      "SELECT expense_categories,version FROM franchises WHERE id=?",
      f,
    );
    return answer({
      staff: await staff(),
      categories: Object.values(
        JSON.parse(categories.expense_categories || "{}"),
      ),
      version: categories.version,
      today,
    });
  }
  const table = b.type === "salary" ? "salary_transactions" : "expenses";
  if (path === "financeList") {
    const rows = await get(
      b.type === "salary"
        ? `SELECT t.*,u.name FROM salary_transactions t JOIN staff_profiles p ON p.franchise_id=t.franchise_id AND p.id=t.staff_id JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id WHERE t.franchise_id=? AND (? IS NULL OR u.id=?) ORDER BY t.rowid DESC LIMIT ? OFFSET ?`
        : "SELECT * FROM expenses WHERE franchise_id=? ORDER BY rowid DESC LIMIT ? OFFSET ?",
      f,
      ...(b.type === "salary"
        ? [b.staff_user ?? null, b.staff_user ?? null]
        : []),
      b.limit + 1,
      b.offset,
    );
    const balances =
      b.type === "salary"
        ? await get(
            `SELECT p.id,u.name,coalesce(sum(CASE WHEN t.kind='accrual' THEN t.amount_paise ELSE 0 END),0) accrued,coalesce(sum(CASE WHEN t.kind='advance' THEN t.amount_paise ELSE 0 END),0) advances,coalesce(sum(CASE WHEN t.kind='payment' THEN t.amount_paise ELSE 0 END),0) payments,
   coalesce((SELECT sum(a.amount_paise) FROM incentive_awards a WHERE a.franchise_id=p.franchise_id AND a.staff_id=p.id AND a.voided=0),0) incentive
   FROM staff_profiles p JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id LEFT JOIN salary_transactions t ON t.franchise_id=p.franchise_id AND t.staff_id=p.id AND t.voided=0 WHERE p.franchise_id=? AND u.role='staff' GROUP BY p.id,u.name ORDER BY u.name`,
            f,
          )
        : [];
    return answer({
      rows: rows.slice(0, b.limit),
      more: rows.length > b.limit,
      balances,
    });
  }
  if (path === "financeDetail") {
    const row = await one(
      "SELECT * FROM " + table + " WHERE franchise_id=? AND id=?",
      f,
      b.id,
    );
    if (
      !row ||
      (b.type === "expenses" &&
        !["business", "sales_cash"].includes(row.source))
    )
      return fail("denied");
    const history = await get(
      "SELECT action,reason,created_at FROM audit_logs WHERE franchise_id=? AND entity_id=? ORDER BY rowid",
      f,
      b.id,
    );
    if (b.type === "salary") {
      const who = await one(
        "SELECT u.id,u.name FROM staff_profiles p JOIN users u ON p.user_id=u.id AND p.franchise_id=u.franchise_id WHERE p.franchise_id=? AND p.id=?",
        f,
        row.staff_id,
      );
      row.name = who?.name;
      row.user_id = who?.id;
    }
    return answer({ row, history });
  }
  const preview = async (staffId, date) => {
    const p = (await staff()).find((x) => x.id === staffId);
    if (!p || date > today || date < p.joining_date)
      throw Error("financeError");
    let start = date,
      end = date,
      amount = p.salary_paise;
    if (p.salary_type === "daily") {
      const worked = await one(
        "SELECT id FROM daily_sessions WHERE franchise_id=? AND staff_id=? AND business_date=? AND status='closed'",
        f,
        staffId,
        date,
      );
      if (!worked) throw Error("workdayRequired");
    } else {
      const period = monthlyPeriod(date.slice(0, 7), p.joining_date);
      if (period.end >= today) throw Error("monthRequired");
      start = period.start;
      end = period.end;
      amount = prorate(p.salary_paise, period.eligible, period.days);
    }
    const existing = await one(
      "SELECT id FROM salary_transactions WHERE franchise_id=? AND staff_id=? AND kind='accrual' AND voided=0 AND period_start<=? AND period_end>=?",
      f,
      staffId,
      end,
      start,
    );
    return {
      start,
      end,
      amount,
      basis: p.salary_type,
      rate: p.salary_paise,
      version: p.version,
      exists: !!existing,
    };
  };
  if (path === "salaryPreview") {
    try {
      return answer(await preview(b.staff_id, b.date));
    } catch (e) {
      return fail(e.message, 400);
    }
  }
  const fingerprint = await hash(path + ":" + JSON.stringify(b));
  const prior = await one(
    "SELECT after_json FROM audit_logs WHERE franchise_id=? AND id=?",
    f,
    b.operation_id,
  );
  if (prior)
    return JSON.parse(prior.after_json).fingerprint === fingerprint
      ? answer({ id: JSON.parse(prior.after_json).record_id })
      : fail("changed", 409);
  const audit = (entity, record, action, reason = null) =>
    q(
      "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json,reason) VALUES(?,?,?,?,?,?,?,?)",
      b.operation_id,
      f,
      u.id,
      entity,
      record,
      action,
      JSON.stringify({ fingerprint, record_id: record }),
      reason,
    );
  try {
    if (path === "expenseCategory") {
      const row = await one(
        "SELECT expense_categories,version FROM franchises WHERE id=?",
        f,
      );
      const categories = Object.values(
        JSON.parse(row.expense_categories || "{}"),
      );
      if (
        categories.some(
          (c) => c.toLocaleLowerCase() === b.category.toLocaleLowerCase(),
        )
      )
        return fail("duplicate", 409);
      categories.push(b.category);
      const result = await db.batch([
        q(
          `UPDATE franchises SET expense_categories=?,version=version+1,updated_at=${stamp} WHERE id=? AND version=?`,
          JSON.stringify(Object.fromEntries(categories.map((c) => [c, c]))),
          f,
          b.version,
        ),
        q(
          "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) SELECT ?,?,?,?,?,?,? WHERE changes()=1",
          b.operation_id,
          f,
          u.id,
          "franchises",
          f,
          path,
          JSON.stringify({ fingerprint, record_id: f }),
        ),
      ]);
      return result[0].meta.changes ? answer({ id: f }) : fail("changed", 409);
    }
    if (path === "financeReverse") {
      const row = await one(
        "SELECT * FROM " + table + " WHERE franchise_id=? AND id=?",
        f,
        b.id,
      );
      if (
        !row ||
        row.voided ||
        (b.type === "expenses" && row.source !== "business")
      )
        return fail("denied");
      const result = await db.batch([
        q(
          `UPDATE ${table} SET voided=1,version=version+1,updated_at=${stamp} WHERE franchise_id=? AND id=? AND version=? AND voided=0`,
          f,
          b.id,
          b.version,
        ),
        q(
          "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json,reason) SELECT ?,?,?,?,?,?,?,? WHERE changes()=1",
          b.operation_id,
          f,
          u.id,
          table,
          b.id,
          "reverse",
          JSON.stringify({ fingerprint, record_id: b.id }),
          b.reason,
        ),
      ]);
      return result[0].meta.changes
        ? answer({ id: b.id })
        : fail("changed", 409);
    }
    if (b.date > today) return fail("financeError", 400);
    const record = b.operation_id;
    if (path === "expensePost") {
      const row = await one(
        "SELECT expense_categories FROM franchises WHERE id=?",
        f,
      );
      if (
        !Object.values(JSON.parse(row.expense_categories || "{}")).includes(
          b.category,
        )
      )
        return fail("categoryRequired", 400);
      await db.batch([
        q(
          "INSERT INTO expenses(id,franchise_id,created_by,business_date,category,amount_paise,method,source,notes,operation_id) VALUES(?,?,?,?,?,?,?,'business',?,?)",
          record,
          f,
          u.id,
          b.date,
          b.category,
          b.amount,
          b.method,
          b.notes || null,
          record,
        ),
        audit("expenses", record, path),
      ]);
    } else if (path === "salaryPost") {
      const p = (await staff()).find((x) => x.id === b.staff_id);
      if (!p || p.version !== b.profile_version || b.date < p.joining_date)
        return fail("changed", 409);
      let a;
      if (b.kind === "accrual") {
        try {
          a = await preview(b.staff_id, b.date);
        } catch (e) {
          return fail(e.message, 400);
        }
        if (a.exists) return fail("duplicate", 409);
        if (!a.amount || b.amount !== undefined)
          return fail("financeError", 400);
      } else {
        if (!b.amount) return fail("moneyError", 400);
        a = {
          start: b.date,
          end: b.date,
          amount: b.amount,
          basis: null,
          rate: null,
        };
      }
      await db
        .batch([
          q(
            `INSERT INTO salary_transactions(id,franchise_id,created_by,staff_id,business_date,period_start,period_end,kind,amount_paise,operation_id,basis,rate_paise) SELECT ?,?,?,?,?,?,?,?,?,?,?,? FROM staff_profiles WHERE franchise_id=? AND id=? AND version=?`,
            record,
            f,
            u.id,
            b.staff_id,
            b.kind === "accrual" ? a.end : b.date,
            a.start,
            a.end,
            b.kind,
            a.amount,
            record,
            a.basis,
            a.rate,
            f,
            b.staff_id,
            b.profile_version,
          ),
          q(
            "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) SELECT ?,?,?,?,?,?,? WHERE changes()=1",
            b.operation_id,
            f,
            u.id,
            "salary_transactions",
            record,
            path,
            JSON.stringify({ fingerprint, record_id: record }),
          ),
        ])
        .then((r) => {
          if (!r[0].meta.changes) throw Error("changed");
        });
    }
    return answer({ id: record });
  } catch (e) {
    const msg = String(e);
    if (
      msg.includes("salary_period_overlap") ||
      msg.includes("UNIQUE constraint")
    )
      return fail("duplicate", 409);
    if (msg.includes("salary_balance")) return fail("salaryBalanceError", 409);
    if (msg.includes("changed")) return fail("changed", 409);
    throw e;
  }
}
