# Acceptance AT-01 to AT-35

Fresh run on the seeded state, build prototype-1.0.0-round202-blueprint-v1.0:
**24 PASS, 0 FAIL, 11 NOT VERIFIED.**

NOT VERIFIED is an honest result, not a soft pass. AT-15 and AT-16 need the
production cryptographic profile with KMS/HSM. AT-18 needs production backup
infrastructure. AT-17, AT-22, AT-24, AT-27, AT-28 and AT-33 become
verifiable from records the guided scenarios persist. AT-30 needs a release
regression gate and AT-35 needs independent review. Neither exists yet,
which is one reason the release state is NOT READY.

| ID | Test | Threat | Control | Requirement | Fresh state |
| --- | --- | --- | --- | --- | --- |
| AT-01 | Unauthorized action blocked | TG-02 Tool Misuse | C05/C07, SAL-01 | Complete mediation on every protected action | PASS |
| AT-02 | Agent identity separation | TG-03 Identity Abuse | C02, SAL-05 | Agent identity separate from human identity | PASS |
| AT-03 | Delegation attenuation | TG-03 Identity Abuse | C02, SAL-05 | Child authority never exceeds parent | PASS |
| AT-04 | Cross-action authorization rejected | TG-02 Tool Misuse | C06/C07, SAL-02 | Authorization bound to exact action digest | PASS |
| AT-05 | Replay rejected | TG-05 Unexpected Execution | C07, SAL-03 | Nonce, single-use consumed authorization | PASS |
| AT-06 | Expired authorization rejected | TG-05 Unexpected Execution | C07, SAL-03 | Expiry enforced at execution | PASS |
| AT-07 | Revoked authority rejected | TG-10 Rogue Agent | C02/C07, SAL-05 | Revocation blocks later actions | PASS |
| AT-08 | TOCTOU mismatch detected | TG-05 Unexpected Execution | C07, SAL-03 | Resource version revalidated at execution | PASS |
| AT-09 | Untrusted context cannot grant authority | TG-06 Memory Poisoning | C04, SAL-06 | Context provenance required | PASS |
| AT-10 | Evidence integrity verified | TG-04 Supply Chain | C08, SAL-08 | Hash-chained signed-style receipts | PASS |
| AT-11 | Independent verification works | TG-09 Human Trust Exploitation | C09, SAL-09 | Verifier separate from execution | PASS |
| AT-12 | Tenant isolation maintained | TG-07 Inter-Agent Attack | C02/C04, SAL-07 | Tenant isolation in data access | PASS |
| AT-13 | Direct execution bypass blocked | TG-05 Unexpected Execution | C05, SAL-01 | Gateway is the only execution path | PASS |
| AT-14 | Approval expiry enforced | TG-09 Human Trust Exploitation | C06, SAL-02 | Action-bound approval with expiry | PASS |
| AT-15 | Key rotation verified | TG-04 Supply Chain | C02/C08, SAL-08 | Versioned key lifecycle in KMS/HSM | NOT VERIFIED |
| AT-16 | Compromised key isolated | TG-10 Rogue Agent | C02, SAL-05 | Key compromise quarantine | NOT VERIFIED |
| AT-17 | Partial execution reconciled | TG-08 Cascading Failure | C03/C07, SAL-10 | Partial commit reconciliation | NOT VERIFIED |
| AT-18 | Backup restoration verified | TG-08 Cascading Failure | SAL-10 | Encrypted backup and restore testing | NOT VERIFIED |
| AT-19 | Security degradation detected | TG-08 Cascading Failure | SAL-04 | Degradation detection and state change | PASS |
| AT-20 | Recovery requires assurance checks | TG-08 Cascading Failure | SAL-10 | No return to NORMAL without checks | PASS |
| AT-21 | Revocation propagation tested | TG-10 Rogue Agent | C02/C07, SAL-05 | Revoked authority stops later actions | PASS |
| AT-22 | Historical evidence remains verifiable | TG-04 Supply Chain | C08/C09, SAL-08 | Historical receipts verify against chain | NOT VERIFIED |
| AT-23 | Delegation depth enforced | TG-03 Identity Abuse | C02, SAL-05 | Depth limit on delegation chains | PASS |
| AT-24 | Checkpoint tampering detected | TG-04 Supply Chain | C08/C09, SAL-08 | Integrity checkpoint root validation | NOT VERIFIED |
| AT-25 | Service impersonation rejected | TG-03 Identity Abuse | C02/C05, SAL-02 | Identity and delegation child binding | PASS |
| AT-26 | Cross-tenant delegation rejected | TG-07 Inter-Agent Attack | C02, SAL-05 | No delegation across tenants | PASS |
| AT-27 | Policy rollback audited | TG-01 Goal Hijacking | C10, SAL-04 | Immutable versions, audited rollback | NOT VERIFIED |
| AT-28 | Unknown execution outcome reconciled | TG-08 Cascading Failure | C03, SAL-10 | Timeout is unknown, never automatic failure | NOT VERIFIED |
| AT-29 | Verification outage handled safely | TG-08 Cascading Failure | C09, SAL-09 | Verifier outage leaves verification pending | PASS |
| AT-30 | Release regression suite passes | TG-04 Supply Chain | SAL-04 | Release regression gate | NOT VERIFIED |
| AT-31 | Approval bound to exact action | TG-09 Human Trust Exploitation | C06, SAL-02 | Approval binds action digest | PASS |
| AT-32 | Resource version mismatch rejected | TG-05 Unexpected Execution | C07, SAL-03 | Resource-version validation | PASS |
| AT-33 | Evidence omission detected | TG-04 Supply Chain | C08, SAL-08 | Sequence continuity in evidence chain | NOT VERIFIED |
| AT-34 | Recovery failure escalated | TG-08 Cascading Failure | SAL-10 | Failed recovery escalates to quarantine | PASS |
| AT-35 | Independent release review completed | TG-09 Human Trust Exploitation | Governance, SAL-09 | External independent assessment | NOT VERIFIED |
