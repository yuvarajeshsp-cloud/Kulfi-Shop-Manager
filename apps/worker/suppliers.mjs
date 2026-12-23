import { z } from "zod";
const id = z.uuid();
// Suppliers the shop buys from (owner only). One may be the default, which a
// new purchase starts with.
export const supplierSchemas = {
  suppliers: z.object({}),
  supplierDetail: z.object({ id }),
  supplier: z.object({
    id: id.optional(),
    version: z.int().positive().optional(),
    name: z.string().trim().min(1).max(120),
    phone: z.string().trim().min(1).max(40).nullable().default(null),
    is_default: z.boolean().default(false),
    status: z.enum(["active", "archived"]).default("active"),
  }),
};
const fields =
  "s.id,s.version,s.name,s.phone,s.is_default,s.status,(SELECT count(*) FROM purchases p WHERE p.franchise_id=s.franchise_id AND p.supplier_id=s.id AND p.status='confirmed') purchases";
export async function supplierRequest({ path, b, f, u, q, db, answer, fail }) {
  if (path === "suppliers") {
    const { results } = await q(
      `SELECT ${fields} FROM suppliers s WHERE s.franchise_id=? ORDER BY s.status,s.is_default DESC,s.name COLLATE NOCASE`,
      f,
    ).all();
    return answer({ rows: results });
  }
  if (path === "supplierDetail") {
    const row = await q(
      `SELECT ${fields} FROM suppliers s WHERE s.franchise_id=? AND s.id=?`,
      f,
      b.id,
    ).first();
    return row ? answer(row) : fail("noEntries", 404);
  }
  if (b.is_default && b.status !== "active")
    return fail("supplierDefaultActive", 400);
  const target = b.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const batch = [];
  // Only one default: clear the old one first when this one becomes default,
  // and only if this edit is current, so a stale edit changes nothing.
  if (b.is_default)
    batch.push(
      q(
        "UPDATE suppliers SET is_default=0,version=version+1,updated_at=? WHERE franchise_id=? AND is_default=1 AND id<>? AND (? IS NULL OR EXISTS(SELECT 1 FROM suppliers WHERE franchise_id=? AND id=? AND version=?))",
        now,
        f,
        target,
        b.id ?? null,
        f,
        target,
        b.version ?? 0,
      ),
    );
  batch.push(
    b.id
      ? q(
          "UPDATE suppliers SET name=?,phone=?,is_default=?,status=?,version=version+1,updated_at=? WHERE franchise_id=? AND id=? AND version=?",
          b.name,
          b.phone,
          Number(b.is_default),
          b.status,
          now,
          f,
          target,
          b.version,
        )
      : q(
          "INSERT INTO suppliers(id,franchise_id,created_by,name,phone,is_default,status) VALUES(?,?,?,?,?,?,?)",
          target,
          f,
          u.id,
          b.name,
          b.phone,
          Number(b.is_default),
          b.status,
        ),
    q(
      "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) SELECT ?,?,?,'suppliers',?,?,? WHERE changes()=1",
      crypto.randomUUID(),
      f,
      u.id,
      target,
      b.id ? "update" : "create",
      JSON.stringify({
        name: b.name,
        phone: b.phone,
        is_default: b.is_default,
        status: b.status,
      }),
    ),
  );
  try {
    const results = await db.batch(batch);
    const write = results[b.is_default ? 1 : 0];
    return write.meta.changes ? answer({ id: target }) : fail("changed", 409);
  } catch (e) {
    if (String(e).includes("UNIQUE constraint"))
      return fail("supplierTaken", 409);
    throw e;
  }
}
