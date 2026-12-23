import { z } from "zod";
import { reasons } from "../../packages/shared/settlement.ts";
const id = z.uuid();
export const shopLossSchemas = {
  shopLossOptions: z.object({}),
  voidShopLoss: z.object({
    id,
    version: z.int().positive(),
    operation_id: id,
    reason: z.string().trim().min(3).max(500),
    confirmed: z.literal(true),
  }),
  shopLosses: z.object({ offset: z.int().nonnegative().default(0) }),
  shopLossDetail: z.object({ id }),
  shopLoss: z.object({
    operation_id: id,
    product_id: id,
    lot_id: id.nullable(),
    ledger_version: z.int().positive(),
    qty: z.int().positive().max(999999999),
    reason: z.enum(reasons),
    notes: z.string().trim().max(300).optional(),
  }),
};
export async function shopLossRequest({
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
  if (path === "shopLosses" || path === "shopLossDetail") {
    const rows = await get(
      `SELECT w.id,w.version,w.voided,w.business_date,w.qty,w.reason,w.notes,w.unit_micro,w.lot_id,p.id product_id,p.name,p.sku,p.regional_names,p.colour,p.shape
   FROM wastage w JOIN products p ON p.franchise_id=w.franchise_id AND p.id=w.product_id
   WHERE w.franchise_id=? AND w.session_id IS NULL ${path === "shopLossDetail" ? "" : "AND w.voided=0"} ${path === "shopLossDetail" ? "AND w.id=?" : "ORDER BY w.created_at DESC,w.rowid DESC LIMIT 21 OFFSET ?"}`,
      f,
      path === "shopLossDetail" ? b.id : b.offset,
    );
    const mapped = rows.map((r) => ({
      ...r,
      regional_names: JSON.parse(r.regional_names || "{}"),
    }));
    return path === "shopLossDetail"
      ? mapped[0]
        ? answer(mapped[0])
        : fail("noEntries", 404)
      : answer({ rows: mapped.slice(0, 20), more: mapped.length > 20 });
  }
  const options = async () => {
    const rows = await get(
      `SELECT l.product_id,l.lot_id,sum(l.shop_delta) shop,sum(l.shop_delta+l.staff_delta) held,
    CAST(sum((l.shop_delta+l.staff_delta)*l.unit_micro) AS TEXT) book,count(*) entries,
    p.name,p.sku,p.regional_names,p.colour,p.shape,(SELECT c.name FROM categories c WHERE c.franchise_id=p.franchise_id AND c.id=p.category_id) category,i.batch_no,i.expiry_date
    FROM stock_ledger l JOIN products p ON p.franchise_id=l.franchise_id AND p.id=l.product_id
    LEFT JOIN inventory_lots i ON i.franchise_id=l.franchise_id AND i.id=l.lot_id
    WHERE l.franchise_id=? GROUP BY l.product_id,l.lot_id ORDER BY p.name,i.expiry_date`,
      f,
    );
    const groups = new Map();
    for (const r of rows) {
      let g = groups.get(r.product_id);
      if (!g) {
        g = { held: 0, book: 0n, entries: 0, lots: [] };
        groups.set(r.product_id, g);
      }
      g.held += r.held;
      g.book += BigInt(r.book);
      g.entries += r.entries;
      if (r.shop > 0)
        g.lots.push({
          product_id: r.product_id,
          lot_id: r.lot_id,
          available: r.shop,
          name: r.name,
          sku: r.sku,
          regional_names: JSON.parse(r.regional_names || "{}"),
          batch_no: r.batch_no,
          expiry_date: r.expiry_date,
        });
    }
    return [...groups.values()].flatMap((g) =>
      g.held > 0
        ? g.lots.map((l) => ({
            ...l,
            unit_micro: Number((g.book + BigInt(g.held) / 2n) / BigInt(g.held)),
            ledger_version: g.entries,
          }))
        : [],
    );
  };
  if (path === "shopLossOptions") return answer(await options());
  if (path === "shopLoss" && b.reason === "other" && !b.notes?.trim())
    return fail("reviewError", 400);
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
  const prior = await replay();
  if (prior) return prior;
  if (path === "voidShopLoss") {
    const row = await q(
      `SELECT w.*,l.id ledger_id FROM wastage w JOIN stock_ledger l ON l.franchise_id=w.franchise_id AND l.source_id=w.id
    AND l.kind='loss' AND l.reversal_of IS NULL WHERE w.franchise_id=? AND w.id=? AND w.session_id IS NULL AND w.voided=0 AND w.version=?
    AND NOT EXISTS(SELECT 1 FROM stock_ledger r WHERE r.franchise_id=l.franchise_id AND r.reversal_of=l.id)`,
      f,
      b.id,
      b.version,
    ).first();
    if (!row) return fail("changed", 409);
    const result = { id: b.id };
    try {
      await db.batch([
        q(
          `INSERT INTO sync_logs(id,franchise_id,created_by,device_id,operation_id,entity,entity_id,base_version,fingerprint,outcome,result)
       VALUES(?,?,?,?,?,'wastage',(SELECT id FROM wastage WHERE franchise_id=? AND id=? AND version=? AND voided=0),?,?,'accepted',?)`,
          crypto.randomUUID(),
          f,
          u.id,
          u.device,
          b.operation_id,
          f,
          b.id,
          b.version,
          b.version,
          fingerprint,
          JSON.stringify(result),
        ),
        q(
          `INSERT INTO stock_ledger(id,franchise_id,created_by,product_id,lot_id,business_date,kind,qty,unit_micro,source_id,operation_id,reversal_of)
       VALUES(?,?,?,?,?,?,'loss',?,?,?,?,?)`,
          crypto.randomUUID(),
          f,
          u.id,
          row.product_id,
          row.lot_id,
          row.business_date,
          row.qty,
          row.unit_micro,
          row.id,
          crypto.randomUUID(),
          row.ledger_id,
        ),
        q(
          `UPDATE wastage SET voided=1,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE franchise_id=? AND id=?`,
          f,
          b.id,
        ),
        q(
          `INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,before_json,after_json,reason)
       VALUES(?,?,?,'wastage',?,'void_shop_loss',?,?,?)`,
          crypto.randomUUID(),
          f,
          u.id,
          b.id,
          JSON.stringify({ qty: row.qty }),
          JSON.stringify({ voided: true }),
          b.reason,
        ),
      ]);
      return answer(result);
    } catch (e) {
      const prev = await replay();
      if (prev) return prev;
      if (String(e).includes("NOT NULL") || String(e).includes("UNIQUE"))
        return fail("changed", 409);
      throw e;
    }
  }
  const lot = (await options()).find(
    (l) => l.product_id === b.product_id && l.lot_id === b.lot_id,
  );
  if (!lot || lot.ledger_version !== b.ledger_version || b.qty > lot.available)
    return fail("changed", 409);
  const loss = crypto.randomUUID(),
    result = { id: loss };
  const day = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  try {
    await db.batch([
      q(
        `INSERT INTO sync_logs(id,franchise_id,created_by,device_id,operation_id,entity,entity_id,base_version,fingerprint,outcome,result)
 SELECT ?,?,?,?,?,'wastage',(SELECT id FROM products WHERE franchise_id=? AND id=? AND
 (SELECT count(*) FROM stock_ledger WHERE franchise_id=? AND product_id=?)=?),?,?,'accepted',?`,
        crypto.randomUUID(),
        f,
        u.id,
        u.device,
        b.operation_id,
        f,
        b.product_id,
        f,
        b.product_id,
        b.ledger_version,
        b.ledger_version,
        fingerprint,
        JSON.stringify(result),
      ),
      q(
        `INSERT INTO wastage(id,franchise_id,created_by,product_id,lot_id,business_date,qty,reason,notes,unit_micro,operation_id)
 VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
        loss,
        f,
        u.id,
        b.product_id,
        b.lot_id,
        day,
        b.qty,
        b.reason,
        b.notes || null,
        lot.unit_micro,
        b.operation_id,
      ),
      q(
        `INSERT INTO stock_ledger(id,franchise_id,created_by,product_id,lot_id,business_date,kind,qty,unit_micro,source_id,operation_id)
 VALUES(?,?,?,?,?,?,'loss',?,?,?,?)`,
        crypto.randomUUID(),
        f,
        u.id,
        b.product_id,
        b.lot_id,
        day,
        b.qty,
        lot.unit_micro,
        loss,
        crypto.randomUUID(),
      ),
      q(
        `INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) VALUES(?,?,?,'wastage',?,'shop_loss',?)`,
        crypto.randomUUID(),
        f,
        u.id,
        loss,
        JSON.stringify(b),
      ),
    ]);
    return answer(result);
  } catch (e) {
    const previous = await replay();
    if (previous) return previous;
    if (String(e).includes("NOT NULL") || String(e).includes("negative_shop"))
      return fail("changed", 409);
    throw e;
  }
}
