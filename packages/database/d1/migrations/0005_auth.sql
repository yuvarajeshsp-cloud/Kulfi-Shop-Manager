CREATE TABLE auth_installation (
 id INTEGER PRIMARY KEY CHECK(id=1),
 franchise_id TEXT NOT NULL UNIQUE REFERENCES franchises(id),
 owner_id TEXT NOT NULL,
 principal_hash TEXT NOT NULL,
 FOREIGN KEY(franchise_id,owner_id) REFERENCES users(franchise_id,id)
) STRICT;
--> statement-breakpoint
CREATE TABLE auth_sessions (
 token_hash TEXT PRIMARY KEY NOT NULL,
 principal_hash TEXT NOT NULL,
 franchise_id TEXT NOT NULL,
 user_id TEXT NOT NULL,
 device_id TEXT NOT NULL,
 expires INTEGER NOT NULL,
 FOREIGN KEY(franchise_id,user_id) REFERENCES users(franchise_id,id),
 FOREIGN KEY(franchise_id,device_id) REFERENCES devices(franchise_id,id)
) STRICT;
--> statement-breakpoint
CREATE INDEX auth_session_user ON auth_sessions(franchise_id,user_id);
--> statement-breakpoint
CREATE INDEX auth_session_expiry ON auth_sessions(expires);
--> statement-breakpoint
CREATE TABLE auth_limits (
 bucket TEXT PRIMARY KEY NOT NULL,
 attempts INTEGER NOT NULL,
 until_ms INTEGER NOT NULL
) STRICT;
--> statement-breakpoint
ALTER TABLE staff_profiles ADD COLUMN offline_hours INTEGER NOT NULL DEFAULT 0 CHECK(offline_hours IN (0,8,12,24));
--> statement-breakpoint
CREATE TRIGGER auth_invalidate AFTER UPDATE OF auth_ref,status ON users
WHEN NEW.auth_ref IS NOT OLD.auth_ref OR NEW.status<>OLD.status
BEGIN
 DELETE FROM auth_sessions WHERE franchise_id=NEW.franchise_id AND user_id=NEW.id;
 UPDATE devices SET version=version+1,offline_until=NULL,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE franchise_id=NEW.franchise_id AND user_id=NEW.id AND revoked_at IS NULL;
END;
--> statement-breakpoint
CREATE TRIGGER auth_device_block AFTER UPDATE OF revoked_at ON devices WHEN NEW.revoked_at IS NOT NULL
BEGIN
 DELETE FROM auth_sessions WHERE franchise_id=NEW.franchise_id AND device_id=NEW.id;
END;
