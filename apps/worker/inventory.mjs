import { z } from "zod";
const id = z.uuid(),
  text = z.string().trim().min(1).max(120),
  offset = z.int().nonnegative().default(0);
export const stockSchemas = {
  inventory: z.object({}),
  purchaseDetails: z.object({ id }),
  purchaseInvoice: z.object({
    id,
    version: z.int().positive(),
    supplier_id: id.nullable().default(null),
    supplier: text.nullable().default(null),
    invoice: text.nullable(),
    reference: text.nullable().default(null),
  }),
  purchases: z.object({ offset, limit: z.int().min(1).max(200).default(20) }),
  movements: z.object({
    product_id: id,
    offset,
    limit: z.int().min(1).max(200).default(20),
  }),
  purchase: z.object({
    operation_id: id,
    purchase_date: z.iso.date(),
    supplier_id: id.nullable().default(null),
    supplier: text.nullable().default(null),
    invoice: text.nullable().default(null),
    reference: text.nullable().default(null),
    // The owner chose to make these costs the products' new purchase prices.
    update_prices: z.boolean().default(false),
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
// Purchase number as shown to people: Invoice-001, Invoice-002, ...
const number = (alias = "") =>
  `CASE WHEN ${alias}purchase_no IS NOT NULL THEN printf('Invoice-%03d',${alias}purchase_no) END`;
const day = (ms) => new Date(ms + 19800000).toISOString().slice(0, 10);
const round = (n, d) => Number((n + d / 2n) / d);
const productFields =
  "p.id,p.name,p.sku,p.regional_names,p.colour,p.shape,p.version,p.status,p.min_stock,p.track_batch,p.track_expiry,p.pack_size,p.reference_paise,(SELECT c.name FROM categories c WHERE c.franchise_id=p.franchise_id AND c.id=p.category_id) category";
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
  const next = await q(
    `SELECT printf('Invoice-%03d',coalesce(max(purchase_no),0)+1) n FROM purchases WHERE franchise_id=?`,
    f,
  ).first();
  return answer({
    today,
    products,
    total_paise: round(total, 10000n),
    next_number: next.n,
    suppliers: (
      await q(
        "SELECT id,name,is_default FROM suppliers WHERE franchise_id=? AND status='active' ORDER BY is_default DESC,name COLLATE NOCASE",
        f,
      ).all()
    ).results,
  });
}
export async function stockRequest({ path, b, f, u, q, db, answer, fail }) {
  if (path === "purchaseInvoice") {
    // The supplier and their invoice number can be added or corrected later;
    // the purchase number, items and amounts never change.
    try {
      const [done] = await db.batch([
        q(
          `UPDATE purchases SET supplier_id=?,supplier=coalesce((SELECT name FROM suppliers WHERE franchise_id=? AND id=?),?),invoice=?,reference=?,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
 WHERE franchise_id=? AND id=? AND version=? AND status='confirmed'`,
          b.supplier_id,
          f,
          b.supplier_id,
          b.supplier_id ? null : b.supplier,
          b.invoice,
          b.reference,
          f,
          b.id,
          b.version,
        ),
        q(
          "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) SELECT ?,?,?,'purchases',?,'supplier_invoice',? WHERE changes()=1",
          uuid(),
          f,
          u.id,
          b.id,
          JSON.stringify({
            supplier_id: b.supplier_id,
            supplier: b.supplier,
            invoice: b.invoice,
            reference: b.reference,
          }),
        ),
      ]);
      return done.meta.changes ? answer({ ok: true }) : fail("changed", 409);
    } catch (e) {
      if (String(e).includes("UNIQUE constraint"))
        return fail("invoiceTaken", 409);
      if (String(e).includes("purchase_supplier")) return fail("changed", 409);
      throw e;
    }
  }
  if (path === "purchaseDetails") {
    const header = await q(
      `SELECT id,version,purchase_date,supplier_id,supplier,invoice,reference,${number()} number,total_paise FROM purchases WHERE franchise_id=? AND id=? AND status='confirmed'`,
      f,
      b.id,
    ).first();
    if (!header) return fail("noEntries", 404);
    const { results } = await q(
      `SELECT a.id,a.product_id,a.qty,a.unit_paise,a.batch_no,a.expiry_date,p.name,p.sku,p.regional_names,p.colour,p.shape,p.pack_size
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
            `SELECT id,purchase_date,supplier,invoice,reference,${number()} number,total_paise FROM purchases WHERE franchise_id=? AND status='confirmed' ORDER BY purchase_date DESC,created_at DESC,id LIMIT ? OFFSET ?`,
            f,
            b.limit + 1,
            b.offset,
          ).all()
        : await q(
            `SELECT l.id,l.kind,l.business_date,l.qty,l.shop_delta,l.staff_delta,l.unit_micro,l.reversal_of,h.id purchase_id,l.session_id,CASE WHEN l.kind='loss' AND l.session_id IS NULL THEN l.source_id END loss_id,i.batch_no,i.expiry_date,h.invoice,h.supplier,${number("h.")} number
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
        history: uuid(),
      })),
    );
  // A missing, archived or concurrently changed product causes a NOT NULL failure and rolls back the entire batch.
  // Two purchases saved at the same moment can pick the same number; the
  // unique index refuses one and it is tried again with the next number.
  for (let attempt = 0; ; attempt++)
    try {
      await db.batch([
        q(
          `INSERT INTO purchases(id,franchise_id,created_by,purchase_date,supplier_id,supplier,invoice,reference,total_paise,status,operation_id,purchase_no)
 SELECT ?,?,?,?,?,coalesce((SELECT name FROM suppliers WHERE franchise_id=? AND id=?),?),?,?,?,'draft',?,coalesce(max(purchase_no),0)+1 FROM purchases WHERE franchise_id=?`,
          purchase,
          f,
          u.id,
          b.purchase_date,
          b.supplier_id,
          f,
          b.supplier_id,
          b.supplier_id ? null : b.supplier,
          b.invoice,
          b.reference,
          Number(total),
          b.operation_id,
          f,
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
        // On request, the products' purchase prices follow the new costs
        // (with a price history row), in the same all-or-nothing batch.
        q(
          `INSERT INTO product_price_history(id,franchise_id,created_by,product_id,reference_paise,selling_paise,effective_at)
 SELECT json_extract(j.value,'$.history'),?,?,p.id,json_extract(j.value,'$.unit_paise'),p.selling_paise,?
 FROM json_each(?) j JOIN products p ON p.franchise_id=? AND p.id=json_extract(j.value,'$.product_id')
 WHERE ?=1 AND p.reference_paise<>json_extract(j.value,'$.unit_paise')`,
          f,
          u.id,
          new Date().toISOString(),
          lines,
          f,
          Number(b.update_prices),
        ),
        q(
          `UPDATE products SET reference_paise=(SELECT json_extract(j.value,'$.unit_paise') FROM json_each(?) j WHERE json_extract(j.value,'$.product_id')=products.id LIMIT 1),
 version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
 WHERE franchise_id=? AND ?=1 AND reference_paise<>coalesce((SELECT json_extract(j.value,'$.unit_paise') FROM json_each(?) j WHERE json_extract(j.value,'$.product_id')=products.id LIMIT 1),reference_paise)`,
          lines,
          f,
          Number(b.update_prices),
          lines,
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
      if (String(e).includes("purchases.purchase_no") && attempt < 4) continue;
      if (String(e).includes("UNIQUE constraint"))
        return (await replay()) || fail("invoiceTaken", 409);
      if (String(e).includes("purchase_items.product_id"))
        return fail("changed", 409);
      if (String(e).includes("purchase_whole_packs"))
        return fail("wholePacks", 400);
      if (String(e).includes("purchase_supplier")) return fail("changed", 409);
      throw e;
    }
}
