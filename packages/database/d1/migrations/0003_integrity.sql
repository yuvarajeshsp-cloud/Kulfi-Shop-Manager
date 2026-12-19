CREATE TRIGGER franchises_retain BEFORE DELETE ON franchises BEGIN SELECT RAISE(ABORT,'franchises_retain'); END;
--> statement-breakpoint
CREATE TRIGGER franchises_guard BEFORE UPDATE ON franchises WHEN NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 BEGIN SELECT RAISE(ABORT,'franchises_guard'); END;
--> statement-breakpoint
CREATE TRIGGER users_retain BEFORE DELETE ON users BEGIN SELECT RAISE(ABORT,'users_retain'); END;
--> statement-breakpoint
CREATE TRIGGER users_guard BEFORE UPDATE ON users WHEN NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by IS NOT OLD.created_by BEGIN SELECT RAISE(ABORT,'users_guard'); END;
--> statement-breakpoint
CREATE TRIGGER staff_profiles_retain BEFORE DELETE ON staff_profiles BEGIN SELECT RAISE(ABORT,'staff_profiles_retain'); END;
--> statement-breakpoint
CREATE TRIGGER staff_profiles_guard BEFORE UPDATE ON staff_profiles WHEN NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by IS NOT OLD.created_by BEGIN SELECT RAISE(ABORT,'staff_profiles_guard'); END;
--> statement-breakpoint
CREATE TRIGGER devices_retain BEFORE DELETE ON devices BEGIN SELECT RAISE(ABORT,'devices_retain'); END;
--> statement-breakpoint
CREATE TRIGGER devices_guard BEFORE UPDATE ON devices WHEN NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by IS NOT OLD.created_by BEGIN SELECT RAISE(ABORT,'devices_guard'); END;
--> statement-breakpoint
CREATE TRIGGER categories_retain BEFORE DELETE ON categories BEGIN SELECT RAISE(ABORT,'categories_retain'); END;
--> statement-breakpoint
CREATE TRIGGER categories_guard BEFORE UPDATE ON categories WHEN NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by IS NOT OLD.created_by BEGIN SELECT RAISE(ABORT,'categories_guard'); END;
--> statement-breakpoint
CREATE TRIGGER products_retain BEFORE DELETE ON products BEGIN SELECT RAISE(ABORT,'products_retain'); END;
--> statement-breakpoint
CREATE TRIGGER products_guard BEFORE UPDATE ON products WHEN NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by IS NOT OLD.created_by BEGIN SELECT RAISE(ABORT,'products_guard'); END;
--> statement-breakpoint
CREATE TRIGGER product_price_history_retain BEFORE DELETE ON product_price_history BEGIN SELECT RAISE(ABORT,'product_price_history_retain'); END;
--> statement-breakpoint
CREATE TRIGGER product_price_history_guard BEFORE UPDATE ON product_price_history BEGIN SELECT RAISE(ABORT,'product_price_history_guard'); END;
--> statement-breakpoint
CREATE TRIGGER purchases_retain BEFORE DELETE ON purchases BEGIN SELECT RAISE(ABORT,'purchases_retain'); END;
--> statement-breakpoint
CREATE TRIGGER purchases_guard BEFORE UPDATE ON purchases WHEN NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by IS NOT OLD.created_by BEGIN SELECT RAISE(ABORT,'purchases_guard'); END;
--> statement-breakpoint
CREATE TRIGGER purchase_items_retain BEFORE DELETE ON purchase_items BEGIN SELECT RAISE(ABORT,'purchase_items_retain'); END;
--> statement-breakpoint
CREATE TRIGGER purchase_items_guard BEFORE UPDATE ON purchase_items WHEN NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by IS NOT OLD.created_by BEGIN SELECT RAISE(ABORT,'purchase_items_guard'); END;
--> statement-breakpoint
CREATE TRIGGER inventory_lots_retain BEFORE DELETE ON inventory_lots BEGIN SELECT RAISE(ABORT,'inventory_lots_retain'); END;
--> statement-breakpoint
CREATE TRIGGER inventory_lots_guard BEFORE UPDATE ON inventory_lots BEGIN SELECT RAISE(ABORT,'inventory_lots_guard'); END;
--> statement-breakpoint
CREATE TRIGGER daily_sessions_retain BEFORE DELETE ON daily_sessions BEGIN SELECT RAISE(ABORT,'daily_sessions_retain'); END;
--> statement-breakpoint
CREATE TRIGGER daily_sessions_guard BEFORE UPDATE ON daily_sessions WHEN NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by IS NOT OLD.created_by BEGIN SELECT RAISE(ABORT,'daily_sessions_guard'); END;
--> statement-breakpoint
CREATE TRIGGER stock_allocations_retain BEFORE DELETE ON stock_allocations BEGIN SELECT RAISE(ABORT,'stock_allocations_retain'); END;
--> statement-breakpoint
CREATE TRIGGER stock_allocations_guard BEFORE UPDATE ON stock_allocations BEGIN SELECT RAISE(ABORT,'stock_allocations_guard'); END;
--> statement-breakpoint
CREATE TRIGGER stock_returns_retain BEFORE DELETE ON stock_returns BEGIN SELECT RAISE(ABORT,'stock_returns_retain'); END;
--> statement-breakpoint
CREATE TRIGGER stock_returns_guard BEFORE UPDATE ON stock_returns WHEN NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by IS NOT OLD.created_by BEGIN SELECT RAISE(ABORT,'stock_returns_guard'); END;
--> statement-breakpoint
CREATE TRIGGER wastage_retain BEFORE DELETE ON wastage BEGIN SELECT RAISE(ABORT,'wastage_retain'); END;
--> statement-breakpoint
CREATE TRIGGER wastage_guard BEFORE UPDATE ON wastage WHEN NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by IS NOT OLD.created_by BEGIN SELECT RAISE(ABORT,'wastage_guard'); END;
--> statement-breakpoint
CREATE TRIGGER cash_settlements_retain BEFORE DELETE ON cash_settlements BEGIN SELECT RAISE(ABORT,'cash_settlements_retain'); END;
--> statement-breakpoint
CREATE TRIGGER cash_settlements_guard BEFORE UPDATE ON cash_settlements WHEN NEW.id<>OLD.id OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR NEW.franchise_id<>OLD.franchise_id OR NEW.created_by IS NOT OLD.created_by BEGIN SELECT RAISE(ABORT,'cash_settlements_guard'); END;
--> statement-breakpoint
CREATE TRIGGER salary_transactions_retain BEFORE DELETE ON salary_transactions BEGIN SELECT RAISE(ABORT,'salary_transactions_retain'); END;
--> statement-breakpoint
CREATE TRIGGER salary_transactions_guard BEFORE UPDATE ON salary_transactions BEGIN SELECT RAISE(ABORT,'salary_transactions_guard'); END;
--> statement-breakpoint
CREATE TRIGGER expenses_retain BEFORE DELETE ON expenses BEGIN SELECT RAISE(ABORT,'expenses_retain'); END;
--> statement-breakpoint
CREATE TRIGGER expenses_guard BEFORE UPDATE ON expenses BEGIN SELECT RAISE(ABORT,'expenses_guard'); END;
--> statement-breakpoint
CREATE TRIGGER stock_ledger_retain BEFORE DELETE ON stock_ledger BEGIN SELECT RAISE(ABORT,'stock_ledger_retain'); END;
--> statement-breakpoint
CREATE TRIGGER stock_ledger_guard BEFORE UPDATE ON stock_ledger BEGIN SELECT RAISE(ABORT,'stock_ledger_guard'); END;
--> statement-breakpoint
CREATE TRIGGER audit_logs_retain BEFORE DELETE ON audit_logs BEGIN SELECT RAISE(ABORT,'audit_logs_retain'); END;
--> statement-breakpoint
CREATE TRIGGER audit_logs_guard BEFORE UPDATE ON audit_logs BEGIN SELECT RAISE(ABORT,'audit_logs_guard'); END;
--> statement-breakpoint
CREATE TRIGGER sync_logs_retain BEFORE DELETE ON sync_logs BEGIN SELECT RAISE(ABORT,'sync_logs_retain'); END;
--> statement-breakpoint
CREATE TRIGGER sync_logs_guard BEFORE UPDATE ON sync_logs BEGIN SELECT RAISE(ABORT,'sync_logs_guard'); END;
--> statement-breakpoint
CREATE TRIGGER staff_only BEFORE INSERT ON staff_profiles WHEN NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.user_id AND role='staff') BEGIN SELECT RAISE(ABORT,'staff_only'); END;
--> statement-breakpoint
CREATE TRIGGER owner_wastage_created_by_INSERT BEFORE INSERT ON wastage WHEN NEW.created_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.created_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_wastage_created_by_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER owner_wastage_created_by_UPDATE BEFORE UPDATE ON wastage WHEN NEW.created_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.created_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_wastage_created_by_UPDATE'); END;
--> statement-breakpoint
CREATE TRIGGER owner_stock_ledger_created_by_INSERT BEFORE INSERT ON stock_ledger WHEN NEW.created_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.created_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_stock_ledger_created_by_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER owner_stock_returns_verified_by_INSERT BEFORE INSERT ON stock_returns WHEN NEW.verified_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.verified_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_stock_returns_verified_by_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER owner_stock_returns_verified_by_UPDATE BEFORE UPDATE ON stock_returns WHEN NEW.verified_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.verified_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_stock_returns_verified_by_UPDATE'); END;
--> statement-breakpoint
CREATE TRIGGER owner_cash_settlements_verified_by_INSERT BEFORE INSERT ON cash_settlements WHEN NEW.verified_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.verified_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_cash_settlements_verified_by_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER owner_cash_settlements_verified_by_UPDATE BEFORE UPDATE ON cash_settlements WHEN NEW.verified_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.verified_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_cash_settlements_verified_by_UPDATE'); END;
--> statement-breakpoint
CREATE TRIGGER owner_daily_sessions_closed_by_INSERT BEFORE INSERT ON daily_sessions WHEN NEW.closed_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.closed_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_daily_sessions_closed_by_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER owner_daily_sessions_closed_by_UPDATE BEFORE UPDATE ON daily_sessions WHEN NEW.closed_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.closed_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_daily_sessions_closed_by_UPDATE'); END;
--> statement-breakpoint
CREATE TRIGGER owner_daily_sessions_reopened_by_INSERT BEFORE INSERT ON daily_sessions WHEN NEW.reopened_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.reopened_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_daily_sessions_reopened_by_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER owner_daily_sessions_reopened_by_UPDATE BEFORE UPDATE ON daily_sessions WHEN NEW.reopened_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.reopened_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_daily_sessions_reopened_by_UPDATE'); END;
--> statement-breakpoint
CREATE TRIGGER owner_expenses_created_by_INSERT BEFORE INSERT ON expenses WHEN NEW.created_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.created_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_expenses_created_by_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER owner_salary_transactions_created_by_INSERT BEFORE INSERT ON salary_transactions WHEN NEW.created_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.created_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_salary_transactions_created_by_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER owner_stock_allocations_created_by_INSERT BEFORE INSERT ON stock_allocations WHEN NEW.created_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.created_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_stock_allocations_created_by_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER owner_purchases_created_by_INSERT BEFORE INSERT ON purchases WHEN NEW.created_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.created_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_purchases_created_by_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER owner_purchases_created_by_UPDATE BEFORE UPDATE ON purchases WHEN NEW.created_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.created_by AND role='owner' AND status='active') BEGIN SELECT RAISE(ABORT,'owner_purchases_created_by_UPDATE'); END;
--> statement-breakpoint
CREATE TRIGGER locked_price BEFORE INSERT ON stock_allocations WHEN EXISTS(SELECT 1 FROM stock_allocations WHERE franchise_id=NEW.franchise_id AND session_id=NEW.session_id AND product_id=NEW.product_id AND selling_paise<>NEW.selling_paise) BEGIN SELECT RAISE(ABORT,'locked_price'); END;
--> statement-breakpoint
CREATE TRIGGER posted_purchase BEFORE UPDATE ON purchases WHEN OLD.status='confirmed' BEGIN SELECT RAISE(ABORT,'posted_purchase'); END;
--> statement-breakpoint
CREATE TRIGGER draft_purchase BEFORE INSERT ON purchases WHEN NEW.status<>'draft' BEGIN SELECT RAISE(ABORT,'draft_purchase'); END;
--> statement-breakpoint
CREATE TRIGGER receipt_total BEFORE UPDATE ON purchases WHEN NEW.status='confirmed' AND NEW.total_paise IS NOT (SELECT sum(unit_paise*qty) FROM purchase_items WHERE franchise_id=NEW.franchise_id AND purchase_id=NEW.id) BEGIN SELECT RAISE(ABORT,'receipt_total'); END;
--> statement-breakpoint
CREATE TRIGGER purchase_lines_INSERT BEFORE INSERT ON purchase_items WHEN EXISTS(SELECT 1 FROM purchases WHERE franchise_id=NEW.franchise_id AND id=NEW.purchase_id AND status='confirmed') BEGIN SELECT RAISE(ABORT,'purchase_lines_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER returns_limit_INSERT BEFORE INSERT ON stock_returns WHEN EXISTS(SELECT 1 FROM stock_allocations a WHERE a.franchise_id=NEW.franchise_id AND a.id=NEW.allocation_id AND (NEW.reported_qty>a.issued_qty OR coalesce(NEW.usable_qty,0)+coalesce((SELECT sum(qty) FROM wastage WHERE franchise_id=NEW.franchise_id AND allocation_id=a.id),0)>a.issued_qty)) BEGIN SELECT RAISE(ABORT,'returns_limit_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER loss_limit_INSERT BEFORE INSERT ON wastage WHEN NEW.allocation_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM stock_allocations a WHERE a.franchise_id=NEW.franchise_id AND a.id=NEW.allocation_id AND a.lot_id IS NEW.lot_id AND a.unit_micro=NEW.unit_micro AND NEW.qty+coalesce((SELECT sum(qty) FROM wastage WHERE franchise_id=NEW.franchise_id AND allocation_id=a.id AND id<>NEW.id),0)+coalesce((SELECT usable_qty FROM stock_returns WHERE franchise_id=NEW.franchise_id AND allocation_id=a.id),0)<=a.issued_qty) BEGIN SELECT RAISE(ABORT,'loss_limit_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER closed_cash_settlements_INSERT BEFORE INSERT ON cash_settlements WHEN EXISTS(SELECT 1 FROM daily_sessions WHERE franchise_id=NEW.franchise_id AND status='closed' AND (id=NEW.session_id)) BEGIN SELECT RAISE(ABORT,'closed_cash_settlements_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER closed_stock_returns_INSERT BEFORE INSERT ON stock_returns WHEN EXISTS(SELECT 1 FROM daily_sessions WHERE franchise_id=NEW.franchise_id AND status='closed' AND (id=(SELECT session_id FROM stock_allocations WHERE franchise_id=NEW.franchise_id AND id=NEW.allocation_id))) BEGIN SELECT RAISE(ABORT,'closed_stock_returns_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER closed_wastage_INSERT BEFORE INSERT ON wastage WHEN EXISTS(SELECT 1 FROM daily_sessions WHERE franchise_id=NEW.franchise_id AND status='closed' AND (id=NEW.session_id)) BEGIN SELECT RAISE(ABORT,'closed_wastage_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER closed_stock_allocations_INSERT BEFORE INSERT ON stock_allocations WHEN EXISTS(SELECT 1 FROM daily_sessions WHERE franchise_id=NEW.franchise_id AND status='closed' AND (id=NEW.session_id)) BEGIN SELECT RAISE(ABORT,'closed_stock_allocations_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER closed_expenses_INSERT BEFORE INSERT ON expenses WHEN EXISTS(SELECT 1 FROM daily_sessions WHERE franchise_id=NEW.franchise_id AND status='closed' AND (id=NEW.session_id)) BEGIN SELECT RAISE(ABORT,'closed_expenses_INSERT'); END;
--> statement-breakpoint
CREATE TRIGGER purchase_lines_UPDATE BEFORE UPDATE ON purchase_items WHEN EXISTS(SELECT 1 FROM purchases WHERE franchise_id=NEW.franchise_id AND id=NEW.purchase_id AND status='confirmed') OR NEW.purchase_id<>OLD.purchase_id BEGIN SELECT RAISE(ABORT,'purchase_lines_UPDATE'); END;
--> statement-breakpoint
CREATE TRIGGER returns_limit_UPDATE BEFORE UPDATE ON stock_returns WHEN EXISTS(SELECT 1 FROM stock_allocations a WHERE a.franchise_id=NEW.franchise_id AND a.id=NEW.allocation_id AND (NEW.reported_qty>a.issued_qty OR coalesce(NEW.usable_qty,0)+coalesce((SELECT sum(qty) FROM wastage WHERE franchise_id=NEW.franchise_id AND allocation_id=a.id),0)>a.issued_qty)) BEGIN SELECT RAISE(ABORT,'returns_limit_UPDATE'); END;
--> statement-breakpoint
CREATE TRIGGER loss_limit_UPDATE BEFORE UPDATE ON wastage WHEN NEW.allocation_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM stock_allocations a WHERE a.franchise_id=NEW.franchise_id AND a.id=NEW.allocation_id AND a.lot_id IS NEW.lot_id AND a.unit_micro=NEW.unit_micro AND NEW.qty+coalesce((SELECT sum(qty) FROM wastage WHERE franchise_id=NEW.franchise_id AND allocation_id=a.id AND id<>NEW.id),0)+coalesce((SELECT usable_qty FROM stock_returns WHERE franchise_id=NEW.franchise_id AND allocation_id=a.id),0)<=a.issued_qty) BEGIN SELECT RAISE(ABORT,'loss_limit_UPDATE'); END;
--> statement-breakpoint
CREATE TRIGGER closed_cash_settlements_UPDATE BEFORE UPDATE ON cash_settlements WHEN EXISTS(SELECT 1 FROM daily_sessions WHERE franchise_id=NEW.franchise_id AND status='closed' AND (id=NEW.session_id OR id=OLD.session_id)) BEGIN SELECT RAISE(ABORT,'closed_cash_settlements_UPDATE'); END;
--> statement-breakpoint
CREATE TRIGGER closed_stock_returns_UPDATE BEFORE UPDATE ON stock_returns WHEN EXISTS(SELECT 1 FROM daily_sessions WHERE franchise_id=NEW.franchise_id AND status='closed' AND (id=(SELECT session_id FROM stock_allocations WHERE franchise_id=NEW.franchise_id AND id=NEW.allocation_id) OR id=(SELECT session_id FROM stock_allocations WHERE franchise_id=NEW.franchise_id AND id=OLD.allocation_id))) BEGIN SELECT RAISE(ABORT,'closed_stock_returns_UPDATE'); END;
--> statement-breakpoint
CREATE TRIGGER closed_wastage_UPDATE BEFORE UPDATE ON wastage WHEN EXISTS(SELECT 1 FROM daily_sessions WHERE franchise_id=NEW.franchise_id AND status='closed' AND (id=NEW.session_id OR id=OLD.session_id)) BEGIN SELECT RAISE(ABORT,'closed_wastage_UPDATE'); END;
--> statement-breakpoint
CREATE TRIGGER closed_session BEFORE UPDATE ON daily_sessions WHEN OLD.status='closed' AND (NEW.status<>'reopened' OR NEW.reopen_reason IS NULL OR NEW.staff_id<>OLD.staff_id OR NEW.business_date<>OLD.business_date) BEGIN SELECT RAISE(ABORT,'closed_session'); END;
--> statement-breakpoint
CREATE TRIGGER ledger_closed BEFORE INSERT ON stock_ledger WHEN EXISTS(SELECT 1 FROM daily_sessions WHERE franchise_id=NEW.franchise_id AND id=NEW.session_id AND status='closed') BEGIN SELECT RAISE(ABORT,'ledger_closed'); END;
--> statement-breakpoint
CREATE TRIGGER reverse_exact BEFORE INSERT ON stock_ledger WHEN NEW.reversal_of IS NOT NULL AND NOT EXISTS(SELECT 1 FROM stock_ledger WHERE franchise_id=NEW.franchise_id AND id=NEW.reversal_of AND reversal_of IS NULL AND qty=NEW.qty AND source_id=NEW.source_id AND lot_id IS NEW.lot_id AND session_id IS NEW.session_id AND unit_micro=NEW.unit_micro AND product_id=NEW.product_id AND kind=NEW.kind) BEGIN SELECT RAISE(ABORT,'reverse_exact'); END;
--> statement-breakpoint
CREATE TRIGGER source_receipt BEFORE INSERT ON stock_ledger WHEN NEW.kind='receipt' AND NEW.reversal_of IS NULL AND NOT EXISTS(SELECT 1 FROM purchase_items a JOIN purchases p ON p.franchise_id=a.franchise_id AND p.id=a.purchase_id WHERE a.franchise_id=NEW.franchise_id AND a.product_id=NEW.product_id AND a.id=NEW.source_id AND p.status='confirmed' AND a.qty=NEW.qty AND a.unit_paise*10000=NEW.unit_micro AND NEW.lot_id IS (SELECT id FROM inventory_lots WHERE franchise_id=a.franchise_id AND purchase_item_id=a.id)) BEGIN SELECT RAISE(ABORT,'source_receipt'); END;
--> statement-breakpoint
CREATE TRIGGER source_issue BEFORE INSERT ON stock_ledger WHEN NEW.kind='issue' AND NEW.reversal_of IS NULL AND NOT EXISTS(SELECT 1 FROM stock_allocations a WHERE a.franchise_id=NEW.franchise_id AND a.product_id=NEW.product_id AND a.session_id IS NEW.session_id AND a.lot_id IS NEW.lot_id AND a.unit_micro=NEW.unit_micro AND a.id=NEW.source_id AND a.issued_qty=NEW.qty) BEGIN SELECT RAISE(ABORT,'source_issue'); END;
--> statement-breakpoint
CREATE TRIGGER source_return BEFORE INSERT ON stock_ledger WHEN NEW.kind='return' AND NEW.reversal_of IS NULL AND NOT EXISTS(SELECT 1 FROM stock_returns r JOIN stock_allocations a ON a.franchise_id=r.franchise_id AND a.id=r.allocation_id WHERE a.franchise_id=NEW.franchise_id AND a.product_id=NEW.product_id AND a.session_id IS NEW.session_id AND a.lot_id IS NEW.lot_id AND a.unit_micro=NEW.unit_micro AND r.id=NEW.source_id AND r.usable_qty=NEW.qty) BEGIN SELECT RAISE(ABORT,'source_return'); END;
--> statement-breakpoint
CREATE TRIGGER source_sale BEFORE INSERT ON stock_ledger WHEN NEW.kind='sale' AND NEW.reversal_of IS NULL AND NOT EXISTS(SELECT 1 FROM stock_allocations a JOIN stock_returns r ON a.franchise_id=r.franchise_id AND a.id=r.allocation_id WHERE a.franchise_id=NEW.franchise_id AND a.product_id=NEW.product_id AND a.session_id IS NEW.session_id AND a.lot_id IS NEW.lot_id AND a.unit_micro=NEW.unit_micro AND a.id=NEW.source_id AND a.issued_qty-r.usable_qty-coalesce((SELECT sum(qty) FROM wastage WHERE franchise_id=a.franchise_id AND allocation_id=a.id),0)=NEW.qty) BEGIN SELECT RAISE(ABORT,'source_sale'); END;
--> statement-breakpoint
CREATE TRIGGER source_loss BEFORE INSERT ON stock_ledger WHEN NEW.kind='loss' AND NEW.reversal_of IS NULL AND NOT EXISTS(SELECT 1 FROM wastage a WHERE a.franchise_id=NEW.franchise_id AND a.product_id=NEW.product_id AND a.session_id IS NEW.session_id AND a.lot_id IS NEW.lot_id AND a.unit_micro=NEW.unit_micro AND a.id=NEW.source_id AND a.qty=NEW.qty) BEGIN SELECT RAISE(ABORT,'source_loss'); END;
--> statement-breakpoint
CREATE TRIGGER negative_shop AFTER INSERT ON stock_ledger WHEN NEW.shop_delta<0 AND (SELECT sum(shop_delta) FROM stock_ledger WHERE franchise_id=NEW.franchise_id AND product_id=NEW.product_id AND lot_id IS NEW.lot_id)<0 BEGIN SELECT RAISE(ABORT,'negative_shop'); END;
--> statement-breakpoint
CREATE TRIGGER negative_staff AFTER INSERT ON stock_ledger WHEN NEW.staff_delta<0 AND (SELECT sum(staff_delta) FROM stock_ledger WHERE franchise_id=NEW.franchise_id AND product_id=NEW.product_id AND lot_id IS NEW.lot_id AND session_id=NEW.session_id)<0 BEGIN SELECT RAISE(ABORT,'negative_staff'); END;
--> statement-breakpoint
CREATE TRIGGER duplicate_post BEFORE INSERT ON stock_ledger WHEN NEW.reversal_of IS NULL AND EXISTS(SELECT 1 FROM stock_ledger l WHERE l.franchise_id=NEW.franchise_id AND l.kind=NEW.kind AND l.source_id=NEW.source_id AND l.reversal_of IS NULL AND NOT EXISTS(SELECT 1 FROM stock_ledger r WHERE r.franchise_id=l.franchise_id AND r.reversal_of=l.id)) BEGIN SELECT RAISE(ABORT,'duplicate_post'); END;
--> statement-breakpoint
CREATE TRIGGER reopen_owner BEFORE UPDATE ON daily_sessions WHEN NEW.status='reopened' AND (NEW.reopened_by IS NULL OR NEW.reopen_reason IS NULL) BEGIN SELECT RAISE(ABORT,'reopen_owner'); END;
--> statement-breakpoint
CREATE TRIGGER session_identity BEFORE UPDATE ON daily_sessions WHEN NEW.staff_id<>OLD.staff_id OR NEW.business_date<>OLD.business_date BEGIN SELECT RAISE(ABORT,'session_identity'); END;
--> statement-breakpoint
CREATE TRIGGER session_initial BEFORE INSERT ON daily_sessions WHEN NEW.status<>'allocated' BEGIN SELECT RAISE(ABORT,'session_initial'); END;
--> statement-breakpoint
CREATE TRIGGER close_incomplete BEFORE UPDATE ON daily_sessions WHEN NEW.status='closed' AND (
 OLD.status NOT IN ('pending','reopened') OR
 NOT EXISTS(SELECT 1 FROM cash_settlements WHERE franchise_id=NEW.franchise_id AND session_id=NEW.id AND verified_by IS NOT NULL) OR
 NOT EXISTS(SELECT 1 FROM stock_allocations WHERE franchise_id=NEW.franchise_id AND session_id=NEW.id) OR
 EXISTS(SELECT 1 FROM stock_allocations a LEFT JOIN stock_returns r ON r.franchise_id=a.franchise_id AND r.allocation_id=a.id WHERE a.franchise_id=NEW.franchise_id AND a.session_id=NEW.id AND (r.usable_qty IS NULL OR
 a.issued_qty IS NOT (SELECT sum(staff_delta) FROM stock_ledger l WHERE l.franchise_id=a.franchise_id AND l.source_id=a.id AND l.kind='issue') OR
 0 IS NOT (SELECT sum(staff_delta) FROM stock_ledger l WHERE l.franchise_id=a.franchise_id AND l.session_id=a.session_id AND l.product_id=a.product_id AND l.lot_id IS a.lot_id)))) BEGIN SELECT RAISE(ABORT,'close_incomplete'); END;
--> statement-breakpoint
CREATE TRIGGER session_audit AFTER UPDATE ON daily_sessions WHEN NEW.status<>OLD.status AND NEW.status IN ('closed','reopened') BEGIN INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,before_json,after_json,reason) VALUES(lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6))),NEW.franchise_id,CASE NEW.status WHEN 'closed' THEN NEW.closed_by ELSE NEW.reopened_by END,'daily_sessions',NEW.id,NEW.status,json_object('status',OLD.status,'version',OLD.version,'closed_at',OLD.closed_at,'closed_by',OLD.closed_by),json_object('status',NEW.status,'version',NEW.version,'closed_at',NEW.closed_at,'closed_by',NEW.closed_by),CASE WHEN NEW.status='reopened' THEN NEW.reopen_reason END); END;
--> statement-breakpoint
CREATE TRIGGER identity_stock_returns BEFORE UPDATE ON stock_returns WHEN NEW.allocation_id IS NOT OLD.allocation_id BEGIN SELECT RAISE(ABORT,'identity_stock_returns'); END;
--> statement-breakpoint
CREATE TRIGGER identity_wastage BEFORE UPDATE ON wastage WHEN NEW.session_id IS NOT OLD.session_id OR NEW.allocation_id IS NOT OLD.allocation_id OR NEW.product_id IS NOT OLD.product_id OR NEW.lot_id IS NOT OLD.lot_id OR NEW.business_date IS NOT OLD.business_date OR NEW.unit_micro IS NOT OLD.unit_micro OR NEW.operation_id IS NOT OLD.operation_id BEGIN SELECT RAISE(ABORT,'identity_wastage'); END;
--> statement-breakpoint
CREATE TRIGGER identity_cash_settlements BEFORE UPDATE ON cash_settlements WHEN NEW.session_id IS NOT OLD.session_id OR NEW.operation_id IS NOT OLD.operation_id BEGIN SELECT RAISE(ABORT,'identity_cash_settlements'); END;
--> statement-breakpoint
CREATE TRIGGER identity_devices BEFORE UPDATE ON devices WHEN NEW.user_id IS NOT OLD.user_id OR NEW.device_key IS NOT OLD.device_key BEGIN SELECT RAISE(ABORT,'identity_devices'); END;
--> statement-breakpoint
CREATE TRIGGER identity_staff_profiles BEFORE UPDATE ON staff_profiles WHEN NEW.user_id IS NOT OLD.user_id BEGIN SELECT RAISE(ABORT,'identity_staff_profiles'); END;
--> statement-breakpoint
CREATE TRIGGER identity_purchases BEFORE UPDATE ON purchases WHEN NEW.operation_id IS NOT OLD.operation_id BEGIN SELECT RAISE(ABORT,'identity_purchases'); END;
--> statement-breakpoint
CREATE TRIGGER posted_loss_guard BEFORE UPDATE ON wastage WHEN EXISTS(SELECT 1 FROM stock_ledger l WHERE l.franchise_id=NEW.franchise_id AND l.kind='loss' AND l.source_id=NEW.id AND l.reversal_of IS NULL AND NOT EXISTS(SELECT 1 FROM stock_ledger r WHERE r.franchise_id=l.franchise_id AND r.reversal_of=l.id)) BEGIN SELECT RAISE(ABORT,'posted_loss_guard'); END;
--> statement-breakpoint
CREATE TRIGGER late_lot BEFORE INSERT ON inventory_lots WHEN EXISTS(SELECT 1 FROM stock_ledger WHERE franchise_id=NEW.franchise_id AND kind='receipt' AND source_id=NEW.purchase_item_id) BEGIN SELECT RAISE(ABORT,'late_lot'); END;
--> statement-breakpoint
CREATE TRIGGER posting_date BEFORE INSERT ON stock_ledger WHEN NEW.session_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM daily_sessions WHERE franchise_id=NEW.franchise_id AND id=NEW.session_id AND business_date=NEW.business_date) BEGIN SELECT RAISE(ABORT,'posting_date'); END;
--> statement-breakpoint
CREATE TRIGGER close_posting_mismatch BEFORE UPDATE ON daily_sessions WHEN NEW.status='closed' AND (
 EXISTS(SELECT 1 FROM stock_allocations a JOIN stock_returns r ON r.franchise_id=a.franchise_id AND r.allocation_id=a.id
 WHERE a.franchise_id=NEW.franchise_id AND a.session_id=NEW.id AND r.usable_qty<>coalesce((SELECT -sum(staff_delta) FROM stock_ledger l WHERE l.franchise_id=a.franchise_id AND l.kind='return' AND l.source_id=r.id),0))
 OR EXISTS(SELECT 1 FROM wastage w WHERE w.franchise_id=NEW.franchise_id AND w.session_id=NEW.id AND w.qty<>coalesce((SELECT -sum(staff_delta) FROM stock_ledger l WHERE l.franchise_id=w.franchise_id AND l.kind='loss' AND l.source_id=w.id),0))) BEGIN SELECT RAISE(ABORT,'close_posting_mismatch'); END;
