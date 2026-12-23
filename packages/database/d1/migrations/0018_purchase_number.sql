-- Purchases get their own running number per franchise (shown as Invoice-001),
-- and the supplier and the supplier's invoice number become optional, because
-- the supplier's invoice often arrives after the stock. Both can be added
-- later. SQLite cannot drop NOT NULL in place, so supplier is rebuilt: copy
-- into a new column, drop the old (and its index), rename, re-index.
-- A confirmed purchase stays locked except for its supplier and supplier
-- invoice number, so the old all-or-nothing lock is replaced first.
DROP TRIGGER posted_purchase;
--> statement-breakpoint
ALTER TABLE purchases ADD COLUMN purchase_no INTEGER CHECK(purchase_no IS NULL OR (typeof(purchase_no)='integer' AND purchase_no>0));
--> statement-breakpoint
ALTER TABLE purchases ADD COLUMN supplier_next TEXT CHECK(supplier_next IS NULL OR length(trim(supplier_next))>0);
--> statement-breakpoint
UPDATE purchases SET
  supplier_next=supplier,
  purchase_no=(SELECT count(*) FROM purchases o WHERE o.franchise_id=purchases.franchise_id AND (o.created_at<purchases.created_at OR (o.created_at=purchases.created_at AND o.rowid<=purchases.rowid))),
  version=version+1,
  updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now');
--> statement-breakpoint
DROP INDEX ix_purchases_supplier_invoice;
--> statement-breakpoint
ALTER TABLE purchases DROP COLUMN supplier;
--> statement-breakpoint
ALTER TABLE purchases RENAME COLUMN supplier_next TO supplier;
--> statement-breakpoint
CREATE UNIQUE INDEX ix_purchases_supplier_invoice ON purchases(franchise_id,supplier,invoice);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_purchases_number ON purchases(franchise_id,purchase_no);
--> statement-breakpoint
-- Every new purchase must carry its number.
CREATE TRIGGER purchases_number_required BEFORE INSERT ON purchases WHEN NEW.purchase_no IS NULL
BEGIN SELECT RAISE(ABORT,'purchase_number_required'); END;
--> statement-breakpoint
-- The number never changes once given.
CREATE TRIGGER purchases_number_fixed BEFORE UPDATE OF purchase_no ON purchases WHEN NEW.purchase_no IS NOT OLD.purchase_no
BEGIN SELECT RAISE(ABORT,'purchase_number_fixed'); END;
--> statement-breakpoint
CREATE TRIGGER posted_purchase BEFORE UPDATE ON purchases WHEN OLD.status='confirmed' AND (NEW.status IS NOT OLD.status OR NEW.purchase_date IS NOT OLD.purchase_date OR NEW.total_paise IS NOT OLD.total_paise OR NEW.purchase_no IS NOT OLD.purchase_no)
BEGIN SELECT RAISE(ABORT,'posted_purchase'); END;
