export type SalesInput = {
  qty: number;
  selling_paise: number;
  reported_qty?: number | null;
};
export type VerifiedCounts = { usable: number; nonSale: number };
function count(n: unknown): n is number {
  return typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
}
export function saleLine(item: SalesInput, verified?: VerifiedCounts) {
  const { qty, selling_paise, reported_qty } = item;
  if (
    !count(qty) ||
    !count(selling_paise) ||
    !count(reported_qty) ||
    reported_qty > qty
  )
    throw new RangeError("returnError");
  if (
    verified &&
    (!count(verified.usable) ||
      !count(verified.nonSale) ||
      verified.usable > reported_qty ||
      verified.nonSale > qty - verified.usable)
  )
    throw new RangeError("returnError");
  const sold = verified
    ? qty - verified.usable - verified.nonSale
    : qty - reported_qty;
  return { sold, paise: (BigInt(sold) * BigInt(selling_paise)).toString() };
}
export function provisional(items: SalesInput[]) {
  const lines = items.map((i) => saleLine(i));
  return {
    lines,
    sold: lines.reduce((n, l) => n + l.sold, 0),
    paise: lines.reduce((n, l) => n + BigInt(l.paise), 0n).toString(),
  };
}
export function revenue(locale: string, paise: string) {
  const n = BigInt(paise);
  const whole = n % 100n === 0n;
  const formatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "INR",
    ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
  });
  return formatter
    .formatToParts(n / 100n)
    .map((p) =>
      p.type === "fraction"
        ? (n % 100n).toLocaleString(locale, { minimumIntegerDigits: 2 })
        : p.value,
    )
    .join("");
}
