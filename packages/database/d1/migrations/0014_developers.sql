-- Developer admin accounts: owner-role users listed here, invited by a one-time link.
CREATE TABLE developers (
 franchise_id TEXT NOT NULL REFERENCES franchises(id),
 user_id TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY(franchise_id,user_id),
 FOREIGN KEY(franchise_id,user_id) REFERENCES users(franchise_id,id)
) STRICT;
--> statement-breakpoint
CREATE TRIGGER developers_owner_role BEFORE INSERT ON developers WHEN NOT EXISTS(SELECT 1 FROM users WHERE franchise_id=NEW.franchise_id AND id=NEW.user_id AND role='owner') OR EXISTS(SELECT 1 FROM auth_installation WHERE owner_id=NEW.user_id) BEGIN SELECT RAISE(ABORT,'developers_owner_role'); END;
--> statement-breakpoint
CREATE TRIGGER developers_retain BEFORE DELETE ON developers BEGIN SELECT RAISE(ABORT,'developers_retain'); END;
--> statement-breakpoint
CREATE TABLE developer_invites (
 token_hash TEXT PRIMARY KEY NOT NULL CHECK(length(token_hash)=64),
 franchise_id TEXT NOT NULL REFERENCES franchises(id),
 expires_ms INTEGER NOT NULL,
 used_at TEXT
) STRICT;
