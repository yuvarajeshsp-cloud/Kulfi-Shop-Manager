import { reportReturns } from "./returns.mjs";
import { billsFor } from "./kiosk.mjs";
import { incentiveFor } from "./payroll.mjs";
import { provisional } from "../../packages/shared/sales.ts";
import { z } from "zod";
const id = z.uuid(),
  date = z.iso.date(),
  version = z.int().positive(),
  uuid = () => crypto.randomUUID();
export const dailySchemas = {
  daily: z.object({
    id: id.optional(),
    staff_user: id.optional(),
    date: date.optional(),
    limit: z.int().min(1).max(200).default(20),
    offset: z.int().nonnegative().default(0),
  }),
  issueOptions: z.object({ date: date.optional() }),
  allocate: z.object({
    operation_id: id,
    date,
    staff_id: id,
    items: z
      .array(
        z.strictObject({
          product_id: id,
          ledger_version: version,
          version,
          qty: z.int().positive().max(999999999),
        }),
      )
      .min(1),
  }),
  assigned: z.object({}),
  reportReturns: z.object({
    operation_id: id,
    id,
    version,
    items: z
      .array(
        z.strictObject({ product_id: id, reported_qty: z.int().nonnegative() }),
      )
      .min(1),
  }),
  acknowledge: z.object({ operation_id: id, id, version }),
  // Raise issued quantities on a day that is not closed yet (owner only).
  addIssue: z.object({
    operation_id: id,
    id,
    version,
    items: z
      .array(
        z.strictObject({
          product_id: id,
          ledger_version: version,
          version,
          qty: z.int().positive().max(999999999),
        }),
      )
      .min(1),
  }),
};
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const staffQuery = `SELECT s.id,u.name,u.role,s.joining_date FROM staff_profiles s JOIN users u ON u.id=s.user_id AND u.franchise_id=s.franchise_id WHERE s.franchise_id=? AND u.role IN ('staff','owner') AND u.status='active' AND s.joining_date<=?`;
async function options(q, f, day) {
  // Quantities are bounded both by stock on the business date and what is still in the shop.
  const { results } = await q(
    `SELECT p.id,p.name,p.sku,p.regional_names,p.colour,p.shape,(SELECT c.name FROM categories c WHERE c.franchise_id=p.franchise_id AND c.id=p.category_id) category,p.selling_paise,p.version,l.lot_id,i.expiry_date,
 sum(l.shop_delta) available,sum(CASE WHEN l.business_date<=? THEN l.shop_delta ELSE 0 END) on_day,
 sum(CASE WHEN l.business_date<=? THEN l.shop_delta+l.staff_delta ELSE 0 END) held,
 CAST(sum(CASE WHEN l.business_date<=? THEN (l.shop_delta+l.staff_delta)*l.unit_micro ELSE 0 END) AS TEXT) book,
 count(*) entries
 FROM products p JOIN stock_ledger l ON l.franchise_id=p.franchise_id AND l.product_id=p.id
 LEFT JOIN inventory_lots i ON i.franchise_id=l.franchise_id AND i.id=l.lot_id
 WHERE p.franchise_id=? AND p.status='active' GROUP BY p.id,l.lot_id
 ORDER BY p.name COLLATE NOCASE,p.id,i.expiry_date IS NULL,i.expiry_date,i.created_at,l.lot_id`,
    day,
    day,
    day,
    f,
  ).all();
  const products = new Map(),
    now = today();
  for (const {
    lot_id,
    expiry_date,
    held,
    book,
    entries,
    available,
    on_day,
    ...p
  } of results) {
    if (!products.has(p.id))
      products.set(p.id, {
        ...p,
        regional_names: JSON.parse(p.regional_names || "{}"),
        held: 0n,
        book: 0n,
        entries: 0,
        lots: [],
        available: 0,
      });
    const row = products.get(p.id);
    row.held += BigInt(held);
    row.book += BigInt(book);
    row.entries += entries;
    const qty = Math.min(available, on_day);
    if (qty > 0 && (!expiry_date || expiry_date >= now)) {
      row.lots.push({ lot_id, qty });
      row.available += qty;
    }
  }
  return [...products.values()]
    .filter((p) => p.available > 0 && p.held > 0n)
    .map(({ held, book, ...p }) => ({
      ...p,
      unit_micro: Number((book + held / 2n) / held),
    }));
}
const sessionSelect = `SELECT d.id,d.business_date,d.version,d.status,u.name FROM daily_sessions d JOIN staff_profiles s ON s.franchise_id=d.franchise_id AND s.id=d.staff_id JOIN users u ON u.franchise_id=s.franchise_id AND u.id=s.user_id WHERE d.franchise_id=?`;
async function details(q, f, sessions, owner) {
  if (!sessions.length) return [];
  const { results } = await q(
    `SELECT a.session_id,a.product_id,p.name,p.sku,p.regional_names,p.colour,p.shape,(SELECT c.name FROM categories c WHERE c.franchise_id=p.franchise_id AND c.id=p.category_id) category,a.selling_paise,sum(a.issued_qty) qty,CASE WHEN count(r.id)=count(*) THEN sum(r.reported_qty) END reported_qty ${owner ? ",a.unit_micro" : ""}
 FROM stock_allocations a JOIN products p ON p.franchise_id=a.franchise_id AND p.id=a.product_id
 LEFT JOIN stock_returns r ON r.franchise_id=a.franchise_id AND r.allocation_id=a.id WHERE a.franchise_id=? AND a.session_id IN (SELECT value FROM json_each(?))
 GROUP BY a.session_id,a.product_id ORDER BY p.name COLLATE NOCASE`,
    f,
    JSON.stringify(sessions.map((s) => s.id)),
  ).all();
  const bills = await billsFor(
    q,
    f,
    sessions.map((s) => s.id),
  );
  const { results: finals } = await q(
    `SELECT session_id,product_id,final_qty,non_sale_qty FROM v_daily_sales WHERE franchise_id=? AND session_id IN (SELECT value FROM json_each(?))`,
    f,
    JSON.stringify(sessions.map((s) => s.id)),
  ).all();
  return sessions
    .map((s) => {
      const own = bills.filter((x) => x.session_id === s.id);
      const billed = new Map();
      for (const x of own)
        if (!x.voided)
          for (const l of x.lines)
            billed.set(l.product_id, (billed.get(l.product_id) || 0) + l.qty);
      return {
        ...s,
        bills: own.map(({ session_id, ...x }) => x),
        items: results
          .filter((r) => r.session_id === s.id)
          .map((r) => ({
            ...r,
            regional_names: JSON.parse(r.regional_names || "{}"),
            billed_qty: billed.get(r.product_id) || 0,
            ...(({ final_qty = null, non_sale_qty = 0 } = {}) => ({
              final_qty,
              non_sale_qty,
            }))(
              finals.find(
                (x) => x.session_id === s.id && x.product_id === r.product_id,
              ),
            ),
          })),
      };
    })
    .map((s) => ({
      ...s,
      sales:
        s.items.length && s.items.every((i) => i.reported_qty !== null)
          ? provisional(s.items)
          : null,
    }));
}
export async function dailyRequest({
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
  const now = today();
  if (path === "daily") {
    const ownerSelect = `SELECT d.id,d.business_date,d.version,d.status,u.name,CASE WHEN u.role='staff' THEN u.id END staff_user FROM daily_sessions d JOIN staff_profiles s ON s.franchise_id=d.franchise_id AND s.id=d.staff_id JOIN users u ON u.franchise_id=s.franchise_id AND u.id=s.user_id WHERE d.franchise_id=?`;
    const summarize = async (rows) => {
      if (!rows.length) return rows;
      const { results } = await q(
        `SELECT session_id,sum(issued_qty) issued,sum(final_qty) sold,sum(revenue_paise) revenue FROM v_daily_sales WHERE franchise_id=? AND session_id IN (SELECT value FROM json_each(?)) GROUP BY session_id`,
        f,
        JSON.stringify(rows.map((r) => r.id)),
      ).all();
      const totals = new Map(
        results.map(({ session_id, ...fields }) => [session_id, fields]),
      );
      return rows.map((r) => ({ ...r, ...totals.get(r.id) }));
    };
    if (b.id) {
      const row = await q(ownerSelect + " AND d.id=?", f, b.id).first();
      if (!row) return fail("noEntries", 404);
      const [detail] = await details(q, f, await summarize([row]), true);
      if (detail.sales) {
        const last = await q(
          `SELECT u.name FROM audit_logs l JOIN users u ON u.franchise_id=l.franchise_id AND u.id=l.created_by
        WHERE l.franchise_id=? AND l.entity='daily_sessions' AND l.entity_id=? AND l.action='report_returns' ORDER BY l.rowid DESC LIMIT 1`,
          f,
          b.id,
        ).first();
        detail.returnEditor = last?.name;
      }
      return answer(detail);
    }
    const { results } = await q(
      ownerSelect +
        " AND (? IS NULL OR u.id=?) AND (? IS NULL OR d.business_date=?) ORDER BY d.business_date DESC,d.created_at DESC,d.id LIMIT ? OFFSET ?",
      f,
      b.staff_user ?? null,
      b.staff_user ?? null,
      b.date ?? null,
      b.date ?? null,
      b.limit + 1,
      b.offset,
    ).all();
    return answer({
      rows: await summarize(results.slice(0, b.limit)),
      more: results.length > b.limit,
    });
  }
  if (path === "assigned") {
    const rows = await q(
      sessionSelect +
        " AND s.user_id=? AND (d.business_date=? OR d.status IN ('allocated','confirmed')) ORDER BY d.business_date DESC",
      f,
      u.id,
      now,
    ).all();
    const profile = await q(
      "SELECT id FROM staff_profiles WHERE franchise_id=? AND user_id=?",
      f,
      u.id,
    ).first();
    return answer({
      scope: [f, u.id, u.device].join(":"),
      sessions: await details(q, f, rows.results, false),
      incentive: profile ? await incentiveFor(q, f, profile.id, now) : null,
    });
  }
  if (path === "issueOptions") {
    const day = b.date || now;
    if (day > now) return fail("issueDateError", 400);
    const staff = await q(
      staffQuery +
        " AND NOT EXISTS(SELECT 1 FROM daily_sessions d WHERE d.franchise_id=s.franchise_id AND d.staff_id=s.id AND d.business_date=?) ORDER BY u.role<>'owner',u.name",
      f,
      day,
      day,
    ).all();
    const products = (await options(q, f, day)).map(
      ({ lots, entries, ...p }) => ({ ...p, ledger_version: entries }),
    );
    return answer({ today: now, date: day, staff: staff.results, products });
  }
  const fingerprint = await hash(path + JSON.stringify(b));
  const replay = async () => {
    const row = await q(
      "SELECT fingerprint,created_by,device_id,result FROM sync_logs WHERE franchise_id=? AND operation_id=?",
      f,
      b.operation_id,
    ).first();
    if (row)
      return row.fingerprint === fingerprint &&
        row.created_by === u.id &&
        row.device_id === u.device
        ? answer(JSON.parse(row.result))
        : fail("changed", 409);
  };
  const prior = await replay();
  if (prior) return prior;
  if (path === "reportReturns")
    return reportReturns({ b, f, u, q, db, answer, fail, fingerprint, replay });
  if (path === "addIssue")
    return addIssue({ b, f, u, q, db, answer, fail, fingerprint, replay });
  const ack = path === "acknowledge",
    target = ack ? b.id : uuid(),
    result = { id: target, status: ack ? "confirmed" : "allocated" };
  const record = q(
    `INSERT INTO sync_logs(id,franchise_id,created_by,device_id,operation_id,entity,entity_id,base_version,fingerprint,outcome,result) VALUES(?,?,?,?,?,'daily_sessions',?,?,?,'accepted',?)`,
    uuid(),
    f,
    u.id,
    u.device,
    b.operation_id,
    target,
    b.version || 0,
    fingerprint,
    JSON.stringify(result),
  );
  const audit = q(
    "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) VALUES(?,?,?,'daily_sessions',?,?,?)",
    uuid(),
    f,
    u.id,
    target,
    path,
    JSON.stringify(result),
  );
  try {
    if (ack) {
      const owned = await q(
        sessionSelect + " AND d.id=? AND s.user_id=?",
        f,
        target,
        u.id,
      ).first();
      if (!owned) return fail("denied", 403);
      if (owned.status !== "allocated" || owned.version !== b.version)
        return (await replay()) || fail("changed", 409);
      const [write] = await db.batch([
        q(
          `UPDATE daily_sessions SET status='confirmed',version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
 WHERE franchise_id=? AND id=? AND version=? AND status='allocated' AND staff_id IN (SELECT id FROM staff_profiles WHERE franchise_id=? AND user_id=?)`,
          f,
          target,
          b.version,
          f,
          u.id,
        ),
        q(
          "INSERT INTO sync_logs(id,franchise_id,created_by,device_id,operation_id,entity,entity_id,base_version,fingerprint,outcome,result) SELECT ?,?,?,?,?,'daily_sessions',?,?,?,'accepted',? WHERE changes()=1",
          uuid(),
          f,
          u.id,
          u.device,
          b.operation_id,
          target,
          b.version,
          fingerprint,
          JSON.stringify(result),
        ),
        q(
          "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) SELECT ?,?,?,'daily_sessions',?,'acknowledge',? WHERE changes()=1",
          uuid(),
          f,
          u.id,
          target,
          JSON.stringify(result),
        ),
      ]);
      return write.meta.changes
        ? answer(result)
        : (await replay()) || fail("changed", 409);
    }
    if (b.date > now) return fail("issueDateError", 400);
    if (new Set(b.items.map((i) => i.product_id)).size !== b.items.length)
      return fail("duplicateLine", 400);
    const selected = new Map(
      (await options(q, f, b.date)).map((p) => [p.id, p]),
    );
    const lines = [];
    for (const item of b.items) {
      const p = selected.get(item.product_id);
      if (!p || p.available < item.qty)
        return (await replay()) || fail("notEnough", 409);
      if (p.version !== item.version || p.entries !== item.ledger_version)
        return (await replay()) || fail("changed", 409);
      let left = item.qty;
      for (const lot of p.lots) {
        const qty = Math.min(lot.qty, left);
        lines.push({
          id: uuid(),
          entry: uuid(),
          product: p.id,
          version: p.version,
          entries: p.entries,
          lot: lot.lot_id,
          qty,
          cost: p.unit_micro,
        });
        left -= qty;
        if (!left) break;
      }
    }
    const json = JSON.stringify(lines);
    // Recheck the product version and append-only ledger length inside the transaction.
    await db.batch([
      record,
      q(
        `INSERT INTO daily_sessions(id,franchise_id,created_by,staff_id,business_date,status) VALUES(?,?,?,(SELECT s.id FROM staff_profiles s JOIN users u ON u.franchise_id=s.franchise_id AND u.id=s.user_id WHERE s.franchise_id=? AND s.id=? AND u.role IN ('staff','owner') AND u.status='active' AND s.joining_date<=?),?,'allocated')`,
        target,
        f,
        u.id,
        f,
        b.staff_id,
        b.date,
        b.date,
      ),
      q(
        `INSERT INTO stock_allocations(id,franchise_id,created_by,session_id,product_id,lot_id,issued_qty,selling_paise,unit_micro)
 SELECT json_extract(j.value,'$.id'),?,?,?,p.id,json_extract(j.value,'$.lot'),json_extract(j.value,'$.qty'),p.selling_paise,json_extract(j.value,'$.cost')
 FROM json_each(?) j LEFT JOIN products p ON p.franchise_id=? AND p.id=json_extract(j.value,'$.product') AND p.version=json_extract(j.value,'$.version') AND p.status='active'
 AND (SELECT count(*) FROM stock_ledger l WHERE l.franchise_id=p.franchise_id AND l.product_id=p.id)=json_extract(j.value,'$.entries')`,
        f,
        u.id,
        target,
        json,
        f,
      ),
      q(
        `INSERT INTO stock_ledger(id,franchise_id,created_by,product_id,lot_id,session_id,business_date,kind,qty,unit_micro,source_id,operation_id)
 SELECT json_extract(j.value,'$.entry'),?,?,a.product_id,a.lot_id,a.session_id,?,'issue',a.issued_qty,a.unit_micro,a.id,a.id
 FROM json_each(?) j JOIN stock_allocations a ON a.franchise_id=? AND a.id=json_extract(j.value,'$.id') AND a.session_id=?`,
        f,
        u.id,
        b.date,
        json,
        f,
        target,
      ),
      audit,
    ]);
    return answer(result);
  } catch (e) {
    const previous = await replay();
    if (previous) return previous;
    const msg = String(e);
    if (msg.includes("UNIQUE constraint failed: daily_sessions"))
      return fail("alreadyIssued", 409);
    if (
      /negative_shop|NOT NULL constraint failed: (daily_sessions|stock_allocations)/.test(
        msg,
      )
    )
      return fail("changed", 409);
    throw e;
  }
}

// Extra stock for a day that is not closed: the original stock-out stays as it
// was and the extra is added as its own allocation and issue movement, with
// an audit entry. If returns were already entered, the extra counts as
// returned (sales stay as entered; change it on the review if some of it sold)
// and the day must be reviewed again before closing.
async function addIssue({ b, f, u, q, db, answer, fail, fingerprint, replay }) {
  if (u.role !== "owner") return fail("denied", 403);
  const day = await q(
    "SELECT id,business_date,status,version,(SELECT count(*) FROM stock_returns r JOIN stock_allocations a ON a.franchise_id=r.franchise_id AND a.id=r.allocation_id WHERE a.franchise_id=d.franchise_id AND a.session_id=d.id) returns FROM daily_sessions d WHERE d.franchise_id=? AND d.id=?",
    f,
    b.id,
  ).first();
  if (!day) return fail("noEntries", 404);
  if (day.status === "closed" || day.status === "submitted")
    return fail("dayClosedForIssue", 409);
  if (day.version !== b.version)
    return (await replay()) || fail("changed", 409);
  if (new Set(b.items.map((i) => i.product_id)).size !== b.items.length)
    return fail("duplicateLine", 400);
  const selected = new Map(
    (await options(q, f, day.business_date)).map((p) => [p.id, p]),
  );
  const lines = [];
  for (const item of b.items) {
    const p = selected.get(item.product_id);
    if (!p || p.available < item.qty)
      return (await replay()) || fail("notEnough", 409);
    if (p.version !== item.version || p.entries !== item.ledger_version)
      return (await replay()) || fail("changed", 409);
    let left = item.qty;
    for (const lot of p.lots) {
      const qty = Math.min(lot.qty, left);
      lines.push({
        id: uuid(),
        entry: uuid(),
        ret: uuid(),
        product: p.id,
        version: p.version,
        entries: p.entries,
        lot: lot.lot_id,
        qty,
        cost: p.unit_micro,
      });
      left -= qty;
      if (!left) break;
    }
  }
  const json = JSON.stringify(lines);
  const result = { id: b.id, version: b.version + 1 };
  const log = uuid();
  try {
    const [write] = await db.batch([
      q(
        `INSERT INTO sync_logs(id,franchise_id,created_by,device_id,operation_id,entity,entity_id,base_version,fingerprint,outcome,result)
 SELECT ?,?,?,?,?,'daily_sessions',?,?,?,'accepted',? WHERE EXISTS(SELECT 1 FROM daily_sessions WHERE franchise_id=? AND id=? AND version=? AND status NOT IN ('closed','submitted'))`,
        log,
        f,
        u.id,
        u.device,
        b.operation_id,
        b.id,
        b.version,
        fingerprint,
        JSON.stringify(result),
        f,
        b.id,
        b.version,
      ),
      // Same selling price as already given out for that product on this day.
      q(
        `INSERT INTO stock_allocations(id,franchise_id,created_by,session_id,product_id,lot_id,issued_qty,selling_paise,unit_micro)
 SELECT json_extract(j.value,'$.id'),?,?,?,p.id,json_extract(j.value,'$.lot'),json_extract(j.value,'$.qty'),
 coalesce((SELECT x.selling_paise FROM stock_allocations x WHERE x.franchise_id=p.franchise_id AND x.session_id=? AND x.product_id=p.id LIMIT 1),p.selling_paise),json_extract(j.value,'$.cost')
 FROM json_each(?) j LEFT JOIN products p ON p.franchise_id=? AND p.id=json_extract(j.value,'$.product') AND p.version=json_extract(j.value,'$.version') AND p.status='active'
 AND (SELECT count(*) FROM stock_ledger l WHERE l.franchise_id=p.franchise_id AND l.product_id=p.id)=json_extract(j.value,'$.entries')
 WHERE EXISTS(SELECT 1 FROM sync_logs WHERE franchise_id=? AND id=?)`,
        f,
        u.id,
        b.id,
        b.id,
        json,
        f,
        f,
        log,
      ),
      q(
        `INSERT INTO stock_ledger(id,franchise_id,created_by,product_id,lot_id,session_id,business_date,kind,qty,unit_micro,source_id,operation_id)
 SELECT json_extract(j.value,'$.entry'),?,?,a.product_id,a.lot_id,a.session_id,?,'issue',a.issued_qty,a.unit_micro,a.id,a.id
 FROM json_each(?) j JOIN stock_allocations a ON a.franchise_id=? AND a.id=json_extract(j.value,'$.id') AND a.session_id=?`,
        f,
        u.id,
        day.business_date,
        json,
        f,
        b.id,
      ),
      // Returns already entered: the extra is recorded as returned.
      q(
        `INSERT INTO stock_returns(id,franchise_id,created_by,allocation_id,reported_qty)
 SELECT json_extract(j.value,'$.ret'),?,?,json_extract(j.value,'$.id'),json_extract(j.value,'$.qty') FROM json_each(?) j WHERE ?>0`,
        f,
        u.id,
        json,
        day.returns,
      ),
      q(
        `UPDATE daily_sessions SET version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE franchise_id=? AND id=? AND EXISTS(SELECT 1 FROM sync_logs WHERE franchise_id=? AND id=?)`,
        f,
        b.id,
        f,
        log,
      ),
      q(
        `INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) SELECT ?,?,?,'daily_sessions',?,'add_issue',? WHERE EXISTS(SELECT 1 FROM sync_logs WHERE franchise_id=? AND id=?)`,
        uuid(),
        f,
        u.id,
        b.id,
        JSON.stringify({
          version: result.version,
          items: b.items.map((i) => [i.product_id, i.qty]),
        }),
        f,
        log,
      ),
    ]);
    return write.meta.changes
      ? answer(result)
      : (await replay()) || fail("changed", 409);
  } catch (e) {
    const previous = await replay();
    if (previous) return previous;
    if (
      /negative_shop|NOT NULL constraint failed: stock_allocations/.test(
        String(e),
      )
    )
      return fail("changed", 409);
    throw e;
  }
}
