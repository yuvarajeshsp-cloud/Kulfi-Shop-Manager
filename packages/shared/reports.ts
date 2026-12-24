export const reportTypes = [
  "dailySales",
  "productSales",
  "staffSales",
  "purchases",
  "inventory",
  "movements",
  "wastage",
  "reconciliation",
  "salary",
  "expenses",
  "profit",
  "dailySummary",
] as const;
export type ReportType = (typeof reportTypes)[number];
export type Column = {
  key: string;
  label: string;
  format: "date" | "money" | "qty" | "text" | "product" | "enum";
  sum?: boolean;
};
const c = (
  key: string,
  label: string,
  format: Column["format"],
  sum = false,
): Column => ({ key, label, format, sum });
const day = c("day", "rep_day", "date"),
  product = c("name", "products", "product"),
  sku = c("sku", "rep_sku", "text");
const qty = c("qty", "rep_sold", "qty", true),
  revenue = c("revenue", "rep_revenue", "money", true),
  cost = c("cost", "rep_cost", "money", true),
  gross = c("gross", "rep_gross", "money", true);
const profit = [
  revenue,
  cost,
  gross,
  c("loss", "rep_loss", "money", true),
  c("salary", "salary", "money", true),
  c("expense", "expenses", "money", true),
  c("net", "rep_net", "money", true),
];
export const reportColumns: Record<ReportType, Column[]> = {
  dailySales: [day, qty, revenue, cost, gross],
  productSales: [product, sku, qty, revenue, cost, gross],
  staffSales: [
    c("name", "staff", "text"),
    c("sessions", "rep_sessions", "qty", true),
    qty,
    revenue,
    cost,
    gross,
  ],
  purchases: [
    day,
    c("number", "rep_purchaseNo", "text"),
    c("supplier", "rep_supplier", "text"),
    c("invoice", "rep_invoice", "text"),
    c("reference", "rep_reference", "text"),
    c("amount", "rep_amount", "money", true),
  ],
  inventory: [
    product,
    sku,
    c("shop", "rest_shop", "qty", true),
    c("staff", "rest_staff", "qty", true),
    c("expired", "rep_expired", "qty", true),
    c("value", "rep_value", "money", true),
  ],
  movements: [
    day,
    product,
    sku,
    c("kind", "rep_type", "enum"),
    c("shop", "rest_shop", "qty", true),
    c("staff", "rest_staff", "qty", true),
  ],
  wastage: [
    day,
    product,
    sku,
    c("reason", "rep_reason", "enum"),
    c("qty", "rest_quantity", "qty", true),
    c("cost", "rep_cost", "money", true),
  ],
  reconciliation: [
    day,
    c("name", "staff", "text"),
    revenue,
    c("cash", "cashHandover", "money", true),
    c("upi", "verifiedUpi", "money", true),
    c("spent", "approvedExpense", "money", true),
    c("cash_variance", "cashVariance", "money", true),
    c("upi_variance", "upiVariance", "money", true),
    c("variance", "totalVariance", "money", true),
  ],
  salary: [
    day,
    c("name", "staff", "text"),
    c("kind", "rep_type", "enum"),
    c("amount", "rep_amount", "money"),
  ],
  expenses: [
    day,
    c("category", "fin_category", "text"),
    c("method", "fin_method", "enum"),
    c("amount", "rep_amount", "money", true),
  ],
  profit: [day, ...profit],
  dailySummary: [day, c("sessions", "rep_sessions", "qty", true), ...profit],
};
export const chartFields: Partial<Record<ReportType, string>> = {
  dailySales: "revenue",
  productSales: "gross",
  staffSales: "revenue",
  wastage: "qty",
  profit: "net",
};
// Date choices, in the order they are offered.
export const periods = [
  "today",
  "yesterday",
  "week",
  "lastWeek",
  "month",
  "lastMonth",
  "last3Months",
  "last6Months",
  "year",
  "custom",
] as const;
// Weeks run Monday to Sunday. "Last 3/6 months" end today and start the day
// after the same date 3 or 6 months ago.
export function reportRange(preset: string, today: string): [string, string] {
  const d = new Date(today + "T00:00:00Z");
  const iso = (v: Date) => v.toISOString().slice(0, 10);
  if (preset === "yesterday") {
    d.setUTCDate(d.getUTCDate() - 1);
    return [iso(d), iso(d)];
  }
  if (preset === "week") {
    const n = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - n);
    return [iso(d), today];
  }
  if (preset === "lastWeek") {
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) - 1);
    const end = iso(d);
    d.setUTCDate(d.getUTCDate() - 6);
    return [iso(d), end];
  }
  if (preset === "month") return [today.slice(0, 7) + "-01", today];
  if (preset === "lastMonth") {
    d.setUTCDate(0);
    return [iso(d).slice(0, 7) + "-01", iso(d)];
  }
  if (preset === "last3Months" || preset === "last6Months") {
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - (preset === "last3Months" ? 3 : 6));
    const last = new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
    ).getUTCDate();
    d.setUTCDate(Math.min(day, last) + 1);
    return [iso(d), today];
  }
  if (preset === "year") return [today.slice(0, 4) + "-01-01", today];
  return [today, today];
}
