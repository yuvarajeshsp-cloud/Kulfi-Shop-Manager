-- Per-account preferences that follow the person across devices and sign-ins
-- (for now: the report period).
CREATE TABLE user_prefs (
 franchise_id TEXT NOT NULL REFERENCES franchises(id),
 user_id TEXT NOT NULL,
 data TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(data) AND json_type(data)='object' AND length(data)<=4000),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY(franchise_id,user_id),
 FOREIGN KEY(franchise_id,user_id) REFERENCES users(franchise_id,id)
) STRICT;
