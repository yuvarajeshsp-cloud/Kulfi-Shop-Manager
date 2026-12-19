CREATE TABLE sales_bills (
 id TEXT NOT NULL PRIMARY KEY CHECK(length(id)=36 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*'),
 franchise_id TEXT NOT NULL REFERENCES franchises(id),
 created_by TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 session_id TEXT NOT NULL,
 method TEXT NOT NULL CHECK(method IN ('cash','upi')),
 total_paise INTEGER NOT NULL CHECK(typeof(total_paise)='integer' AND total_paise>=0),
 billed_at TEXT NOT NULL CHECK(datetime(billed_at) IS NOT NULL),
 voided INTEGER NOT NULL DEFAULT 0 CHECK(voided IN (0,1)),
 void_reason TEXT CHECK(void_reason IS NULL OR length(trim(void_reason))>0),
 voided_by TEXT,
 UNIQUE(franchise_id,id),
 FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
 FOREIGN KEY(franchise_id,voided_by) REFERENCES users(franchise_id,id),
 FOREIGN KEY(franchise_id,session_id) REFERENCES daily_sessions(franchise_id,id),
 CHECK(voided=0 OR (void_reason IS NOT NULL AND voided_by IS NOT NULL))
) STRICT;
--> statement-breakpoint
CREATE TABLE sales_bill_lines (
 franchise_id TEXT NOT NULL,
 bill_id TEXT NOT NULL,
 product_id TEXT NOT NULL,
 qty INTEGER NOT NULL CHECK(typeof(qty)='integer' AND qty BETWEEN 1 AND 100000),
 unit_paise INTEGER NOT NULL CHECK(typeof(unit_paise)='integer' AND unit_paise>=0),
 PRIMARY KEY(bill_id,product_id),
 FOREIGN KEY(franchise_id,bill_id) REFERENCES sales_bills(franchise_id,id),
 FOREIGN KEY(franchise_id,product_id) REFERENCES products(franchise_id,id)
) STRICT;
--> statement-breakpoint
CREATE INDEX ix_sales_bills_session ON sales_bills(franchise_id,session_id);
--> statement-breakpoint
CREATE TRIGGER sales_bills_open_day BEFORE INSERT ON sales_bills WHEN NOT EXISTS(SELECT 1 FROM daily_sessions WHERE franchise_id=NEW.franchise_id AND id=NEW.session_id AND status IN ('allocated','confirmed')) BEGIN SELECT RAISE(ABORT,'sales_bills_open_day'); END;
--> statement-breakpoint
CREATE TRIGGER sales_bills_guard BEFORE UPDATE ON sales_bills WHEN NEW.id<>OLD.id OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by<>OLD.created_by OR NEW.created_at<>OLD.created_at OR NEW.session_id<>OLD.session_id OR NEW.method<>OLD.method OR NEW.total_paise<>OLD.total_paise OR NEW.billed_at<>OLD.billed_at OR OLD.voided=1 OR NEW.voided<>1 BEGIN SELECT RAISE(ABORT,'sales_bills_guard'); END;
--> statement-breakpoint
CREATE TRIGGER sales_bills_void_open_day BEFORE UPDATE OF voided ON sales_bills WHEN NOT EXISTS(SELECT 1 FROM daily_sessions WHERE franchise_id=NEW.franchise_id AND id=NEW.session_id AND status IN ('allocated','confirmed')) BEGIN SELECT RAISE(ABORT,'sales_bills_open_day'); END;
--> statement-breakpoint
CREATE TRIGGER sales_bills_retain BEFORE DELETE ON sales_bills BEGIN SELECT RAISE(ABORT,'sales_bills_retain'); END;
--> statement-breakpoint
CREATE TRIGGER sales_bill_lines_immutable BEFORE UPDATE ON sales_bill_lines BEGIN SELECT RAISE(ABORT,'sales_bill_lines_immutable'); END;
--> statement-breakpoint
CREATE TRIGGER sales_bill_lines_retain BEFORE DELETE ON sales_bill_lines BEGIN SELECT RAISE(ABORT,'sales_bill_lines_retain'); END;
--> statement-breakpoint
CREATE TRIGGER sales_bill_lines_issued BEFORE INSERT ON sales_bill_lines WHEN NEW.qty+(SELECT coalesce(sum(l.qty),0) FROM sales_bill_lines l JOIN sales_bills b ON b.franchise_id=l.franchise_id AND b.id=l.bill_id WHERE l.franchise_id=NEW.franchise_id AND l.product_id=NEW.product_id AND b.voided=0 AND b.session_id=(SELECT session_id FROM sales_bills WHERE franchise_id=NEW.franchise_id AND id=NEW.bill_id))>(SELECT coalesce(sum(a.issued_qty),0) FROM stock_allocations a WHERE a.franchise_id=NEW.franchise_id AND a.product_id=NEW.product_id AND a.session_id=(SELECT session_id FROM sales_bills WHERE franchise_id=NEW.franchise_id AND id=NEW.bill_id)) BEGIN SELECT RAISE(ABORT,'sales_bill_lines_issued'); END;
