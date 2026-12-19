import { provisional } from "../../packages/shared/sales.ts";
export async function reportReturns({
  b,
  f,
  u,
  q,
  db,
  answer,
  fail,
  fingerprint,
  replay,
}) {
  // Owner access already passed installation and principal checks in auth.
  const owner = u.role === "owner" ? 1 : 0;
  const session = await q(
    `SELECT d.status,d.version FROM daily_sessions d JOIN staff_profiles s ON s.id=d.staff_id AND s.franchise_id=d.franchise_id WHERE d.franchise_id=? AND d.id=? AND (?=1 OR s.user_id=?)`,
    f,
    b.id,
    owner,
    u.id,
  ).first();
  if (!session) return fail("denied", 403);
  if (
    (session.status !== "confirmed" &&
      !(owner && ["allocated", "reopened"].includes(session.status))) ||
    session.version !== b.version
  )
    return (await replay()) || fail("changed", 409);
  // Reverse issue order only for provisional lot attribution. No usable return or financial posting.
  const { results } = await q(
    `SELECT a.id,a.product_id,a.issued_qty,a.selling_paise,r.reported_qty,r.verified_by
 FROM stock_allocations a LEFT JOIN stock_returns r ON r.franchise_id=a.franchise_id AND r.allocation_id=a.id
 WHERE a.franchise_id=? AND a.session_id=? ORDER BY a.rowid DESC`,
    f,
    b.id,
  ).all();
  if (results.some((r) => r.verified_by)) return fail("changed", 409);
  const byProduct = new Map();
  for (const row of results) {
    if (!byProduct.has(row.product_id)) byProduct.set(row.product_id, []);
    byProduct.get(row.product_id).push(row);
  }
  if (
    b.items.length !== byProduct.size ||
    new Set(b.items.map((r) => r.product_id)).size !== byProduct.size
  )
    return fail("returnError", 400);
  const lines = [],
    rows = [];
  for (const item of b.items) {
    const lots = byProduct.get(item.product_id);
    if (!lots) return fail("returnError", 400);
    let left = item.reported_qty;
    for (const lot of lots) {
      const count = Math.min(left, lot.issued_qty);
      left -= count;
      rows.push({ id: crypto.randomUUID(), allocation: lot.id, qty: count });
    }
    if (left) return fail("returnError", 400);
    lines.push({
      ...item,
      qty: lots.reduce((n, l) => n + l.issued_qty, 0),
      selling_paise: lots[0].selling_paise,
    });
  }
  const result = {
    id: b.id,
    version: b.version + 1,
    sales: provisional(lines),
  };
  const log = crypto.randomUUID();
  try {
    const [write] = await db.batch([
      q(
        `INSERT INTO sync_logs(id,franchise_id,created_by,device_id,operation_id,entity,entity_id,base_version,fingerprint,outcome,result)
 SELECT ?,?,?,?,?,'stock_returns',?,?,?,'accepted',? WHERE EXISTS(
 SELECT 1 FROM daily_sessions d JOIN staff_profiles s ON s.franchise_id=d.franchise_id AND s.id=d.staff_id
 WHERE d.franchise_id=? AND d.id=? AND d.version=? AND d.status=? AND (?=1 OR s.user_id=?)
 AND NOT EXISTS(SELECT 1 FROM stock_allocations a JOIN stock_returns r ON r.franchise_id=a.franchise_id AND r.allocation_id=a.id WHERE a.franchise_id=d.franchise_id AND a.session_id=d.id AND r.verified_by IS NOT NULL))`,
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
        session.status,
        owner,
        u.id,
      ),
      q(
        `INSERT INTO stock_returns(id,franchise_id,created_by,allocation_id,reported_qty)
 SELECT json_extract(value,'$.id'),?,?,json_extract(value,'$.allocation'),json_extract(value,'$.qty') FROM json_each(?)
 WHERE EXISTS(SELECT 1 FROM sync_logs WHERE franchise_id=? AND id=?)
 ON CONFLICT(franchise_id,allocation_id) DO UPDATE SET reported_qty=excluded.reported_qty,version=stock_returns.version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
        f,
        u.id,
        JSON.stringify(rows),
        f,
        log,
      ),
      q(
        `UPDATE daily_sessions SET version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE franchise_id=? AND id=? AND EXISTS(SELECT 1 FROM sync_logs WHERE franchise_id=? AND id=?)`,
        f,
        b.id,
        f,
        log,
      ),
      q(
        `INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,before_json,after_json) SELECT ?,?,?,'daily_sessions',?,'report_returns',?,? WHERE EXISTS(SELECT 1 FROM sync_logs WHERE franchise_id=? AND id=?)`,
        crypto.randomUUID(),
        f,
        u.id,
        b.id,
        JSON.stringify({
          version: b.version,
          items: results.map((r) => [r.id, r.reported_qty]),
        }),
        JSON.stringify({
          version: result.version,
          items: rows.map((r) => [r.allocation, r.qty]),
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
    throw e;
  }
}
