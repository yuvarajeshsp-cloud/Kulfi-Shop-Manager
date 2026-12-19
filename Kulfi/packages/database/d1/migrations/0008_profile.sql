ALTER TABLE franchises ADD COLUMN address TEXT;
--> statement-breakpoint
ALTER TABLE franchises ADD COLUMN contact TEXT;
--> statement-breakpoint
ALTER TABLE franchises ADD COLUMN logo TEXT;
--> statement-breakpoint
ALTER TABLE franchises ADD COLUMN loss_presets TEXT CHECK(loss_presets IS NULL OR json_valid(loss_presets));
