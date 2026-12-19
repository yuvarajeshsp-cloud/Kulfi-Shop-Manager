export const reasons = [
  "melted",
  "damaged",
  "expired",
  "missing",
  "sample",
  "other",
] as const;
export type Reason = (typeof reasons)[number];
export type Loss = { reason: Reason; qty: number; notes?: string };
export type ReviewItem = { product_id: string; usable: number; losses: Loss[] };
export type Review = {
  items: ReviewItem[];
  cash: number;
  upi: number;
  handover: number;
  verifiedUpi: number;
  expense: number;
  expenseCategory?: string;
};
export function splitReview(
  allocations: {
    id: string;
    product_id: string;
    issued_qty: number;
    selling_paise: number;
    unit_micro: number;
    lot_id: string | null;
  }[],
  items: ReviewItem[],
) {
  const products = new Map<string, typeof allocations>();
  for (const a of allocations) {
    const list = products.get(a.product_id) || [];
    list.push(a);
    products.set(a.product_id, list);
  }
  if (
    items.length !== products.size ||
    new Set(items.map((i) => i.product_id)).size !== products.size
  )
    throw Error("reviewError");
  const lines: {
    allocation: (typeof allocations)[number];
    usable: number;
    losses: Loss[];
    sold: number;
  }[] = [];
  for (const item of items) {
    const group = products.get(item.product_id);
    if (!group || !Number.isSafeInteger(item.usable) || item.usable < 0)
      throw Error("reviewError");
    let usable = item.usable;
    const losses = item.losses.map((l) => ({ ...l }));
    if (
      losses.some(
        (l) =>
          !Number.isSafeInteger(l.qty) ||
          l.qty <= 0 ||
          !reasons.includes(l.reason) ||
          (l.reason === "other" && !l.notes?.trim()),
      )
    )
      throw Error("reviewError");
    for (const allocation of group) {
      const take = Math.min(usable, allocation.issued_qty);
      usable -= take;
      let left = allocation.issued_qty - take;
      const assigned: Loss[] = [];
      for (const loss of losses) {
        const qty = Math.min(left, loss.qty);
        if (qty) {
          assigned.push({ ...loss, qty });
          loss.qty -= qty;
          left -= qty;
        }
      }
      lines.push({ allocation, usable: take, losses: assigned, sold: left });
    }
    if (usable || losses.some((l) => l.qty)) throw Error("reviewError");
  }
  return lines;
}
export function reconcile(revenue: bigint, r: Omit<Review, "items">) {
  const cash = BigInt(r.handover) + BigInt(r.expense) - BigInt(r.cash);
  const upi = BigInt(r.verifiedUpi) - BigInt(r.upi);
  return {
    cash: cash.toString(),
    upi: upi.toString(),
    total: (
      BigInt(r.handover) +
      BigInt(r.expense) +
      BigInt(r.verifiedUpi) -
      revenue
    ).toString(),
    reported: (BigInt(r.cash) + BigInt(r.upi) - revenue).toString(),
  };
}
