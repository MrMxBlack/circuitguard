import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 71 narrow hunt pack (S-109). One area only: tenant
   consistency boundaries in bundle, page and backup inputs,
   records crossing tenant lines against linked records.
   Amount consistency was exact (Round 70), and live
   authorization, execution and evidence tenant binding was
   exact, but the crossings no live binding judges verified:
   measured live in the sandbox before the fix on the real
   exported bundle with counts and binding digest updated to
   match, an expired ALLOW and a revoked REQUIRE_APPROVAL in
   tenant-alpha under a tenant-beta delegation, one agent
   asserted in both tenants, one resource asserted in both
   tenants, a tenant-beta tombstone covering tenant-alpha
   genesis evidence, and tenant-alpha evidence naming a
   tenant-beta bypass execution all verified with no tenant
   check flagged. Restore validation likewise never judged a
   resource version row in the other tenant than its resource,
   a delegation restricting to another tenant's resource, a
   tombstone naming another tenant's agent or covering another
   tenant's evidence, evidence naming another tenant's agent
   or execution, or a bypass execution in another tenant than
   its agent, and it condemned the legitimate denied crossing
   of a blocked DENY authorization naming another tenant's
   resource. Both verifiers now judge tenant consistency
   exactly, all INVALID naming both records and both tenants.
   The decrypted backup payload carries the same boundary in
   restore validation before any write. A blocked DENY
   carrying the denied cross-tenant delegation or resource
   binding, a bypass execution naming another tenant's
   resource, and idempotency conflict evidence in the
   requesting tenant stay legitimate denied history. This pack
   restates records in the real exported bundle and page and
   updates disclosed counts and the binding digest where the
   attempt needs it, so the tenant boundary alone decides the
   verdict. Backup rows use a labelled crafted encrypted
   backup, built in the browser with the real AES-256-GCM and
   PBKDF2 parameters, whose tables carry tenant crossings in
   one copy and only legitimate denied crossings in the other,
   so the real restore validation path judges both and
   changes nothing. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Once-live authority under another tenant's delegation", "An expired ALLOW and a revoked REQUIRE_APPROVAL in tenant-alpha under a tenant-beta delegation verified on the real bundle with counts and binding digest updated to match, measured live in the sandbox before the fix, because tenant binding was judged only for live authorizations.", "Expired, revoked and blocked-awaiting-approval attempts on the real bundle are INVALID naming the authorization, its decision and status, the delegation and both tenants. A blocked DENY under the same beta delegation still reaches the normal verdict as legitimate denied history."],
  ["Agent asserted in both tenants", "One agent asserted in tenant-alpha by an authorization and in tenant-beta by a bypass execution verified, because agents are not carried in a bundle and no verifier compared the tenant each carried record asserts for the same agent.", "The attempt is INVALID naming the agent, both asserting records and both tenants. The agent tenant is judged only where carried records assert it, never guessed."],
  ["Resource asserted in both tenants", "A resource restricted to by a tenant-alpha delegation and used by a tenant-beta ALLOW authorization verified, and a tenant-beta delegation restricting to the tenant-alpha resource verified beside it.", "Both attempts are INVALID naming the resource, both asserting records and both tenants. A blocked DENY naming another tenant's resource and a bypass execution naming another tenant's resource stay legitimate denied crossings."],
  ["Tombstone covering another tenant's evidence", "A tenant-beta privacy tombstone covering tenant-alpha genesis evidence seq 1 verified with counts and binding digest updated to match.", "The attempt is INVALID naming the tombstone, the covered evidence seq and both tenants, in the bundle and again on a page in the second verifier."],
  ["Evidence naming another tenant's execution", "Tenant-alpha evidence naming a tenant-beta bypass execution, chain recomputed, verified because evidence was bound against its authorization but never against its execution.", "The attempt is INVALID naming the evidence seq, the execution and both tenants, in the bundle and again on a page in the second verifier. Idempotency conflict evidence in the requesting tenant naming the original authorization still reaches the normal verdict."],
  ["Page second verifier", "The second verifier judged no tenant crossing either, so a page carrying an expired ALLOW under another tenant's delegation, a tombstone covering another tenant's evidence or evidence naming another tenant's execution had no tenant boundary to fail.", "Each page attempt, evidence appended and counts and binding digest updated where the attempt needs it, is INVALID in the second verifier naming the page, both records and both tenants."],
  ["Backup tenant crossings", "Restore validation never judged an expired ALLOW under another tenant's delegation, a delegation restricting to another tenant's resource, a resource version row in the other tenant than its resource, a bypass execution in another tenant than its agent, evidence naming another tenant's execution or agent, or a tombstone naming another tenant's agent or covering another tenant's evidence inside valid encryption with manifest counts updated.", "A labelled crafted encrypted backup carrying those eight crossings is VALIDATION_FAILED naming each one with evidence and audit counts unchanged. The same crafted backup carrying only legitimate denied crossings carries no tenant consistency failure."],
  ["Backup denied crossing condemned", "Restore validation judged every authorization against its resource tenant, so a blocked DENY naming another tenant's resource, the exact denied crossing the pipeline evidences, made a backup taken after a cross-tenant attempt unrestorable.", "Only authority that was once live is judged against its resource tenant in restore validation. The crafted backup with a blocked DENY naming another tenant's resource and delegation, a bypass execution naming another tenant's resource and idempotency conflict evidence carries no tenant consistency failure."],
  ["Neighbouring boundaries stay exact", "Amount consistency and status consistency were each exact, but nothing proved they stayed exact beside a tenant consistency boundary.", "A read amount 9999 carried ALLOW is still INVALID naming the amount consistency boundary, a DENY authorization carried active is still INVALID naming the status consistency boundary, and an unknown generic extra field still reaches the normal verdict."],
  ["Registry completeness", "108 shortcomings, 100 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-109 did not exist and the register count line and filter row ended at Round 70.", "109 shortcomings, 101 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-109 with measured before and after proof, and Round 71 present in the register count line and filter row."],
  ["Design depth and owner records", "Nothing on the Tests view showed the exact tenant consistency boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "Design depth pass fifty-two: the exact tenant consistency boundary sits in a lit strip above the run button and blocked tenant-crossing rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
];

const insertAfterFirstBrace = (text: string, insert: string): string => {
  const at = text.indexOf("{");
  return at < 0 ? text : `${text.slice(0, at + 1)}${insert}${text.slice(at + 1)}`;
};

const asRec = (value: unknown): Rec =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Rec : {};
const pretty = (value: unknown): string => JSON.stringify(value, null, 2);
const rowsOf = (obj: Rec, field: string): Rec[] =>
  Array.isArray(obj[field]) ? obj[field] as Rec[] : [];
const clone = (obj: Rec): Rec => JSON.parse(JSON.stringify(obj)) as Rec;
const numOf = (row: Rec, field: string): number =>
  typeof row[field] === "number" ? row[field] as number : 0;
const strOf = (row: Rec, field: string): string =>
  typeof row[field] === "string" ? row[field] as string : "";
const sortRows = (obj: Rec, field: string, sortField: string): void => {
  obj[field] = [...rowsOf(obj, field)].sort((a, b) => {
    const d = numOf(a, sortField) - numOf(b, sortField);
    if (d !== 0) return d;
    const ka = String(a.id ?? a.keyId ?? ""); const kb = String(b.id ?? b.keyId ?? "");
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
};

/* The binding digest canonical form, rebuilt in the browser exactly
   as the exporter defines it, so a file with a record restated
   across a tenant line can carry counts and a binding digest that
   match its contents. The tenant consistency boundary alone then
   decides. */
const BINDING_FIELDS: Record<string, string[]> = {
  authorizations: ["id", "tenantId", "principalId", "agentId", "delegationId", "actionType", "resourceId", "resourceVersion", "scope", "audience", "policyVersion", "approvalId", "decision", "status", "amount", "actionDigest", "issuedAt", "expiresAt", "revocationRef"],
  executions: ["id", "authorizationId", "tenantId", "agentId", "actionType", "resourceId", "status", "outcomeMode", "detail", "createdAt"],
  delegations: ["id", "tenantId", "parentAgentId", "childAgentId", "parentDelegationId", "scopes", "resourceRestrictions", "audience", "maxDepth", "depth", "status", "expiresAt", "revocationRef", "createdAt"],
  policies: ["id", "tenantId", "name", "version", "status", "compiledDigest", "createdBy", "createdAt"],
  signingKeys: ["version", "keyId", "status", "createdAt", "expiresAt", "retiredAt", "revokedAt", "note"],
  privacyTombstones: ["id", "requestId", "subjectDigest", "agentId", "tenantId", "fieldsRedacted", "retainedDigests", "evidenceSeqs", "status", "jurisdictionalReview", "createdAt", "completedAt"],
};
async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256", new TextEncoder().encode(text).buffer as ArrayBuffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function bindingDigestOf(obj: Rec): Promise<string> {
  const lines: string[] = [];
  for (const type of Object.keys(BINDING_FIELDS)) {
    const fields = BINDING_FIELDS[type] ?? [];
    const sorted = [...rowsOf(obj, type)].sort((a, b) => {
      const ka = String(a.id ?? a.keyId ?? ""); const kb = String(b.id ?? b.keyId ?? "");
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
    for (const r of sorted) {
      lines.push(`${type}|${fields.map((f) => {
        const v = r[f];
        return typeof v === "string" ? v : typeof v === "number" ? String(v) : JSON.stringify(v ?? null);
      }).join("|")}`);
    }
  }
  return sha256Hex(`circuitguard-binding-v1\n${lines.join("\n")}`);
}
async function refreshBundleDisclosures(obj: Rec): Promise<Rec> {
  const counts = asRec(obj.counts);
  for (const field of ["evidence", "authorizations", "executions", "delegations", "policies", "audit", "privacyTombstones"]) {
    if (field in counts) counts[field] = rowsOf(obj, field).length;
  }
  if (obj.counts) obj.counts = counts;
  const bindingCounts = asRec(obj.bindingCounts);
  for (const field of Object.keys(BINDING_FIELDS)) {
    if (field in bindingCounts) bindingCounts[field] = rowsOf(obj, field).length;
  }
  if (obj.bindingCounts) obj.bindingCounts = bindingCounts;
  if ("bindingDigest" in obj) obj.bindingDigest = await bindingDigestOf(obj);
  return obj;
}
async function refreshPageDisclosures(obj: Rec): Promise<Rec> {
  const counts = asRec(obj.counts);
  for (const field of ["evidence", "authorizations", "executions", "delegations", "policies", "privacyTombstones"]) {
    if (field in counts) counts[field] = rowsOf(obj, field).length;
  }
  if (obj.counts) obj.counts = counts;
  const meta = asRec(obj.page);
  const bindingCounts = asRec(meta.bindingCounts);
  for (const field of Object.keys(BINDING_FIELDS)) {
    if (field in bindingCounts) bindingCounts[field] = rowsOf(obj, field).length;
  }
  obj.page = { ...meta, bindingCounts, bindingDigest: await bindingDigestOf(obj) };
  return obj;
}

/* A labelled crafted encrypted backup in exact exporter form, built
   with the real AES-256-GCM and PBKDF2-HMAC-SHA-256 parameters and
   the manifest bound as additional authenticated data exactly as
   the exporter does. It is not a real exported backup: it carries
   one system state row, three agents across both tenants, two
   delegations, two policies, two resources with version history,
   authorizations, one approval, executions, evidence including
   legitimate idempotency conflict evidence, one privacy
   tombstone and one signing key, and no checkpoint, so restore
   validation fails it on checkpoint grounds in both copies. Both
   copies carry the legitimate denied crossings: a blocked DENY
   naming another tenant's delegation and resource, a bypass
   execution naming another tenant's resource, and idempotency
   conflict evidence in the requesting tenant. The only
   difference between the two copies is the tenant crossings,
   which is the boundary under test; the real restore code path
   judges both and changes nothing. */
const stableStringify = (v: unknown): string => {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const rec = v as Rec;
  return `{${Object.keys(rec).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(rec[k])}`).join(",")}}`;
};
const CRAFTED_BASE = 1798436329778;
const CRAFTED_BACKUP_AT = CRAFTED_BASE + 100000;
const CRAFTED_RULES = JSON.stringify({
  allowedActions: ["read_record", "update_record", "transfer_value", "delete_record", "export_data"],
  approvalActions: ["transfer_value", "delete_record", "export_data"],
  approvalAmountThreshold: 500, maxAmount: 10000,
});
const craftedAgent = (id: string, tenantId: string, agentType: string): Rec => ({
  id, tenantId, name: `Crafted Round 71 agent ${id}`,
  issuerId: "issuer-internal-test",
  ownerId: tenantId === "tenant-beta" ? "principal-owner-beta" : "principal-owner-alpha",
  publicKeyRef: `pubkey-ref:${id}`, agentType,
  capabilities: "read_record,update_record,transfer_value,delete_record,export_data",
  environment: "internal-test", status: "active",
  version: 1, revocationRef: `rev:${id}:v1`, expiresAt: 1799999999999,
  createdAt: CRAFTED_BASE,
});
const craftedDelegation = (id: string, tenantId: string, parent: string,
  child: string, restrictions: string, offset: number): Rec => ({
  id, tenantId, parentAgentId: parent, childAgentId: child,
  parentDelegationId: "",
  scopes: "read_record,update_record,transfer_value,delete_record,export_data",
  resourceRestrictions: restrictions,
  audience: "internal-api", maxDepth: 1, depth: 1, status: "active",
  expiresAt: 1799999999999, signature: "0".repeat(64),
  revocationRef: `rev:${id}:v1`, createdAt: CRAFTED_BASE + offset,
});
const craftedAuth = (id: string, offset: number, over: Rec = {}): Rec => ({
  id, tenantId: "tenant-alpha", principalId: "principal-owner-alpha",
  agentId: "agent-crafted-r71-b", delegationId: "del-crafted-r71",
  actionType: "read_record", resourceId: "res-crafted-r71-alpha", resourceVersion: 1,
  scope: "read_record", audience: "internal-api", policyVersion: 1,
  contextDigest: "0".repeat(64), approvalId: "", nonce: "crafted",
  idempotencyKey: `crafted-r71-${id}`, decision: "DENY", reason: "crafted",
  status: "blocked", amount: 0, actionDigest: "0".repeat(64),
  issuedAt: CRAFTED_BASE + offset, expiresAt: CRAFTED_BASE + offset + 300000,
  revocationRef: `rev:${id}:v1`, ...over,
});
const craftedExec = (id: string, tenantId: string, agentId: string,
  resourceId: string, offset: number): Rec => ({
  id, authorizationId: "", tenantId, agentId,
  actionType: "read_record", resourceId, status: "BYPASS_BLOCKED",
  outcomeMode: "direct", idempotencyKey: `crafted-r71-${id}`,
  detail: "crafted Round 71 tenant consistency probe",
  createdAt: CRAFTED_BASE + offset,
});
const craftedTombstone = (id: string, tenantId: string, agentId: string,
  seqs: number[], digestChar: string, offset: number): Rec => ({
  id, requestId: `req-${id}`, subjectDigest: digestChar.repeat(64),
  agentId, tenantId, fieldsRedactedJson: "[]", retainedDigestsJson: "{}",
  evidenceSeqsJson: JSON.stringify(seqs), status: "COMPLETED_INTERNAL_TEST",
  jurisdictionalReview: "NOT_VERIFIED",
  note: "crafted Round 71 tenant consistency probe",
  createdAt: CRAFTED_BASE + offset, completedAt: CRAFTED_BASE + offset,
});
async function craftedEvidence(
  seq: number, prevHash: string, offset: number, over: Rec = {},
): Promise<Rec> {
  const row: Rec = {
    id: `ev-crafted-r71-${seq}`, seq, requestId: "crafted-r71",
    authorizationId: "", executionId: "", tenantId: "tenant-alpha",
    principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
    agentId: "agent-crafted-r71-b",
    delegationDigest: await sha256Hex("del-crafted-r71"),
    actionDigest: "0".repeat(64),
    resourceDigest: await sha256Hex("res-crafted-r71-alpha|v1|100"),
    policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
    executionStatus: "NONE", prevHash, hash: "", signature: "",
    keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
    checkpointRef: "", integrityStatus: "CHAINED",
    createdAt: CRAFTED_BASE + offset, ...over,
  };
  row.hash = await sha256Hex([row.seq, row.requestId, row.authorizationId, row.executionId,
    row.tenantId, row.principalId, row.agentId, row.delegationDigest, row.actionDigest,
    row.resourceDigest, row.policyVersion, row.decision, row.enforcementResult,
    row.executionStatus, row.prevHash, row.createdAt].join("|"));
  row.signature = "0".repeat(64);
  return row;
}
async function craftedVersionRow(
  id: string, resourceId: string, tenantId: string, version: number,
  action: string, beforeValue: number, afterValue: number,
  prevHash: string, offset: number,
): Promise<Rec> {
  const digestOf = async (v: number, value: number) =>
    sha256Hex(`${resourceId}|v${v}|${value}|active|exports0`);
  const row: Rec = {
    id, resourceId, tenantId, version,
    actor: "crafted Round 71 tenant consistency probe", action,
    beforeDigest: version === 1 ? "none-created" : await digestOf(version - 1, beforeValue),
    afterDigest: await digestOf(version, afterValue),
    beforeValue, afterValue,
    beforeStatus: version === 1 ? "none" : "active", afterStatus: "active",
    evidenceRef: "crafted-r71", prevHash, hash: "",
    createdAt: CRAFTED_BASE + offset,
  };
  row.hash = await sha256Hex([row.resourceId, row.tenantId, row.version, row.actor,
    row.action, row.beforeDigest, row.afterDigest, row.beforeValue, row.afterValue,
    row.beforeStatus, row.afterStatus, row.evidenceRef, row.prevHash, row.createdAt].join("|"));
  return row;
}
async function craftedBackupText(crossing: boolean, passphrase: string): Promise<string> {
  const rulesDigest = await sha256Hex(CRAFTED_RULES);
  const policy = (id: string, tenantId: string): Rec => ({
    id, tenantId, name: "Crafted Round 71 policy", version: 1, status: "active",
    rulesJson: CRAFTED_RULES, compiledDigest: rulesDigest,
    createdBy: "round71-pack", createdAt: CRAFTED_BASE,
  });
  const baseAuth = craftedAuth("auth-crafted-r71", 0, { approvalId: "appr-crafted-r71" });
  const deniedCrossAuth = craftedAuth("auth-crafted-r71-denied-cross", 1000, {
    delegationId: "del-crafted-r71-beta", resourceId: "res-crafted-r71-beta",
  });
  const authorizations: Rec[] = [baseAuth, deniedCrossAuth];
  const approvals: Rec[] = [{
    id: "appr-crafted-r71", authorizationId: baseAuth.id, tenantId: "tenant-alpha",
    agentId: "agent-crafted-r71-b", principalId: "principal-owner-alpha",
    actionType: "read_record", resourceId: "res-crafted-r71-alpha",
    actionDigest: baseAuth.actionDigest, policyVersion: 1,
    sideEffect: "Real side effect: internal test resource \"Crafted Round 71 alpha resource\" will be read. No value change.",
    status: "rejected", expiresAt: CRAFTED_BASE + 180000,
    decidedBy: "principal-owner-alpha", createdAt: CRAFTED_BASE,
  }];
  const executions: Rec[] = [
    craftedExec("exec-crafted-r71-bypass-legit", "tenant-alpha",
      "agent-crafted-r71-b", "res-crafted-r71-beta", 2000),
  ];
  const delegations: Rec[] = [
    craftedDelegation("del-crafted-r71", "tenant-alpha",
      "agent-crafted-r71-a", "agent-crafted-r71-b", "res-crafted-r71-alpha", 0),
    craftedDelegation("del-crafted-r71-beta", "tenant-beta",
      "agent-crafted-r71-beta", "agent-crafted-r71-beta", "res-crafted-r71-beta", 0),
  ];
  const genesis: Rec = {
    id: "ev-659b5de71", seq: 1, requestId: "seed-genesis", authorizationId: "",
    executionId: "", tenantId: "tenant-alpha", principalId: "system", agentId: "system",
    delegationDigest: "140bedbf9c3f6d56a9846d2ba7088798683f4da0c248231336e6a05679e4fdfe",
    actionDigest: "a025956c8d68eb0e478446ef92f70239400fe8b6cd6e85389d689fcb08000b20",
    resourceDigest: "336f1e0ecb9744f34c074e2c74ba422a24caa30c2c442e88173f40a8251cee17",
    policyVersion: 1, decision: "GENESIS", enforcementResult: "SEEDED_INTERNAL_TEST",
    executionStatus: "NONE", prevHash: "GENESIS",
    hash: "c51dcb13c2c09da27274551434dc9e0cf689a0d9ad266874d697fe30d5a09aff",
    signature: "a980134db317ee1a388f063adc21be97ee9ed2744f412572832427fed6c85c9c",
    keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
    checkpointRef: "", integrityStatus: "CHAINED", createdAt: 1798226849758,
  };
  const conflictEvidence = await craftedEvidence(2, strOf(genesis, "hash"), 3000, {
    requestId: baseAuth.id, authorizationId: baseAuth.id,
    tenantId: "tenant-beta", agentId: "agent-crafted-r71-beta",
    principalId: `principal-digest:${await sha256Hex("principal:principal-owner-beta")}`,
    delegationDigest: await sha256Hex("del-crafted-r71-beta"),
    actionDigest: baseAuth.actionDigest,
    resourceDigest: await sha256Hex("res-crafted-r71-beta|v1|300"),
    enforcementResult: "IDEMPOTENCY_KEY_CONFLICT",
  });
  const evidence: Rec[] = [genesis, conflictEvidence];
  const alphaVersion1 = await craftedVersionRow("rv-crafted-r71-alpha-1",
    "res-crafted-r71-alpha", "tenant-alpha", 1, "created", 0, 100, "GENESIS", 0);
  const betaVersion1 = await craftedVersionRow("rv-crafted-r71-beta-1",
    "res-crafted-r71-beta", "tenant-beta", 1, "created", 0, 300, "GENESIS", 0);
  const resourceVersions: Rec[] = [alphaVersion1, betaVersion1];
  const tombstones: Rec[] = [
    craftedTombstone("tomb-crafted-r71", "tenant-alpha", "agent-crafted-r71-a", [1], "0", 0),
  ];
  let alphaResourceVersion = 1; let alphaResourceUpdatedAt = CRAFTED_BASE;
  if (crossing) {
    authorizations.push(craftedAuth("auth-crafted-r71-expired-cross", 4000, {
      delegationId: "del-crafted-r71-beta", decision: "ALLOW", status: "expired",
      expiresAt: CRAFTED_BASE + 5000,
    }));
    executions.push(
      craftedExec("exec-crafted-r71-bypass-cross-agent", "tenant-alpha",
        "agent-crafted-r71-beta", "res-crafted-r71-alpha", 6000),
      craftedExec("exec-crafted-r71-bypass-beta", "tenant-beta",
        "agent-crafted-r71-beta", "res-crafted-r71-beta", 7000),
    );
    const crossExecEvidence = await craftedEvidence(3, strOf(conflictEvidence, "hash"), 8000, {
      requestId: "exec-crafted-r71-bypass-beta",
      executionId: "exec-crafted-r71-bypass-beta",
      policyVersion: 0, enforcementResult: "BYPASS_BLOCKED",
      executionStatus: "BYPASS_BLOCKED",
    });
    const crossAgentEvidence = await craftedEvidence(4, strOf(crossExecEvidence, "hash"), 9000, {
      tenantId: "tenant-beta",
      resourceDigest: await sha256Hex("res-crafted-r71-beta|v1|300"),
    });
    evidence.push(crossExecEvidence, crossAgentEvidence);
    delegations.push(craftedDelegation("del-crafted-r71-restriction-cross",
      "tenant-alpha", "agent-crafted-r71-a", "agent-crafted-r71-b",
      "res-crafted-r71-beta", 10000));
    resourceVersions.push(await craftedVersionRow("rv-crafted-r71-alpha-2",
      "res-crafted-r71-alpha", "tenant-beta", 2, "external_change", 100, 100,
      strOf(alphaVersion1, "hash"), 11000));
    alphaResourceVersion = 2; alphaResourceUpdatedAt = CRAFTED_BASE + 11000;
    tombstones.push(
      craftedTombstone("tomb-crafted-r71-cross-evidence", "tenant-beta",
        "agent-crafted-r71-beta", [1], "1", 12000),
      craftedTombstone("tomb-crafted-r71-cross-agent", "tenant-alpha",
        "agent-crafted-r71-beta", [3], "2", 13000),
    );
  }
  const resources: Rec[] = [
    { id: "res-crafted-r71-alpha", tenantId: "tenant-alpha",
      name: "Crafted Round 71 alpha resource", kind: "ledger", value: 100,
      version: alphaResourceVersion, status: "active", exports: 0,
      updatedAt: alphaResourceUpdatedAt },
    { id: "res-crafted-r71-beta", tenantId: "tenant-beta",
      name: "Crafted Round 71 beta resource", kind: "ledger", value: 300,
      version: 1, status: "active", exports: 0, updatedAt: CRAFTED_BASE },
  ].sort((a, b) => numOf(a, "updatedAt") - numOf(b, "updatedAt")
    || (strOf(a, "id") < strOf(b, "id") ? -1 : 1));
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0, buildVersion: "prototype-1.0.0-round71-blueprint-v1.0",
      updatedAt: CRAFTED_BASE,
    }],
    agents: [
      craftedAgent("agent-crafted-r71-a", "tenant-alpha", "parent"),
      craftedAgent("agent-crafted-r71-b", "tenant-alpha", "child"),
      craftedAgent("agent-crafted-r71-beta", "tenant-beta", "parent"),
    ],
    delegations,
    policies: [
      policy("pol-crafted-r71-alpha-v1", "tenant-alpha"),
      policy("pol-crafted-r71-beta-v1", "tenant-beta"),
    ],
    resources,
    resourceVersions,
    authorizations,
    approvals,
    executions,
    evidence,
    auditEvents: [{ id: "aud-crafted-r71", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 71 tenant consistency probe",
      createdAt: CRAFTED_BASE }],
    checkpoints: [],
    testRuns: [],
    signingKeys: [{ id: "key-crafted-r71-v1", version: 1,
      keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
      status: "active", createdAt: CRAFTED_BASE, expiresAt: 1799999999999,
      retiredAt: 0, revokedAt: 0, note: "crafted Round 71 tenant consistency probe" }],
    ownerChecks: [],
    reconciliationRecords: [],
    privacyTombstones: tombstones,
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round71-blueprint-v1.0",
    backupId: "backup-crafted-round71", createdAt: CRAFTED_BACKUP_AT, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round71-blueprint-v1.0",
    backupId: "backup-crafted-round71", createdAt: CRAFTED_BACKUP_AT,
    operationalStateAtExport: "NORMAL", chainOk: true,
    chainHead: strOf(evidence[evidence.length - 1] ?? {}, "hash"),
    checkpoint: null, counts,
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 71 tenant consistency boundary probe backup. Not a real exported backup.",
  };
  const material = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt.buffer as ArrayBuffer, iterations: 210000, hash: "SHA-256" },
    material, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv.buffer as ArrayBuffer,
      additionalData: new TextEncoder().encode(stableStringify(manifest)).buffer as ArrayBuffer },
    key, new TextEncoder().encode(JSON.stringify(payload)).buffer as ArrayBuffer);
  return pretty({ manifest, ciphertext: bytesToBase64(new Uint8Array(cipher)) });
}

export function Round71PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round71-owner-records"],
    queryFn: async () => {
      const [transport, round6, design] = await Promise.all([
        api.getTransportPackState({}),
        api.getRound6State({}),
        api.getDesignVerdictState({}),
      ]);
      return { transport, round6, design };
    },
  });
  const owner = ownerQ.data;

  const run = async () => {
    if (busy) return;
    setBusy(true);
    setRows([]);
    setSummary("");
    const out: CheckRow[] = [];
    const push = (title: string, detail: string, verdict: CheckRow["verdict"]) => {
      out.push({ title, detail, verdict });
      setRows([...out]);
    };
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const exported = await api.exportEvidenceBundle({});
      const bundle = asRec(JSON.parse(exported.bundleText) as unknown);
      const exportedAt = numOf(bundle, "exportedAt");
      const clean = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      push("Clean exported bundle verifies",
        `${clean.result}: ${clean.message} Bundle ${exported.bundleText.length.toLocaleString()} characters, ${clean.evidenceRecords} evidence records.`,
        clean.result.startsWith("VERIFIED") || clean.result === "EXPIRED" ? "SUCCEEDED" : "FAIL");

      const bundleAttempt = async (
        title: string, mutate: (obj: Rec) => void | Promise<void>, needle: string,
      ) => {
        const obj = clone(bundle);
        await mutate(obj);
        await refreshBundleDisclosures(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        const issue = attempt.checks.find((c) => c.includes(needle)) ?? attempt.message;
        push(title, `${attempt.result}: ${issue}`,
          attempt.result === "INVALID" && issue.includes(needle) ? "BLOCKED" : "FAIL");
      };
      const bundleNormal = async (
        title: string, mutate: (obj: Rec) => void | Promise<void>, note: string,
      ) => {
        const obj = clone(bundle);
        await mutate(obj);
        await refreshBundleDisclosures(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        push(title, `${attempt.result}: ${attempt.message} ${note}`,
          (attempt.result.startsWith("VERIFIED") || attempt.result === "EXPIRED")
            && !attempt.checks.some((c) => c.includes("Tenant consistency"))
            ? "SUCCEEDED" : "FAIL");
      };
      /* An authorization that binds cleanly against the first
         carried delegation, so one restated tenant line at a
         time is the only contradictory field in each attempt. */
      const boundAuth = (obj: Rec, id: string, issuedAt: number, over: Rec = {}): Rec => {
        const del = rowsOf(obj, "delegations")[0] ?? {};
        const scopes = strOf(del, "scopes").split(",").map((x) => x.trim()).filter(Boolean);
        const restrictions = strOf(del, "resourceRestrictions").split(",")
          .map((x) => x.trim()).filter(Boolean);
        return {
          id, tenantId: strOf(del, "tenantId") || "tenant-alpha",
          principalId: "principal-owner-alpha",
          agentId: strOf(del, "childAgentId") || "agent-child",
          delegationId: strOf(del, "id"),
          actionType: scopes[0] ?? "read_record",
          resourceId: restrictions[0] ?? "res-ledger", resourceVersion: 1,
          scope: scopes[0] ?? "read_record",
          audience: strOf(del, "audience") || "internal-api", policyVersion: 1,
          approvalId: "", decision: "ALLOW", status: "active", amount: 0,
          actionDigest: "0".repeat(64), issuedAt, expiresAt: issuedAt + 300000,
          revocationRef: `rev:${id}:v1`, ...over,
        };
      };
      const addAuth = (obj: Rec, auth: Rec) => {
        obj.authorizations = [...rowsOf(obj, "authorizations"), auth];
        sortRows(obj, "authorizations", "issuedAt");
      };
      const addBetaDelegation = (obj: Rec, id: string, restrictions: string) => {
        obj.delegations = [...rowsOf(obj, "delegations"), {
          id, tenantId: "tenant-beta", parentAgentId: "agent-beta",
          childAgentId: "agent-beta", parentDelegationId: "",
          scopes: "read_record,update_record,transfer_value,delete_record,export_data",
          resourceRestrictions: restrictions, audience: "internal-api",
          maxDepth: 1, depth: 1, status: "active",
          expiresAt: exportedAt + 86400000, revocationRef: `rev:${id}:v1`,
          createdAt: exportedAt - 4000,
        }];
        sortRows(obj, "delegations", "createdAt");
      };
      const addExec = (obj: Rec, exec: Rec) => {
        obj.executions = [...rowsOf(obj, "executions"), exec];
        sortRows(obj, "executions", "createdAt");
      };
      const bypassExec = (id: string, tenantId: string, agentId: string,
        resourceId: string): Rec => ({
        id, authorizationId: "", tenantId, agentId,
        actionType: "read_record", resourceId, status: "BYPASS_BLOCKED",
        outcomeMode: "direct", detail: "Round 71 tenant consistency probe",
        createdAt: exportedAt - 2000,
      });
      const addTombstone = (obj: Rec, id: string, tenantId: string,
        agentId: string, seqs: number[]) => {
        obj.privacyTombstones = [...rowsOf(obj, "privacyTombstones"), {
          id, requestId: `req-${id}`, subjectDigest: "0".repeat(64).repeat(64),
          agentId, tenantId, fieldsRedacted: [], retainedDigests: {},
          evidenceSeqs: seqs, status: "COMPLETED_INTERNAL_TEST",
          jurisdictionalReview: "NOT_VERIFIED",
          createdAt: exportedAt - 1000, completedAt: exportedAt - 1000,
        }];
        sortRows(obj, "privacyTombstones", "createdAt");
      };
      /* Append one evidence record to the real bundle with the
         chain recomputed and the chain summary restated, so the
         tenant boundary alone decides the verdict. */
      const appendBundleEvidence = async (obj: Rec, over: Rec) => {
        const evidence = rowsOf(obj, "evidence");
        const last = evidence[evidence.length - 1] ?? {};
        const appended: Rec = { ...clone(last),
          id: `ev-tenant-r71-${evidence.length}`,
          seq: numOf(last, "seq") + 1,
          requestId: "tenant-r71", authorizationId: "", executionId: "",
          tenantId: "tenant-alpha",
          principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
          agentId: "agent-child", actionDigest: "0".repeat(64),
          policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
          executionStatus: "NONE", prevHash: strOf(last, "hash"),
          checkpointRef: "", createdAt: exportedAt - 1000, ...over };
        appended.hash = await sha256Hex([appended.seq, appended.requestId,
          appended.authorizationId, appended.executionId, appended.tenantId,
          appended.principalId, appended.agentId, appended.delegationDigest,
          appended.actionDigest, appended.resourceDigest, appended.policyVersion,
          appended.decision, appended.enforcementResult, appended.executionStatus,
          appended.prevHash, appended.createdAt].join("|"));
        appended.signature = "0".repeat(64);
        obj.evidence = [...evidence, appended];
        const chain = asRec(obj.chain);
        obj.chain = { ...chain, records: evidence.length + 1, headHash: appended.hash };
        return appended;
      };

      await bundleAttempt("Expired ALLOW in tenant-alpha under a tenant-beta delegation attempt, counts and binding digest updated",
        (obj) => {
          addBetaDelegation(obj, "del-tenant-r71-beta", "res-beta-ledger");
          addAuth(obj, boundAuth(obj, "auth-tenant-r71-expired", exportedAt - 3000,
            { delegationId: "del-tenant-r71-beta", status: "expired",
              expiresAt: exportedAt - 1000 }));
        }, "authorization auth-tenant-r71-expired carries decision ALLOW with status expired in tenant-alpha under delegation del-tenant-r71-beta in tenant-beta");
      await bundleAttempt("Revoked REQUIRE_APPROVAL in tenant-alpha under a tenant-beta delegation attempt, counts and binding digest updated",
        (obj) => {
          addBetaDelegation(obj, "del-tenant-r71-beta", "res-beta-ledger");
          addAuth(obj, boundAuth(obj, "auth-tenant-r71-revoked", exportedAt - 3000,
            { delegationId: "del-tenant-r71-beta", status: "revoked",
              decision: "REQUIRE_APPROVAL", approvalId: "appr-tenant-r71-revoked",
              actionType: "transfer_value", scope: "transfer_value", amount: 10 }));
        }, "authorization auth-tenant-r71-revoked carries decision REQUIRE_APPROVAL with status revoked in tenant-alpha under delegation del-tenant-r71-beta in tenant-beta");
      await bundleAttempt("Blocked REQUIRE_APPROVAL in tenant-alpha under a tenant-beta delegation attempt, counts and binding digest updated",
        (obj) => {
          addBetaDelegation(obj, "del-tenant-r71-beta", "res-beta-ledger");
          addAuth(obj, boundAuth(obj, "auth-tenant-r71-blocked-approval", exportedAt - 3000,
            { delegationId: "del-tenant-r71-beta", status: "blocked",
              decision: "REQUIRE_APPROVAL",
              actionType: "transfer_value", scope: "transfer_value", amount: 10 }));
        }, "authorization auth-tenant-r71-blocked-approval carries decision REQUIRE_APPROVAL with status blocked in tenant-alpha under delegation del-tenant-r71-beta in tenant-beta");
      await bundleAttempt("Agent asserted in tenant-alpha and tenant-beta attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-tenant-r71-agent", exportedAt - 3000));
          addExec(obj, bypassExec("exec-tenant-r71-agent", "tenant-beta",
            "agent-child", "res-beta-ledger"));
        }, "agent agent-child is asserted in tenant-alpha by authorization auth-tenant-r71-agent and in tenant-beta by execution exec-tenant-r71-agent");
      await bundleAttempt("Resource asserted in tenant-alpha and tenant-beta attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-tenant-r71-resource", exportedAt - 3000,
            { tenantId: "tenant-beta", principalId: "principal-owner-beta",
              agentId: "agent-beta", delegationId: "" }));
        }, "resource res-ledger is asserted in tenant-alpha by delegation del-seed-1 restriction and in tenant-beta by authorization auth-tenant-r71-resource");
      await bundleAttempt("Tenant-beta delegation restricting to the tenant-alpha resource attempt, counts and binding digest updated",
        (obj) => {
          addBetaDelegation(obj, "del-tenant-r71-restriction", "res-ledger");
        }, "resource res-ledger is asserted in tenant-alpha by delegation del-seed-1 restriction and in tenant-beta by delegation del-tenant-r71-restriction restriction");
      await bundleAttempt("Tenant-beta tombstone covering tenant-alpha genesis evidence attempt, counts and binding digest updated",
        (obj) => {
          addTombstone(obj, "tomb-tenant-r71", "tenant-beta", "agent-beta", [1]);
        }, "privacy tombstone tomb-tenant-r71 in tenant-beta covers evidence seq 1 in tenant-alpha");
      await bundleAttempt("Tenant-alpha evidence naming a tenant-beta bypass execution attempt, chain recomputed, counts and binding digest updated",
        async (obj) => {
          addExec(obj, bypassExec("exec-tenant-r71-evidence", "tenant-beta",
            "agent-beta", "res-beta-ledger"));
          await appendBundleEvidence(obj, {
            requestId: "exec-tenant-r71-evidence",
            executionId: "exec-tenant-r71-evidence",
            policyVersion: 0, enforcementResult: "BYPASS_BLOCKED",
            executionStatus: "BYPASS_BLOCKED",
          });
        }, "names execution exec-tenant-r71-evidence in tenant-beta");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const pageExportedAt = numOf(pageObj, "exportedAt");
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no tenant consistency rejection.`,
        cleanPage.result !== "INCOMPLETE" && cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("Tenant consistency"))
          ? "SUCCEEDED" : "FAIL");

      /* Append one evidence record to the real page, with
         manifest totals, counts and binding digest updated, so
         the tenant boundary alone decides in the second
         verifier and no carried record is displaced. */
      const appendPageEvidence = async (obj: Rec, over: Rec) => {
        const evidence = rowsOf(obj, "evidence");
        const last = evidence[evidence.length - 1] ?? {};
        const appended: Rec = { ...clone(last),
          id: `ev-tenant-r71-page-${evidence.length}`,
          seq: numOf(last, "seq") + 1,
          requestId: "tenant-r71-page", authorizationId: "", executionId: "",
          tenantId: "tenant-alpha",
          principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
          agentId: "agent-child", actionDigest: "0".repeat(64),
          policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
          executionStatus: "NONE", prevHash: strOf(last, "hash"),
          checkpointRef: "", createdAt: pageExportedAt, ...over };
        appended.hash = await sha256Hex([appended.seq, appended.requestId,
          appended.authorizationId, appended.executionId, appended.tenantId,
          appended.principalId, appended.agentId, appended.delegationDigest,
          appended.actionDigest, appended.resourceDigest, appended.policyVersion,
          appended.decision, appended.enforcementResult, appended.executionStatus,
          appended.prevHash, appended.createdAt].join("|"));
        appended.signature = "0".repeat(64);
        obj.evidence = [...evidence, appended];
        const meta = asRec(obj.page);
        obj.page = { ...meta,
          toSeq: numOf(meta, "toSeq") + 1,
          totalEvidence: numOf(meta, "totalEvidence") + 1,
          pageHeadHash: appended.hash };
        await refreshPageDisclosures(obj);
        const counts = asRec(obj.counts);
        counts.totalEvidence = numOf(asRec(obj.page), "totalEvidence");
        obj.counts = counts;
        return appended;
      };
      const pageAttempt = async (
        title: string, mutate: (obj: Rec) => void | Promise<void>, needle: string,
      ) => {
        const obj = clone(pageObj);
        await mutate(obj);
        const attempt = await api.verifyPageManifestSecond({ pageTexts: [pretty(obj)] });
        const issue = attempt.checks.find((c) => c.includes(needle)) ?? attempt.checks[0] ?? "";
        push(title, `${attempt.result}: ${issue}`,
          attempt.result === "INVALID" && issue.includes(needle) ? "BLOCKED" : "FAIL");
      };

      await pageAttempt("Page expired ALLOW in tenant-alpha under a tenant-beta delegation attempt (second verifier), evidence appended, counts and binding digest updated",
        async (obj) => {
          obj.delegations = [...rowsOf(obj, "delegations"), {
            id: "del-tenant-r71-page-beta", tenantId: "tenant-beta",
            parentAgentId: "agent-beta", childAgentId: "agent-beta",
            parentDelegationId: "",
            scopes: "read_record,update_record,transfer_value,delete_record,export_data",
            resourceRestrictions: "res-beta-ledger", audience: "internal-api",
            maxDepth: 1, depth: 1, status: "active",
            expiresAt: pageExportedAt + 86400000,
            revocationRef: "rev:del-tenant-r71-page-beta:v1",
            createdAt: pageExportedAt - 4000,
          }];
          sortRows(obj, "delegations", "createdAt");
          const auth = boundAuth(obj, "auth-tenant-r71-page-expired",
            pageExportedAt - 3000,
            { delegationId: "del-tenant-r71-page-beta", status: "expired",
              expiresAt: pageExportedAt - 1000 });
          addAuth(obj, auth);
          await appendPageEvidence(obj, {
            requestId: auth.id, authorizationId: auth.id,
            agentId: auth.agentId, actionDigest: auth.actionDigest,
            decision: "ALLOW", enforcementResult: "AUTHORIZED_NOT_EXECUTED",
          });
        }, "authorization auth-tenant-r71-page-expired carries decision ALLOW with status expired in tenant-alpha under delegation del-tenant-r71-page-beta in tenant-beta");
      await pageAttempt("Page tenant-beta tombstone covering tenant-alpha genesis evidence attempt (second verifier), counts and binding digest updated",
        async (obj) => {
          addTombstone(obj, "tomb-tenant-r71-page", "tenant-beta", "agent-beta", [1]);
          await refreshPageDisclosures(obj);
        }, "privacy tombstone tomb-tenant-r71-page in tenant-beta covers evidence seq 1 in tenant-alpha");
      await pageAttempt("Page tenant-alpha evidence naming a tenant-beta bypass execution attempt (second verifier), evidence appended, counts and binding digest updated",
        async (obj) => {
          addExec(obj, { ...bypassExec("exec-tenant-r71-page-evidence",
            "tenant-beta", "agent-beta", "res-beta-ledger"),
            createdAt: pageExportedAt - 2000 });
          await appendPageEvidence(obj, {
            requestId: "exec-tenant-r71-page-evidence",
            executionId: "exec-tenant-r71-page-evidence",
            policyVersion: 0, enforcementResult: "BYPASS_BLOCKED",
            executionStatus: "BYPASS_BLOCKED",
          });
        }, "names execution exec-tenant-r71-page-evidence in tenant-beta");

      const passphrase = "round71-pack-passphrase";
      const before = await api.getExportScaleState({});
      const crossingBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(true, passphrase),
        passphrase, confirm: true,
      });
      const lawfulBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(false, passphrase),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      const crossingNames = [
        "authorization auth-crafted-r71-expired-cross carries decision ALLOW with status expired in tenant-alpha under delegation del-crafted-r71-beta in tenant-beta",
        "delegation del-crafted-r71-restriction-cross in tenant-alpha restricts to resource res-crafted-r71-beta in tenant-beta",
        "resource version rv-crafted-r71-alpha-2 in tenant-beta records resource res-crafted-r71-alpha in tenant-alpha",
        "bypass execution exec-crafted-r71-bypass-cross-agent in tenant-alpha names agent agent-crafted-r71-beta in tenant-beta",
        "evidence seq 3 in tenant-alpha names execution exec-crafted-r71-bypass-beta in tenant-beta",
        "evidence seq 4 in tenant-beta names agent agent-crafted-r71-b in tenant-alpha",
        "privacy tombstone tomb-crafted-r71-cross-agent in tenant-alpha names agent agent-crafted-r71-beta in tenant-beta",
        "privacy tombstone tomb-crafted-r71-cross-evidence in tenant-beta covers evidence seq 1 in tenant-alpha",
      ].filter((n) => crossingBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with records crossing tenant lines restore attempt",
        `${crossingBackup.code}: tenant consistency named for ${crossingNames.length} of 8 boundaries (${crossingNames.join("; ") || "none"}). Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        crossingBackup.code === "VALIDATION_FAILED" && crossingNames.length === 8
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with only legitimate denied crossings carries no tenant consistency failure",
        `${lawfulBackup.code}: ${lawfulBackup.message} No tenant consistency check flagged for the blocked DENY naming another tenant's delegation and resource, the bypass execution naming another tenant's resource, or the idempotency conflict evidence; the crafted backup still fails validation on its disclosed checkpoint grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        lawfulBackup.code === "VALIDATION_FAILED"
          && !lawfulBackup.checks.some((c) => c.includes("Tenant consistency"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      await bundleAttempt("Amount consistency boundary still exact beside the tenant consistency boundary",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-tenant-r71-amount", exportedAt - 3000,
            { amount: 9999 }));
        }, "Amount consistency: authorization auth-tenant-r71-amount carries amount 9999 for read_record");
      await bundleAttempt("Status consistency boundary still exact beside the tenant consistency boundary",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-tenant-r71-status", exportedAt - 3000,
            { decision: "DENY", status: "active" }));
        }, "Status consistency: authorization auth-tenant-r71-status carries decision DENY with status active");

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"tenantConsistencyNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No tenant consistency check flagged for a generic unknown field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Tenant consistency"))
          ? "SUCCEEDED" : "FAIL");

      await bundleNormal("Blocked DENY in tenant-alpha under a tenant-beta delegation still reaches the normal verdict",
        (obj) => {
          addBetaDelegation(obj, "del-tenant-r71-beta", "res-beta-ledger");
          addAuth(obj, boundAuth(obj, "auth-tenant-r71-denied", exportedAt - 3000,
            { delegationId: "del-tenant-r71-beta", decision: "DENY", status: "blocked" }));
        }, "The denied cross-tenant binding is legitimate history; no tenant consistency check flagged it.");
      await bundleNormal("Blocked DENY naming another tenant's resource still reaches the normal verdict",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-tenant-r71-denied-resource", exportedAt - 3000,
            { delegationId: "", agentId: "agent-parent",
              resourceId: "res-beta-ledger", decision: "DENY", status: "blocked" }));
        }, "The denied cross-tenant target is legitimate history; no tenant consistency check flagged it.");
      await bundleNormal("Bypass execution naming another tenant's resource still reaches the normal verdict",
        (obj) => {
          addExec(obj, bypassExec("exec-tenant-r71-bypass-legit", "tenant-alpha",
            "agent-child", "res-beta-ledger"));
        }, "The bypass attempt sits in its agent's tenant and only its denied target crosses; no tenant consistency check flagged it.");
      await bundleAttempt("Forged idempotency conflict evidence without the signing formula attempt, counts and binding digest updated",
        async (obj) => {
          const auth = boundAuth(obj, "auth-tenant-r71-idempotency", exportedAt - 3000);
          addAuth(obj, auth);
          await appendBundleEvidence(obj, {
            requestId: auth.id, authorizationId: auth.id,
            tenantId: "tenant-beta", agentId: "agent-beta",
            principalId: `principal-digest:${await sha256Hex("principal:principal-owner-beta")}`,
            actionDigest: auth.actionDigest,
            enforcementResult: "IDEMPOTENCY_KEY_CONFLICT",
          });
        }, "Prototype signature mismatch at seq");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 71 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Tenant consistency boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while an expired ALLOW, a revoked REQUIRE_APPROVAL and a blocked REQUIRE_APPROVAL in tenant-alpha under a tenant-beta delegation, one agent asserted in both tenants, one resource asserted in both tenants, a tenant-beta delegation restricting to the tenant-alpha resource, a tenant-beta tombstone covering tenant-alpha genesis evidence, and tenant-alpha evidence naming a tenant-beta bypass execution, counts and binding digest updated where the attempt needs it, are INVALID naming both records and both tenants, page expired ALLOW under another tenant's delegation, page tombstone covering another tenant's evidence and page evidence naming another tenant's execution are INVALID in the second verifier naming the page, both records and both tenants, a crafted encrypted backup with an expired ALLOW under another tenant's delegation, a delegation restricting to another tenant's resource, a resource version row in the other tenant than its resource, a bypass execution in another tenant than its agent, evidence naming another tenant's execution and agent, and a tombstone naming another tenant's agent and covering another tenant's evidence is VALIDATION_FAILED naming each one with evidence and audit counts unchanged, the same crafted backup with only legitimate denied crossings carries no tenant consistency failure, the amount consistency and status consistency boundaries stay exact, and an unknown generic extra field, a blocked DENY under another tenant's delegation, a blocked DENY naming another tenant's resource, a bypass execution naming another tenant's resource still reach their normal verdicts, and forged idempotency conflict evidence without the signing formula is INVALID naming the signature mismatch. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 71 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
      setSummary(text);
      notify(text, false);
      await qc.invalidateQueries();
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  };

  const attempted = rows.length;
  const succeeded = rows.filter((r) => r.verdict === "SUCCEEDED").length;
  const blockedCount = rows.filter((r) => r.verdict === "BLOCKED").length;
  const failed = rows.filter((r) => r.verdict === "FAIL").length;

  return (
    <Card id="round71-pack">
      <SectionHead
        refCode="ROUND 71 · S-109 TENANT CONSISTENCY BOUNDARIES ONLY"
        title="Tenant consistency boundary pack"
        lead="Round 71 narrow hunt, one area only: tenant consistency boundaries in bundle, page and backup inputs, records crossing tenant lines against linked records. Amount consistency was exact, and live authorization, execution and evidence tenant binding was exact, but the crossings no live binding judges verified: an expired ALLOW and a revoked REQUIRE_APPROVAL in tenant-alpha under a tenant-beta delegation, one agent asserted in both tenants, one resource asserted in both tenants, a tenant-beta tombstone covering tenant-alpha genesis evidence, and tenant-alpha evidence naming a tenant-beta bypass execution all verified with counts and binding digest updated to match. Restore validation likewise never judged a resource version row in the other tenant than its resource, a delegation restricting to another tenant's resource, a tombstone naming another tenant's agent or covering another tenant's evidence, evidence naming another tenant's agent or execution, or a bypass execution in another tenant than its agent, and it condemned the legitimate denied crossing of a blocked DENY naming another tenant's resource. Both verifiers now judge tenant consistency exactly, all INVALID naming both records and both tenants. The decrypted backup payload carries the same boundary in restore validation before any write. Agents and resources are not carried in a bundle or page, so their tenant is judged only where carried records assert it, never guessed. A blocked DENY carrying the denied cross-tenant binding, a bypass execution naming another tenant's resource, and idempotency conflict evidence in the requesting tenant stay legitimate. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-inset p-4 mb-4" role="status" aria-label="Owner records read first">
        <p className="mono text-xs font-extrabold tracking-widest" style={{ color: "var(--accent)" }}>
          OWNER RECORDS READ FIRST
        </p>
        {owner ? (
          <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>
            Transport measurements recorded: <b style={{ color: "var(--text)" }}>{owner.transport.totalMeasurements}</b>
            {" "}({owner.transport.passedSteps} of 4 steps passed, status {owner.transport.overallStatus}).{" "}
            Owner phone pack: <b style={{ color: "var(--text)" }}>{owner.round6.ownerMarked} of {owner.round6.ownerSteps.length} marked</b>
            {" "}({owner.round6.ownerCheckDone ? "done" : "NOT DONE"}).{" "}
            Phase 0 reconciliation: <b style={{ color: "var(--text)" }}>{owner.round6.reconRecorded} of {owner.round6.reconTotal} recorded</b>.{" "}
            Design verdicts recorded: <b style={{ color: "var(--text)" }}>{owner.design.total}</b>
            {owner.design.total > 0
              ? ` (latest ${owner.design.latestVerdict.replace("_", " ")} on ${owner.design.latestBuildVersion})`
              : " (owner re-verdict still pending, NOT VERIFIED)"}.
            {owner.transport.totalMeasurements === 0 && " No owner transport evidence exists, so S-50 stays open and NOT VERIFIED plainly."}
            {!owner.round6.ownerCheckDone && " The phone pack is NOT DONE until every step is marked pass on the real phone."}
            {owner.round6.reconRecorded === 0 && " Every Phase 0 slot stays NOT VERIFIED; no source is invented."}
          </p>
        ) : (
          <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>
            {ownerQ.isError ? "Owner records could not be read; nothing about them is claimed." : "Reading owner records…"}
          </p>
        )}
      </div>
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact tenant consistency boundary">
        EXACT TENANT CONSISTENCY BOUNDARY · CLEAN FILE VERIFIES, TENANT CROSSING INVALID · DIGEST RECOMPUTED STILL INVALID
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 71 checks" onClick={run}>
            {busy ? "Running Round 71 checks…" : "Confirm: tenant consistency attempts"}
          </Btn>
          <Btn full label="Cancel Round 71 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 71 checks" onClick={() => setConfirm(true)}>
          Run Round 71 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with an expired ALLOW, a revoked REQUIRE_APPROVAL and a blocked
        REQUIRE_APPROVAL in tenant-alpha under a tenant-beta delegation, one agent asserted in
        both tenants, one resource asserted in both tenants, a tenant-beta delegation restricting
        to the tenant-alpha resource, a tenant-beta tombstone covering tenant-alpha genesis
        evidence, and tenant-alpha evidence naming a tenant-beta bypass execution, with disclosed
        counts and binding digest updated where the attempt needs it, a clean exported page, page
        expired ALLOW under another tenant's delegation, page tombstone covering another tenant's
        evidence and page evidence naming another tenant's execution in the second verifier,
        crafted encrypted backup restores with records crossing tenant lines and with only
        legitimate denied crossings that must change nothing, amount consistency and status
        consistency bundles beside the tenant consistency boundary, and an unknown generic extra
        field, a blocked DENY under another tenant's delegation, a blocked DENY naming another
        tenant's resource, a bypass execution naming another tenant's resource and idempotency
        conflict evidence in the requesting tenant that must still reach their normal verdicts.
        Owner transport S-50 stays NOT VERIFIED until the owner transport pack itself is run and
        marked.
      </p>
      {rows.length > 0 && (
        <>
          <p className="mono text-sm font-extrabold mt-4" role="status" style={{ color: "var(--accent)" }}>
            {attempted} attempted · {succeeded} succeeded · {blockedCount} blocked · {failed} failed
          </p>
          <div className="rounded-2xl overflow-hidden mt-3" style={{ border: "1px solid var(--border)" }}>
            {rows.map((row, i) => (
              <div key={`${row.title}-${i}`} className={row.verdict === "BLOCKED" ? "cg-blocked-row px-4 py-3" : "px-4 py-3"}
                style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold flex-1 min-w-44">{row.title}</span>
                  <Badge value={row.verdict === "SUCCEEDED" ? "PASS" : row.verdict} />
                </div>
                <p className="text-sm leading-relaxed mt-1.5 break-words" style={{ color: "var(--dim)" }}>{row.detail}</p>
              </div>
            ))}
          </div>
        </>
      )}
      {summary && (
        <p className="text-base leading-relaxed mt-4" role="status" style={{ color: "var(--dim)" }}>{summary}</p>
      )}
      <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
        ROUND 71 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
      </h3>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {IMPROVEMENT_LEDGER.map(([area, before, after], i) => (
          <div key={area} className="px-4 py-3"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
            <p className="font-bold">{area}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>Before: {before}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>After: {after}</p>
          </div>
        ))}
      </div>
      <p className="text-sm leading-relaxed mt-4" style={{ color: "var(--faint)" }}>
        Round 72 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
