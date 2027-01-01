CREATE INDEX evidence_authorization_idx ON evidence (authorization_id, seq);
--> statement-breakpoint
CREATE INDEX evidence_execution_idx ON evidence (execution_id, seq);
--> statement-breakpoint
CREATE INDEX evidence_agent_seq_idx ON evidence (agent_id, seq);
--> statement-breakpoint
CREATE INDEX evidence_decision_seq_idx ON evidence (decision, seq);
--> statement-breakpoint
CREATE INDEX evidence_status_seq_idx ON evidence (execution_status, seq);
--> statement-breakpoint
CREATE INDEX evidence_created_idx ON evidence (created_at);
--> statement-breakpoint
CREATE INDEX audit_created_idx ON audit_events (created_at);
--> statement-breakpoint
CREATE INDEX audit_event_created_idx ON audit_events (event, created_at);
--> statement-breakpoint
CREATE INDEX authorizations_issued_idx ON authorizations (issued_at);
--> statement-breakpoint
CREATE INDEX authorizations_status_issued_idx ON authorizations (status, issued_at);
--> statement-breakpoint
CREATE INDEX approvals_authorization_idx ON approvals (authorization_id);
--> statement-breakpoint
CREATE INDEX approvals_status_created_idx ON approvals (status, created_at);
--> statement-breakpoint
CREATE INDEX executions_authorization_idx ON executions (authorization_id, created_at);
--> statement-breakpoint
CREATE INDEX executions_created_idx ON executions (created_at);
--> statement-breakpoint
CREATE INDEX resources_status_updated_idx ON resources (status, updated_at);
--> statement-breakpoint
CREATE INDEX agents_tenant_created_idx ON agents (tenant_id, created_at);
--> statement-breakpoint
CREATE INDEX delegations_status_created_idx ON delegations (status, created_at);
--> statement-breakpoint
CREATE INDEX policies_tenant_status_idx ON policies (tenant_id, status);
--> statement-breakpoint
CREATE INDEX checkpoints_evidence_seq_idx ON checkpoints (evidence_seq);
