import { z } from "zod";
import {
  reportTypes,
  reportColumns,
  chartFields,
} from "../../packages/shared/reports.ts";
import { businessToday } from "../../packages/shared/finance.ts";
import { dateBefore } from "../../packages/shared/restock.ts";
export const reportSchemas = {
  dashboardData: z.object({}),
  dashboardAnalytics: z.object({ from: z.iso.date(), to: z.iso.date() }),
  reportData: z.object({
    type: z.enum(reportTypes),
    from: z.iso.date(),
    to: z.iso.date(),
    offset: z.int().min(0).max(1000000).default(0),
  }),
};
const specs = {
  dailySales: `SELECT business_date day,sum(final_qty) qty,sum(revenue_paise) revenue,(sum(cogs_micro)+5000)/10000 cost,sum(revenue_paise)-(sum(cogs_micro)+5000)/10000 gross
 FROM v_daily_sales WHERE franchise_id=? AND business_date BETWEEN ? AND ? AND status='closed' GROUP BY business_date`,
  productSales: `SELECT p.id product_id,p.name,p.sku,p.regional_names,sum(s.final_qty) qty,sum(s.revenue_paise) revenue,(sum(s.cogs_micro)+5000)/10000 cost,sum(s.revenue_paise)-(sum(s.cogs_micro)+5000)/10000 gross
 FROM v_daily_sales s JOIN products p ON p.franchise_id=s.franchise_id AND p.id=s.product_id
 WHERE s.franchise_id=? AND s.business_date BETWEEN ? AND ? AND s.status='closed' GROUP BY p.id`,
  staffSales: `SELECT u.id user_id,u.role,u.name,sum(s.sessions) sessions,sum(s.sold_qty) qty,sum(s.revenue_paise) revenue,(sum(s.cogs_micro)+5000)/10000 cost,sum(s.revenue_paise)-(sum(s.cogs_micro)+5000)/10000 gross
 FROM v_staff_performance s JOIN staff_profiles p ON p.franchise_id=s.franchise_id AND p.id=s.staff_id JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id
 WHERE s.franchise_id=? AND s.business_date BETWEEN ? AND ? GROUP BY p.id`,
  purchases: `SELECT purchase_date day,printf('Invoice-%03d',purchase_no) number,coalesce(supplier,'') supplier,coalesce(invoice,'') invoice,coalesce(reference,'') reference,total_paise amount,id FROM purchases WHERE franchise_id=? AND purchase_date BETWEEN ? AND ? AND status='confirmed'`,
  inventory: `SELECT p.id product_id,p.name,p.sku,p.regional_names,
 coalesce(sum(CASE WHEN i.expiry_date IS NULL OR i.expiry_date>=? THEN l.shop_delta ELSE 0 END),0) shop,
 coalesce(sum(CASE WHEN i.expiry_date IS NULL OR i.expiry_date>=? THEN l.staff_delta ELSE 0 END),0) staff,
 coalesce(sum(CASE WHEN i.expiry_date<? THEN l.shop_delta+l.staff_delta ELSE 0 END),0) expired,
 (coalesce(sum((l.shop_delta+l.staff_delta)*l.unit_micro),0)+5000)/10000 value
 FROM products p LEFT JOIN stock_ledger l ON l.franchise_id=p.franchise_id AND l.product_id=p.id LEFT JOIN inventory_lots i ON i.franchise_id=l.franchise_id AND i.id=l.lot_id
 WHERE p.franchise_id=? GROUP BY p.id`,
  movements: `SELECT l.business_date day,p.id product_id,p.name,p.sku,p.regional_names,
 CASE WHEN l.reversal_of IS NOT NULL THEN 'reversal' ELSE l.kind END kind,l.shop_delta shop,l.staff_delta staff,l.id,l.session_id,
 CASE WHEN l.kind='receipt' THEN (SELECT a.purchase_id FROM purchase_items a WHERE a.franchise_id=l.franchise_id AND a.id=l.source_id) END purchase_id,
 CASE WHEN l.kind='loss' AND l.session_id IS NULL THEN l.source_id END loss_id
 FROM stock_ledger l JOIN products p ON p.franchise_id=l.franchise_id AND p.id=l.product_id
 WHERE l.franchise_id=? AND l.business_date BETWEEN ? AND ?`,
  wastage: `SELECT w.business_date day,p.id product_id,p.name,p.sku,p.regional_names,w.reason,w.qty,(w.qty*w.unit_micro+5000)/10000 cost,w.id,w.session_id
 FROM wastage w JOIN products p ON p.franchise_id=w.franchise_id AND p.id=w.product_id
 WHERE w.franchise_id=? AND w.business_date BETWEEN ? AND ? AND w.voided=0`,
  reconciliation: `SELECT s.business_date day,u.id user_id,u.role,u.name,r.revenue_paise revenue,r.handover cash,r.verified_upi upi,r.spent_paise spent,r.cash_variance,r.upi_variance,r.total_variance variance,s.id
 FROM v_cash_reconciliation r JOIN daily_sessions s ON s.franchise_id=r.franchise_id AND s.id=r.session_id
 JOIN staff_profiles p ON p.franchise_id=s.franchise_id AND p.id=s.staff_id JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id
 WHERE r.franchise_id=? AND s.business_date BETWEEN ? AND ? AND s.status='closed'`,
  salary: `WITH r AS (SELECT ? f,? a,? b) SELECT s.business_date day,u.id user_id,u.role,u.name,s.kind,s.amount_paise amount,s.id,NULL session_id FROM r,salary_transactions s
 JOIN staff_profiles p ON p.franchise_id=s.franchise_id AND p.id=s.staff_id JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id
 WHERE s.franchise_id=r.f AND s.business_date BETWEEN r.a AND r.b AND s.voided=0
 UNION ALL SELECT i.period_end,u.id,u.role,u.name,'incentive',i.amount_paise,i.id,i.session_id FROM r,incentive_awards i
 JOIN staff_profiles p ON p.franchise_id=i.franchise_id AND p.id=i.staff_id JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id
 WHERE i.franchise_id=r.f AND i.period_end BETWEEN r.a AND r.b AND i.voided=0`,
  expenses: `SELECT business_date day,category,method,amount_paise amount,id,session_id FROM expenses WHERE franchise_id=? AND business_date BETWEEN ? AND ? AND voided=0`,
  profit: `SELECT business_date day,revenue_paise revenue,cogs_paise cost,gross_paise gross,non_sale_paise loss,salary_paise salary,expenses_paise expense,net_paise net
 FROM v_profit_loss WHERE franchise_id=? AND business_date BETWEEN ? AND ?`,
  dailySummary: `SELECT p.business_date day,coalesce(s.sessions,0) sessions,p.revenue_paise revenue,p.cogs_paise cost,p.gross_paise gross,p.non_sale_paise loss,p.salary_paise salary,p.expenses_paise expense,p.net_paise net
 FROM v_profit_loss p LEFT JOIN (SELECT franchise_id,business_date,count(*) sessions FROM daily_sessions WHERE status='closed' GROUP BY franchise_id,business_date) s USING(franchise_id,business_date)
 WHERE p.franchise_id=? AND p.business_date BETWEEN ? AND ?`,
};
const orders = {
  dailySales: "day DESC",
  productSales: "name COLLATE NOCASE,sku",
  staffSales: "name COLLATE NOCASE",
  purchases: "day DESC,id",
  inventory: "name COLLATE NOCASE,sku",
  movements: "day DESC,id",
  wastage: "day DESC,id",
  reconciliation: "day DESC,id",
  salary: "day DESC,id",
  expenses: "day DESC,id",
  profit: "day DESC",
  dailySummary: "day DESC",
};
export async function reportRequest({ path, b, f, q, db, answer, fail }) {
  const today = businessToday();
  const get = async (sql, ...args) => (await q(sql, ...args).all()).results;
  if (path === "dashboardAnalytics") {
    if (
      b.from > b.to ||
      b.to > today ||
      Date.parse(b.to) - Date.parse(b.from) > 365 * 86400000
    )
      return fail("dash_rangeError", 400);
    const range = [f, b.from, b.to];
    const products = `SELECT p.id,p.name,p.regional_names,p.colour,p.shape,coalesce(sum(s.final_qty),0) qty,
      coalesce(sum(s.revenue_paise),0) revenue
      FROM products p LEFT JOIN v_daily_sales s ON s.franchise_id=p.franchise_id AND s.product_id=p.id
      AND s.status='closed' AND s.business_date BETWEEN ? AND ?
      WHERE p.franchise_id=? AND (p.status='active' OR s.product_id IS NOT NULL) GROUP BY p.id`;
    const results = await db.batch([
      q(
        `SELECT business_date day,revenue_paise revenue,cogs_paise cost,gross_paise gross,
        non_sale_paise loss,salary_paise salary,expenses_paise expense,net_paise net
        FROM v_profit_loss WHERE franchise_id=? AND business_date BETWEEN ? AND ? ORDER BY business_date`,
        ...range,
      ),
      q(
        `SELECT * FROM (${products}) ORDER BY revenue DESC,id LIMIT 7`,
        b.from,
        b.to,
        f,
      ),
      q(
        `SELECT * FROM (${products}) ORDER BY qty DESC,id LIMIT 5`,
        b.from,
        b.to,
        f,
      ),
      q(
        `SELECT * FROM (${products}) ORDER BY qty ASC,id LIMIT 5`,
        b.from,
        b.to,
        f,
      ),
      q(
        `SELECT u.id,u.role,u.name,sum(s.revenue_paise) value FROM v_staff_performance s
        JOIN staff_profiles p ON p.franchise_id=s.franchise_id AND p.id=s.staff_id
        JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id
        WHERE s.franchise_id=? AND s.business_date BETWEEN ? AND ? GROUP BY p.id ORDER BY value DESC,p.id LIMIT 7`,
        ...range,
      ),
      q(
        `SELECT coalesce(sum(c.handover),0) + coalesce((
          SELECT sum(e.amount_paise) FROM expenses e JOIN daily_sessions d
          ON d.franchise_id=e.franchise_id AND d.id=e.session_id
          WHERE e.franchise_id=? AND d.business_date BETWEEN ? AND ? AND d.status='closed'
          AND e.source='sales_cash' AND e.voided=0),0) cash,
          coalesce(sum(c.verified_upi),0) upi
        FROM cash_settlements c JOIN daily_sessions s ON s.franchise_id=c.franchise_id AND s.id=c.session_id
        WHERE c.franchise_id=? AND s.business_date BETWEEN ? AND ? AND s.status='closed'`,
        ...range,
        ...range,
      ),
      q(
        `SELECT reason label,sum(qty) value FROM wastage WHERE franchise_id=? AND business_date BETWEEN ? AND ?
        AND voided=0 GROUP BY reason ORDER BY value DESC`,
        ...range,
      ),
      q(
        `SELECT category label,sum(amount_paise) value FROM expenses WHERE franchise_id=? AND business_date BETWEEN ? AND ?
        AND voided=0 GROUP BY category ORDER BY value DESC,category LIMIT 7`,
        ...range,
      ),
      q(
        `SELECT coalesce(sum(CASE WHEN i.expiry_date IS NULL OR i.expiry_date>=? THEN l.shop_delta ELSE 0 END),0) shop,
        coalesce(sum(CASE WHEN i.expiry_date IS NULL OR i.expiry_date>=? THEN l.staff_delta ELSE 0 END),0) staff,
        coalesce(sum(CASE WHEN i.expiry_date<? THEN l.shop_delta+l.staff_delta ELSE 0 END),0) expired
        FROM stock_ledger l LEFT JOIN inventory_lots i ON i.franchise_id=l.franchise_id AND i.id=l.lot_id
        WHERE l.franchise_id=?`,
        today,
        today,
        today,
        f,
      ),
      q(
        `SELECT count(*) n FROM daily_sessions WHERE franchise_id=? AND status<>'closed'`,
        f,
      ),
      q(
        `SELECT business_date day,sum(qty) qty FROM wastage WHERE franchise_id=? AND business_date BETWEEN ? AND ?
        AND voided=0 GROUP BY business_date ORDER BY business_date`,
        ...range,
      ),
      q(
        `SELECT count(*) n FROM (SELECT p.id,p.min_stock,
        coalesce(sum(CASE WHEN i.expiry_date IS NULL OR i.expiry_date>=? THEN l.shop_delta ELSE 0 END),0) shop
        FROM products p LEFT JOIN stock_ledger l ON l.franchise_id=p.franchise_id AND l.product_id=p.id
        LEFT JOIN inventory_lots i ON i.franchise_id=l.franchise_id AND i.id=l.lot_id
        WHERE p.franchise_id=? AND p.status='active' GROUP BY p.id) WHERE shop>0 AND shop<=min_stock`,
        today,
        f,
      ),
      q(
        `SELECT DISTINCT business_date day FROM daily_sessions WHERE franchise_id=? AND business_date BETWEEN ? AND ? AND status<>'closed'`,
        ...range,
      ),
      // The same number of days just before, for the up/down arrows.
      q(
        `SELECT coalesce(sum(revenue_paise),0) revenue,coalesce(sum(gross_paise),0) gross,
        coalesce(sum(net_paise),0) net,count(*) days
        FROM v_profit_loss WHERE franchise_id=? AND business_date BETWEEN ? AND ?`,
        f,
        ...previousRange(b.from, b.to),
      ),
    ]);
    const [
      daily,
      top,
      fast,
      slow,
      staff,
      collection,
      waste,
      expenses,
      stock,
      pending,
      wasteDaily,
      low,
      openDays,
      previous,
    ] = results.map((r) => r.results);
    const productRows = (rows) =>
      rows.map((r) => ({
        ...r,
        regional_names: JSON.parse(r.regional_names || "{}"),
      }));
    const totals = daily.reduce(
      (a, r) => {
        for (const k of Object.keys(a)) a[k] += r[k];
        return a;
      },
      { revenue: 0, cost: 0, gross: 0, loss: 0, salary: 0, expense: 0, net: 0 },
    );
    return answer({
      today,
      daily,
      totals,
      products: productRows(top),
      fast: productRows(fast),
      slow: productRows(slow),
      staff,
      collection: collection[0],
      waste,
      wasteDaily,
      expenses,
      stock: stock[0],
      pending: pending[0].n,
      low: low[0].n,
      openDays: openDays.map((r) => r.day),
      previous: previous[0].days ? previous[0] : null,
    });
  }
  if (path === "dashboardData") {
    const [p, pending, stock, trend] = await db.batch([
      q(
        "SELECT * FROM v_profit_loss WHERE franchise_id=? AND business_date=?",
        f,
        today,
      ),
      q(
        "SELECT count(*) n FROM daily_sessions WHERE franchise_id=? AND status<>'closed'",
        f,
      ),
      q(
        `SELECT p.id,p.min_stock,coalesce(sum(CASE WHEN i.expiry_date IS NULL OR i.expiry_date>=? THEN l.shop_delta ELSE 0 END),0) shop
    FROM products p LEFT JOIN stock_ledger l ON l.franchise_id=p.franchise_id AND l.product_id=p.id
    LEFT JOIN inventory_lots i ON i.franchise_id=l.franchise_id AND i.id=l.lot_id WHERE p.franchise_id=? AND p.status='active' GROUP BY p.id`,
        today,
        f,
      ),
      q(
        `SELECT business_date day,sum(revenue_paise) revenue FROM v_daily_sales WHERE franchise_id=? AND status='closed' AND business_date BETWEEN ? AND ? GROUP BY business_date ORDER BY business_date`,
        f,
        dateBefore(today, 6),
        today,
      ),
    ]);
    const s = stock.results;
    return answer({
      today,
      profit: p.results[0] || {
        revenue_paise: 0,
        gross_paise: 0,
        net_paise: 0,
      },
      pending: pending.results[0].n,
      low: s.filter((r) => r.shop > 0 && r.shop <= r.min_stock).length,
      out: s.filter((r) => r.shop === 0).length,
      trend: trend.results,
    });
  }
  if (
    b.from > b.to ||
    b.to > today ||
    Date.parse(b.to) - Date.parse(b.from) > 3660 * 86400000
  )
    return fail("rep_rangeError", 400);
  const type = b.type,
    sql = specs[type],
    args = type === "inventory" ? [today, today, today, f] : [f, b.from, b.to];
  const sums = reportColumns[type].filter((c) => c.sum);
  const chart = chartFields[type];
  const statements = [
    q(
      `SELECT * FROM (${sql}) ORDER BY ${orders[type]} LIMIT 101 OFFSET ?`,
      ...args,
      b.offset,
    ),
    q(
      `SELECT count(*) count ${sums.map((c) => ",coalesce(sum(" + c.key + "),0) " + c.key).join("")} FROM (${sql})`,
      ...args,
    ),
    q(
      "SELECT count(*) n FROM daily_sessions WHERE franchise_id=? AND business_date BETWEEN ? AND ? AND status<>'closed'",
      f,
      b.from,
      b.to,
    ),
  ];
  if (chart) {
    const label =
      type === "productSales" || type === "staffSales"
        ? "name"
        : type === "wastage"
          ? "reason"
          : "day";
    const order = label === "day" ? "day DESC" : chart + " DESC";
    const chartSql =
      type === "wastage"
        ? `SELECT reason label,sum(qty) value FROM (${sql}) GROUP BY reason ORDER BY value DESC LIMIT 12`
        : `SELECT ${label} label,${chart} value FROM (${sql}) ORDER BY ${order} LIMIT 30`;
    statements.push(q(chartSql, ...args));
  }
  if (type === "productSales")
    statements.push(
      q(
        `SELECT name label,qty value FROM (${sql}) ORDER BY qty DESC LIMIT 10`,
        ...args,
      ),
    );
  if (type === "salary")
    statements.push(
      q(`SELECT kind,sum(amount) amount FROM (${sql}) GROUP BY kind`, ...args),
    );
  const results = await db.batch(statements);
  const [rows, total, pending] = results,
    series = chart ? results[3] : undefined,
    fast = type === "productSales" ? results[4] : undefined;
  return answer({
    rows: rows.results.slice(0, 100).map((r) => ({
      ...r,
      ...(r.regional_names
        ? { regional_names: JSON.parse(r.regional_names) }
        : {}),
    })),
    more: rows.results.length > 100,
    totals: total.results[0],
    pending: pending.results[0].n,
    series: series?.results || [],
    fast: fast?.results || [],
    breakdown: type === "salary" ? results[3].results : [],
    today,
  });
}
// The period of equal length that ends the day before `from`.
export function previousRange(from, to) {
  const day = 86400000,
    start = Date.parse(from + "T00:00:00Z"),
    span = Date.parse(to + "T00:00:00Z") - start;
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  return [iso(start - day - span), iso(start - day)];
}
