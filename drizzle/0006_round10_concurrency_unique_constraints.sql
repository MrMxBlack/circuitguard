CREATE UNIQUE INDEX evidence_seq_unique ON evidence (seq);
--> statement-breakpoint
CREATE UNIQUE INDEX authorizations_idempotency_key_unique ON authorizations (idempotency_key);
--> statement-breakpoint
CREATE UNIQUE INDEX policies_tenant_version_unique ON policies (tenant_id, version);
--> statement-breakpoint
CREATE UNIQUE INDEX signing_keys_version_unique ON signing_keys (version);
