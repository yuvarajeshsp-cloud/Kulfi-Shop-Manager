// Dates are Indian business dates, represented as ISO calendar dates.
export function monthlyPeriod(month: string, joined: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw Error("financeError");
  const [y, m] = month.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const first = month + "-01",
    end = month + "-" + String(days).padStart(2, "0");
  const start = joined > first ? joined : first;
  if (start > end) throw Error("financeError");
  const eligible = days - Number(start.slice(-2)) + 1;
  return { start, end, days, eligible };
}
export function prorate(rate: number, eligible: number, days: number) {
  return Number(
    (BigInt(rate) * BigInt(eligible) + BigInt(Math.floor(days / 2))) /
      BigInt(days),
  );
}
export function balance(accrued: number, advances: number, payments: number) {
  return accrued - advances - payments;
}
export function businessToday(now = new Date()) {
  return (
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(now)
      .reduce<Record<string, string>>((a, p) => {
        a[p.type] = p.value;
        return a;
      }, {}).year +
    "-" +
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(now)
      .filter((p) => p.type === "month" || p.type === "day")
      .map((p) => p.value)
      .join("-")
  );
}
