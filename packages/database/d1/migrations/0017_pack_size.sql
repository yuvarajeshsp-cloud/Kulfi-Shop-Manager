-- Pieces per pack for each product. Purchases are bought in whole packs, so a
-- purchase line's quantity (in pieces) must be a multiple of the pack size.
ALTER TABLE products ADD COLUMN pack_size INTEGER NOT NULL DEFAULT 1 CHECK(typeof(pack_size)='integer' AND pack_size BETWEEN 1 AND 1000);
--> statement-breakpoint
CREATE TRIGGER purchase_items_whole_packs BEFORE INSERT ON purchase_items
WHEN NEW.qty % (SELECT pack_size FROM products WHERE franchise_id=NEW.franchise_id AND id=NEW.product_id) <> 0
BEGIN SELECT RAISE(ABORT,'purchase_whole_packs'); END;
