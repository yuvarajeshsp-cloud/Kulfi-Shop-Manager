export type HistoryWindow = 7 | 30;

export function restockMetrics(
  available: number,
  minimum: number,
  target: number,
  safety: number,
  coverage: number,
  sales: number,
  observed: number,
  window: HistoryWindow,
) {
  const basic = available <= minimum ? Math.max(0, target - available) : 0;
  const sufficient = observed >= window;
  const average = observed ? sales / observed : null;
  // Round required units up before subtracting stock.
  const demand = sufficient
    ? Math.max(
        0,
        Number(
          (BigInt(sales) * BigInt(coverage) + BigInt(observed - 1)) /
            BigInt(observed),
        ) +
          safety -
          available,
      )
    : null;
  return {
    basic,
    demand,
    average,
    daysLeft:
      sufficient && average && average > 0
        ? (available * observed) / sales
        : null,
    sufficient,
    recommended: demand ?? basic,
  };
}

export function dateBefore(today: string, days: number) {
  return new Date(Date.parse(today + "T00:00:00Z") - days * 86400000)
    .toISOString()
    .slice(0, 10);
}
