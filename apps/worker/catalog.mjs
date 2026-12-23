import { z } from "zod";
const id = z.uuid(),
  name = z.string().trim().min(1).max(120),
  n = z.int().min(0).max(9999999999);
const base = {
  id: id.optional(),
  version: z.int().positive().optional(),
  name,
};
export const catalogSchemas = {
  catalog: z.object({
    id: id.optional(),
    status: z.enum(["active", "archived"]).default("active"),
    offset: n.default(0),
    search: z.string().trim().max(120).default(""),
  }),
  category: z.object(base),
  prices: z.object({ id }),
  product: z.object({
    ...base,
    sku: z.string().trim().min(1).max(48),
    category_id: id,
    regional_names: z.partialRecord(
      z.enum(["ta-IN", "te-IN", "kn-IN", "ml-IN"]),
      name,
    ),
    reference_paise: n,
    selling_paise: n,
    min_stock: n,
    target_stock: n,
    track_batch: z.boolean(),
    track_expiry: z.boolean(),
    photo_ref: z
      .string()
      .max(48000)
      .regex(/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/)
      .nullable(),
    status: z.enum(["active", "archived"]),
    colour: z
      .string()
      .regex(/^#[0-9a-f]{6}$/)
      .nullable()
      .default(null),
    shape: z.enum(["stick", "pot", "plate"]).default("stick"),
    pack_size: z.int().min(1).max(1000).default(1),
  }),
};
export async function catalogRequest({
  path,
  b,
  f,
  u,
  q,
  db,
  answer,
  fail,
  iso,
}) {
  if (path === "catalog") {
    const [categories, items] = await db.batch([
      q(
        "SELECT id,name,version FROM categories WHERE franchise_id=? AND status='active' ORDER BY name COLLATE NOCASE",
        f,
      ),
      q(
        "SELECT id,name,sku,version,category_id,regional_names,reference_paise,selling_paise,min_stock,target_stock,track_batch,track_expiry,photo_ref,status,colour,shape,pack_size FROM products WHERE franchise_id=? AND ((? IS NOT NULL AND id=?) OR (? IS NULL AND status=? AND (instr(lower(name||' '||sku),lower(?))>0 OR EXISTS (SELECT 1 FROM json_each(regional_names) WHERE instr(lower(value),lower(?))>0)))) ORDER BY name COLLATE NOCASE,id LIMIT 21 OFFSET ?",
        f,
        b.id ?? null,
        b.id ?? null,
        b.id ?? null,
        b.status,
        b.search,
        b.search,
        b.offset,
      ),
    ]);
    return answer({
      categories: categories.results,
      more: items.results.length > 20,
      items: items.results.slice(0, 20).map((p) => ({
        ...p,
        regional_names: JSON.parse(p.regional_names || "{}"),
      })),
    });
  }
  if (path === "prices")
    return answer(
      (
        await q(
          "SELECT effective_at,reference_paise,selling_paise FROM product_price_history WHERE franchise_id=? AND product_id=? ORDER BY effective_at DESC",
          f,
          b.id,
        ).all()
      ).results,
    );
  if (Boolean(b.id) !== Boolean(b.version)) return fail("invalid", 400);
  const product = path === "product",
    table = product ? "products" : "categories",
    target = b.id || crypto.randomUUID();
  if (product && b.min_stock > b.target_stock) return fail("stockRule", 400);
  const fields = product
    ? {
        name: b.name,
        sku: b.sku,
        category_id: b.category_id,
        regional_names: JSON.stringify(b.regional_names),
        reference_paise: b.reference_paise,
        selling_paise: b.selling_paise,
        min_stock: b.min_stock,
        target_stock: b.target_stock,
        track_batch: Number(b.track_batch),
        track_expiry: Number(b.track_expiry),
        photo_ref: b.photo_ref,
        status: b.status,
        colour: b.colour,
        shape: b.shape,
        pack_size: b.pack_size,
        ...(!b.id ? { safety_stock: 0 } : {}),
      }
    : { name: b.name, status: "active" };
  const cols = Object.keys(fields),
    values = Object.values(fields);
  const guard = product
    ? "EXISTS(SELECT 1 FROM categories WHERE franchise_id=? AND id=? AND status='active')"
    : "1";
  const args = product ? [f, b.category_id] : [];
  const write = b.id
    ? q(
        "UPDATE " +
          table +
          " SET " +
          cols.map((k) => k + "=?").join(",") +
          ",version=version+1,updated_at=? WHERE franchise_id=? AND id=? AND version=? AND " +
          guard,
        ...values,
        iso,
        f,
        target,
        b.version,
        ...args,
      )
    : q(
        "INSERT INTO " +
          table +
          "(id,franchise_id,created_by," +
          cols.join(",") +
          ") SELECT ?,?,?," +
          cols.map(() => "?").join(",") +
          " WHERE " +
          guard,
        target,
        f,
        u.id,
        ...values,
        ...args,
      );
  const logId = crypto.randomUUID();
  const batch = [
    write,
    q(
      "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) SELECT ?,?,?,?,?,?,? WHERE changes()=1",
      logId,
      f,
      u.id,
      table,
      target,
      b.id ? "update" : "create",
      JSON.stringify({
        ...fields,
        photo_ref: undefined,
        version: (b.version || 0) + 1,
      }),
    ),
  ];
  if (product)
    batch.push(
      q(
        `INSERT INTO product_price_history(id,franchise_id,created_by,product_id,reference_paise,selling_paise,effective_at)
 SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM audit_logs WHERE franchise_id=? AND id=?)
 AND NOT EXISTS(SELECT 1 FROM (SELECT reference_paise,selling_paise FROM product_price_history WHERE franchise_id=? AND product_id=? ORDER BY effective_at DESC LIMIT 1) WHERE reference_paise=? AND selling_paise=?)`,
        crypto.randomUUID(),
        f,
        u.id,
        target,
        b.reference_paise,
        b.selling_paise,
        iso,
        f,
        logId,
        f,
        target,
        b.reference_paise,
        b.selling_paise,
      ),
    );
  try {
    const [result] = await db.batch(batch);
    return result.meta.changes ? answer({ id: target }) : fail("changed", 409);
  } catch (e) {
    if (String(e).includes("UNIQUE constraint"))
      return fail(product ? "skuTaken" : "categoryTaken", 409);
    throw e;
  }
}
