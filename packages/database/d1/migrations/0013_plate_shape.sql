-- Adds the round plate kulfi shape. SQLite cannot change a CHECK in place, so the
-- shape column is rebuilt: copy into a new column, drop the old, rename.
ALTER TABLE products ADD COLUMN shape_next TEXT NOT NULL DEFAULT 'stick' CHECK(shape_next IN ('stick','pot','plate'));
--> statement-breakpoint
UPDATE products SET shape_next=shape,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE shape<>'stick';
--> statement-breakpoint
ALTER TABLE products DROP COLUMN shape;
--> statement-breakpoint
ALTER TABLE products RENAME COLUMN shape_next TO shape;
