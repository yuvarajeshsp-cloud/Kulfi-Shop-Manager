// Automatic pay: daily wages and daily incentives when the owner closes a
// day (voided again on reopen); monthly wages and monthly incentives from the
// nightly scheduled run. Owner-seller days never earn pay (D1 triggers).
import { z } from "zod";
import { monthlyPeriod, prorate } from "../../packages/shared/finance.ts";
const uuid = () => crypto.randomUUID();
const stamp = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const slab = z.strictObject({
  min: z.int().min(1).max(100000),
  amount: z.int().min(1).max(100000000),
});
export const payrollSchemas = {
  saveIncentive: z.object({
    staff_user: z.uuid(),
    enabled: z.boolean(),
    period: z.enum(["daily", "monthly"]),
    slabs: z
      .array(slab)
      .max(10)
      .refine((s) => new Set(s.map((x) => x.min)).size === s.length),
    version: z.int().min(0),
  }),
  payrollRun: z.object({
    month: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional(),
  }),
};
// Highest slab reached, as SQL over the staff_incentives.slabs JSON.
const best = (field, pieces) =>
  `(SELECT json_extract(value,'$.${field}') FROM json_each(i.slabs) WHERE json_extract(value,'$.min')<=${pieces} ORDER BY json_extract(value,'$.min') DESC LIMIT 1)`;

// When a day of an already-finished month is closed or reopened, that
// month's monthly incentive is worked out again from the closed days.
function monthlyRedo(q, f, ownerId, sessionId) {
  const today = istToday();
  const scope = `WITH d AS (SELECT franchise_id,staff_id,date(business_date,'start of month') first,
 date(business_date,'start of month','+1 month','-1 day') last FROM daily_sessions WHERE franchise_id=? AND id=?),
 x AS (SELECT coalesce(sum(s.final_qty),0) pieces FROM v_daily_sales s JOIN d ON s.franchise_id=d.franchise_id
 AND s.staff_id=d.staff_id WHERE s.status='closed' AND s.business_date BETWEEN d.first AND d.last)`;
  return [
    q(
      `${scope} UPDATE incentive_awards SET voided=1,voided_at=${stamp}
 WHERE franchise_id=? AND voided=0 AND period='monthly'
 AND staff_id=(SELECT staff_id FROM d) AND period_start=(SELECT first FROM d) AND (SELECT last FROM d)<?
 AND pieces<>(SELECT pieces FROM x)
 AND EXISTS(SELECT 1 FROM staff_incentives i WHERE i.franchise_id=? AND i.staff_id=(SELECT staff_id FROM d) AND i.enabled=1 AND i.period='monthly')`,
      f,
      sessionId,
      f,
      today,
      f,
    ),
    q(
      `${scope} INSERT INTO incentive_awards(id,franchise_id,created_by,staff_id,period,period_start,period_end,pieces,slab_min,amount_paise)
 SELECT ?,i.franchise_id,?,i.staff_id,'monthly',d.first,d.last,x.pieces,${best("min", "x.pieces")},${best("amount", "x.pieces")}
 FROM d JOIN staff_incentives i ON i.franchise_id=d.franchise_id AND i.staff_id=d.staff_id JOIN x
 WHERE i.enabled=1 AND i.period='monthly' AND d.last<?
 AND EXISTS(SELECT 1 FROM json_each(i.slabs) WHERE json_extract(value,'$.min')<=x.pieces)
 AND NOT EXISTS(SELECT 1 FROM incentive_awards a WHERE a.franchise_id=d.franchise_id AND a.staff_id=d.staff_id AND a.period='monthly' AND a.period_start=d.first AND a.voided=0)`,
      f,
      sessionId,
      uuid(),
      ownerId,
      today,
    ),
  ];
}
// Appended to the close batch after the session is marked closed.
export function closeDayPay(q, f, ownerId, sessionId) {
  return [
    ...monthlyRedo(q, f, ownerId, sessionId),
    q(
      `INSERT INTO salary_transactions(id,franchise_id,created_by,staff_id,business_date,period_start,period_end,kind,amount_paise,operation_id,basis,rate_paise)
 SELECT ?,p.franchise_id,?,p.id,d.business_date,d.business_date,d.business_date,'accrual',p.salary_paise,?,'daily',p.salary_paise
 FROM daily_sessions d JOIN staff_profiles p ON p.franchise_id=d.franchise_id AND p.id=d.staff_id
 JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id
 WHERE d.franchise_id=? AND d.id=? AND u.role='staff' AND p.salary_type='daily' AND p.salary_paise>0 AND d.business_date>=p.joining_date
 AND NOT EXISTS(SELECT 1 FROM salary_transactions s WHERE s.franchise_id=p.franchise_id AND s.staff_id=p.id AND s.kind='accrual' AND s.voided=0 AND s.period_start<=d.business_date AND s.period_end>=d.business_date)`,
      uuid(),
      ownerId,
      uuid(),
      f,
      sessionId,
    ),
    q(
      `INSERT INTO incentive_awards(id,franchise_id,created_by,staff_id,period,period_start,period_end,pieces,slab_min,amount_paise,session_id)
 SELECT ?,d.franchise_id,?,d.staff_id,'daily',d.business_date,d.business_date,x.pieces,${best("min", "x.pieces")},${best("amount", "x.pieces")},d.id
 FROM daily_sessions d JOIN staff_incentives i ON i.franchise_id=d.franchise_id AND i.staff_id=d.staff_id
 JOIN (SELECT coalesce(sum(final_qty),0) pieces FROM v_daily_sales WHERE franchise_id=? AND session_id=?) x
 WHERE d.franchise_id=? AND d.id=? AND d.status='closed' AND i.enabled=1 AND i.period='daily'
 AND EXISTS(SELECT 1 FROM json_each(i.slabs) WHERE json_extract(value,'$.min')<=x.pieces)
 AND NOT EXISTS(SELECT 1 FROM incentive_awards a WHERE a.franchise_id=d.franchise_id AND a.staff_id=d.staff_id AND a.period='daily' AND a.period_start=d.business_date AND a.voided=0)`,
      uuid(),
      ownerId,
      f,
      sessionId,
      f,
      sessionId,
    ),
  ];
}
// Appended to the reopen batch: the day's wage and incentive come back on re-close.
export function reopenDayPay(q, f, ownerId, sessionId) {
  return [
    ...monthlyRedo(q, f, ownerId, sessionId),
    q(
      `UPDATE salary_transactions SET voided=1,version=version+1,updated_at=${stamp}
 WHERE franchise_id=? AND kind='accrual' AND voided=0 AND basis='daily' AND period_start=period_end
 AND staff_id=(SELECT staff_id FROM daily_sessions WHERE franchise_id=? AND id=?)
 AND period_start=(SELECT business_date FROM daily_sessions WHERE franchise_id=? AND id=?)`,
      f,
      f,
      sessionId,
      f,
      sessionId,
    ),
    q(
      `UPDATE incentive_awards SET voided=1,voided_at=${stamp} WHERE franchise_id=? AND session_id=? AND voided=0`,
      f,
      sessionId,
    ),
  ];
}
const istToday = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
function previousMonth(today) {
  const [y, m] = today.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return d.toISOString().slice(0, 7);
}
// Posts monthly wages and monthly incentives for a finished month; safe to rerun.
export async function runMonthly(db, month) {
  const q = (sql, ...args) =>
    args.length ? db.prepare(sql).bind(...args) : db.prepare(sql);
  const install = await q("SELECT * FROM auth_installation WHERE id=1").first();
  if (!install) return { wages: 0, incentives: 0 };
  const f = install.franchise_id,
    owner = install.owner_id;
  const today = istToday();
  month = month || previousMonth(today);
  const first = month + "-01";
  const last = new Date(
    Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0),
  )
    .toISOString()
    .slice(0, 10);
  if (last >= today) return { wages: 0, incentives: 0 };
  const statements = [];
  const { results: monthly } = await q(
    `SELECT p.id,p.salary_paise,p.joining_date FROM staff_profiles p JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id
 WHERE p.franchise_id=? AND u.role='staff' AND p.salary_type='monthly' AND p.salary_paise>0 AND p.joining_date<=?`,
    f,
    last,
  ).all();
  for (const p of monthly) {
    const period = monthlyPeriod(month, p.joining_date);
    const amount = prorate(p.salary_paise, period.eligible, period.days);
    if (!amount) continue;
    statements.push(
      q(
        `INSERT INTO salary_transactions(id,franchise_id,created_by,staff_id,business_date,period_start,period_end,kind,amount_paise,operation_id,basis,rate_paise)
 SELECT ?,?,?,?,?,?,?,'accrual',?,?,'monthly',? WHERE NOT EXISTS(SELECT 1 FROM salary_transactions s WHERE s.franchise_id=? AND s.staff_id=? AND s.kind='accrual' AND s.voided=0 AND s.period_start<=? AND s.period_end>=?)`,
        uuid(),
        f,
        owner,
        p.id,
        period.end,
        period.start,
        period.end,
        amount,
        uuid(),
        p.salary_paise,
        f,
        p.id,
        period.end,
        period.start,
      ),
    );
  }
  statements.push(
    q(
      `INSERT INTO incentive_awards(id,franchise_id,created_by,staff_id,period,period_start,period_end,pieces,slab_min,amount_paise)
 SELECT lower(hex(randomblob(4)))||'-'||lower(hex(randomblob(2)))||'-4'||substr(lower(hex(randomblob(2))),2)||'-'||substr('89ab',1+abs(random())%4,1)||substr(lower(hex(randomblob(2))),2)||'-'||lower(hex(randomblob(6))),
 i.franchise_id,?,i.staff_id,'monthly',?,?,x.pieces,${best("min", "x.pieces")},${best("amount", "x.pieces")}
 FROM staff_incentives i JOIN (SELECT staff_id,coalesce(sum(final_qty),0) pieces FROM v_daily_sales WHERE franchise_id=? AND status='closed' AND business_date BETWEEN ? AND ? GROUP BY staff_id) x ON x.staff_id=i.staff_id
 WHERE i.franchise_id=? AND i.enabled=1 AND i.period='monthly'
 AND EXISTS(SELECT 1 FROM json_each(i.slabs) WHERE json_extract(value,'$.min')<=x.pieces)
 AND NOT EXISTS(SELECT 1 FROM incentive_awards a WHERE a.franchise_id=i.franchise_id AND a.staff_id=i.staff_id AND a.period='monthly' AND a.period_start=? AND a.voided=0)`,
      owner,
      first,
      last,
      f,
      first,
      last,
      f,
      first,
    ),
  );
  const done = await db.batch(statements);
  return {
    month,
    wages: done.slice(0, -1).reduce((n, r) => n + r.meta.changes, 0),
    incentives: done.at(-1).meta.changes,
  };
}
export async function payrollRequest({ path, b, f, u, q, db, answer, fail }) {
  if (path === "payrollRun") return answer(await runMonthly(db, b.month));
  if (path === "saveIncentive") {
    const p = await q(
      `SELECT p.id,i.version FROM staff_profiles p JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id
 LEFT JOIN staff_incentives i ON i.franchise_id=p.franchise_id AND i.staff_id=p.id WHERE p.franchise_id=? AND u.id=? AND u.role='staff'`,
      f,
      b.staff_user,
    ).first();
    if (!p) return fail("denied", 403);
    if ((p.version ?? 0) !== b.version) return fail("changed", 409);
    if (b.enabled && !b.slabs.length) return fail("incentiveSlabs", 400);
    const slabs = JSON.stringify([...b.slabs].sort((x, y) => x.min - y.min));
    const write = p.version
      ? q(
          `UPDATE staff_incentives SET enabled=?,period=?,slabs=?,version=version+1,updated_at=${stamp},created_by=? WHERE franchise_id=? AND staff_id=? AND version=?`,
          b.enabled ? 1 : 0,
          b.period,
          slabs,
          u.id,
          f,
          p.id,
          b.version,
        )
      : q(
          "INSERT INTO staff_incentives(franchise_id,staff_id,created_by,enabled,period,slabs) VALUES(?,?,?,?,?,?)",
          f,
          p.id,
          u.id,
          b.enabled ? 1 : 0,
          b.period,
          slabs,
        );
    const [result] = await db.batch([
      write,
      q(
        "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) VALUES(?,?,?,'staff_incentives',?,'save_incentive',?)",
        uuid(),
        f,
        u.id,
        p.id,
        JSON.stringify({
          enabled: b.enabled,
          period: b.period,
          slabs: JSON.parse(slabs),
        }),
      ),
    ]);
    return result.meta.changes
      ? answer({ version: (p.version ?? 0) + 1 })
      : fail("changed", 409);
  }
  return fail("invalid", 404);
}
// Incentive settings and progress for one staff profile (kiosk and staff page).
export async function incentiveFor(q, f, staffId, today) {
  const i = await q(
    "SELECT enabled,period,slabs,version FROM staff_incentives WHERE franchise_id=? AND staff_id=?",
    f,
    staffId,
  ).first();
  if (!i) return null;
  const month = today.slice(0, 7);
  const closed = await q(
    `SELECT coalesce(sum(final_qty),0) pieces FROM v_daily_sales WHERE franchise_id=? AND staff_id=? AND status='closed' AND business_date BETWEEN ? AND ?`,
    f,
    staffId,
    month + "-01",
    month + "-31",
  ).first();
  return {
    enabled: !!i.enabled,
    period: i.period,
    slabs: JSON.parse(i.slabs),
    version: i.version,
    monthPieces: closed.pieces,
  };
}
