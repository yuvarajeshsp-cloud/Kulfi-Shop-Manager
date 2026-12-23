-- A day's issued quantity can be raised before the day is closed: the extra
-- is a second allocation line for the same product and stock batch, so the
-- one-line-per-batch rule becomes a plain lookup index. The app still sends
-- each product once per stock-out, and every line keeps its own issue movement.
DROP INDEX ix_stock_allocations_session_id_product_id_lot_id;
--> statement-breakpoint
CREATE INDEX ix_stock_allocations_session_id_product_id_lot_id ON stock_allocations(franchise_id,session_id,product_id,coalesce(lot_id,''));
