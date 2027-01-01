CREATE TABLE resource_versions (id TEXT PRIMARY KEY, resource_id TEXT NOT NULL, tenant_id TEXT NOT NULL, version INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, before_digest TEXT NOT NULL, after_digest TEXT NOT NULL, before_value INTEGER NOT NULL, after_value INTEGER NOT NULL, before_status TEXT NOT NULL, after_status TEXT NOT NULL, evidence_ref TEXT NOT NULL, prev_hash TEXT NOT NULL, hash TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX resource_versions_resource_idx ON resource_versions (resource_id, created_at);
