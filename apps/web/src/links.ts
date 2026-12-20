// One place for the addresses of every owner record, so a row that mentions
// another record can link straight to it.
export const to = {
  /** Every sales day on a date (all staff). */
  day: (date: string) => "#owner/daily/on/" + date,
  /** One staff member's sales day. */
  session: (id: string) => "#owner/daily/" + id,
  product: (id: string) => "#owner/inventory/" + id,
  staff: (userId: string) => "#owner/staff/" + userId,
  purchase: (id: string) => "#owner/purchases/" + id,
  expense: (id: string) => "#owner/expenses/" + id,
  salary: (id: string) => "#owner/salary/" + id,
  loss: (id: string) => "#owner/inventory/losses/" + id,
};

type Ref = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" && v ? v : undefined);

/** Where a report cell should link, if anywhere. */
export function reportLink(type: string, row: Ref, column: string) {
  if (column === "day") {
    const session = s(row.session_id);
    if (session) return to.session(session);
    const id = s(row.id);
    if (type === "purchases" && id) return to.purchase(id);
    if (type === "expenses" && id) return to.expense(id);
    if (type === "salary" && id && row.kind !== "incentive")
      return to.salary(id);
    if (type === "wastage" && id) return to.loss(id);
    if (type === "reconciliation" && id) return to.session(id);
    if (type === "movements") {
      const purchase = s(row.purchase_id),
        loss = s(row.loss_id);
      if (purchase) return to.purchase(purchase);
      if (loss) return to.loss(loss);
    }
    const date = s(row.day);
    return date ? to.day(date) : undefined;
  }
  if (column === "name") {
    const product = s(row.product_id);
    if (product) return to.product(product);
    const user = s(row.user_id);
    if (user && row.role === "staff") return to.staff(user);
  }
  return undefined;
}
