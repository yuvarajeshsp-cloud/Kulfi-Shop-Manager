CREATE VIEW v_stock_balance AS
SELECT p.franchise_id,p.id AS product_id,
 coalesce(sum(l.shop_delta),0) AS shop_qty,coalesce(sum(l.staff_delta),0) AS staff_qty,
 coalesce(sum(l.shop_delta+l.staff_delta),0) AS total_qty,
 coalesce(sum((l.shop_delta+l.staff_delta)*l.unit_micro),0) AS value_micro
 FROM products p LEFT JOIN stock_ledger l ON l.franchise_id=p.franchise_id AND l.product_id=p.id
 GROUP BY p.franchise_id,p.id;
--> statement-breakpoint
CREATE VIEW v_daily_sales AS
WITH losses AS (
 SELECT franchise_id,allocation_id,sum(qty) AS qty,sum(qty*unit_micro) AS loss_micro
 FROM wastage WHERE allocation_id IS NOT NULL GROUP BY franchise_id,allocation_id
), lines AS (
 SELECT a.franchise_id,a.session_id,s.staff_id,s.business_date,s.status,a.product_id,a.issued_qty,a.selling_paise,a.unit_micro,
 a.issued_qty-r.reported_qty AS provisional,coalesce(w.qty,0) AS loss_qty,coalesce(w.loss_micro,0) AS loss_micro,
 CASE WHEN s.status='closed' THEN a.issued_qty-r.usable_qty-coalesce(w.qty,0) END AS sold
 FROM stock_allocations a JOIN daily_sessions s ON s.franchise_id=a.franchise_id AND s.id=a.session_id
 LEFT JOIN stock_returns r ON r.franchise_id=a.franchise_id AND r.allocation_id=a.id
 LEFT JOIN losses w ON w.franchise_id=a.franchise_id AND w.allocation_id=a.id
)
SELECT franchise_id,session_id,staff_id,business_date,status,product_id,sum(issued_qty) AS issued_qty,
 CASE WHEN count(provisional)=count(*) THEN sum(provisional) END AS provisional_qty,
 sum(loss_qty) AS non_sale_qty,sum(loss_micro) AS non_sale_micro,sum(sold) AS final_qty,
 sum(sold*selling_paise) AS revenue_paise,sum(sold*unit_micro) AS cogs_micro
 FROM lines GROUP BY franchise_id,session_id,staff_id,business_date,status,product_id;
--> statement-breakpoint
CREATE VIEW v_cash_reconciliation AS
WITH sales AS (
 SELECT franchise_id,session_id,sum(revenue_paise) AS revenue FROM v_daily_sales GROUP BY franchise_id,session_id
), paid AS (
 SELECT franchise_id,session_id,sum(amount_paise) AS spent FROM expenses WHERE source='sales_cash' GROUP BY franchise_id,session_id
)
SELECT c.franchise_id,c.session_id,s.revenue AS revenue_paise,c.reported_cash,c.reported_upi,c.handover,c.verified_upi,
 coalesce(e.spent,0) AS spent_paise,c.reported_cash-coalesce(e.spent,0) AS expected_handover,
 c.handover+coalesce(e.spent,0)-c.reported_cash AS cash_variance,c.verified_upi-c.reported_upi AS upi_variance,
 c.reported_cash+c.reported_upi-s.revenue AS reported_variance,
 c.handover+coalesce(e.spent,0)+c.verified_upi-s.revenue AS total_variance
 FROM cash_settlements c LEFT JOIN sales s USING(franchise_id,session_id)
 LEFT JOIN paid e ON e.franchise_id=c.franchise_id AND e.session_id=c.session_id;
--> statement-breakpoint
CREATE VIEW v_restock AS
SELECT p.franchise_id,p.id AS product_id,b.shop_qty,b.staff_qty,p.min_stock,p.target_stock,
 CASE WHEN b.shop_qty<=p.min_stock THEN max(0,p.target_stock-b.shop_qty) ELSE 0 END AS recommended_qty
 FROM products p JOIN v_stock_balance b ON b.franchise_id=p.franchise_id AND b.product_id=p.id WHERE p.status='active';
--> statement-breakpoint
CREATE VIEW v_profit_loss AS
WITH flows AS (
 SELECT franchise_id,business_date,revenue_paise AS revenue,cogs_micro AS cost,non_sale_micro AS loss,0 AS salary,0 AS expense FROM v_daily_sales WHERE status='closed'
 UNION ALL SELECT franchise_id,business_date,0,0,qty*unit_micro,0,0 FROM wastage WHERE session_id IS NULL
 UNION ALL SELECT franchise_id,business_date,0,0,0,amount_paise,0 FROM salary_transactions WHERE kind='accrual'
 UNION ALL SELECT franchise_id,business_date,0,0,0,0,amount_paise FROM expenses
), totals AS (
 SELECT franchise_id,business_date,sum(revenue) AS revenue_paise,(sum(cost)+5000)/10000 AS cogs_paise,
 (sum(loss)+5000)/10000 AS non_sale_paise,sum(salary) AS salary_paise,sum(expense) AS expenses_paise
 FROM flows GROUP BY franchise_id,business_date
)
SELECT *,revenue_paise-cogs_paise AS gross_paise,
 revenue_paise-cogs_paise-non_sale_paise-salary_paise-expenses_paise AS net_paise FROM totals;
--> statement-breakpoint
CREATE VIEW v_staff_performance AS
SELECT franchise_id,staff_id,business_date,count(DISTINCT session_id) AS sessions,
 sum(final_qty) AS sold_qty,sum(revenue_paise) AS revenue_paise,sum(non_sale_qty) AS non_sale_qty,
 sum(cogs_micro) AS cogs_micro FROM v_daily_sales WHERE status='closed' GROUP BY franchise_id,staff_id,business_date;
