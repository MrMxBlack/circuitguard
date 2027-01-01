import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const systemState = sqliteTable("system_state", {
  id: integer("id").primaryKey(),
  operationalState: text("operational_state").notNull(),
  identityAvailable: integer("identity_available").notNull(),
  policyAvailable: integer("policy_available").notNull(),
  enforcementAvailable: integer("enforcement_available").notNull(),
  approvalAvailable: integer("approval_available").notNull(),
  verifierAvailable: integer("verifier_available").notNull(),
  revocationUncertain: integer("revocation_uncertain").notNull(),
  buildVersion: text("build_version").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const agents = sqliteTable("agents", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  name: text("name").notNull(),
  issuerId: text("issuer_id").notNull(),
  ownerId: text("owner_id").notNull(),
  publicKeyRef: text("public_key_ref").notNull(),
  agentType: text("agent_type").notNull(),
  capabilities: text("capabilities").notNull(),
  environment: text("environment").notNull(),
  status: text("status").notNull(),
  version: integer("version").notNull(),
  revocationRef: text("revocation_ref").notNull(),
  expiresAt: integer("expires_at").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const delegations = sqliteTable("delegations", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  parentAgentId: text("parent_agent_id").notNull(),
  childAgentId: text("child_agent_id").notNull(),
  /* Round 22 (S-61): chain link to the parent delegation this record
     was derived from. Empty means a root delegation at derived depth
     1. Depth is derived from this chain, never asserted. */
  parentDelegationId: text("parent_delegation_id").notNull().default(""),
  scopes: text("scopes").notNull(),
  resourceRestrictions: text("resource_restrictions").notNull(),
  audience: text("audience").notNull(),
  maxDepth: integer("max_depth").notNull(),
  depth: integer("depth").notNull(),
  status: text("status").notNull(),
  expiresAt: integer("expires_at").notNull(),
  signature: text("signature").notNull(),
  revocationRef: text("revocation_ref").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const policies = sqliteTable("policies", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  name: text("name").notNull(),
  version: integer("version").notNull(),
  status: text("status").notNull(),
  rulesJson: text("rules_json").notNull(),
  compiledDigest: text("compiled_digest").notNull(),
  createdBy: text("created_by").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const resources = sqliteTable("resources", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  value: integer("value").notNull(),
  version: integer("version").notNull(),
  status: text("status").notNull(),
  exports: integer("exports").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const authorizations = sqliteTable("authorizations", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  principalId: text("principal_id").notNull(),
  agentId: text("agent_id").notNull(),
  delegationId: text("delegation_id").notNull(),
  actionType: text("action_type").notNull(),
  resourceId: text("resource_id").notNull(),
  resourceVersion: integer("resource_version").notNull(),
  scope: text("scope").notNull(),
  audience: text("audience").notNull(),
  policyVersion: integer("policy_version").notNull(),
  contextDigest: text("context_digest").notNull(),
  approvalId: text("approval_id").notNull(),
  nonce: text("nonce").notNull(),
  idempotencyKey: text("idempotency_key").notNull(),
  decision: text("decision").notNull(),
  reason: text("reason").notNull(),
  status: text("status").notNull(),
  amount: integer("amount").notNull(),
  actionDigest: text("action_digest").notNull(),
  issuedAt: integer("issued_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  revocationRef: text("revocation_ref").notNull(),
});

export const approvals = sqliteTable("approvals", {
  id: text("id").primaryKey(),
  authorizationId: text("authorization_id").notNull(),
  tenantId: text("tenant_id").notNull(),
  agentId: text("agent_id").notNull(),
  principalId: text("principal_id").notNull(),
  actionType: text("action_type").notNull(),
  resourceId: text("resource_id").notNull(),
  actionDigest: text("action_digest").notNull(),
  policyVersion: integer("policy_version").notNull(),
  sideEffect: text("side_effect").notNull(),
  status: text("status").notNull(),
  expiresAt: integer("expires_at").notNull(),
  decidedBy: text("decided_by").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const executions = sqliteTable("executions", {
  id: text("id").primaryKey(),
  authorizationId: text("authorization_id").notNull(),
  tenantId: text("tenant_id").notNull(),
  agentId: text("agent_id").notNull(),
  actionType: text("action_type").notNull(),
  resourceId: text("resource_id").notNull(),
  status: text("status").notNull(),
  outcomeMode: text("outcome_mode").notNull(),
  idempotencyKey: text("idempotency_key").notNull(),
  detail: text("detail").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const evidence = sqliteTable("evidence", {
  id: text("id").primaryKey(),
  seq: integer("seq").notNull(),
  requestId: text("request_id").notNull(),
  authorizationId: text("authorization_id").notNull(),
  executionId: text("execution_id").notNull(),
  tenantId: text("tenant_id").notNull(),
  principalId: text("principal_id").notNull(),
  agentId: text("agent_id").notNull(),
  delegationDigest: text("delegation_digest").notNull(),
  actionDigest: text("action_digest").notNull(),
  resourceDigest: text("resource_digest").notNull(),
  policyVersion: integer("policy_version").notNull(),
  decision: text("decision").notNull(),
  enforcementResult: text("enforcement_result").notNull(),
  executionStatus: text("execution_status").notNull(),
  prevHash: text("prev_hash").notNull(),
  hash: text("hash").notNull(),
  signature: text("signature").notNull(),
  keyId: text("key_id").notNull(),
  checkpointRef: text("checkpoint_ref").notNull(),
  integrityStatus: text("integrity_status").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const auditEvents = sqliteTable("audit_events", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull(),
  actor: text("actor").notNull(),
  event: text("event").notNull(),
  detail: text("detail").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const checkpoints = sqliteTable("checkpoints", {
  id: text("id").primaryKey(),
  evidenceSeq: integer("evidence_seq").notNull(),
  rootHash: text("root_hash").notNull(),
  createdAt: integer("created_at").notNull(),
});

/* Round 4 (S-30): dedicated immutable resource version history.
   Append-only: rows are never edited or deleted by product code; each row
   hash-chains to the previous row for the same resource. */
export const resourceVersions = sqliteTable("resource_versions", {
  id: text("id").primaryKey(),
  resourceId: text("resource_id").notNull(),
  tenantId: text("tenant_id").notNull(),
  version: integer("version").notNull(),
  actor: text("actor").notNull(),
  action: text("action").notNull(),
  beforeDigest: text("before_digest").notNull(),
  afterDigest: text("after_digest").notNull(),
  beforeValue: integer("before_value").notNull(),
  afterValue: integer("after_value").notNull(),
  beforeStatus: text("before_status").notNull(),
  afterStatus: text("after_status").notNull(),
  evidenceRef: text("evidence_ref").notNull(),
  prevHash: text("prev_hash").notNull(),
  hash: text("hash").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const testRuns = sqliteTable("test_runs", {
  id: text("id").primaryKey(),
  resultsJson: text("results_json").notNull(),
  passed: integer("passed").notNull(),
  failed: integer("failed").notNull(),
  notVerified: integer("not_verified").notNull(),
  createdAt: integer("created_at").notNull(),
});

/* Round 6: prototype signing key lifecycle. Versioned prototype keys only;
   no key material is stored, no KMS or HSM exists. Status moves
   active -> retired (rotation) or -> revoked (compromise isolation);
   expired is derived from expiresAt. */
export const signingKeys = sqliteTable("signing_keys", {
  id: text("id").primaryKey(),
  version: integer("version").notNull(),
  keyId: text("key_id").notNull(),
  status: text("status").notNull(),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  retiredAt: integer("retired_at").notNull(),
  revokedAt: integer("revoked_at").notNull(),
  note: text("note").notNull(),
});

/* Round 6: owner phone check pack marks. Real owner records, not internal
   test data: prototype reset never deletes these rows. */
export const ownerChecks = sqliteTable("owner_checks", {
  id: text("id").primaryKey(),
  stepId: text("step_id").notNull(),
  status: text("status").notNull(),
  note: text("note").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

/* Round 6: Phase 0 source reconciliation slots. Append-only records of
   source text the owner received, with date and verdict. Empty slots stay
   NOT VERIFIED; recording a verdict never upgrades the release state.
   Prototype reset never deletes these rows. */
export const reconciliationRecords = sqliteTable("reconciliation_records", {
  id: text("id").primaryKey(),
  itemId: text("item_id").notNull(),
  sourceText: text("source_text").notNull(),
  sourceDate: text("source_date").notNull(),
  verdict: text("verdict").notNull(),
  note: text("note").notNull(),
  createdAt: integer("created_at").notNull(),
});

/* Round 8: incident register. Append-only operational record: prototype
   reset and encrypted backup restore never delete incident rows, because
   an incident must survive its own recovery path to be closed with
   verification evidence. Timeline, state transitions and verification
   results are JSON text written only by incident actions. */
/* Round 12: privacy deletion tombstones. Append-only record that a
   personal-data deletion request was exercised: the subject plaintext is
   never stored here, only its digest, the fields redacted, retained
   digests of altered audit details, and the evidence sequences whose
   principal is digest-only. Jurisdictional review stays NOT VERIFIED. */
export const privacyTombstones = sqliteTable("privacy_tombstones", {
  id: text("id").primaryKey(),
  requestId: text("request_id").notNull(),
  subjectDigest: text("subject_digest").notNull(),
  agentId: text("agent_id").notNull(),
  tenantId: text("tenant_id").notNull(),
  fieldsRedactedJson: text("fields_redacted_json").notNull(),
  retainedDigestsJson: text("retained_digests_json").notNull(),
  evidenceSeqsJson: text("evidence_seqs_json").notNull(),
  status: text("status").notNull(),
  jurisdictionalReview: text("jurisdictional_review").notNull(),
  note: text("note").notNull(),
  createdAt: integer("created_at").notNull(),
  completedAt: integer("completed_at").notNull(),
});

export const incidents = sqliteTable("incidents", {
  id: text("id").primaryKey(),
  code: text("code").notNull(),
  trigger: text("trigger").notNull(),
  status: text("status").notNull(),
  detectionEvidence: text("detection_evidence").notNull(),
  stateTransitionsJson: text("state_transitions_json").notNull(),
  timelineJson: text("timeline_json").notNull(),
  recoveryPath: text("recovery_path").notNull(),
  verificationJson: text("verification_json").notNull(),
  closeVerdict: text("close_verdict").notNull(),
  backupId: text("backup_id").notNull(),
  checkpointRef: text("checkpoint_ref").notNull(),
  tamperedSeq: integer("tampered_seq").notNull(),
  blockedAuthorizationId: text("blocked_authorization_id").notNull(),
  openedAt: integer("opened_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  closedAt: integer("closed_at").notNull(),
});

/* Round 15: near-limit growth session. The pre-growth snapshot is an
   encrypted backup (passphrase never stored) kept server-side between
   the stepwise growth calls, because one action invocation cannot grow
   to the exact character limits inside the worker time limit (measured
   in the Round 15 sandbox run). The row is deleted after rollback
   restore; an interrupted run leaves the row so the pack can roll back
   with the same passphrase instead of staying grown. */
/* Round 16: owner real-phone transport measurements for S-50.
   Append-only: every marked attempt is a new row with the exact size,
   time and result the owner observed on his phone; the latest row per
   step is the current verdict. Prototype reset and encrypted backup
   restore never delete these rows, because a transport measurement
   must survive the restore it measured. The rows are not carried
   inside the encrypted backup. */
export const transportMeasurements = sqliteTable("transport_measurements", {
  id: text("id").primaryKey(),
  stepId: text("step_id").notNull(),
  status: text("status").notNull(),
  observedChars: integer("observed_chars").notNull(),
  observedMs: integer("observed_ms").notNull(),
  resultText: text("result_text").notNull(),
  note: text("note").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const nearLimitSessions = sqliteTable("near_limit_sessions", {
  id: text("id").primaryKey(),
  stamp: text("stamp").notNull(),
  snapshotBackupText: text("snapshot_backup_text").notNull(),
  snapshotEvidence: integer("snapshot_evidence").notNull(),
  snapshotAudit: integer("snapshot_audit").notNull(),
  baselineBundleChars: integer("baseline_bundle_chars").notNull(),
  baselineEvidence: integer("baseline_evidence").notNull(),
  lanesGrown: integer("lanes_grown").notNull(),
  status: text("status").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

/* Round 19: owner design verdicts. Append-only real owner records: the
   owner judged the pre-Round 17 look a normal website, and until now
   there was no slot in the product to record his re-verdict from his
   real phone. Latest row is the current verdict. Prototype reset and
   encrypted backup restore never delete these rows. */
export const designVerdicts = sqliteTable("design_verdicts", {
  id: text("id").primaryKey(),
  verdict: text("verdict").notNull(),
  note: text("note").notNull(),
  buildVersion: text("build_version").notNull(),
  createdAt: integer("created_at").notNull(),
});

/* Round 23: owner phone check mark history. Append-only: every accepted
   mark, clear and confirmed reset writes one row per affected step with
   the previous status, so a fail overwritten by a pass, or marks cleared
   by reset, stay visible as history instead of vanishing. Prototype
   reset and encrypted backup restore never delete these rows. */
export const ownerCheckHistory = sqliteTable("owner_check_history", {
  id: text("id").primaryKey(),
  stepId: text("step_id").notNull(),
  previousStatus: text("previous_status").notNull(),
  status: text("status").notNull(),
  note: text("note").notNull(),
  createdAt: integer("created_at").notNull(),
});
