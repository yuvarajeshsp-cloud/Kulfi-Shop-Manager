ALTER TABLE salary_transactions ADD COLUMN voided INTEGER NOT NULL DEFAULT 0 CHECK(voided IN (0,1));
--> statement-breakpoint
ALTER TABLE salary_transactions ADD COLUMN basis TEXT CHECK(basis IN ('daily','monthly'));
--> statement-breakpoint
ALTER TABLE salary_transactions ADD COLUMN rate_paise INTEGER CHECK(rate_paise IS NULL OR (typeof(rate_paise)='integer' AND rate_paise>=0));
--> statement-breakpoint
DROP TRIGGER salary_transactions_guard;
--> statement-breakpoint
CREATE TRIGGER salary_transactions_guard BEFORE UPDATE ON salary_transactions WHEN NOT (
 OLD.voided=0 AND NEW.voided=1 AND NEW.version=OLD.version+1 AND NEW.id=OLD.id AND NEW.franchise_id=OLD.franchise_id AND NEW.created_by=OLD.created_by AND NEW.created_at=OLD.created_at AND NEW.staff_id=OLD.staff_id AND NEW.business_date=OLD.business_date AND NEW.period_start=OLD.period_start AND NEW.period_end=OLD.period_end AND NEW.kind=OLD.kind AND NEW.amount_paise=OLD.amount_paise AND NEW.operation_id=OLD.operation_id AND NEW.basis IS OLD.basis AND NEW.rate_paise IS OLD.rate_paise
) BEGIN SELECT RAISE(ABORT,'salary_transactions_guard'); END;
--> statement-breakpoint
CREATE TRIGGER salary_period_overlap BEFORE INSERT ON salary_transactions WHEN NEW.kind='accrual' AND NEW.voided=0 AND EXISTS(
 SELECT 1 FROM salary_transactions s WHERE s.franchise_id=NEW.franchise_id AND s.staff_id=NEW.staff_id AND s.kind='accrual' AND s.voided=0 AND s.period_start<=NEW.period_end AND s.period_end>=NEW.period_start
) BEGIN SELECT RAISE(ABORT,'salary_period_overlap'); END;
--> statement-breakpoint
DROP TRIGGER expenses_guard;
--> statement-breakpoint
CREATE TRIGGER expenses_guard BEFORE UPDATE ON expenses WHEN NOT (
 (OLD.source='business' OR OLD.source='sales_cash') AND OLD.voided=0 AND NEW.voided=1 AND NEW.version=OLD.version+1
 AND NEW.id=OLD.id AND NEW.franchise_id=OLD.franchise_id AND NEW.created_by=OLD.created_by
 AND NEW.created_at=OLD.created_at AND NEW.session_id IS OLD.session_id AND NEW.business_date=OLD.business_date
 AND NEW.category=OLD.category AND NEW.amount_paise=OLD.amount_paise AND NEW.method=OLD.method
 AND NEW.source=OLD.source AND NEW.notes IS OLD.notes AND NEW.operation_id=OLD.operation_id
) BEGIN SELECT RAISE(ABORT,'expenses_guard'); END;
--> statement-breakpoint
CREATE UNIQUE INDEX salary_operation ON salary_transactions(franchise_id,operation_id);
--> statement-breakpoint
CREATE UNIQUE INDEX expense_business_operation ON expenses(franchise_id,operation_id) WHERE source='business';
--> statement-breakpoint
CREATE INDEX salary_staff_period ON salary_transactions(franchise_id,staff_id,period_start,period_end);
--> statement-breakpoint
CREATE INDEX expense_date ON expenses(franchise_id,business_date,source);
--> statement-breakpoint
DROP VIEW v_profit_loss;
--> statement-breakpoint
CREATE VIEW v_profit_loss AS
WITH flows AS (
 SELECT franchise_id,business_date,revenue_paise AS revenue,cogs_micro AS cost,non_sale_micro AS loss,0 AS salary,0 AS expense FROM v_daily_sales WHERE status='closed'
 UNION ALL SELECT franchise_id,business_date,0,0,qty*unit_micro,0,0 FROM wastage WHERE voided=0 AND session_id IS NULL
 UNION ALL SELECT franchise_id,business_date,0,0,0,amount_paise,0 FROM salary_transactions WHERE kind='accrual' AND voided=0
 UNION ALL SELECT franchise_id,business_date,0,0,0,0,amount_paise FROM expenses WHERE voided=0
), totals AS (
 SELECT franchise_id,business_date,sum(revenue) AS revenue_paise,(sum(cost)+5000)/10000 AS cogs_paise,
 (sum(loss)+5000)/10000 AS non_sale_paise,sum(salary) AS salary_paise,sum(expense) AS expenses_paise
 FROM flows GROUP BY franchise_id,business_date
)
SELECT *,revenue_paise-cogs_paise AS gross_paise,
 revenue_paise-cogs_paise-non_sale_paise-salary_paise-expenses_paise AS net_paise FROM totals;
--> statement-breakpoint
CREATE TRIGGER salary_payment_limit BEFORE INSERT ON salary_transactions WHEN NEW.kind='payment' AND NEW.voided=0 AND NEW.amount_paise>coalesce((
 SELECT sum(CASE WHEN kind='accrual' THEN amount_paise ELSE -amount_paise END) FROM salary_transactions WHERE franchise_id=NEW.franchise_id AND staff_id=NEW.staff_id AND voided=0
),0) BEGIN SELECT RAISE(ABORT,'salary_balance'); END;
--> statement-breakpoint
DROP INDEX ix_accrual;
--> statement-breakpoint
CREATE UNIQUE INDEX ix_accrual ON salary_transactions(franchise_id,staff_id,period_start,period_end) WHERE kind='accrual' AND voided=0;
