-- Suppliers the shop buys from. One supplier can be the default, which new
-- purchases start with. Purchases point at a supplier (and keep its name as
-- written at the time) and get a free-text reference of their own.
CREATE TABLE suppliers (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  name TEXT NOT NULL CHECK(length(trim(name))>0 AND length(name)<=120),
  phone TEXT CHECK(phone IS NULL OR length(trim(phone)) BETWEEN 1 AND 40),
  is_default INTEGER NOT NULL DEFAULT 0 CHECK(is_default IN (0,1)),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id)
) STRICT;
--> statement-breakpoint
CREATE UNIQUE INDEX ix_suppliers_name ON suppliers(franchise_id,name COLLATE NOCASE);
--> statement-breakpoint
-- At most one default supplier per franchise, and it must be active.
CREATE UNIQUE INDEX ix_suppliers_default ON suppliers(franchise_id) WHERE is_default=1;
--> statement-breakpoint
CREATE TRIGGER suppliers_default_active BEFORE UPDATE ON suppliers WHEN NEW.is_default=1 AND NEW.status<>'active'
BEGIN SELECT RAISE(ABORT,'supplier_default_active'); END;
--> statement-breakpoint
CREATE TRIGGER suppliers_retain BEFORE DELETE ON suppliers BEGIN SELECT RAISE(ABORT,'suppliers_retain'); END;
--> statement-breakpoint
CREATE TRIGGER suppliers_guard BEFORE UPDATE ON suppliers WHEN NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by IS NOT OLD.created_by
BEGIN SELECT RAISE(ABORT,'suppliers_guard'); END;
--> statement-breakpoint
CREATE TRIGGER owner_suppliers_created_by BEFORE INSERT ON suppliers WHEN NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.created_by AND role='owner' AND status='active')
BEGIN SELECT RAISE(ABORT,'owner_suppliers_created_by'); END;
--> statement-breakpoint
ALTER TABLE purchases ADD COLUMN supplier_id TEXT CHECK(supplier_id IS NULL OR length(supplier_id)=36);
--> statement-breakpoint
ALTER TABLE purchases ADD COLUMN reference TEXT CHECK(reference IS NULL OR (length(trim(reference))>0 AND length(reference)<=120));
--> statement-breakpoint
-- A purchase's supplier must belong to the same franchise.
CREATE TRIGGER purchases_supplier_insert BEFORE INSERT ON purchases WHEN NEW.supplier_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM suppliers WHERE franchise_id=NEW.franchise_id AND id=NEW.supplier_id)
BEGIN SELECT RAISE(ABORT,'purchase_supplier'); END;
--> statement-breakpoint
CREATE TRIGGER purchases_supplier_update BEFORE UPDATE OF supplier_id ON purchases WHEN NEW.supplier_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM suppliers WHERE franchise_id=NEW.franchise_id AND id=NEW.supplier_id)
BEGIN SELECT RAISE(ABORT,'purchase_supplier'); END;
--> statement-breakpoint
CREATE INDEX ix_purchases_supplier ON purchases(franchise_id,supplier_id);
