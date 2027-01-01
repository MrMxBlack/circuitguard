# Architecture

CIRCUITGUARD is an independent deterministic control layer for existing
agent ecosystems. It is not a chatbot, marketplace, orchestration platform,
mere API gateway, mere monitoring tool, token-dependent authorization
system, or custom cryptography laboratory.

## Three planes

Authority, enforcement and proof are separate trust boundaries, so one
administrator cannot change policy, alter evidence and declare the altered
evidence valid. No component may exceed its own authority boundary.

### A · Control Plane: identity, policy, delegation

- C01 Policy Compiler. Compiles policy. Cannot grant permission.
- C02 Circuit Identity. Verifies identity. Cannot create permission.
  Agent identity stays separate from human identity.
- C04 Stateful Policy. Context-aware policy evaluation. Untrusted context
  creates no authority.
- C06 Human Approval. Approval binds to one exact action digest and can
  never be reused.
- C10 Policy Lifecycle. Policy versions are immutable. Rollback activates
  a previous version as a full audited record.

Delegation runs human or organization to parent agent to child agent.
Child authority can never exceed the parent, depth is derived from the
real delegation chain, and cross-tenant delegation is rejected.

### B · Execution Plane: controlled execution

- C03 Deterministic Execution.
- C05 Agent Interception Gateway. Intercepts every action. The only
  execution path.
- C07 Execution Enforcement. Allow and block enforcement.

Decisions are ALLOW, DENY, REQUIRE_APPROVAL and INDETERMINATE. An
authorization is bound to one action and one resource version, expires in
five minutes and is single use. Execution revalidates identity, delegation,
policy, approval and resource version at the moment it runs, so a resource
change after authorization blocks as a TOCTOU mismatch. Direct execution
with no authorization is blocked and written to evidence. A partial commit
or an unknown timeout goes to reconciliation, never to silent success or
automatic failure.

### C · Assurance Plane: evidence and verification

- C08 Evidence / Receipt. Hash-chained evidence records. Cannot be its
  own sole verifier.
- C09 Replay / Verification. The CIRCUITGUARD Proof verifier recomputes
  the chain independently of execution and cannot authorize anything.

Incomplete evidence is never called verified. A verifier outage leaves
verification pending as INDETERMINATE, never VERIFIED.

## Lifecycle

REQUESTED, IDENTITY_VERIFIED, POLICY_EVALUATED, APPROVAL_PENDING,
AUTHORIZED, PRE_EXECUTION_REVALIDATION, EXECUTING, COMPLETED or
PARTIALLY_COMMITTED, RECONCILIATION, EVIDENCE_FINALIZED, VERIFICATION.
Terminal states: DENIED, FAILED, QUARANTINED, RECOVERED, VERIFIED.

Operational states: NORMAL, DEGRADED, RESTRICTED, QUARANTINED, RECOVERY.
There is no direct return to NORMAL from quarantine or recovery; recovery
runs identity, policy, enforcement, approval, verifier, revocation,
evidence and reconciliation checks first.

## Data

Core entities: Tenant, Principal, Agent, Delegation, Policy,
PolicyVersion, Authorization, Approval, Execution, Evidence, Receipt,
Revocation, Recovery, AuditEvent, IntegrityCheckpoint. Tenant isolation is
enforced at data level, policy versions are immutable, revocation history
is never deleted, and secrets are never stored in plaintext. In this
prototype all entities live in one internal store; the separated
production topology is a Phase 0 deployment decision, not yet built.

## Visitor boundary in the shared demo

The 83 server actions are inventoried by class: 29 read, 14 guided demo
writes, 40 destructive admin. Destructive admin actions (reset, backup
restore, tamper simulation, operational state, revocation, key lifecycle,
owner records) require the verified owner signal on the server and are
blocked before any write otherwise. Read views, verification and guided
scenarios stay open. The prototype signing formula was removed from every
client panel before public preparation; forged evidence verifies INVALID.

## Proposed API surface

/v1/agents, /v1/delegations, /v1/policies, /v1/authorize, /v1/approvals,
/v1/executions, /v1/revocations, /v1/evidence, /v1/verify, /v1/recovery,
/v1/health. This is the proposed blueprint contract. The prototype
implements the same lifecycle through internal actions; the /v1 contract
is not a deployed public API, and the SDK is never a trusted enforcement
boundary. Current conformance level: NONE, below Integration Compatible.
Using an SDK is not security certification.

## Cryptography, honestly

No custom primitives. The design calls for canonical serialization,
standard signatures and hashing, authenticated encryption, KMS/HSM key
custody, secure randomness, nonce plus expiry replay protection, versioned
key rotation and cryptographic agility. The production profile freezes in
Phase 0. What runs today is a prototype hash chain with a versioned
prototype key lifecycle. It is not production cryptography, and AT-15 and
AT-16 stay NOT VERIFIED because of it.
