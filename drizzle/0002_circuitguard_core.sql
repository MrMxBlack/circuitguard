DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE system_state (id INTEGER PRIMARY KEY, operational_state TEXT NOT NULL, identity_available INTEGER NOT NULL, policy_available INTEGER NOT NULL, enforcement_available INTEGER NOT NULL, approval_available INTEGER NOT NULL, verifier_available INTEGER NOT NULL, revocation_uncertain INTEGER NOT NULL, build_version TEXT NOT NULL, updated_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE agents (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, name TEXT NOT NULL, issuer_id TEXT NOT NULL, owner_id TEXT NOT NULL, public_key_ref TEXT NOT NULL, agent_type TEXT NOT NULL, capabilities TEXT NOT NULL, environment TEXT NOT NULL, status TEXT NOT NULL, version INTEGER NOT NULL, revocation_ref TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE delegations (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, parent_agent_id TEXT NOT NULL, child_agent_id TEXT NOT NULL, scopes TEXT NOT NULL, resource_restrictions TEXT NOT NULL, audience TEXT NOT NULL, max_depth INTEGER NOT NULL, depth INTEGER NOT NULL, status TEXT NOT NULL, expires_at INTEGER NOT NULL, signature TEXT NOT NULL, revocation_ref TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE policies (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, name TEXT NOT NULL, version INTEGER NOT NULL, status TEXT NOT NULL, rules_json TEXT NOT NULL, compiled_digest TEXT NOT NULL, created_by TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE resources (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL, value INTEGER NOT NULL, version INTEGER NOT NULL, status TEXT NOT NULL, exports INTEGER NOT NULL, updated_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE authorizations (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, principal_id TEXT NOT NULL, agent_id TEXT NOT NULL, delegation_id TEXT NOT NULL, action_type TEXT NOT NULL, resource_id TEXT NOT NULL, resource_version INTEGER NOT NULL, scope TEXT NOT NULL, audience TEXT NOT NULL, policy_version INTEGER NOT NULL, context_digest TEXT NOT NULL, approval_id TEXT NOT NULL, nonce TEXT NOT NULL, idempotency_key TEXT NOT NULL, decision TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL, amount INTEGER NOT NULL, action_digest TEXT NOT NULL, issued_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, revocation_ref TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE approvals (id TEXT PRIMARY KEY, authorization_id TEXT NOT NULL, tenant_id TEXT NOT NULL, agent_id TEXT NOT NULL, principal_id TEXT NOT NULL, action_type TEXT NOT NULL, resource_id TEXT NOT NULL, action_digest TEXT NOT NULL, policy_version INTEGER NOT NULL, side_effect TEXT NOT NULL, status TEXT NOT NULL, expires_at INTEGER NOT NULL, decided_by TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE executions (id TEXT PRIMARY KEY, authorization_id TEXT NOT NULL, tenant_id TEXT NOT NULL, agent_id TEXT NOT NULL, action_type TEXT NOT NULL, resource_id TEXT NOT NULL, status TEXT NOT NULL, outcome_mode TEXT NOT NULL, idempotency_key TEXT NOT NULL, detail TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE evidence (id TEXT PRIMARY KEY, seq INTEGER NOT NULL, request_id TEXT NOT NULL, authorization_id TEXT NOT NULL, execution_id TEXT NOT NULL, tenant_id TEXT NOT NULL, principal_id TEXT NOT NULL, agent_id TEXT NOT NULL, delegation_digest TEXT NOT NULL, action_digest TEXT NOT NULL, resource_digest TEXT NOT NULL, policy_version INTEGER NOT NULL, decision TEXT NOT NULL, enforcement_result TEXT NOT NULL, execution_status TEXT NOT NULL, prev_hash TEXT NOT NULL, hash TEXT NOT NULL, signature TEXT NOT NULL, key_id TEXT NOT NULL, checkpoint_ref TEXT NOT NULL, integrity_status TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE audit_events (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, actor TEXT NOT NULL, event TEXT NOT NULL, detail TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE checkpoints (id TEXT PRIMARY KEY, evidence_seq INTEGER NOT NULL, root_hash TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE test_runs (id TEXT PRIMARY KEY, results_json TEXT NOT NULL, passed INTEGER NOT NULL, failed INTEGER NOT NULL, not_verified INTEGER NOT NULL, created_at INTEGER NOT NULL);
