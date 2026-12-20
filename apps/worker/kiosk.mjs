// Kiosk tap-to-bill. Bills belong to an open sales day; each bill id is the
// client operation id, so a resent offline bill is accepted once.
import { z } from "zod";
const id = z.uuid();
export const kioskSchemas = {
  bill: z.object({
    id,
    session_id: id,
    method: z.enum(["cash", "upi"]),
    billed_at: z.iso.datetime(),
    items: z
      .array(
        z.strictObject({
          product_id: id,
          qty: z.int().min(1).max(1000),
        }),
      )
      .min(1)
      .max(60)
      .refine(
        (items) =>
          new Set(items.map((i) => i.product_id)).size === items.length,
      ),
  }),
  voidBill: z.object({
    id,
    reason: z.string().trim().min(3).max(200),
  }),
};
const uuid = () => crypto.randomUUID();
export async function kioskRequest({ path, b, f, u, q, db, answer, fail }) {
  const staff = u.role === "staff";
  if (path === "bill") {
    const session = await q(
      `SELECT d.status,p.user_id FROM daily_sessions d JOIN staff_profiles p ON p.franchise_id=d.franchise_id AND p.id=d.staff_id WHERE d.franchise_id=? AND d.id=?`,
      f,
      b.session_id,
    ).first();
    if (!session || (staff && session.user_id !== u.id))
      return fail("denied", 403);
    const prior = await q(
      "SELECT session_id,total_paise FROM sales_bills WHERE franchise_id=? AND id=?",
      f,
      b.id,
    ).first();
    if (prior)
      return prior.session_id === b.session_id
        ? answer({ id: b.id, total: prior.total_paise })
        : fail("changed", 409);
    const open = staff
      ? session.status === "confirmed"
      : ["allocated", "confirmed"].includes(session.status);
    if (!open) return fail("changed", 409);
    const { results } = await q(
      "SELECT product_id,max(selling_paise) price FROM stock_allocations WHERE franchise_id=? AND session_id=? GROUP BY product_id",
      f,
      b.session_id,
    ).all();
    const price = new Map(results.map((r) => [r.product_id, r.price]));
    if (b.items.some((i) => !price.has(i.product_id)))
      return fail("invalid", 400);
    const total = b.items.reduce(
      (n, i) => n + i.qty * price.get(i.product_id),
      0,
    );
    try {
      await db.batch([
        q(
          "INSERT INTO sales_bills(id,franchise_id,created_by,session_id,method,total_paise,billed_at) VALUES(?,?,?,?,?,?,?)",
          b.id,
          f,
          u.id,
          b.session_id,
          b.method,
          total,
          b.billed_at,
        ),
        ...b.items.map((i) =>
          q(
            "INSERT INTO sales_bill_lines(franchise_id,bill_id,product_id,qty,unit_paise) VALUES(?,?,?,?,?)",
            f,
            b.id,
            i.product_id,
            i.qty,
            price.get(i.product_id),
          ),
        ),
        q(
          "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) VALUES(?,?,?,'sales_bills',?,'bill',?)",
          uuid(),
          f,
          u.id,
          b.id,
          JSON.stringify({ session: b.session_id, method: b.method, total }),
        ),
      ]);
    } catch (e) {
      const message = String(e?.message || e);
      if (message.includes("sales_bill_lines_issued"))
        return fail("billOver", 409);
      if (message.includes("UNIQUE")) {
        // Only a concurrent resend of this same bill counts as saved.
        const saved = await q(
          "SELECT session_id,total_paise FROM sales_bills WHERE franchise_id=? AND id=?",
          f,
          b.id,
        ).first();
        if (saved?.session_id === b.session_id)
          return answer({ id: b.id, total: saved.total_paise });
      }
      return fail("changed", 409);
    }
    return answer({ id: b.id, total });
  }
  if (path === "voidBill") {
    const bill = await q(
      `SELECT s.voided,p.user_id FROM sales_bills s JOIN daily_sessions d ON d.franchise_id=s.franchise_id AND d.id=s.session_id
       JOIN staff_profiles p ON p.franchise_id=d.franchise_id AND p.id=d.staff_id WHERE s.franchise_id=? AND s.id=?`,
      f,
      b.id,
    ).first();
    if (!bill || (staff && bill.user_id !== u.id)) return fail("denied", 403);
    if (bill.voided) return answer({ id: b.id, voided: true });
    try {
      await db.batch([
        q(
          "UPDATE sales_bills SET voided=1,void_reason=?,voided_by=? WHERE franchise_id=? AND id=? AND voided=0",
          b.reason,
          u.id,
          f,
          b.id,
        ),
        q(
          "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,reason) VALUES(?,?,?,'sales_bills',?,'void_bill',?)",
          uuid(),
          f,
          u.id,
          b.id,
          b.reason,
        ),
      ]);
    } catch {
      return fail("changed", 409);
    }
    return answer({ id: b.id, voided: true });
  }
  return fail("invalid", 404);
}
// Bills and billed quantities for the given sessions (non-voided lines only).
export async function billsFor(q, f, sessionIds) {
  if (!sessionIds.length) return [];
  const { results } = await q(
    `SELECT s.id,s.session_id,s.method,s.total_paise total,s.billed_at,s.voided,
     json_group_array(json_object('product_id',l.product_id,'qty',l.qty)) lines
     FROM sales_bills s JOIN sales_bill_lines l ON l.franchise_id=s.franchise_id AND l.bill_id=s.id
     WHERE s.franchise_id=? AND s.session_id IN (SELECT value FROM json_each(?))
     GROUP BY s.id ORDER BY s.billed_at`,
    f,
    JSON.stringify(sessionIds),
  ).all();
  return results.map((r) => ({ ...r, lines: JSON.parse(r.lines) }));
}
