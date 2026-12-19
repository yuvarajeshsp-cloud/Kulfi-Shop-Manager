CREATE UNIQUE INDEX ix_users_mobile ON users(franchise_id,mobile);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_users_email ON users(franchise_id,email COLLATE NOCASE);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_staff_profiles_user_id ON staff_profiles(franchise_id,user_id);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_devices_device_key ON devices(franchise_id,device_key);
--> statement-breakpoint
CREATE INDEX ix_devices_user_id ON devices(franchise_id,user_id);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_categories_name ON categories(franchise_id,name);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_products_sku ON products(franchise_id,sku);
--> statement-breakpoint
CREATE INDEX ix_products_category_id ON products(franchise_id,category_id);
--> statement-breakpoint
CREATE INDEX ix_products_status_name ON products(franchise_id,status,name);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_product_price_history_product_id_effective_at ON product_price_history(franchise_id,product_id,effective_at);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_purchases_supplier_invoice ON purchases(franchise_id,supplier,invoice);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_purchases_operation_id ON purchases(franchise_id,operation_id);
--> statement-breakpoint
CREATE INDEX ix_purchases_purchase_date ON purchases(franchise_id,purchase_date);
--> statement-breakpoint
CREATE INDEX ix_purchase_items_purchase_id ON purchase_items(franchise_id,purchase_id);
--> statement-breakpoint
CREATE INDEX ix_purchase_items_product_id ON purchase_items(franchise_id,product_id);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_inventory_lots_purchase_item_id ON inventory_lots(franchise_id,purchase_item_id);
--> statement-breakpoint
CREATE INDEX ix_inventory_lots_product_id_expiry_date ON inventory_lots(franchise_id,product_id,expiry_date);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_daily_sessions_staff_id_business_date ON daily_sessions(franchise_id,staff_id,business_date);
--> statement-breakpoint
CREATE INDEX ix_daily_sessions_business_date_status ON daily_sessions(franchise_id,business_date,status);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_stock_allocations_session_id_product_id_lot_id ON stock_allocations(franchise_id,session_id,product_id,coalesce(lot_id,''));
--> statement-breakpoint
CREATE INDEX ix_stock_allocations_product_id ON stock_allocations(franchise_id,product_id);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_stock_returns_allocation_id ON stock_returns(franchise_id,allocation_id);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_wastage_operation_id ON wastage(franchise_id,operation_id);
--> statement-breakpoint
CREATE INDEX ix_wastage_allocation_id ON wastage(franchise_id,allocation_id);
--> statement-breakpoint
CREATE INDEX ix_wastage_business_date_product_id ON wastage(franchise_id,business_date,product_id);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_cash_settlements_session_id ON cash_settlements(franchise_id,session_id);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_cash_settlements_operation_id ON cash_settlements(franchise_id,operation_id);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_salary_transactions_operation_id ON salary_transactions(franchise_id,operation_id);
--> statement-breakpoint
CREATE INDEX ix_salary_transactions_staff_id_business_date ON salary_transactions(franchise_id,staff_id,business_date);
--> statement-breakpoint
CREATE INDEX ix_salary_transactions_business_date ON salary_transactions(franchise_id,business_date);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_expenses_operation_id ON expenses(franchise_id,operation_id);
--> statement-breakpoint
CREATE INDEX ix_expenses_session_id ON expenses(franchise_id,session_id);
--> statement-breakpoint
CREATE INDEX ix_expenses_business_date ON expenses(franchise_id,business_date);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_stock_ledger_operation_id ON stock_ledger(franchise_id,operation_id);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_stock_ledger_reversal_of ON stock_ledger(franchise_id,reversal_of);
--> statement-breakpoint
CREATE INDEX ix_stock_ledger_product_id_lot_id_session_id ON stock_ledger(franchise_id,product_id,coalesce(lot_id,''),session_id);
--> statement-breakpoint
CREATE INDEX ix_stock_ledger_business_date ON stock_ledger(franchise_id,business_date);
--> statement-breakpoint
CREATE INDEX ix_stock_ledger_kind_source_id ON stock_ledger(franchise_id,kind,source_id);
--> statement-breakpoint
CREATE INDEX ix_audit_logs_entity_entity_id_created_at ON audit_logs(franchise_id,entity,entity_id,created_at);
--> statement-breakpoint
CREATE UNIQUE INDEX ix_sync_logs_operation_id ON sync_logs(franchise_id,operation_id);
--> statement-breakpoint
CREATE INDEX ix_sync_logs_device_id_created_at ON sync_logs(franchise_id,device_id,created_at);
--> statement-breakpoint
CREATE INDEX ix_ledger_source ON stock_ledger(franchise_id,kind,source_id) WHERE reversal_of IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX ix_accrual ON salary_transactions(franchise_id,staff_id,period_start,period_end) WHERE kind='accrual';
--> statement-breakpoint
CREATE INDEX ix_balance ON stock_ledger(franchise_id,product_id,lot_id);
