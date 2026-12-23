-- Shop-wide switch for the Usable and Lost columns of a sales day. Off by
-- default: everything returned goes back to stock. Days that already have
-- lost pieces recorded keep showing them.
ALTER TABLE franchises ADD COLUMN track_losses INTEGER NOT NULL DEFAULT 0 CHECK(track_losses IN (0,1));
