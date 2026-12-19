import type { Operation } from "./offline";
export type BillLine = { product_id: string; qty: number };
export type Bill = {
  id: string;
  method: "cash" | "upi";
  total: number;
  billed_at: string;
  voided: number;
  lines: BillLine[];
  pending?: boolean;
};
export type BillOp = {
  type: "bill";
  id: string;
  session_id: string;
  method: "cash" | "upi";
  billed_at: string;
  items: BillLine[];
  total: number; // shown locally until the server confirms
};
export type VoidOp = {
  type: "voidBill";
  id: string;
  session_id: string;
  reason: string;
};
const kind = (o: Operation) => (o.payload as { type?: string } | null)?.type;
export const isBill = (o: Operation): o is Operation & { payload: BillOp } =>
  kind(o) === "bill";
export const isVoid = (o: Operation): o is Operation & { payload: VoidOp } =>
  kind(o) === "voidBill";
// Server bills plus this device's unsent bills and cancellations.
export function mergeBills(
  sessionId: string,
  server: Bill[] = [],
  ops: Operation[] = [],
): Bill[] {
  const bills = server.map((b) => ({ ...b }));
  for (const o of ops) {
    if (o.state === "synced") continue;
    if (isBill(o) && o.payload.session_id === sessionId)
      if (!bills.some((b) => b.id === o.payload.id))
        bills.push({
          id: o.payload.id,
          method: o.payload.method,
          total: o.payload.total,
          billed_at: o.payload.billed_at,
          voided: 0,
          lines: o.payload.items,
          pending: true,
        });
  }
  for (const o of ops)
    if (o.state !== "synced" && isVoid(o)) {
      const b = bills.find((x) => x.id === o.payload.id);
      if (b) {
        b.voided = 1;
        b.pending = true;
      }
    }
  return bills;
}
export function billedByProduct(bills: Bill[]) {
  const billed = new Map<string, number>();
  for (const b of bills)
    if (!b.voided)
      for (const l of b.lines)
        billed.set(l.product_id, (billed.get(l.product_id) || 0) + l.qty);
  return billed;
}
export function billTotals(bills: Bill[]) {
  const live = bills.filter((b) => !b.voided);
  return {
    cash: live
      .filter((b) => b.method === "cash")
      .reduce((n, b) => n + b.total, 0),
    upi: live
      .filter((b) => b.method === "upi")
      .reduce((n, b) => n + b.total, 0),
    pieces: live.reduce(
      (n, b) => n + b.lines.reduce((m, l) => m + l.qty, 0),
      0,
    ),
    count: live.length,
  };
}
export const isAck = (
  o: Operation,
): o is Operation & { payload: { type: "acknowledge"; id: string } } =>
  kind(o) === "acknowledge";
// Session items with billed quantities including this device's unsent bills.
export function withLocalBills<
  S extends {
    id: string;
    bills?: Bill[];
    items: { product_id: string; billed_qty?: number }[];
  },
>(s: S, ops: Operation[]): S {
  const billed = billedByProduct(mergeBills(s.id, s.bills, ops));
  return {
    ...s,
    items: s.items.map((i) => ({
      ...i,
      billed_qty: billed.get(i.product_id) || 0,
    })),
  };
}
