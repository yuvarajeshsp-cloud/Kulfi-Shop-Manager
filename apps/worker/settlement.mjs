import { z } from "zod";
import { closeDayPay, reopenDayPay } from "./payroll.mjs";
import {
  reasons,
  splitReview,
  reconcile,
} from "../../packages/shared/settlement.ts";
const id = z.uuid(),
  version = z.int().positive(),
  money = z.int().min(0).max(999999999999);
const loss = z.strictObject({
  reason: z.enum(reasons),
  qty: z.int().positive().max(999999999),
  notes: z.string().trim().max(300).optional(),
});
const review = z.strictObject({
  items: z
    .array(
      z.strictObject({
        product_id: id,
        usable: z.int().nonnegative().max(999999999),
        losses: z.array(loss).max(100),
      }),
    )
    .min(1),
  cash: money,
  upi: money,
  handover: money,
  verifiedUpi: money,
  expense: money,
  expenseCategory: z.string().trim().min(1).max(100).optional(),
});
const base = { id, version, operation_id: id };
export const settlementSchemas = {
  submitDay: z.object({ ...base, cash: money, upi: money }),
  reviewDay: z.object({ id }),
  saveReview: z.object({ ...base, review }),
  closeDay: z.object({ ...base, review, confirmed: z.literal(true) }),
  reopenDay: z.object({
    ...base,
    reason: z.string().trim().min(3).max(500),
    confirmed: z.literal(true),
  }),
};
const uuid = () => crypto.randomUUID();
const stamp = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
export async function settlementRequest({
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
  const owner = u.role === "owner";
  if (!owner && path !== "submitDay") return fail();
  const s = await q(
    `SELECT d.*,p.user_id FROM daily_sessions d JOIN staff_profiles p ON p.franchise_id=d.franchise_id AND p.id=d.staff_id
 WHERE d.franchise_id=? AND d.id=? AND (?=1 OR p.user_id=?)`,
    f,
    b.id,
    owner ? 1 : 0,
    u.id,
  ).first();
  if (!s) return fail("denied", 403);
  const get = async (sql, ...args) => (await q(sql, ...args).all()).results;
  const allocations = () =>
    get(
      `SELECT a.*,r.id return_id,r.reported_qty,r.usable_qty FROM stock_allocations a
 LEFT JOIN stock_returns r ON r.franchise_id=a.franchise_id AND r.allocation_id=a.id
 WHERE a.franchise_id=? AND a.session_id=? ORDER BY a.rowid DESC`,
      f,
      b.id,
    );
  const cashRow = () =>
    q(
      "SELECT * FROM cash_settlements WHERE franchise_id=? AND session_id=?",
      f,
      b.id,
    ).first();
  if (path === "reviewDay") {
    const a = await allocations(),
      cash = await cashRow();
    const last = await q(
      `SELECT action,after_json FROM audit_logs WHERE franchise_id=? AND entity='daily_sessions' AND entity_id=?
  AND action IN ('save_review','close_day','add_issue') ORDER BY rowid DESC LIMIT 1`,
      f,
      b.id,
    ).first();
    // A review saved before the issued stock changed no longer fits the day:
    // it is sent as "previous" (for its cash figures) instead of reused.
    const saved = await q(
      `SELECT after_json FROM audit_logs WHERE franchise_id=? AND entity='daily_sessions' AND entity_id=?
  AND action IN ('save_review','close_day') ORDER BY rowid DESC LIMIT 1`,
      f,
      b.id,
    ).first();
    const stale = last?.action === "add_issue";
    const shop = await q(
      "SELECT track_losses FROM franchises WHERE id=?",
      f,
    ).first();
    return answer({
      version: s.version,
      status: s.status,
      track_losses: !!shop?.track_losses,
      cash,
      review: saved && !stale ? JSON.parse(saved.after_json).review : null,
      previous: saved && stale ? JSON.parse(saved.after_json).review : null,
      history: (
        await get(
          `SELECT l.action,l.created_at,l.reason,l.before_json,l.after_json,u.name FROM audit_logs l
      JOIN users u ON u.franchise_id=l.franchise_id AND u.id=l.created_by WHERE l.franchise_id=? AND l.entity='daily_sessions'
      AND l.entity_id=? AND l.action IN ('report_returns','submit_day','save_review','close_day','reopen_day','add_issue')
      ORDER BY l.rowid DESC LIMIT 50`,
          f,
          b.id,
        )
      ).map((h) => ({
        ...h,
        before_json: h.before_json ? JSON.parse(h.before_json) : null,
        after_json: h.after_json ? JSON.parse(h.after_json) : null,
      })),
      items: a.map(({ product_id, issued_qty, reported_qty, usable_qty }) => ({
        product_id,
        issued_qty,
        reported_qty,
        usable_qty,
      })),
    });
  }
  const fingerprint = await hash(path + JSON.stringify(b));
  const replay = async () => {
    const r = await q(
      "SELECT fingerprint,created_by,device_id,result FROM sync_logs WHERE franchise_id=? AND operation_id=?",
      f,
      b.operation_id,
    ).first();
    if (r)
      return r.fingerprint === fingerprint &&
        r.created_by === u.id &&
        r.device_id === u.device
        ? answer(JSON.parse(r.result))
        : fail("changed", 409);
  };
  const previous = await replay();
  if (previous) return previous;
  if (s.version !== b.version) return fail("changed", 409);
  const a = await allocations(),
    cash = await cashRow();
  if (!a.length || a.some((l) => l.reported_qty === null))
    return fail("reviewError", 400);
  const result = {
    id: b.id,
    version:
      b.version + (path === "closeDay" && s.status !== "pending" ? 2 : 1),
  };
  const allowed =
    path === "submitDay"
      ? !owner && s.status === "confirmed" && !cash
      : path === "reopenDay"
        ? owner && s.status === "closed"
        : owner &&
          [
            "allocated",
            "confirmed",
            "submitted",
            "pending",
            "reopened",
          ].includes(s.status);
  if (!allowed) return fail("changed", 409);
  let lines;
  if (b.review) {
    try {
      lines = splitReview(a, b.review.items);
      const reported = new Map();
      for (const l of a)
        reported.set(
          l.product_id,
          (reported.get(l.product_id) || 0) + l.reported_qty,
        );
      if (
        b.review.items.some((i) => i.usable > reported.get(i.product_id)) ||
        (b.review.expense && !b.review.expenseCategory)
      )
        throw Error();
    } catch {
      return fail("reviewError", 400);
    }
    if (
      cash &&
      (cash.reported_cash !== b.review.cash ||
        cash.reported_upi !== b.review.upi)
    )
      return fail("reviewError", 400);
  }
  // The marker's non-null entity_id is selected from the current version. A stale
  // write fails the entire D1 batch before any business changes.
  const previousReview = b.review
    ? await q(
        `SELECT after_json FROM audit_logs WHERE franchise_id=? AND entity='daily_sessions' AND entity_id=?
    AND action IN ('save_review','close_day') ORDER BY rowid DESC LIMIT 1`,
        f,
        b.id,
      ).first()
    : null;
  const priorReview = previousReview
    ? JSON.parse(previousReview.after_json).review
    : null;
  const marker = uuid();
  const statements = [
    q(
      `INSERT INTO sync_logs(id,franchise_id,created_by,device_id,operation_id,entity,entity_id,base_version,fingerprint,outcome,result)
 VALUES(?,?,?,?,?,'daily_sessions',(SELECT id FROM daily_sessions WHERE franchise_id=? AND id=? AND version=? AND status=?),?,?,'accepted',?)`,
      marker,
      f,
      u.id,
      u.device,
      b.operation_id,
      f,
      b.id,
      b.version,
      s.status,
      b.version,
      fingerprint,
      JSON.stringify(result),
    ),
  ];
  const audit = (action, before, after, reason = null) =>
    q(
      `INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,before_json,after_json,reason)
 VALUES(?,?,?,'daily_sessions',?,?,?,?,?)`,
      uuid(),
      f,
      u.id,
      b.id,
      action,
      JSON.stringify(before),
      JSON.stringify(after),
      reason,
    );
  const update = (status) =>
    q(
      `UPDATE daily_sessions SET status=?,version=version+1,updated_at=${stamp} WHERE franchise_id=? AND id=?`,
      status,
      f,
      b.id,
    );
  if (path === "submitDay") {
    statements.push(
      q(
        `INSERT INTO cash_settlements(id,franchise_id,created_by,session_id,reported_cash,reported_upi,operation_id) VALUES(?,?,?,?,?,?,?)`,
        uuid(),
        f,
        u.id,
        b.id,
        b.cash,
        b.upi,
        b.operation_id,
      ),
      update("submitted"),
      audit(
        "submit_day",
        { status: s.status },
        { status: "submitted", cash: b.cash, upi: b.upi },
      ),
    );
  } else if (path === "saveReview") {
    statements.push(
      update("pending"),
      audit(
        "save_review",
        { status: s.status, review: priorReview },
        { review: b.review },
      ),
    );
  } else if (path === "closeDay") {
    const r = b.review;
    if (s.status !== "pending") statements.push(update("pending"));
    // Apply each variety in bulk to keep large sessions within D1 query limits.
    const verified = lines.map((l) => ({
      allocation: l.allocation.id,
      usable: l.usable,
    }));
    statements.push(
      q(
        `UPDATE stock_returns SET usable_qty=(SELECT json_extract(j.value,'$.usable') FROM json_each(?) j
      WHERE json_extract(j.value,'$.allocation')=stock_returns.allocation_id),verified_by=?,version=version+1,updated_at=${stamp}
      WHERE franchise_id=? AND allocation_id IN (SELECT json_extract(value,'$.allocation') FROM json_each(?))`,
        JSON.stringify(verified),
        u.id,
        f,
        JSON.stringify(verified),
      ),
    );
    const losses = [],
      posts = [];
    const post = (kind, qty, a, source) => {
      if (qty)
        posts.push({
          id: uuid(),
          kind,
          qty,
          product: a.product_id,
          lot: a.lot_id,
          cost: a.unit_micro,
          source,
          op: uuid(),
        });
    };
    for (const l of lines) {
      const a = l.allocation;
      post("return", l.usable, a, a.return_id);
      post("sale", l.sold, a, a.id);
      for (const loss of l.losses)
        losses.push({
          id: uuid(),
          allocation: a.id,
          product: a.product_id,
          lot: a.lot_id,
          cost: a.unit_micro,
          ...loss,
          op: uuid(),
        });
    }
    for (const l of losses)
      post(
        "loss",
        l.qty,
        { product_id: l.product, lot_id: l.lot, unit_micro: l.cost },
        l.id,
      );
    if (losses.length)
      statements.push(
        q(
          `INSERT INTO wastage(id,franchise_id,created_by,session_id,allocation_id,product_id,lot_id,business_date,qty,reason,notes,unit_micro,operation_id)
      SELECT json_extract(value,'$.id'),?,?,?,json_extract(value,'$.allocation'),json_extract(value,'$.product'),json_extract(value,'$.lot'),?,
      json_extract(value,'$.qty'),json_extract(value,'$.reason'),json_extract(value,'$.notes'),json_extract(value,'$.cost'),json_extract(value,'$.op') FROM json_each(?)`,
          f,
          u.id,
          b.id,
          s.business_date,
          JSON.stringify(losses),
        ),
      );
    if (posts.length)
      statements.push(
        q(
          `INSERT INTO stock_ledger(id,franchise_id,created_by,product_id,lot_id,session_id,business_date,kind,qty,unit_micro,source_id,operation_id)
      SELECT json_extract(value,'$.id'),?,?,json_extract(value,'$.product'),json_extract(value,'$.lot'),?,?,json_extract(value,'$.kind'),
      json_extract(value,'$.qty'),json_extract(value,'$.cost'),json_extract(value,'$.source'),json_extract(value,'$.op') FROM json_each(?) ORDER BY CAST(key AS INTEGER)`,
          f,
          u.id,
          b.id,
          s.business_date,
          JSON.stringify(posts),
        ),
      );
    if (cash)
      statements.push(
        q(
          `UPDATE cash_settlements SET handover=?,verified_upi=?,verified_by=?,version=version+1,updated_at=${stamp} WHERE franchise_id=? AND session_id=?`,
          r.handover,
          r.verifiedUpi,
          u.id,
          f,
          b.id,
        ),
      );
    else
      statements.push(
        q(
          `INSERT INTO cash_settlements(id,franchise_id,created_by,session_id,reported_cash,reported_upi,handover,verified_upi,verified_by,operation_id) VALUES(?,?,?,?,?,?,?,?,?,?)`,
          uuid(),
          f,
          u.id,
          b.id,
          r.cash,
          r.upi,
          r.handover,
          r.verifiedUpi,
          u.id,
          b.operation_id,
        ),
      );
    if (r.expense)
      statements.push(
        q(
          `INSERT INTO expenses(id,franchise_id,created_by,session_id,business_date,category,amount_paise,method,source,operation_id)
   VALUES(?,?,?,?,?,?,?,'cash','sales_cash',?)`,
          uuid(),
          f,
          u.id,
          b.id,
          s.business_date,
          r.expenseCategory,
          r.expense,
          b.operation_id,
        ),
      );
    statements.push(
      q(
        `UPDATE daily_sessions SET status='closed',closed_by=?,closed_at=${stamp},version=version+1,updated_at=${stamp} WHERE franchise_id=? AND id=?`,
        u.id,
        f,
        b.id,
      ),
      audit(
        "close_day",
        { status: s.status, review: priorReview },
        { review: r },
      ),
      ...closeDayPay(q, f, u.id, b.id),
    );
  } else if (path === "reopenDay") {
    statements.push(
      q(
        `UPDATE daily_sessions SET status='reopened',reopened_by=?,reopen_reason=?,version=version+1,updated_at=${stamp} WHERE franchise_id=? AND id=?`,
        u.id,
        b.reason,
        f,
        b.id,
      ),
    );
    const posts = await get(
      `SELECT l.* FROM stock_ledger l WHERE l.franchise_id=? AND l.session_id=? AND l.kind IN ('return','sale','loss')
   AND l.reversal_of IS NULL AND NOT EXISTS(SELECT 1 FROM stock_ledger r WHERE r.franchise_id=l.franchise_id AND r.reversal_of=l.id) ORDER BY CASE l.kind WHEN 'sale' THEN 0 WHEN 'loss' THEN 1 ELSE 2 END`,
      f,
      b.id,
    );
    if (posts.length) {
      const reversed = posts.map((l) => ({
        id: uuid(),
        product: l.product_id,
        lot: l.lot_id,
        kind: l.kind,
        qty: l.qty,
        cost: l.unit_micro,
        source: l.source_id,
        op: uuid(),
        original: l.id,
      }));
      statements.push(
        q(
          `INSERT INTO stock_ledger(id,franchise_id,created_by,product_id,lot_id,session_id,business_date,kind,qty,unit_micro,source_id,operation_id,reversal_of)
      SELECT json_extract(value,'$.id'),?,?,json_extract(value,'$.product'),json_extract(value,'$.lot'),?,?,json_extract(value,'$.kind'),
      json_extract(value,'$.qty'),json_extract(value,'$.cost'),json_extract(value,'$.source'),json_extract(value,'$.op'),json_extract(value,'$.original')
      FROM json_each(?) ORDER BY CAST(key AS INTEGER)`,
          f,
          u.id,
          b.id,
          s.business_date,
          JSON.stringify(reversed),
        ),
      );
    }
    statements.push(
      q(
        `UPDATE wastage SET voided=1,version=version+1,updated_at=${stamp} WHERE franchise_id=? AND session_id=? AND voided=0`,
        f,
        b.id,
      ),
      q(
        `UPDATE stock_returns SET usable_qty=NULL,verified_by=NULL,version=version+1,updated_at=${stamp} WHERE franchise_id=? AND allocation_id IN (SELECT id FROM stock_allocations WHERE franchise_id=? AND session_id=?)`,
        f,
        f,
        b.id,
      ),
      q(
        `UPDATE cash_settlements SET handover=NULL,verified_upi=NULL,verified_by=NULL,version=version+1,updated_at=${stamp} WHERE franchise_id=? AND session_id=?`,
        f,
        b.id,
      ),
      q(
        `UPDATE expenses SET voided=1,version=version+1,updated_at=${stamp} WHERE franchise_id=? AND session_id=? AND source='sales_cash' AND voided=0`,
        f,
        b.id,
      ),
      audit(
        "reopen_day",
        { status: "closed", version: b.version },
        { status: "reopened", version: result.version },
        b.reason,
      ),
      ...reopenDayPay(q, f, u.id, b.id),
    );
  }
  try {
    await db.batch(statements);
    return answer(result);
  } catch (e) {
    console.error("Settlement diagnostic", String(e));
    const prior = await replay();
    if (prior) return prior;
    if (path === "reopenDay" && String(e).includes("negative_shop"))
      return fail("reopenStock", 409);
    if (String(e).includes("NOT NULL") || String(e).includes("UNIQUE"))
      return fail("changed", 409);
    throw e;
  }
}
