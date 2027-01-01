# Blueprint summary

Master Blueprint v1.0, proposed design baseline, 2026-12-26. This summary
carries the consolidated baseline the prototype implements. The original
Core 10 definitions, Candidate Registry 1 to 153, INV-01 to INV-12 and the
Six Upgrade specifications await Phase 0 source verification. Nothing here
is source verified yet, and contents that are not known are not invented.

Product identity: CIRCUITGUARD, agentic security infrastructure, the
verifiable security infrastructure. Slogan: Trust Nothing. Verify
Everything. Brand statement: Where Every Action Must Earn Its Authority.
Verification ecosystem: CIRCUITGUARD Proof. Developer ecosystem:
CIRCUITGUARD Developer Network.

## Core 10, existing components only

No new engine. No new candidate.

| ID | Component | Responsibility |
| --- | --- | --- |
| C01 | Policy Compiler | Compiles policy. Cannot grant permission. |
| C02 | Circuit Identity | Verifies identity. Cannot create permission. |
| C03 | Deterministic Execution | Runs controlled execution. |
| C04 | Stateful Policy | Context-aware policy evaluation. |
| C05 | Agent Interception Gateway | Intercepts every action. The only execution path. |
| C06 | Human Approval | Action-bound human approval. |
| C07 | Execution Enforcement | Allow and block enforcement. |
| C08 | Evidence / Receipt | Generates evidence. Cannot be its own sole verifier. |
| C09 | Replay / Verification | Verifies evidence. Cannot authorize execution. |
| C10 | Policy Lifecycle | Policy version and lifecycle. |

Plane mapping: A Control C01 C02 C04 C06 C10 · B Execution C03 C05 C07 ·
C Assurance C08 C09.

## Security Assurance Layers SAL-01 to SAL-10

Cross-cutting assurance layers over the existing Core 10, not new engines.

| ID | Layer |
| --- | --- |
| SAL-01 | Complete Mediation |
| SAL-02 | Confused Deputy Protection |
| SAL-03 | TOCTOU Protection |
| SAL-04 | Security Degradation Detection |
| SAL-05 | Identity & Delegation Assurance |
| SAL-06 | Context & Memory Integrity |
| SAL-07 | Execution Isolation |
| SAL-08 | Evidence Integrity |
| SAL-09 | Independent Verification |
| SAL-10 | Failure & Recovery Assurance |

## Threat baseline TG-01 to TG-10

Initial threat baseline, not an exhaustive threat catalogue.

| ID | Threat group | Control focus |
| --- | --- | --- |
| TG-01 | Goal Hijacking | Context provenance |
| TG-02 | Tool Misuse | Tool scope enforcement |
| TG-03 | Identity Abuse | Delegation binding |
| TG-04 | Supply Chain | Artifact provenance |
| TG-05 | Unexpected Execution | Execution isolation |
| TG-06 | Memory Poisoning | Context integrity |
| TG-07 | Inter-Agent Attack | Message authentication |
| TG-08 | Cascading Failure | Limits and containment |
| TG-09 | Human Trust Exploitation | Action-bound approval |
| TG-10 | Rogue Agent | Revocation and quarantine |

## Proposed invariants INV-A to INV-J

Proposed implementation invariants only. They do not replace original
INV-01 to INV-12, whose exact wording is pending source recovery.

| ID | Invariant |
| --- | --- |
| INV-A | Protected action never runs without enforcement |
| INV-B | Agent identity stays separate |
| INV-C | Delegation cannot increase authority |
| INV-D | Authorization is action and resource bound |
| INV-E | Expired, revoked or replayed authorization is rejected |
| INV-F | Execution-time revalidation is mandatory |
| INV-G | Untrusted context creates no authority |
| INV-H | Execution and verification stay separate |
| INV-I | Critical dependency failure blocks protected action |
| INV-J | Incomplete evidence is never called verified |

## Candidate and Six Upgrade reconciliation

Candidate Registry boundary 1 to 153, pending reconciliation. Known
statuses only. Candidate 101, 103 and 153 merge pending. Candidate 149,
150 and 152 keep. Candidate 151 is the Verification Module. Candidate 153
is also the Residual Side-effect Recovery proposal; the dual status must
be resolved from source, not by assumption. New candidate: not permitted.
New engine: not permitted.

Six Upgrades, all source reconciliation pending, scope must not change
without the original specification: Enforcement Coverage Proof, Structured Decision Evidence, Continuous Re-certification, Independent Execution-Boundary Assurance, Cross-Organization Trust Anchor, Cross-Threat Evaluation.

## Roadmap Phase 0 to Phase 7

| Phase | Name | Scope |
| --- | --- | --- |
| Phase 0 | Source Reconciliation | Verify Core 10, Candidate 1-153, INV-01-12, Six Upgrades and pending merges. Source documents pending. |
| Phase 1 | Security Foundation | Identity, delegation, policy, tenant isolation, key management. |
| Phase 2 | Enforcement | Interception, authorization, approval, execution, TOCTOU protection. |
| Phase 3 | Evidence | Signed receipts, integrity checkpoints, independent verifier. |
| Phase 4 | Recovery | Reconciliation, quarantine, backup, restore, incident handling. |
| Phase 5 | Developer Network | SDK, APIs, adapters, sandbox, conformance suite. |
| Phase 6 | Independent Assurance | Security review, penetration testing, acceptance tests, release gates. |
| Phase 7 | Optional Ecosystem Integration | Optional TapeOut proof anchoring and optional BEM workflows. |

Phase 0 is blocked here. Release states: NOT_READY, INTERNAL_TEST,
SECURITY_REVIEW, RELEASE_CANDIDATE, PRODUCTION_APPROVED. Current state:
NOT_READY.

## Decision register

CIRCUITGUARD brand preserved. Core 10 preserved. Candidate boundary 1-153.
New engine none. Three-plane architecture and ten assurance layers are
the proposed baseline. Separate agent identity, delegation attenuation,
complete mediation, TOCTOU protection, independent verification, evidence
integrity and recovery assurance are mandatory. TapeOut integration
optional. BEM dependency none. Token is never security authority.
Trademark and domain pending.

## Governance

Roles: Policy Administrator, Identity Administrator, Security Operator,
Execution Operator, Evidence Custodian, Independent Verifier, Auditor.
Policy changes are versioned and immutable, critical changes are reviewed,
revocation history is preserved, rollback is audited, security claims must
be evidence-backed, independent review is mandatory, and critical
invariant failure prohibits release.

TapeOut integration is optional and removable: evidence checkpoint
anchoring and public verification commitments only. Private identity and
private keys never go on-chain. An on-chain hash alone does not prove an
off-chain event.
