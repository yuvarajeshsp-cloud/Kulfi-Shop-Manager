CREATE TABLE staff_incentives (
 franchise_id TEXT NOT NULL REFERENCES franchises(id),
 staff_id TEXT NOT NULL,
 created_by TEXT NOT NULL,
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
 enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
 period TEXT NOT NULL CHECK(period IN ('daily','monthly')),
 slabs TEXT NOT NULL CHECK(json_valid(slabs) AND json_type(slabs)='array'),
 PRIMARY KEY(franchise_id,staff_id),
 FOREIGN KEY(franchise_id,staff_id) REFERENCES staff_profiles(franchise_id,id),
 FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id)
) STRICT;
--> statement-breakpoint
CREATE TRIGGER staff_incentives_staff_only BEFORE INSERT ON staff_incentives WHEN NOT EXISTS(SELECT 1 FROM staff_profiles p JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id WHERE p.franchise_id=NEW.franchise_id AND p.id=NEW.staff_id AND u.role='staff') BEGIN SELECT RAISE(ABORT,'staff_incentives_staff_only'); END;
--> statement-breakpoint
CREATE TABLE incentive_awards (
 id TEXT NOT NULL PRIMARY KEY CHECK(length(id)=36 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*'),
 franchise_id TEXT NOT NULL REFERENCES franchises(id),
 created_by TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 staff_id TEXT NOT NULL,
 period TEXT NOT NULL CHECK(period IN ('daily','monthly')),
 period_start TEXT NOT NULL CHECK(date(period_start,'+0 days') IS period_start),
 period_end TEXT NOT NULL CHECK(date(period_end,'+0 days') IS period_end),
 pieces INTEGER NOT NULL CHECK(typeof(pieces)='integer' AND pieces>=0),
 slab_min INTEGER NOT NULL CHECK(typeof(slab_min)='integer' AND slab_min>=1),
 amount_paise INTEGER NOT NULL CHECK(typeof(amount_paise)='integer' AND amount_paise>=1),
 session_id TEXT,
 voided INTEGER NOT NULL DEFAULT 0 CHECK(voided IN (0,1)),
 voided_at TEXT,
 UNIQUE(franchise_id,id),
 FOREIGN KEY(franchise_id,staff_id) REFERENCES staff_profiles(franchise_id,id),
 FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
 FOREIGN KEY(franchise_id,session_id) REFERENCES daily_sessions(franchise_id,id),
 CHECK(period_end>=period_start),
 CHECK(pieces>=slab_min),
 CHECK(voided=0 OR voided_at IS NOT NULL)
) STRICT;
--> statement-breakpoint
CREATE UNIQUE INDEX ix_incentive_period ON incentive_awards(franchise_id,staff_id,period,period_start) WHERE voided=0;
--> statement-breakpoint
CREATE TRIGGER incentive_awards_staff_only BEFORE INSERT ON incentive_awards WHEN NOT EXISTS(SELECT 1 FROM staff_profiles p JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id WHERE p.franchise_id=NEW.franchise_id AND p.id=NEW.staff_id AND u.role='staff') BEGIN SELECT RAISE(ABORT,'incentive_awards_staff_only'); END;
--> statement-breakpoint
CREATE TRIGGER incentive_awards_retain BEFORE DELETE ON incentive_awards BEGIN SELECT RAISE(ABORT,'incentive_awards_retain'); END;
--> statement-breakpoint
CREATE TRIGGER incentive_awards_guard BEFORE UPDATE ON incentive_awards WHEN NOT (OLD.voided=0 AND NEW.voided=1 AND NEW.voided_at IS NOT NULL AND NEW.id=OLD.id AND NEW.franchise_id=OLD.franchise_id AND NEW.staff_id=OLD.staff_id AND NEW.period=OLD.period AND NEW.period_start=OLD.period_start AND NEW.period_end=OLD.period_end AND NEW.pieces=OLD.pieces AND NEW.slab_min=OLD.slab_min AND NEW.amount_paise=OLD.amount_paise AND NEW.session_id IS OLD.session_id AND NEW.created_at=OLD.created_at AND NEW.created_by=OLD.created_by) BEGIN SELECT RAISE(ABORT,'incentive_awards_guard'); END;
--> statement-breakpoint
CREATE INDEX ix_incentive_staff ON incentive_awards(franchise_id,staff_id,period_end);
--> statement-breakpoint
DROP TRIGGER salary_payment_limit;
--> statement-breakpoint
CREATE TRIGGER salary_payment_limit BEFORE INSERT ON salary_transactions WHEN NEW.kind='payment' AND NEW.voided=0 AND NEW.amount_paise>coalesce((
 SELECT sum(CASE WHEN kind='accrual' THEN amount_paise ELSE -amount_paise END) FROM salary_transactions WHERE franchise_id=NEW.franchise_id AND staff_id=NEW.staff_id AND voided=0
),0)+coalesce((
 SELECT sum(amount_paise) FROM incentive_awards WHERE franchise_id=NEW.franchise_id AND staff_id=NEW.staff_id AND voided=0
),0) BEGIN SELECT RAISE(ABORT,'salary_balance'); END;
--> statement-breakpoint
DROP VIEW v_profit_loss;
--> statement-breakpoint
CREATE VIEW v_profit_loss AS
WITH flows AS (
 SELECT franchise_id,business_date,revenue_paise AS revenue,cogs_micro AS cost,non_sale_micro AS loss,0 AS salary,0 AS expense FROM v_daily_sales WHERE status='closed'
 UNION ALL SELECT franchise_id,business_date,0,0,qty*unit_micro,0,0 FROM wastage WHERE voided=0 AND session_id IS NULL
 UNION ALL SELECT franchise_id,business_date,0,0,0,amount_paise,0 FROM salary_transactions WHERE kind='accrual' AND voided=0
 UNION ALL SELECT franchise_id,period_end,0,0,0,amount_paise,0 FROM incentive_awards WHERE voided=0
 UNION ALL SELECT franchise_id,business_date,0,0,0,0,amount_paise FROM expenses WHERE voided=0
), totals AS (
 SELECT franchise_id,business_date,sum(revenue) AS revenue_paise,(sum(cost)+5000)/10000 AS cogs_paise,
 (sum(loss)+5000)/10000 AS non_sale_paise,sum(salary) AS salary_paise,sum(expense) AS expenses_paise
 FROM flows GROUP BY franchise_id,business_date
)
SELECT *,revenue_paise-cogs_paise AS gross_paise,
 revenue_paise-cogs_paise-non_sale_paise-salary_paise-expenses_paise AS net_paise FROM totals;
