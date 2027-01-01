CREATE TABLE signing_keys (id TEXT PRIMARY KEY, version INTEGER NOT NULL, key_id TEXT NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, retired_at INTEGER NOT NULL, revoked_at INTEGER NOT NULL, note TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE owner_checks (id TEXT PRIMARY KEY, step_id TEXT NOT NULL, status TEXT NOT NULL, note TEXT NOT NULL, updated_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE reconciliation_records (id TEXT PRIMARY KEY, item_id TEXT NOT NULL, source_text TEXT NOT NULL, source_date TEXT NOT NULL, verdict TEXT NOT NULL, note TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX reconciliation_item_idx ON reconciliation_records (item_id, created_at);
