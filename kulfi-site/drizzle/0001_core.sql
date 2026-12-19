CREATE TABLE franchises (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  name TEXT NOT NULL CHECK(length(trim(name))>0),
  default_locale TEXT NOT NULL CHECK(default_locale IN ('en-IN','ta-IN','te-IN','kn-IN','ml-IN')),
  timezone TEXT NOT NULL CHECK(timezone='Asia/Kolkata'),
  status TEXT NOT NULL CHECK(status IN ('active','disabled')),
  expense_categories TEXT CHECK(expense_categories IS NULL OR json_valid(expense_categories) AND json_type(expense_categories)='object'),
  coverage_days INTEGER CHECK(coverage_days IS NULL OR typeof(coverage_days)='integer' AND coverage_days BETWEEN 1 AND 9007199254740991)
) STRICT;
--> statement-breakpoint
CREATE TABLE users (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT CHECK(created_by IS NULL OR length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  role TEXT NOT NULL CHECK(role IN ('owner','staff')),
  name TEXT NOT NULL CHECK(length(trim(name))>0),
  mobile TEXT CHECK(mobile IS NULL OR length(trim(mobile))>0),
  email TEXT CHECK(email IS NULL OR length(trim(email))>0),
  auth_ref TEXT CHECK(auth_ref IS NULL OR length(trim(auth_ref))>0),
  preferred_locale TEXT CHECK(preferred_locale IS NULL OR preferred_locale IN ('en-IN','ta-IN','te-IN','kn-IN','ml-IN')),
  status TEXT NOT NULL CHECK(status IN ('active','disabled')),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  CHECK(mobile IS NOT NULL OR (role='owner' AND email IS NOT NULL)),
  CHECK(created_by IS NOT NULL OR role='owner')
) STRICT;
--> statement-breakpoint
CREATE TABLE staff_profiles (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  user_id TEXT NOT NULL CHECK(length(user_id)=36 AND substr(user_id,9,1)='-' AND substr(user_id,14,1)='-' AND substr(user_id,19,1)='-' AND substr(user_id,24,1)='-' AND length(replace(user_id,'-',''))=32 AND replace(user_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  salary_type TEXT NOT NULL CHECK(salary_type IN ('daily','monthly')),
  salary_paise INTEGER NOT NULL CHECK(typeof(salary_paise)='integer' AND salary_paise BETWEEN 0 AND 9007199254740991),
  joining_date TEXT NOT NULL CHECK(length(joining_date)=10 AND date(joining_date,'+0 days') IS joining_date),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,user_id) REFERENCES users(franchise_id,id)
) STRICT;
--> statement-breakpoint
CREATE TABLE devices (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  user_id TEXT NOT NULL CHECK(length(user_id)=36 AND substr(user_id,9,1)='-' AND substr(user_id,14,1)='-' AND substr(user_id,19,1)='-' AND substr(user_id,24,1)='-' AND length(replace(user_id,'-',''))=32 AND replace(user_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  device_key TEXT NOT NULL CHECK(length(trim(device_key))>0),
  offline_until TEXT CHECK(offline_until IS NULL OR datetime(offline_until) IS NOT NULL AND offline_until GLOB '????-??-??T??:??:??*Z'),
  last_seen TEXT CHECK(last_seen IS NULL OR datetime(last_seen) IS NOT NULL AND last_seen GLOB '????-??-??T??:??:??*Z'),
  revoked_at TEXT CHECK(revoked_at IS NULL OR datetime(revoked_at) IS NOT NULL AND revoked_at GLOB '????-??-??T??:??:??*Z'),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,user_id) REFERENCES users(franchise_id,id)
) STRICT;
--> statement-breakpoint
CREATE TABLE categories (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  name TEXT NOT NULL CHECK(length(trim(name))>0),
  status TEXT NOT NULL CHECK(status IN ('active','archived')),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id)
) STRICT;
--> statement-breakpoint
CREATE TABLE products (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  category_id TEXT CHECK(category_id IS NULL OR length(category_id)=36 AND substr(category_id,9,1)='-' AND substr(category_id,14,1)='-' AND substr(category_id,19,1)='-' AND substr(category_id,24,1)='-' AND length(replace(category_id,'-',''))=32 AND replace(category_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  sku TEXT CHECK(sku IS NULL OR length(trim(sku))>0),
  name TEXT NOT NULL CHECK(length(trim(name))>0),
  regional_names TEXT CHECK(regional_names IS NULL OR json_valid(regional_names) AND json_type(regional_names)='object'),
  reference_paise INTEGER NOT NULL CHECK(typeof(reference_paise)='integer' AND reference_paise BETWEEN 0 AND 9007199254740991),
  selling_paise INTEGER NOT NULL CHECK(typeof(selling_paise)='integer' AND selling_paise BETWEEN 0 AND 9007199254740991),
  min_stock INTEGER NOT NULL CHECK(typeof(min_stock)='integer' AND min_stock BETWEEN 0 AND 9007199254740991),
  target_stock INTEGER NOT NULL CHECK(typeof(target_stock)='integer' AND target_stock BETWEEN 0 AND 9007199254740991),
  safety_stock INTEGER NOT NULL CHECK(typeof(safety_stock)='integer' AND safety_stock BETWEEN 0 AND 9007199254740991),
  photo_ref TEXT CHECK(photo_ref IS NULL OR length(trim(photo_ref))>0),
  track_batch INTEGER NOT NULL CHECK(typeof(track_batch)='integer' AND track_batch BETWEEN 0 AND 1),
  track_expiry INTEGER NOT NULL CHECK(typeof(track_expiry)='integer' AND track_expiry BETWEEN 0 AND 1),
  status TEXT NOT NULL CHECK(status IN ('active','archived')),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,category_id) REFERENCES categories(franchise_id,id),
  CHECK(target_stock>=min_stock)
) STRICT;
--> statement-breakpoint
CREATE TABLE product_price_history (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  product_id TEXT NOT NULL CHECK(length(product_id)=36 AND substr(product_id,9,1)='-' AND substr(product_id,14,1)='-' AND substr(product_id,19,1)='-' AND substr(product_id,24,1)='-' AND length(replace(product_id,'-',''))=32 AND replace(product_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  reference_paise INTEGER NOT NULL CHECK(typeof(reference_paise)='integer' AND reference_paise BETWEEN 0 AND 9007199254740991),
  selling_paise INTEGER NOT NULL CHECK(typeof(selling_paise)='integer' AND selling_paise BETWEEN 0 AND 9007199254740991),
  effective_at TEXT NOT NULL CHECK(datetime(effective_at) IS NOT NULL AND effective_at GLOB '????-??-??T??:??:??*Z'),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,product_id) REFERENCES products(franchise_id,id)
) STRICT;
--> statement-breakpoint
CREATE TABLE purchases (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  purchase_date TEXT NOT NULL CHECK(length(purchase_date)=10 AND date(purchase_date,'+0 days') IS purchase_date),
  supplier TEXT NOT NULL CHECK(length(trim(supplier))>0),
  invoice TEXT CHECK(invoice IS NULL OR length(trim(invoice))>0),
  total_paise INTEGER NOT NULL CHECK(typeof(total_paise)='integer' AND total_paise BETWEEN 0 AND 9007199254740991),
  status TEXT NOT NULL CHECK(status IN ('draft','confirmed')),
  operation_id TEXT NOT NULL CHECK(length(operation_id)=36 AND substr(operation_id,9,1)='-' AND substr(operation_id,14,1)='-' AND substr(operation_id,19,1)='-' AND substr(operation_id,24,1)='-' AND length(replace(operation_id,'-',''))=32 AND replace(operation_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id)
) STRICT;
--> statement-breakpoint
CREATE TABLE purchase_items (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  purchase_id TEXT NOT NULL CHECK(length(purchase_id)=36 AND substr(purchase_id,9,1)='-' AND substr(purchase_id,14,1)='-' AND substr(purchase_id,19,1)='-' AND substr(purchase_id,24,1)='-' AND length(replace(purchase_id,'-',''))=32 AND replace(purchase_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  product_id TEXT NOT NULL CHECK(length(product_id)=36 AND substr(product_id,9,1)='-' AND substr(product_id,14,1)='-' AND substr(product_id,19,1)='-' AND substr(product_id,24,1)='-' AND length(replace(product_id,'-',''))=32 AND replace(product_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  qty INTEGER NOT NULL CHECK(typeof(qty)='integer' AND qty BETWEEN 1 AND 9007199254740991),
  unit_paise INTEGER NOT NULL CHECK(typeof(unit_paise)='integer' AND unit_paise BETWEEN 0 AND 9007199254740991),
  batch_no TEXT CHECK(batch_no IS NULL OR length(trim(batch_no))>0),
  expiry_date TEXT CHECK(expiry_date IS NULL OR length(expiry_date)=10 AND date(expiry_date,'+0 days') IS expiry_date),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,purchase_id) REFERENCES purchases(franchise_id,id),
  FOREIGN KEY(franchise_id,product_id) REFERENCES products(franchise_id,id),
  UNIQUE(franchise_id,id,product_id)
) STRICT;
--> statement-breakpoint
CREATE TABLE inventory_lots (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  purchase_item_id TEXT NOT NULL CHECK(length(purchase_item_id)=36 AND substr(purchase_item_id,9,1)='-' AND substr(purchase_item_id,14,1)='-' AND substr(purchase_item_id,19,1)='-' AND substr(purchase_item_id,24,1)='-' AND length(replace(purchase_item_id,'-',''))=32 AND replace(purchase_item_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  product_id TEXT NOT NULL CHECK(length(product_id)=36 AND substr(product_id,9,1)='-' AND substr(product_id,14,1)='-' AND substr(product_id,19,1)='-' AND substr(product_id,24,1)='-' AND length(replace(product_id,'-',''))=32 AND replace(product_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  batch_no TEXT CHECK(batch_no IS NULL OR length(trim(batch_no))>0),
  expiry_date TEXT CHECK(expiry_date IS NULL OR length(expiry_date)=10 AND date(expiry_date,'+0 days') IS expiry_date),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,purchase_item_id) REFERENCES purchase_items(franchise_id,id),
  FOREIGN KEY(franchise_id,product_id) REFERENCES products(franchise_id,id),
  UNIQUE(franchise_id,id,product_id),
  FOREIGN KEY(franchise_id,purchase_item_id,product_id) REFERENCES purchase_items(franchise_id,id,product_id)
) STRICT;
--> statement-breakpoint
CREATE TABLE daily_sessions (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  staff_id TEXT NOT NULL CHECK(length(staff_id)=36 AND substr(staff_id,9,1)='-' AND substr(staff_id,14,1)='-' AND substr(staff_id,19,1)='-' AND substr(staff_id,24,1)='-' AND length(replace(staff_id,'-',''))=32 AND replace(staff_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  business_date TEXT NOT NULL CHECK(length(business_date)=10 AND date(business_date,'+0 days') IS business_date),
  status TEXT NOT NULL CHECK(status IN ('allocated','confirmed','submitted','pending','closed','reopened')),
  closed_by TEXT CHECK(closed_by IS NULL OR length(closed_by)=36 AND substr(closed_by,9,1)='-' AND substr(closed_by,14,1)='-' AND substr(closed_by,19,1)='-' AND substr(closed_by,24,1)='-' AND length(replace(closed_by,'-',''))=32 AND replace(closed_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  closed_at TEXT CHECK(closed_at IS NULL OR datetime(closed_at) IS NOT NULL AND closed_at GLOB '????-??-??T??:??:??*Z'),
  reopened_by TEXT CHECK(reopened_by IS NULL OR length(reopened_by)=36 AND substr(reopened_by,9,1)='-' AND substr(reopened_by,14,1)='-' AND substr(reopened_by,19,1)='-' AND substr(reopened_by,24,1)='-' AND length(replace(reopened_by,'-',''))=32 AND replace(reopened_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  reopen_reason TEXT CHECK(reopen_reason IS NULL OR length(trim(reopen_reason))>0),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,staff_id) REFERENCES staff_profiles(franchise_id,id),
  FOREIGN KEY(franchise_id,closed_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,reopened_by) REFERENCES users(franchise_id,id),
  CHECK(status!='closed' OR (closed_at IS NOT NULL AND closed_by IS NOT NULL)),
  CHECK(status!='reopened' OR reopen_reason IS NOT NULL)
) STRICT;
--> statement-breakpoint
CREATE TABLE stock_allocations (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  session_id TEXT NOT NULL CHECK(length(session_id)=36 AND substr(session_id,9,1)='-' AND substr(session_id,14,1)='-' AND substr(session_id,19,1)='-' AND substr(session_id,24,1)='-' AND length(replace(session_id,'-',''))=32 AND replace(session_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  product_id TEXT NOT NULL CHECK(length(product_id)=36 AND substr(product_id,9,1)='-' AND substr(product_id,14,1)='-' AND substr(product_id,19,1)='-' AND substr(product_id,24,1)='-' AND length(replace(product_id,'-',''))=32 AND replace(product_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  lot_id TEXT CHECK(lot_id IS NULL OR length(lot_id)=36 AND substr(lot_id,9,1)='-' AND substr(lot_id,14,1)='-' AND substr(lot_id,19,1)='-' AND substr(lot_id,24,1)='-' AND length(replace(lot_id,'-',''))=32 AND replace(lot_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  issued_qty INTEGER NOT NULL CHECK(typeof(issued_qty)='integer' AND issued_qty BETWEEN 1 AND 9007199254740991),
  selling_paise INTEGER NOT NULL CHECK(typeof(selling_paise)='integer' AND selling_paise BETWEEN 0 AND 9007199254740991),
  unit_micro INTEGER NOT NULL CHECK(typeof(unit_micro)='integer' AND unit_micro BETWEEN 0 AND 9007199254740991),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,session_id) REFERENCES daily_sessions(franchise_id,id),
  FOREIGN KEY(franchise_id,product_id) REFERENCES products(franchise_id,id),
  FOREIGN KEY(franchise_id,lot_id) REFERENCES inventory_lots(franchise_id,id),
  FOREIGN KEY(franchise_id,lot_id,product_id) REFERENCES inventory_lots(franchise_id,id,product_id),
  UNIQUE(franchise_id,id,session_id,product_id)
) STRICT;
--> statement-breakpoint
CREATE TABLE stock_returns (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  allocation_id TEXT NOT NULL CHECK(length(allocation_id)=36 AND substr(allocation_id,9,1)='-' AND substr(allocation_id,14,1)='-' AND substr(allocation_id,19,1)='-' AND substr(allocation_id,24,1)='-' AND length(replace(allocation_id,'-',''))=32 AND replace(allocation_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  reported_qty INTEGER NOT NULL CHECK(typeof(reported_qty)='integer' AND reported_qty BETWEEN 0 AND 9007199254740991),
  usable_qty INTEGER CHECK(usable_qty IS NULL OR typeof(usable_qty)='integer' AND usable_qty BETWEEN 0 AND 9007199254740991),
  verified_by TEXT CHECK(verified_by IS NULL OR length(verified_by)=36 AND substr(verified_by,9,1)='-' AND substr(verified_by,14,1)='-' AND substr(verified_by,19,1)='-' AND substr(verified_by,24,1)='-' AND length(replace(verified_by,'-',''))=32 AND replace(verified_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,allocation_id) REFERENCES stock_allocations(franchise_id,id),
  FOREIGN KEY(franchise_id,verified_by) REFERENCES users(franchise_id,id),
  CHECK((usable_qty IS NULL)=(verified_by IS NULL))
) STRICT;
--> statement-breakpoint
CREATE TABLE wastage (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  session_id TEXT CHECK(session_id IS NULL OR length(session_id)=36 AND substr(session_id,9,1)='-' AND substr(session_id,14,1)='-' AND substr(session_id,19,1)='-' AND substr(session_id,24,1)='-' AND length(replace(session_id,'-',''))=32 AND replace(session_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  allocation_id TEXT CHECK(allocation_id IS NULL OR length(allocation_id)=36 AND substr(allocation_id,9,1)='-' AND substr(allocation_id,14,1)='-' AND substr(allocation_id,19,1)='-' AND substr(allocation_id,24,1)='-' AND length(replace(allocation_id,'-',''))=32 AND replace(allocation_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  product_id TEXT NOT NULL CHECK(length(product_id)=36 AND substr(product_id,9,1)='-' AND substr(product_id,14,1)='-' AND substr(product_id,19,1)='-' AND substr(product_id,24,1)='-' AND length(replace(product_id,'-',''))=32 AND replace(product_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  lot_id TEXT CHECK(lot_id IS NULL OR length(lot_id)=36 AND substr(lot_id,9,1)='-' AND substr(lot_id,14,1)='-' AND substr(lot_id,19,1)='-' AND substr(lot_id,24,1)='-' AND length(replace(lot_id,'-',''))=32 AND replace(lot_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  business_date TEXT NOT NULL CHECK(length(business_date)=10 AND date(business_date,'+0 days') IS business_date),
  qty INTEGER NOT NULL CHECK(typeof(qty)='integer' AND qty BETWEEN 1 AND 9007199254740991),
  reason TEXT NOT NULL CHECK(reason IN ('melted','damaged','expired','missing','sample','other')),
  notes TEXT CHECK(notes IS NULL OR length(trim(notes))>0),
  unit_micro INTEGER NOT NULL CHECK(typeof(unit_micro)='integer' AND unit_micro BETWEEN 0 AND 9007199254740991),
  operation_id TEXT NOT NULL CHECK(length(operation_id)=36 AND substr(operation_id,9,1)='-' AND substr(operation_id,14,1)='-' AND substr(operation_id,19,1)='-' AND substr(operation_id,24,1)='-' AND length(replace(operation_id,'-',''))=32 AND replace(operation_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,session_id) REFERENCES daily_sessions(franchise_id,id),
  FOREIGN KEY(franchise_id,allocation_id) REFERENCES stock_allocations(franchise_id,id),
  FOREIGN KEY(franchise_id,product_id) REFERENCES products(franchise_id,id),
  FOREIGN KEY(franchise_id,lot_id) REFERENCES inventory_lots(franchise_id,id),
  FOREIGN KEY(franchise_id,lot_id,product_id) REFERENCES inventory_lots(franchise_id,id,product_id),
  CHECK((session_id IS NULL)=(allocation_id IS NULL)),
  FOREIGN KEY(franchise_id,allocation_id,session_id,product_id) REFERENCES stock_allocations(franchise_id,id,session_id,product_id)
) STRICT;
--> statement-breakpoint
CREATE TABLE cash_settlements (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  session_id TEXT NOT NULL CHECK(length(session_id)=36 AND substr(session_id,9,1)='-' AND substr(session_id,14,1)='-' AND substr(session_id,19,1)='-' AND substr(session_id,24,1)='-' AND length(replace(session_id,'-',''))=32 AND replace(session_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  reported_cash INTEGER NOT NULL CHECK(typeof(reported_cash)='integer' AND reported_cash BETWEEN 0 AND 9007199254740991),
  reported_upi INTEGER NOT NULL CHECK(typeof(reported_upi)='integer' AND reported_upi BETWEEN 0 AND 9007199254740991),
  handover INTEGER CHECK(handover IS NULL OR typeof(handover)='integer' AND handover BETWEEN 0 AND 9007199254740991),
  verified_upi INTEGER CHECK(verified_upi IS NULL OR typeof(verified_upi)='integer' AND verified_upi BETWEEN 0 AND 9007199254740991),
  verified_by TEXT CHECK(verified_by IS NULL OR length(verified_by)=36 AND substr(verified_by,9,1)='-' AND substr(verified_by,14,1)='-' AND substr(verified_by,19,1)='-' AND substr(verified_by,24,1)='-' AND length(replace(verified_by,'-',''))=32 AND replace(verified_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  operation_id TEXT NOT NULL CHECK(length(operation_id)=36 AND substr(operation_id,9,1)='-' AND substr(operation_id,14,1)='-' AND substr(operation_id,19,1)='-' AND substr(operation_id,24,1)='-' AND length(replace(operation_id,'-',''))=32 AND replace(operation_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,session_id) REFERENCES daily_sessions(franchise_id,id),
  FOREIGN KEY(franchise_id,verified_by) REFERENCES users(franchise_id,id),
  CHECK((verified_by IS NULL AND handover IS NULL AND verified_upi IS NULL) OR (verified_by IS NOT NULL AND handover IS NOT NULL AND verified_upi IS NOT NULL))
) STRICT;
--> statement-breakpoint
CREATE TABLE salary_transactions (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  staff_id TEXT NOT NULL CHECK(length(staff_id)=36 AND substr(staff_id,9,1)='-' AND substr(staff_id,14,1)='-' AND substr(staff_id,19,1)='-' AND substr(staff_id,24,1)='-' AND length(replace(staff_id,'-',''))=32 AND replace(staff_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  business_date TEXT NOT NULL CHECK(length(business_date)=10 AND date(business_date,'+0 days') IS business_date),
  period_start TEXT NOT NULL CHECK(length(period_start)=10 AND date(period_start,'+0 days') IS period_start),
  period_end TEXT NOT NULL CHECK(length(period_end)=10 AND date(period_end,'+0 days') IS period_end),
  kind TEXT NOT NULL CHECK(kind IN ('accrual','advance','payment')),
  amount_paise INTEGER NOT NULL CHECK(typeof(amount_paise)='integer' AND amount_paise BETWEEN 1 AND 9007199254740991),
  operation_id TEXT NOT NULL CHECK(length(operation_id)=36 AND substr(operation_id,9,1)='-' AND substr(operation_id,14,1)='-' AND substr(operation_id,19,1)='-' AND substr(operation_id,24,1)='-' AND length(replace(operation_id,'-',''))=32 AND replace(operation_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,staff_id) REFERENCES staff_profiles(franchise_id,id),
  CHECK(period_end>=period_start)
) STRICT;
--> statement-breakpoint
CREATE TABLE expenses (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  session_id TEXT CHECK(session_id IS NULL OR length(session_id)=36 AND substr(session_id,9,1)='-' AND substr(session_id,14,1)='-' AND substr(session_id,19,1)='-' AND substr(session_id,24,1)='-' AND length(replace(session_id,'-',''))=32 AND replace(session_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  business_date TEXT NOT NULL CHECK(length(business_date)=10 AND date(business_date,'+0 days') IS business_date),
  category TEXT NOT NULL CHECK(length(trim(category))>0),
  amount_paise INTEGER NOT NULL CHECK(typeof(amount_paise)='integer' AND amount_paise BETWEEN 1 AND 9007199254740991),
  method TEXT NOT NULL CHECK(method IN ('cash','upi','bank')),
  source TEXT NOT NULL CHECK(source IN ('sales_cash','business')),
  notes TEXT CHECK(notes IS NULL OR length(trim(notes))>0),
  operation_id TEXT NOT NULL CHECK(length(operation_id)=36 AND substr(operation_id,9,1)='-' AND substr(operation_id,14,1)='-' AND substr(operation_id,19,1)='-' AND substr(operation_id,24,1)='-' AND length(replace(operation_id,'-',''))=32 AND replace(operation_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,session_id) REFERENCES daily_sessions(franchise_id,id),
  CHECK(source!='sales_cash' OR (session_id IS NOT NULL AND method='cash'))
) STRICT;
--> statement-breakpoint
CREATE TABLE stock_ledger (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  product_id TEXT NOT NULL CHECK(length(product_id)=36 AND substr(product_id,9,1)='-' AND substr(product_id,14,1)='-' AND substr(product_id,19,1)='-' AND substr(product_id,24,1)='-' AND length(replace(product_id,'-',''))=32 AND replace(product_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  lot_id TEXT CHECK(lot_id IS NULL OR length(lot_id)=36 AND substr(lot_id,9,1)='-' AND substr(lot_id,14,1)='-' AND substr(lot_id,19,1)='-' AND substr(lot_id,24,1)='-' AND length(replace(lot_id,'-',''))=32 AND replace(lot_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  session_id TEXT CHECK(session_id IS NULL OR length(session_id)=36 AND substr(session_id,9,1)='-' AND substr(session_id,14,1)='-' AND substr(session_id,19,1)='-' AND substr(session_id,24,1)='-' AND length(replace(session_id,'-',''))=32 AND replace(session_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  business_date TEXT NOT NULL CHECK(length(business_date)=10 AND date(business_date,'+0 days') IS business_date),
  kind TEXT NOT NULL CHECK(kind IN ('receipt','issue','return','sale','loss')),
  qty INTEGER NOT NULL CHECK(typeof(qty)='integer' AND qty BETWEEN 1 AND 9007199254740991),
  unit_micro INTEGER NOT NULL CHECK(typeof(unit_micro)='integer' AND unit_micro BETWEEN 0 AND 9007199254740991),
  source_id TEXT NOT NULL CHECK(length(source_id)=36 AND substr(source_id,9,1)='-' AND substr(source_id,14,1)='-' AND substr(source_id,19,1)='-' AND substr(source_id,24,1)='-' AND length(replace(source_id,'-',''))=32 AND replace(source_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  operation_id TEXT NOT NULL CHECK(length(operation_id)=36 AND substr(operation_id,9,1)='-' AND substr(operation_id,14,1)='-' AND substr(operation_id,19,1)='-' AND substr(operation_id,24,1)='-' AND length(replace(operation_id,'-',''))=32 AND replace(operation_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  reversal_of TEXT CHECK(reversal_of IS NULL OR length(reversal_of)=36 AND substr(reversal_of,9,1)='-' AND substr(reversal_of,14,1)='-' AND substr(reversal_of,19,1)='-' AND substr(reversal_of,24,1)='-' AND length(replace(reversal_of,'-',''))=32 AND replace(reversal_of,'-','') NOT GLOB '*[^a-f0-9]*'),
  shop_delta INTEGER GENERATED ALWAYS AS ((CASE WHEN reversal_of IS NULL THEN qty ELSE -qty END) * CASE WHEN kind IN ('receipt','return') THEN 1 WHEN kind='issue' OR (kind='loss' AND session_id IS NULL) THEN -1 ELSE 0 END) STORED,
  staff_delta INTEGER GENERATED ALWAYS AS ((CASE WHEN reversal_of IS NULL THEN qty ELSE -qty END) * CASE WHEN kind='issue' THEN 1 WHEN session_id IS NOT NULL THEN -1 ELSE 0 END) STORED,
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,product_id) REFERENCES products(franchise_id,id),
  FOREIGN KEY(franchise_id,lot_id) REFERENCES inventory_lots(franchise_id,id),
  FOREIGN KEY(franchise_id,session_id) REFERENCES daily_sessions(franchise_id,id),
  FOREIGN KEY(franchise_id,reversal_of) REFERENCES stock_ledger(franchise_id,id),
  FOREIGN KEY(franchise_id,lot_id,product_id) REFERENCES inventory_lots(franchise_id,id,product_id),
  CHECK((kind='receipt' AND session_id IS NULL) OR kind='loss' OR (kind IN ('issue','return','sale') AND session_id IS NOT NULL))
) STRICT;
--> statement-breakpoint
CREATE TABLE audit_logs (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  entity TEXT NOT NULL CHECK(length(trim(entity))>0),
  entity_id TEXT NOT NULL CHECK(length(entity_id)=36 AND substr(entity_id,9,1)='-' AND substr(entity_id,14,1)='-' AND substr(entity_id,19,1)='-' AND substr(entity_id,24,1)='-' AND length(replace(entity_id,'-',''))=32 AND replace(entity_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  action TEXT NOT NULL CHECK(length(trim(action))>0),
  before_json TEXT CHECK(before_json IS NULL OR json_valid(before_json) AND json_type(before_json)='object'),
  after_json TEXT CHECK(after_json IS NULL OR json_valid(after_json) AND json_type(after_json)='object'),
  reason TEXT CHECK(reason IS NULL OR length(trim(reason))>0),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id)
) STRICT;
--> statement-breakpoint
CREATE TABLE sync_logs (
  id TEXT NOT NULL CHECK(length(id)=36 AND substr(id,9,1)='-' AND substr(id,14,1)='-' AND substr(id,19,1)='-' AND substr(id,24,1)='-' AND length(replace(id,'-',''))=32 AND replace(id,'-','') NOT GLOB '*[^a-f0-9]*') PRIMARY KEY,
  franchise_id TEXT NOT NULL REFERENCES franchises(id),
  created_by TEXT NOT NULL CHECK(length(created_by)=36 AND substr(created_by,9,1)='-' AND substr(created_by,14,1)='-' AND substr(created_by,19,1)='-' AND substr(created_by,24,1)='-' AND length(replace(created_by,'-',''))=32 AND replace(created_by,'-','') NOT GLOB '*[^a-f0-9]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  device_id TEXT NOT NULL CHECK(length(device_id)=36 AND substr(device_id,9,1)='-' AND substr(device_id,14,1)='-' AND substr(device_id,19,1)='-' AND substr(device_id,24,1)='-' AND length(replace(device_id,'-',''))=32 AND replace(device_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  operation_id TEXT NOT NULL CHECK(length(operation_id)=36 AND substr(operation_id,9,1)='-' AND substr(operation_id,14,1)='-' AND substr(operation_id,19,1)='-' AND substr(operation_id,24,1)='-' AND length(replace(operation_id,'-',''))=32 AND replace(operation_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  entity TEXT NOT NULL CHECK(length(trim(entity))>0),
  entity_id TEXT NOT NULL CHECK(length(entity_id)=36 AND substr(entity_id,9,1)='-' AND substr(entity_id,14,1)='-' AND substr(entity_id,19,1)='-' AND substr(entity_id,24,1)='-' AND length(replace(entity_id,'-',''))=32 AND replace(entity_id,'-','') NOT GLOB '*[^a-f0-9]*'),
  base_version INTEGER NOT NULL CHECK(typeof(base_version)='integer' AND base_version BETWEEN 0 AND 9007199254740991),
  fingerprint TEXT NOT NULL CHECK(length(trim(fingerprint))>0),
  outcome TEXT NOT NULL CHECK(outcome IN ('accepted','rejected','conflict')),
  result TEXT NOT NULL CHECK(json_valid(result) AND json_type(result)='object'),
  UNIQUE(franchise_id,id),
  FOREIGN KEY(franchise_id,created_by) REFERENCES users(franchise_id,id),
  FOREIGN KEY(franchise_id,device_id) REFERENCES devices(franchise_id,id)
) STRICT;
