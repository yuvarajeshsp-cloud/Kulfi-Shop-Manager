-- Flavour colour and kulfi shape, drawn as a small glyph beside each product.
ALTER TABLE products ADD COLUMN colour TEXT CHECK(colour IS NULL OR (length(colour)=7 AND colour GLOB '#[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]'));
--> statement-breakpoint
ALTER TABLE products ADD COLUMN shape TEXT NOT NULL DEFAULT 'stick' CHECK(shape IN ('stick','pot'));
