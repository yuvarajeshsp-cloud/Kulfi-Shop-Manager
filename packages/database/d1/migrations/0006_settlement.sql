ALTER TABLE wastage ADD COLUMN voided INTEGER NOT NULL DEFAULT 0 CHECK(voided IN (0,1));
--> statement-breakpoint
DROP TRIGGER loss_limit_INSERT;
--> statement-breakpoint
DROP TRIGGER loss_limit_UPDATE;
--> statement-breakpoint
DROP TRIGGER returns_limit_INSERT;
--> statement-breakpoint
DROP TRIGGER returns_limit_UPDATE;
--> statement-breakpoint
DROP TRIGGER source_sale;
--> statement-breakpoint
DROP TRIGGER close_posting_mismatch;
--> statement-breakpoint
DROP VIEW v_daily_sales;
--> statement-breakpoint
DROP VIEW v_cash_reconciliation;
--> statement-breakpoint
DROP VIEW v_profit_loss;
--> statement-breakpoint
DROP VIEW v_staff_performance;

--> statement-breakpoint
CREATE TRIGGER returns_limit_INSERT BEFORE INSERT ON stock_returns WHEN EXISTS(SELECT 1 FROM stock_allocations a WHERE a.franchise_id=NEW.franchise_id AND a.id=NEW.allocation_id AND (NEW.reported_qty>a.issued_qty OR coalesce(NEW.usable_qty,0)+coalesce((SELECT sum(qty) FROM wastage WHERE voided=0 AND franchise_id=NEW.franchise_id AND allocation_id=a.id),0)>a.issued_qty)) BEGIN SELECT RAISE(ABORT,'returns_limit_INSERT'); END;

--> statement-breakpoint
CREATE TRIGGER loss_limit_INSERT BEFORE INSERT ON wastage WHEN NEW.voided=0 AND NEW.allocation_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM stock_allocations a WHERE a.franchise_id=NEW.franchise_id AND a.id=NEW.allocation_id AND a.lot_id IS NEW.lot_id AND a.unit_micro=NEW.unit_micro AND NEW.qty+coalesce((SELECT sum(qty) FROM wastage WHERE voided=0 AND franchise_id=NEW.franchise_id AND allocation_id=a.id AND id<>NEW.id AND voided=0),0)+coalesce((SELECT usable_qty FROM stock_returns WHERE franchise_id=NEW.franchise_id AND allocation_id=a.id),0)<=a.issued_qty) BEGIN SELECT RAISE(ABORT,'loss_limit_INSERT'); END;

--> statement-breakpoint
CREATE TRIGGER returns_limit_UPDATE BEFORE UPDATE ON stock_returns WHEN EXISTS(SELECT 1 FROM stock_allocations a WHERE a.franchise_id=NEW.franchise_id AND a.id=NEW.allocation_id AND (NEW.reported_qty>a.issued_qty OR coalesce(NEW.usable_qty,0)+coalesce((SELECT sum(qty) FROM wastage WHERE voided=0 AND franchise_id=NEW.franchise_id AND allocation_id=a.id),0)>a.issued_qty)) BEGIN SELECT RAISE(ABORT,'returns_limit_UPDATE'); END;

--> statement-breakpoint
CREATE TRIGGER loss_limit_UPDATE BEFORE UPDATE ON wastage WHEN NEW.voided=0 AND NEW.allocation_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM stock_allocations a WHERE a.franchise_id=NEW.franchise_id AND a.id=NEW.allocation_id AND a.lot_id IS NEW.lot_id AND a.unit_micro=NEW.unit_micro AND NEW.qty+coalesce((SELECT sum(qty) FROM wastage WHERE voided=0 AND franchise_id=NEW.franchise_id AND allocation_id=a.id AND id<>NEW.id AND voided=0),0)+coalesce((SELECT usable_qty FROM stock_returns WHERE franchise_id=NEW.franchise_id AND allocation_id=a.id),0)<=a.issued_qty) BEGIN SELECT RAISE(ABORT,'loss_limit_UPDATE'); END;

--> statement-breakpoint
CREATE TRIGGER source_sale BEFORE INSERT ON stock_ledger WHEN NEW.kind='sale' AND NEW.reversal_of IS NULL AND NOT EXISTS(SELECT 1 FROM stock_allocations a JOIN stock_returns r ON a.franchise_id=r.franchise_id AND a.id=r.allocation_id WHERE a.franchise_id=NEW.franchise_id AND a.product_id=NEW.product_id AND a.session_id IS NEW.session_id AND a.lot_id IS NEW.lot_id AND a.unit_micro=NEW.unit_micro AND a.id=NEW.source_id AND a.issued_qty-r.usable_qty-coalesce((SELECT sum(qty) FROM wastage WHERE voided=0 AND franchise_id=a.franchise_id AND allocation_id=a.id),0)=NEW.qty) BEGIN SELECT RAISE(ABORT,'source_sale'); END;

--> statement-breakpoint
CREATE TRIGGER close_posting_mismatch BEFORE UPDATE ON daily_sessions WHEN NEW.status='closed' AND (
 EXISTS(SELECT 1 FROM stock_allocations a JOIN stock_returns r ON r.franchise_id=a.franchise_id AND r.allocation_id=a.id
 WHERE a.franchise_id=NEW.franchise_id AND a.session_id=NEW.id AND r.usable_qty<>coalesce((SELECT -sum(staff_delta) FROM stock_ledger l WHERE l.franchise_id=a.franchise_id AND l.kind='return' AND l.source_id=r.id),0))
 OR EXISTS(SELECT 1 FROM wastage w WHERE w.voided=0 AND w.franchise_id=NEW.franchise_id AND w.session_id=NEW.id AND w.qty<>coalesce((SELECT -sum(staff_delta) FROM stock_ledger l WHERE l.franchise_id=w.franchise_id AND l.kind='loss' AND l.source_id=w.id),0))) BEGIN SELECT RAISE(ABORT,'close_posting_mismatch'); END;

--> statement-breakpoint
CREATE VIEW v_daily_sales AS
WITH losses AS (
 SELECT franchise_id,allocation_id,sum(qty) AS qty,sum(qty*unit_micro) AS loss_micro
 FROM wastage WHERE voided=0 AND allocation_id IS NOT NULL GROUP BY franchise_id,allocation_id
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
CREATE VIEW v_profit_loss AS
WITH flows AS (
 SELECT franchise_id,business_date,revenue_paise AS revenue,cogs_micro AS cost,non_sale_micro AS loss,0 AS salary,0 AS expense FROM v_daily_sales WHERE status='closed'
 UNION ALL SELECT franchise_id,business_date,0,0,qty*unit_micro,0,0 FROM wastage WHERE voided=0 AND session_id IS NULL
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
--> statement-breakpoint
ALTER TABLE expenses ADD COLUMN voided INTEGER NOT NULL DEFAULT 0 CHECK(voided IN (0,1));
--> statement-breakpoint
DROP TRIGGER expenses_guard;
--> statement-breakpoint
CREATE TRIGGER expenses_guard BEFORE UPDATE ON expenses WHEN NOT (
 OLD.source='sales_cash' AND OLD.voided=0 AND NEW.voided=1 AND NEW.version=OLD.version+1
 AND NEW.id=OLD.id AND NEW.franchise_id=OLD.franchise_id AND NEW.created_by=OLD.created_by
 AND NEW.created_at=OLD.created_at AND NEW.session_id IS OLD.session_id AND NEW.business_date=OLD.business_date
 AND NEW.category=OLD.category AND NEW.amount_paise=OLD.amount_paise AND NEW.method=OLD.method
 AND NEW.source=OLD.source AND NEW.notes IS OLD.notes AND NEW.operation_id=OLD.operation_id
) BEGIN SELECT RAISE(ABORT,'expenses_guard'); END;
--> statement-breakpoint
DROP VIEW v_cash_reconciliation;
--> statement-breakpoint
DROP VIEW v_profit_loss;
--> statement-breakpoint
CREATE VIEW v_cash_reconciliation AS
WITH sales AS (
 SELECT franchise_id,session_id,sum(revenue_paise) AS revenue FROM v_daily_sales GROUP BY franchise_id,session_id
), paid AS (
 SELECT franchise_id,session_id,sum(amount_paise) AS spent FROM expenses WHERE voided=0 AND source='sales_cash' GROUP BY franchise_id,session_id
)
SELECT c.franchise_id,c.session_id,s.revenue AS revenue_paise,c.reported_cash,c.reported_upi,c.handover,c.verified_upi,
 coalesce(e.spent,0) AS spent_paise,c.reported_cash-coalesce(e.spent,0) AS expected_handover,
 c.handover+coalesce(e.spent,0)-c.reported_cash AS cash_variance,c.verified_upi-c.reported_upi AS upi_variance,
 c.reported_cash+c.reported_upi-s.revenue AS reported_variance,
 c.handover+coalesce(e.spent,0)+c.verified_upi-s.revenue AS total_variance
 FROM cash_settlements c LEFT JOIN sales s USING(franchise_id,session_id)
 LEFT JOIN paid e ON e.franchise_id=c.franchise_id AND e.session_id=c.session_id;
--> statement-breakpoint
CREATE VIEW v_profit_loss AS
WITH flows AS (
 SELECT franchise_id,business_date,revenue_paise AS revenue,cogs_micro AS cost,non_sale_micro AS loss,0 AS salary,0 AS expense FROM v_daily_sales WHERE status='closed'
 UNION ALL SELECT franchise_id,business_date,0,0,qty*unit_micro,0,0 FROM wastage WHERE session_id IS NULL
 UNION ALL SELECT franchise_id,business_date,0,0,0,amount_paise,0 FROM salary_transactions WHERE kind='accrual'
 UNION ALL SELECT franchise_id,business_date,0,0,0,0,amount_paise FROM expenses WHERE voided=0
), totals AS (
 SELECT franchise_id,business_date,sum(revenue) AS revenue_paise,(sum(cost)+5000)/10000 AS cogs_paise,
 (sum(loss)+5000)/10000 AS non_sale_paise,sum(salary) AS salary_paise,sum(expense) AS expenses_paise
 FROM flows GROUP BY franchise_id,business_date
)
SELECT *,revenue_paise-cogs_paise AS gross_paise,
 revenue_paise-cogs_paise-non_sale_paise-salary_paise-expenses_paise AS net_paise FROM totals;

--> statement-breakpoint
CREATE TRIGGER void_wastage_guard BEFORE UPDATE ON wastage WHEN OLD.voided=1 OR (NEW.voided=1 AND EXISTS(
 SELECT 1 FROM stock_ledger l WHERE l.franchise_id=OLD.franchise_id AND l.source_id=OLD.id AND l.kind='loss' AND l.reversal_of IS NULL
 AND NOT EXISTS(SELECT 1 FROM stock_ledger r WHERE r.franchise_id=l.franchise_id AND r.reversal_of=l.id)
)) BEGIN SELECT RAISE(ABORT,'void_wastage_guard'); END;
--> statement-breakpoint
CREATE TRIGGER no_void_loss BEFORE INSERT ON stock_ledger WHEN NEW.kind='loss' AND NEW.reversal_of IS NULL
 AND EXISTS(SELECT 1 FROM wastage WHERE franchise_id=NEW.franchise_id AND id=NEW.source_id AND voided=1)
 BEGIN SELECT RAISE(ABORT,'void_loss'); END;
