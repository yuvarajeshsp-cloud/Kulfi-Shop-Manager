import { z } from "zod";
const id = z.uuid(),
  text = z.string().trim().min(1).max(120),
  offset = z.int().nonnegative().default(0);
export const stockSchemas = {
  inventory: z.object({}),
  purchaseDetails: z.object({ id }),
  purchases: z.object({ offset, limit: z.int().min(1).max(200).default(20) }),
  movements: z.object({
    product_id: id,
    offset,
    limit: z.int().min(1).max(200).default(20),
  }),
  purchase: z.object({
    operation_id: id,
    purchase_date: z.iso.date(),
    supplier: text,
    invoice: text,
    items: z
      .array(
        z.strictObject({
          product_id: id,
          version: z.int().positive(),
          qty: z.int().min(1).max(999999999),
          unit_paise: z.int().min(0).max(9999999999),
          batch_no: text.nullable(),
          expiry_date: z.iso.date().nullable(),
        }),
      )
      .min(1),
  }),
};
const uuid = () => crypto.randomUUID();
const day = (ms) => new Date(ms + 19800000).toISOString().slice(0, 10);
const round = (n, d) => Number((n + d / 2n) / d);
const productFields =
  "p.id,p.name,p.sku,p.regional_names,p.colour,p.shape,p.version,p.status,p.min_stock,p.track_batch,p.track_expiry";
async function inventory(q, f, answer) {
  const now = Date.now(),
    today = day(now),
    soon = day(now + 7 * 86400000);
  const { results } = await q(
    `SELECT ${productFields},i.batch_no,i.expiry_date,l.lot_id,
 coalesce(sum(l.shop_delta),0) shop,coalesce(sum(l.staff_delta),0) staff,
 CAST(coalesce(sum((l.shop_delta+l.staff_delta)*l.unit_micro),0) AS TEXT) valuation
 FROM products p LEFT JOIN stock_ledger l ON l.franchise_id=p.franchise_id AND l.product_id=p.id
 LEFT JOIN inventory_lots i ON i.franchise_id=l.franchise_id AND i.id=l.lot_id
 WHERE p.franchise_id=? GROUP BY p.id,l.lot_id ORDER BY p.name COLLATE NOCASE,p.id,i.expiry_date`,
    f,
  ).all();
  const groups = new Map();
  for (const {
    shop,
    staff,
    valuation,
    batch_no,
    expiry_date,
    lot_id,
    ...product
  } of results) {
    let row = groups.get(product.id);
    if (!row) {
      row = {
        ...product,
        regional_names: JSON.parse(product.regional_names || "{}"),
        shop: 0,
        staff: 0,
        expired: 0,
        value: 0n,
        alerts: [],
      };
      groups.set(product.id, row);
    }
    const qty = shop + staff;
    row.value += BigInt(valuation);
    if (expiry_date && expiry_date < today) row.expired += qty;
    else {
      row.shop += shop;
      row.staff += staff;
    }
    if (expiry_date && expiry_date <= soon && qty > 0)
      row.alerts.push({ lot_id, batch_no, expiry_date, qty });
  }
  let total = 0n;
  const products = [];
  for (const { value, ...row } of groups.values()) {
    const held = row.shop + row.staff + row.expired;
    if (held === 0 && row.status !== "active") continue;
    total += value;
    products.push({
      ...row,
      value_paise: round(value, 10000n),
      average_micro: held ? round(value, BigInt(held)) : null,
    });
  }
  return answer({ today, products, total_paise: round(total, 10000n) });
}
export async function stockRequest({ path, b, f, u, q, db, answer, fail }) {
  if (path === "purchaseDetails") {
    const header = await q(
      "SELECT id,purchase_date,supplier,invoice,total_paise FROM purchases WHERE franchise_id=? AND id=? AND status='confirmed'",
      f,
      b.id,
    ).first();
    if (!header) return fail("noEntries", 404);
    const { results } = await q(
      `SELECT a.id,a.product_id,a.qty,a.unit_paise,a.batch_no,a.expiry_date,p.name,p.sku,p.regional_names
    FROM purchase_items a JOIN products p ON a.franchise_id=p.franchise_id AND a.product_id=p.id
    WHERE a.franchise_id=? AND a.purchase_id=? ORDER BY a.rowid`,
      f,
      b.id,
    ).all();
    return answer({
      ...header,
      items: results.map((r) => ({
        ...r,
        regional_names: JSON.parse(r.regional_names || "{}"),
      })),
    });
  }
  if (path === "inventory") return inventory(q, f, answer);
  if (path === "purchases" || path === "movements") {
    const rows =
      path === "purchases"
        ? await q(
            `SELECT id,purchase_date,supplier,invoice,total_paise FROM purchases WHERE franchise_id=? AND status='confirmed' ORDER BY purchase_date DESC,created_at DESC,id LIMIT ? OFFSET ?`,
            f,
            b.limit + 1,
            b.offset,
          ).all()
        : await q(
            `SELECT l.id,l.kind,l.business_date,l.qty,l.shop_delta,l.staff_delta,l.unit_micro,l.reversal_of,h.id purchase_id,l.session_id,CASE WHEN l.kind='loss' AND l.session_id IS NULL THEN l.source_id END loss_id,i.batch_no,i.expiry_date,h.invoice,h.supplier
 FROM stock_ledger l LEFT JOIN inventory_lots i ON l.franchise_id=i.franchise_id AND i.id=l.lot_id
 LEFT JOIN purchase_items a ON a.franchise_id=l.franchise_id AND a.id=i.purchase_item_id LEFT JOIN purchases h ON h.franchise_id=a.franchise_id AND h.id=a.purchase_id
 WHERE l.franchise_id=? AND l.product_id=? ORDER BY l.business_date DESC,l.created_at DESC,l.id LIMIT ? OFFSET ?`,
            f,
            b.product_id,
            b.limit + 1,
            b.offset,
          ).all();
    return answer({
      rows: rows.results.slice(0, b.limit),
      more: rows.results.length > b.limit,
    });
  }
  if (
    b.purchase_date > day(Date.now()) ||
    b.items.some((r) => r.expiry_date && r.expiry_date < b.purchase_date)
  )
    return fail("receiptDateError", 400);
  const total = b.items.reduce(
    (n, r) => n + BigInt(r.qty) * BigInt(r.unit_paise),
    0n,
  );
  if (total > 900719925474n) return fail("receiptLimit", 400);
  const digest = Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(b)),
      ),
    ),
  ).join(".");
  const replay = async () => {
    const row = await q(
      "SELECT p.id,p.total_paise,json_extract(a.after_json,'$.digest') digest FROM purchases p LEFT JOIN audit_logs a ON a.franchise_id=p.franchise_id AND a.entity_id=p.id AND a.action='confirm_purchase' WHERE p.franchise_id=? AND p.operation_id=?",
      f,
      b.operation_id,
    ).first();
    if (row)
      return row.digest === digest
        ? answer({ id: row.id, total_paise: row.total_paise })
        : fail("changed", 409);
  };
  const previous = await replay();
  if (previous) return previous;
  const purchase = uuid(),
    lines = JSON.stringify(
      b.items.map((item) => ({
        ...item,
        line: uuid(),
        lot: uuid(),
        entry: uuid(),
        operation: uuid(),
      })),
    );
  // A missing, archived or concurrently changed product causes a NOT NULL failure and rolls back the entire batch.
  try {
    await db.batch([
      q(
        `INSERT INTO purchases(id,franchise_id,created_by,purchase_date,supplier,invoice,total_paise,status,operation_id)
 VALUES(?,?,?,?,?,?,?,'draft',?)`,
        purchase,
        f,
        u.id,
        b.purchase_date,
        b.supplier,
        b.invoice,
        Number(total),
        b.operation_id,
      ),
      q(
        `INSERT INTO purchase_items(id,franchise_id,created_by,purchase_id,product_id,qty,unit_paise,batch_no,expiry_date)
 SELECT json_extract(j.value,'$.line'),?,?,?,p.id,json_extract(j.value,'$.qty'),json_extract(j.value,'$.unit_paise'),json_extract(j.value,'$.batch_no'),json_extract(j.value,'$.expiry_date')
 FROM json_each(?) j LEFT JOIN products p ON p.franchise_id=? AND p.id=json_extract(j.value,'$.product_id') AND p.version=json_extract(j.value,'$.version') AND p.status='active'`,
        f,
        u.id,
        purchase,
        lines,
        f,
      ),
      q(
        `INSERT INTO inventory_lots(id,franchise_id,created_by,purchase_item_id,product_id,batch_no,expiry_date)
 SELECT json_extract(j.value,'$.lot'),?,?,a.id,a.product_id,a.batch_no,a.expiry_date FROM json_each(?) j JOIN purchase_items a ON a.franchise_id=? AND a.id=json_extract(j.value,'$.line') AND a.purchase_id=?`,
        f,
        u.id,
        lines,
        f,
        purchase,
      ),
      q(
        "UPDATE purchases SET status='confirmed',version=version+1 WHERE franchise_id=? AND id=?",
        f,
        purchase,
      ),
      q(
        `INSERT INTO stock_ledger(id,franchise_id,created_by,product_id,lot_id,business_date,kind,qty,unit_micro,source_id,operation_id)
 SELECT json_extract(j.value,'$.entry'),?,?,a.product_id,json_extract(j.value,'$.lot'),?,'receipt',a.qty,a.unit_paise*10000,a.id,json_extract(j.value,'$.operation') FROM json_each(?) j JOIN purchase_items a ON a.franchise_id=? AND a.id=json_extract(j.value,'$.line') AND a.purchase_id=?`,
        f,
        u.id,
        b.purchase_date,
        lines,
        f,
        purchase,
      ),
      q(
        "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) VALUES(?,?,?,'purchases',?,'confirm_purchase',?)",
        uuid(),
        f,
        u.id,
        purchase,
        JSON.stringify({
          digest,
          total_paise: Number(total),
          items: b.items.length,
        }),
      ),
    ]);
    return answer({ id: purchase, total_paise: Number(total) });
  } catch (e) {
    if (String(e).includes("UNIQUE constraint"))
      return (await replay()) || fail("invoiceTaken", 409);
    if (String(e).includes("purchase_items.product_id"))
      return fail("changed", 409);
    throw e;
  }
}
