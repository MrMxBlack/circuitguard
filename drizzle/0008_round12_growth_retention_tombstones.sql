CREATE TABLE privacy_tombstones (
  id text PRIMARY KEY NOT NULL,
  request_id text NOT NULL,
  subject_digest text NOT NULL,
  agent_id text NOT NULL,
  tenant_id text NOT NULL,
  fields_redacted_json text NOT NULL,
  retained_digests_json text NOT NULL,
  evidence_seqs_json text NOT NULL,
  status text NOT NULL,
  jurisdictional_review text NOT NULL,
  note text NOT NULL,
  created_at integer NOT NULL,
  completed_at integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX privacy_tombstones_subject_idx ON privacy_tombstones (subject_digest);
--> statement-breakpoint
CREATE INDEX audit_created_id_idx ON audit_events (created_at, id);
--> statement-breakpoint
CREATE INDEX resources_name_status_idx ON resources (name, status);
--> statement-breakpoint
CREATE INDEX evidence_principal_seq_idx ON evidence (principal_id, seq);
--> statement-breakpoint
CREATE INDEX authorizations_principal_idx ON authorizations (principal_id);
--> statement-breakpoint
CREATE INDEX approvals_principal_idx ON approvals (principal_id);
--> statement-breakpoint
CREATE INDEX agents_owner_idx ON agents (owner_id);
--> statement-breakpoint
CREATE INDEX delegations_restrictions_idx ON delegations (resource_restrictions);
