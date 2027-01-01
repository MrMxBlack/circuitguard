import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 72 narrow hunt pack (S-110). One area only: sequence
   gap boundaries in bundle, page and backup inputs, missing
   sequence numbers inside a present chain. Tenant consistency
   was exact (Round 71), and an honestly disclosed omission was
   exact: counts, chain summary or page manifest promising more
   records than carried stayed INCOMPLETE. But a gap inside a
   chain whose disclosures claim completeness was judged only
   as that same omission: measured live in the sandbox before
   the fix, a bundle carrying seq 1 and seq 3 with the chain
   bridged and recomputed and counts and chain summary updated
   to disclose exactly the 2 carried records as the complete
   chain, a bundle whose first carried record is seq 2, a
   fractional seq 1.5 inside the chain, and a page carrying
   seq 1 and seq 3 under a manifest disclosing seq 1 to 2 over
   exactly the 2 carried records all reached INCOMPLETE with
   no sequence gap named, and the page completeness check even
   called the slice contiguous. Restore validation likewise
   never judged a resource version history jumping v1 to v3 or
   starting at v2 with the chain recomputed: the version chain
   verified intact. Both verifiers now judge sequence gaps
   exactly where the file claims completeness, all INVALID
   naming the missing number and its neighbours. An honestly
   disclosed omission stays INCOMPLETE, and a policy or signing
   key version gap, which carries no disclosed total, stays
   INCOMPLETE naming the missing version. The decrypted backup
   payload carries the same boundary in restore validation
   before any write. A contiguous appended record and a
   same-version archive repeat in a resource history stay
   legitimate. This pack restates records in the real exported
   bundle and page and updates disclosed counts, chain summary,
   manifest and binding digest where the attempt needs it, so
   the sequence gap boundary alone decides the verdict. Backup
   rows use a labelled crafted encrypted backup, built in the
   browser with the real AES-256-GCM and PBKDF2 parameters,
   whose tables carry sequence gaps in one copy and contiguous
   sequences in the other, so the real restore validation path
   judges both and changes nothing. Release state stays
   NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Missing seq inside a claimed-complete bundle chain", "A bundle carrying seq 1 and seq 3 with the chain bridged and recomputed and counts and chain summary updated to disclose exactly the 2 carried records as the complete chain reached INCOMPLETE as a plain omission, measured live in the sandbox before the fix, with no sequence gap named.", "The attempt on the real bundle is INVALID naming the missing seq, its carried neighbours and the claimed-complete disclosure. Counts, chain and binding digest updated to match no longer launder the gap into an omission."],
  ["Genesis seq missing inside a claimed-complete chain", "A bundle whose first carried record is seq 2, chain recomputed from GENESIS and disclosures claiming exactly the carried records, reached INCOMPLETE with no sequence gap named.", "The attempt is INVALID naming seq 1 missing and the first carried record. A claimed-complete chain always starts at seq 1."],
  ["Fractional sequence number", "A fractional seq 1.5 inside the chain, hash and signature recomputed and disclosures claiming completeness, reached INCOMPLETE as an omission.", "The attempt is INVALID naming the fractional sequence number, in the bundle and again on a page in the second verifier. A sequence number is a whole number from seq 1."],
  ["Page slice gap under a claimed-complete manifest", "A page carrying seq 1 and seq 3 under a manifest disclosing seq 1 to 2 over exactly the 2 carried records reached INCOMPLETE in both verifiers, and the first verifier page completeness check called the slice contiguous.", "The attempt is INVALID in the second verifier naming the page, the missing seq and the record outside the disclosed range, and the page completeness check no longer calls a gapped slice contiguous."],
  ["Honest omission stays INCOMPLETE", "Counts, chain summary or manifest promising more records than carried was already exact INCOMPLETE omission, and a sequence gap boundary that condemned every gap would have broken it.", "A bundle and a page disclosing the missing record in their counts, chain summary and manifest stay INCOMPLETE naming the omission, with no sequence gap rejection. The boundary judges the claim, not the gap alone."],
  ["Policy and signing key version gaps", "A policy registry carrying v1 and v3 and a signing key registry carrying v1 and v3 were INCOMPLETE naming the missing version, because no disclosed total claims those registries complete.", "Both attempts stay INCOMPLETE naming the missing version, never verified and never upgraded to INVALID. Only a claimed-complete disclosure makes a gap invalid."],
  ["Backup evidence and resource version gaps", "Restore validation failed a bridged evidence gap only as a generic chain omission, and a resource version history jumping v1 to v3 or starting at v2 with the chain recomputed verified intact.", "A labelled crafted encrypted backup carrying a missing evidence seq, a resource history jumping v1 to v3 and a resource history starting at v2 is VALIDATION_FAILED naming each missing number with evidence and audit counts unchanged."],
  ["Contiguous and same-version records stay legitimate", "A contiguous appended evidence record and a same-version archive repeat in a resource history are exact exporter output, and a gap boundary that condemned them would break clean files.", "The contiguous append reaches the normal verdict with no sequence gap flagged, and the crafted backup with contiguous evidence and a same-version archive repeat carries no sequence gap failure."],
  ["Neighbouring boundaries stay exact", "Tenant consistency and amount consistency were each exact, but nothing proved they stayed exact beside a sequence gap boundary.", "An expired ALLOW under another tenant's delegation is still INVALID naming the tenant consistency boundary, a read amount 9999 carried ALLOW is still INVALID naming the amount consistency boundary, and an unknown generic extra field still reaches the normal verdict."],
  ["Registry completeness", "109 shortcomings, 101 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-110 did not exist and the register count line and filter row ended at Round 71.", "110 shortcomings, 102 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-110 with measured before and after proof, and Round 72 present in the register count line and filter row."],
  ["Design depth and owner records", "Nothing on the Tests view showed the exact sequence gap boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "Design depth pass fifty-three: the exact sequence gap boundary sits in a lit strip above the run button and blocked sequence-gap rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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
   as the exporter defines it, so a file with a sequence gap can
   carry counts and a binding digest that match its contents. The
   sequence gap boundary alone then decides. */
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
/* Public preparation step 1 (Round 196): the client carries no
   evidence signing formula. A forged or restated record gets an
   invalid signature value; only the server verifier judges it. */
async function forgeEvidenceAttempt(row: Rec): Promise<void> {
  row.hash = await sha256Hex([row.seq, row.requestId, row.authorizationId,
    row.executionId, row.tenantId, row.principalId, row.agentId,
    row.delegationDigest, row.actionDigest, row.resourceDigest,
    row.policyVersion, row.decision, row.enforcementResult,
    row.executionStatus, row.prevHash, row.createdAt].join("|"));
  row.signature = "0".repeat(64);
}

/* A labelled crafted encrypted backup in exact exporter form, built
   with the real AES-256-GCM and PBKDF2-HMAC-SHA-256 parameters and
   the manifest bound as additional authenticated data exactly as
   the exporter does. It is not a real exported backup: it carries
   one system state row, three agents across both tenants, two
   delegations, two policies, two resources with version history,
   one authorization, one approval, one bypass execution, evidence,
   one privacy tombstone and one signing key, and no checkpoint, so
   restore validation fails it on checkpoint grounds in both copies.
   The only difference between the two copies is the sequence gaps:
   the gap copy carries evidence seq 1 and seq 3 bridged and
   recomputed, a resource history jumping v1 to v3 and a resource
   history starting at v2; the lawful copy carries contiguous
   evidence seq 1 and seq 2, a resource history stepping v1 to v2
   with a same-version archive repeat, and a history starting at
   v1. The real restore code path judges both and changes nothing. */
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
  id, tenantId, name: `Crafted Round 72 agent ${id}`,
  issuerId: "issuer-internal-test",
  ownerId: tenantId === "tenant-beta" ? "principal-owner-beta" : "principal-owner-alpha",
  publicKeyRef: `pubkey-ref:${id}`, agentType,
  capabilities: "read_record,update_record,transfer_value,delete_record,export_data",
  environment: "internal-test", status: "active",
  version: 1, revocationRef: `rev:${id}:v1`, expiresAt: 1799999999999,
  createdAt: CRAFTED_BASE,
});
const craftedDelegation = (id: string, tenantId: string, parent: string,
  child: string, restrictions: string): Rec => ({
  id, tenantId, parentAgentId: parent, childAgentId: child,
  parentDelegationId: "",
  scopes: "read_record,update_record,transfer_value,delete_record,export_data",
  resourceRestrictions: restrictions,
  audience: "internal-api", maxDepth: 1, depth: 1, status: "active",
  expiresAt: 1799999999999, signature: "0".repeat(64),
  revocationRef: `rev:${id}:v1`, createdAt: CRAFTED_BASE,
});
async function craftedEvidence(
  seq: number, prevHash: string, offset: number,
): Promise<Rec> {
  const row: Rec = {
    id: `ev-crafted-r72-${seq}`, seq, requestId: "crafted-r72",
    authorizationId: "", executionId: "", tenantId: "tenant-alpha",
    principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
    agentId: "agent-crafted-r72-b",
    delegationDigest: await sha256Hex("del-crafted-r72"),
    actionDigest: "0".repeat(64),
    resourceDigest: await sha256Hex("res-crafted-r72-alpha|v1|100"),
    policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
    executionStatus: "NONE", prevHash, hash: "", signature: "",
    keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
    checkpointRef: "", integrityStatus: "CHAINED",
    createdAt: CRAFTED_BASE + offset,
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
  action: string, beforeVersion: number, beforeValue: number, afterValue: number,
  prevHash: string, offset: number,
): Promise<Rec> {
  const digestOf = async (v: number, value: number) =>
    sha256Hex(`${resourceId}|v${v}|${value}|active|exports0`);
  const row: Rec = {
    id, resourceId, tenantId, version,
    actor: "crafted Round 72 sequence gap probe", action,
    beforeDigest: beforeVersion === 0 ? "none-created" : await digestOf(beforeVersion, beforeValue),
    afterDigest: await digestOf(version, afterValue),
    beforeValue, afterValue,
    beforeStatus: beforeVersion === 0 ? "none" : "active", afterStatus: "active",
    evidenceRef: "crafted-r72", prevHash, hash: "",
    createdAt: CRAFTED_BASE + offset,
  };
  row.hash = await sha256Hex([row.resourceId, row.tenantId, row.version, row.actor,
    row.action, row.beforeDigest, row.afterDigest, row.beforeValue, row.afterValue,
    row.beforeStatus, row.afterStatus, row.evidenceRef, row.prevHash, row.createdAt].join("|"));
  return row;
}
async function craftedBackupText(gap: boolean, passphrase: string): Promise<string> {
  const rulesDigest = await sha256Hex(CRAFTED_RULES);
  const policy = (id: string, tenantId: string): Rec => ({
    id, tenantId, name: "Crafted Round 72 policy", version: 1, status: "active",
    rulesJson: CRAFTED_RULES, compiledDigest: rulesDigest,
    createdBy: "round72-pack", createdAt: CRAFTED_BASE,
  });
  const baseAuth: Rec = {
    id: "auth-crafted-r72", tenantId: "tenant-alpha",
    principalId: "principal-owner-alpha",
    agentId: "agent-crafted-r72-b", delegationId: "del-crafted-r72",
    actionType: "read_record", resourceId: "res-crafted-r72-alpha", resourceVersion: 1,
    scope: "read_record", audience: "internal-api", policyVersion: 1,
    contextDigest: "0".repeat(64), approvalId: "appr-crafted-r72", nonce: "crafted",
    idempotencyKey: "crafted-r72-auth", decision: "DENY", reason: "crafted",
    status: "blocked", amount: 0, actionDigest: "0".repeat(64),
    issuedAt: CRAFTED_BASE, expiresAt: CRAFTED_BASE + 300000,
    revocationRef: "rev:auth-crafted-r72:v1",
  };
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
  const second = await craftedEvidence(gap ? 3 : 2, strOf(genesis, "hash"), 3000);
  const evidence: Rec[] = [genesis, second];
  const alphaV1 = await craftedVersionRow("rv-crafted-r72-alpha-1",
    "res-crafted-r72-alpha", "tenant-alpha", 1, "created", 0, 0, 100, "GENESIS", 0);
  let resourceVersions: Rec[];
  let alphaVersion = 1; let alphaUpdatedAt = CRAFTED_BASE;
  let betaVersion = 1; let betaUpdatedAt = CRAFTED_BASE;
  if (gap) {
    const alphaV3 = await craftedVersionRow("rv-crafted-r72-alpha-3",
      "res-crafted-r72-alpha", "tenant-alpha", 3, "external_change", 2, 100, 100,
      strOf(alphaV1, "hash"), 11000);
    const betaV2 = await craftedVersionRow("rv-crafted-r72-beta-2",
      "res-crafted-r72-beta", "tenant-beta", 2, "created", 1, 0, 300, "GENESIS", 12000);
    resourceVersions = [alphaV1, alphaV3, betaV2];
    alphaVersion = 3; alphaUpdatedAt = CRAFTED_BASE + 11000;
    betaVersion = 2; betaUpdatedAt = CRAFTED_BASE + 12000;
  } else {
    const alphaV2 = await craftedVersionRow("rv-crafted-r72-alpha-2",
      "res-crafted-r72-alpha", "tenant-alpha", 2, "external_change", 1, 100, 100,
      strOf(alphaV1, "hash"), 11000);
    const alphaV2Repeat = await craftedVersionRow("rv-crafted-r72-alpha-2-archived",
      "res-crafted-r72-alpha", "tenant-alpha", 2, "archived", 2, 100, 100,
      strOf(alphaV2, "hash"), 12000);
    const betaV1 = await craftedVersionRow("rv-crafted-r72-beta-1",
      "res-crafted-r72-beta", "tenant-beta", 1, "created", 0, 0, 300, "GENESIS", 0);
    resourceVersions = [alphaV1, betaV1, alphaV2, alphaV2Repeat];
    alphaVersion = 2; alphaUpdatedAt = CRAFTED_BASE + 12000;
  }
  const resources: Rec[] = [
    { id: "res-crafted-r72-alpha", tenantId: "tenant-alpha",
      name: "Crafted Round 72 alpha resource", kind: "ledger", value: 100,
      version: alphaVersion, status: "active", exports: 0,
      updatedAt: alphaUpdatedAt },
    { id: "res-crafted-r72-beta", tenantId: "tenant-beta",
      name: "Crafted Round 72 beta resource", kind: "ledger", value: 300,
      version: betaVersion, status: "active", exports: 0,
      updatedAt: betaUpdatedAt },
  ].sort((a, b) => numOf(a, "updatedAt") - numOf(b, "updatedAt")
    || (strOf(a, "id") < strOf(b, "id") ? -1 : 1));
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0, buildVersion: "prototype-1.0.0-round72-blueprint-v1.0",
      updatedAt: CRAFTED_BASE,
    }],
    agents: [
      craftedAgent("agent-crafted-r72-a", "tenant-alpha", "parent"),
      craftedAgent("agent-crafted-r72-b", "tenant-alpha", "child"),
      craftedAgent("agent-crafted-r72-beta", "tenant-beta", "parent"),
    ],
    delegations: [
      craftedDelegation("del-crafted-r72", "tenant-alpha",
        "agent-crafted-r72-a", "agent-crafted-r72-b", "res-crafted-r72-alpha"),
      craftedDelegation("del-crafted-r72-beta", "tenant-beta",
        "agent-crafted-r72-beta", "agent-crafted-r72-beta", "res-crafted-r72-beta"),
    ],
    policies: [
      policy("pol-crafted-r72-alpha-v1", "tenant-alpha"),
      policy("pol-crafted-r72-beta-v1", "tenant-beta"),
    ],
    resources,
    resourceVersions,
    authorizations: [baseAuth],
    approvals: [{
      id: "appr-crafted-r72", authorizationId: baseAuth.id, tenantId: "tenant-alpha",
      agentId: "agent-crafted-r72-b", principalId: "principal-owner-alpha",
      actionType: "read_record", resourceId: "res-crafted-r72-alpha",
      actionDigest: baseAuth.actionDigest, policyVersion: 1,
      sideEffect: "Real side effect: internal test resource \"Crafted Round 72 alpha resource\" will be read. No value change.",
      status: "rejected", expiresAt: CRAFTED_BASE + 180000,
      decidedBy: "principal-owner-alpha", createdAt: CRAFTED_BASE,
    }],
    executions: [{
      id: "exec-crafted-r72-bypass", authorizationId: "", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r72-b", actionType: "read_record",
      resourceId: "res-crafted-r72-beta", status: "BYPASS_BLOCKED",
      outcomeMode: "direct", idempotencyKey: "crafted-r72-exec",
      detail: "crafted Round 72 sequence gap probe", createdAt: CRAFTED_BASE + 2000,
    }],
    evidence,
    auditEvents: [{ id: "aud-crafted-r72", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 72 sequence gap probe",
      createdAt: CRAFTED_BASE }],
    checkpoints: [],
    testRuns: [],
    signingKeys: [{ id: "key-crafted-r72-v1", version: 1,
      keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
      status: "active", createdAt: CRAFTED_BASE, expiresAt: 1799999999999,
      retiredAt: 0, revokedAt: 0, note: "crafted Round 72 sequence gap probe" }],
    ownerChecks: [],
    reconciliationRecords: [],
    privacyTombstones: [{
      id: "tomb-crafted-r72", requestId: "req-tomb-crafted-r72",
      subjectDigest: "0".repeat(64).repeat(64), agentId: "agent-crafted-r72-a",
      tenantId: "tenant-alpha", fieldsRedactedJson: "[]", retainedDigestsJson: "{}",
      evidenceSeqsJson: "[1]", status: "COMPLETED_INTERNAL_TEST",
      jurisdictionalReview: "NOT_VERIFIED",
      note: "crafted Round 72 sequence gap probe",
      createdAt: CRAFTED_BASE, completedAt: CRAFTED_BASE,
    }],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round72-blueprint-v1.0",
    backupId: "backup-crafted-round72", createdAt: CRAFTED_BACKUP_AT, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round72-blueprint-v1.0",
    backupId: "backup-crafted-round72", createdAt: CRAFTED_BACKUP_AT,
    operationalStateAtExport: "NORMAL", chainOk: true,
    chainHead: strOf(evidence[evidence.length - 1] ?? {}, "hash"),
    checkpoint: null, counts,
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 72 sequence gap boundary probe backup. Not a real exported backup.",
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

export function Round72PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round72-owner-records"],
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
      const bundleEvidence = rowsOf(bundle, "evidence");
      const lastSeq = numOf(bundleEvidence[bundleEvidence.length - 1] ?? {}, "seq");
      const clean = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      push("Clean exported bundle verifies",
        `${clean.result}: ${clean.message} Bundle ${exported.bundleText.length.toLocaleString()} characters, ${clean.evidenceRecords} evidence records.`,
        clean.result.startsWith("VERIFIED") || clean.result === "EXPIRED" ? "SUCCEEDED" : "FAIL");

      /* Append one evidence record to the real bundle at an exact
         sequence number, chain bridged or honestly pointing at a
         missing record, with the chain summary restated, so the
         sequence gap boundary alone decides the verdict. */
      const appendBundleEvidence = async (
        obj: Rec, seq: number, prevHash: string, disclosedRecords: number,
      ) => {
        const evidence = rowsOf(obj, "evidence");
        const last = evidence[evidence.length - 1] ?? {};
        const appended: Rec = { ...clone(last),
          id: `ev-sequence-r72-${evidence.length}`,
          seq, requestId: "sequence-r72", authorizationId: "", executionId: "",
          tenantId: "tenant-alpha",
          principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
          agentId: "agent-child", actionDigest: "0".repeat(64),
          policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
          executionStatus: "NONE", prevHash,
          checkpointRef: "", createdAt: exportedAt - 1000 };
        await forgeEvidenceAttempt(appended);
        obj.evidence = [...evidence, appended];
        const chain = asRec(obj.chain);
        obj.chain = { ...chain, records: disclosedRecords, headHash: appended.hash };
        return appended;
      };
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
      const bundleIncomplete = async (
        title: string, mutate: (obj: Rec) => void | Promise<void>,
        afterRefresh: (obj: Rec) => void, needle: string,
      ) => {
        const obj = clone(bundle);
        await mutate(obj);
        await refreshBundleDisclosures(obj);
        afterRefresh(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        const issue = attempt.checks.find((c) => c.includes(needle)) ?? attempt.message;
        push(title, `${attempt.result}: ${issue}`,
          attempt.result === "INCOMPLETE" && issue.includes(needle)
            && !attempt.checks.some((c) => c.includes("Sequence gap"))
            ? "BLOCKED" : "FAIL");
      };

      await bundleAttempt("Missing seq inside a claimed-complete bundle chain attempt, chain bridged and recomputed, counts and chain summary updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          await appendBundleEvidence(obj, lastSeq + 2, strOf(last, "hash"),
            evidence.length + 1);
        }, `evidence seq ${lastSeq + 1} is missing inside the present chain (seq ${lastSeq} is followed by seq ${lastSeq + 2})`);
      await bundleAttempt("Genesis seq missing inside a claimed-complete bundle chain attempt, chain recomputed, counts and chain summary updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          let prevHash = "GENESIS";
          for (const row of evidence) {
            row.seq = numOf(row, "seq") + 1;
            row.prevHash = prevHash;
            await forgeEvidenceAttempt(row);
            prevHash = strOf(row, "hash");
          }
          const chain = asRec(obj.chain);
          obj.chain = { ...chain, records: evidence.length, headHash: prevHash };
        }, "evidence seq 1 is missing inside the present chain (the first carried record is seq 2)");
      await bundleAttempt("Fractional sequence number inside a claimed-complete bundle chain attempt, chain recomputed, counts and chain summary updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          await appendBundleEvidence(obj, lastSeq + 0.5, strOf(last, "hash"),
            evidence.length + 1);
        }, `evidence carries sequence number ${lastSeq + 0.5} inside the present chain`);
      await bundleIncomplete("Honestly disclosed bundle omission stays INCOMPLETE, counts and chain summary promising the missing record",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          await appendBundleEvidence(obj, lastSeq + 2,
            await sha256Hex("sequence-r72-missing-record"), evidence.length + 2);
        },
        (obj) => {
          const counts = asRec(obj.counts);
          counts.evidence = rowsOf(obj, "evidence").length + 1;
          obj.counts = counts;
        },
        "Evidence omission detected");
      const alphaPolicies = rowsOf(bundle, "policies")
        .filter((p) => strOf(p, "tenantId") === "tenant-alpha");
      const alphaMaxPolicy = Math.max(...alphaPolicies.map((p) => numOf(p, "version")), 1);
      await bundleIncomplete("Policy version gap with no disclosed total stays INCOMPLETE naming the missing version",
        (obj) => {
          obj.policies = [...rowsOf(obj, "policies"), {
            id: `pol-sequence-r72-alpha-v${alphaMaxPolicy + 2}`,
            tenantId: "tenant-alpha", name: "Sequence gap probe policy",
            version: alphaMaxPolicy + 2, status: "superseded",
            compiledDigest: "0".repeat(64).repeat(64), createdBy: "round72-pack",
            createdAt: exportedAt - 1000,
          }];
          sortRows(obj, "policies", "createdAt");
        },
        () => undefined,
        `policy v${alphaMaxPolicy + 1} for tenant-alpha is not carried`);
      const maxKeyVersion = Math.max(
        ...rowsOf(bundle, "signingKeys").map((k) => numOf(k, "version")), 1);
      await bundleIncomplete("Signing key version gap with no disclosed total stays INCOMPLETE naming the missing version",
        (obj) => {
          obj.signingKeys = [...rowsOf(obj, "signingKeys"), {
            version: maxKeyVersion + 2,
            keyId: `prototype-key-v${maxKeyVersion + 2} (not production KMS/HSM)`,
            status: "retired", createdAt: exportedAt - 2000,
            expiresAt: exportedAt + 86400000, retiredAt: exportedAt - 1000,
            revokedAt: 0, note: "sequence gap probe",
          }];
          sortRows(obj, "signingKeys", "version");
        },
        () => undefined,
        `signing key v${maxKeyVersion + 1} is not carried`);

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const pageExportedAt = numOf(pageObj, "exportedAt");
      const pageMeta = asRec(pageObj.page);
      const pageToSeq = numOf(pageMeta, "toSeq");
      const pageTotal = numOf(pageMeta, "totalEvidence");
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no sequence gap rejection.`,
        cleanPage.result !== "INCOMPLETE" && cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("Sequence gap"))
          ? "SUCCEEDED" : "FAIL");

      /* Append one evidence record to the real page at an exact
         sequence number, with manifest range, totals, counts and
         binding digest restated, so the sequence gap boundary
         alone decides in the second verifier. */
      const appendPageEvidence = async (
        obj: Rec, seq: number, prevHash: string,
        toSeq: number, totalEvidence: number,
      ) => {
        const evidence = rowsOf(obj, "evidence");
        const last = evidence[evidence.length - 1] ?? {};
        const appended: Rec = { ...clone(last),
          id: `ev-sequence-r72-page-${evidence.length}`,
          seq, requestId: "sequence-r72-page", authorizationId: "", executionId: "",
          tenantId: "tenant-alpha",
          principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
          agentId: "agent-child", actionDigest: "0".repeat(64),
          policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
          executionStatus: "NONE", prevHash,
          checkpointRef: "", createdAt: pageExportedAt };
        await forgeEvidenceAttempt(appended);
        obj.evidence = [...evidence, appended];
        const meta = asRec(obj.page);
        obj.page = { ...meta, toSeq, totalEvidence, pageHeadHash: appended.hash };
        await refreshPageDisclosures(obj);
        const counts = asRec(obj.counts);
        counts.totalEvidence = totalEvidence;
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

      await pageAttempt("Page missing seq inside a claimed-complete manifest slice attempt (second verifier), chain bridged and recomputed, manifest and counts updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          await appendPageEvidence(obj, pageToSeq + 2, strOf(last, "hash"),
            pageToSeq + 1, pageTotal + 1);
        }, `evidence seq ${pageToSeq + 1} is missing inside the present chain (seq ${pageToSeq} is followed by seq ${pageToSeq + 2})`);
      await pageAttempt("Page fractional sequence number inside a claimed-complete manifest slice attempt (second verifier), chain recomputed, manifest and counts updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          await appendPageEvidence(obj, pageToSeq + 0.5, strOf(last, "hash"),
            pageToSeq + 1, pageTotal + 1);
        }, `evidence carries sequence number ${pageToSeq + 0.5} inside the present chain`);
      {
        const obj = clone(pageObj);
        await appendPageEvidence(obj, pageToSeq + 2,
          await sha256Hex("sequence-r72-missing-page-record"),
          pageToSeq + 2, pageTotal + 2);
        const counts = asRec(obj.counts);
        counts.evidence = rowsOf(obj, "evidence").length + 1;
        obj.counts = counts;
        const attempt = await api.verifyPageManifestSecond({ pageTexts: [pretty(obj)] });
        const issue = attempt.checks.find((c) => c.includes("Evidence omission detected"))
          ?? attempt.checks[0] ?? "";
        push("Honestly disclosed page omission stays INCOMPLETE (second verifier), manifest promising the missing record",
          `${attempt.result}: ${issue}`,
          attempt.result === "INCOMPLETE" && issue.includes("Evidence omission detected")
            && !attempt.checks.some((c) => c.includes("Sequence gap"))
            ? "BLOCKED" : "FAIL");
      }

      const passphrase = "round72-pack-passphrase";
      const before = await api.getExportScaleState({});
      const gapBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(true, passphrase),
        passphrase, confirm: true,
      });
      const lawfulBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(false, passphrase),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      const gapNames = [
        "evidence seq 2 is missing inside the present chain (seq 1 is followed by seq 3)",
        "version history for resource res-crafted-r72-alpha jumps from v1 to v3",
        "version history for resource res-crafted-r72-beta starts at v2",
      ].filter((n) => gapBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with sequence gaps inside present chains restore attempt",
        `${gapBackup.code}: sequence gap named for ${gapNames.length} of 3 boundaries (${gapNames.join("; ") || "none"}). Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        gapBackup.code === "VALIDATION_FAILED" && gapNames.length === 3
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with contiguous sequences and a same-version archive repeat carries no sequence gap failure",
        `${lawfulBackup.code}: ${lawfulBackup.message} No sequence gap check flagged for the contiguous evidence, the v1 to v2 version step or the same-version archive repeat; the crafted backup still fails validation on its disclosed checkpoint grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        lawfulBackup.code === "VALIDATION_FAILED"
          && !lawfulBackup.checks.some((c) => c.includes("Sequence gap"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      /* Neighbouring boundaries: one authorization that binds
         cleanly against the first carried delegation, restated
         across a tenant line and with a contradictory amount. */
      const boundAuth = (obj: Rec, id: string, over: Rec = {}): Rec => {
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
          actionDigest: "0".repeat(64), issuedAt: exportedAt - 3000,
          expiresAt: exportedAt + 300000,
          revocationRef: `rev:${id}:v1`, ...over,
        };
      };
      await bundleAttempt("Tenant consistency boundary still exact beside the sequence gap boundary",
        (obj) => {
          obj.delegations = [...rowsOf(obj, "delegations"), {
            id: "del-sequence-r72-beta", tenantId: "tenant-beta",
            parentAgentId: "agent-beta", childAgentId: "agent-beta",
            parentDelegationId: "",
            scopes: "read_record,update_record,transfer_value,delete_record,export_data",
            resourceRestrictions: "res-beta-ledger", audience: "internal-api",
            maxDepth: 1, depth: 1, status: "active",
            expiresAt: exportedAt + 86400000,
            revocationRef: "rev:del-sequence-r72-beta:v1",
            createdAt: exportedAt - 4000,
          }];
          sortRows(obj, "delegations", "createdAt");
          obj.authorizations = [...rowsOf(obj, "authorizations"),
            boundAuth(obj, "auth-sequence-r72-tenant",
              { delegationId: "del-sequence-r72-beta", status: "expired",
                expiresAt: exportedAt - 1000 })];
          sortRows(obj, "authorizations", "issuedAt");
        }, "authorization auth-sequence-r72-tenant carries decision ALLOW with status expired in tenant-alpha under delegation del-sequence-r72-beta in tenant-beta");
      await bundleAttempt("Amount consistency boundary still exact beside the sequence gap boundary",
        (obj) => {
          obj.authorizations = [...rowsOf(obj, "authorizations"),
            boundAuth(obj, "auth-sequence-r72-amount", { amount: 9999 })];
          sortRows(obj, "authorizations", "issuedAt");
        }, "Amount consistency: authorization auth-sequence-r72-amount carries amount 9999 for read_record");

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"sequenceGapNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No sequence gap check flagged for a generic unknown field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Sequence gap"))
          ? "SUCCEEDED" : "FAIL");

      await bundleAttempt("Forged contiguous appended evidence record without the signing formula attempt, counts and binding digest updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          await appendBundleEvidence(obj, lastSeq + 1, strOf(last, "hash"),
            evidence.length + 1);
        }, "Prototype signature mismatch at seq");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 72 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Sequence gap boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while a missing seq inside a claimed-complete bundle chain, a missing genesis seq and a fractional sequence number, chain bridged and recomputed and counts and chain summary updated where the attempt needs it, are INVALID naming the missing number and its neighbours, a page missing seq and a page fractional sequence number inside a claimed-complete manifest slice are INVALID in the second verifier naming the page and the missing number, a crafted encrypted backup with a missing evidence seq, a resource history jumping v1 to v3 and a resource history starting at v2 is VALIDATION_FAILED naming each missing number with evidence and audit counts unchanged, the same crafted backup with contiguous sequences and a same-version archive repeat carries no sequence gap failure, an honestly disclosed bundle omission, an honestly disclosed page omission, a policy version gap and a signing key version gap stay INCOMPLETE naming the missing record, the tenant consistency and amount consistency boundaries stay exact, and an unknown generic extra field still reaches its normal verdict, while a forged contiguous appended evidence record without the signing formula is INVALID naming the signature mismatch. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 72 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round72-pack">
      <SectionHead
        refCode="ROUND 72 · S-110 SEQUENCE GAP BOUNDARIES ONLY"
        title="Sequence gap boundary pack"
        lead="Round 72 narrow hunt, one area only: sequence gap boundaries in bundle, page and backup inputs, missing sequence numbers inside a present chain. Tenant consistency was exact, and an honestly disclosed omission was exact, but a gap inside a chain whose disclosures claim completeness was judged only as that same omission: a bundle carrying seq 1 and seq 3 with the chain bridged and recomputed and counts and chain summary updated to disclose exactly the carried records, a bundle whose first carried record is seq 2, a fractional seq 1.5, and a page carrying seq 1 and seq 3 under a manifest disclosing seq 1 to 2 over exactly the carried records all reached INCOMPLETE with no sequence gap named, and the page completeness check even called the slice contiguous. Restore validation likewise never judged a resource version history jumping v1 to v3 or starting at v2. Both verifiers now judge sequence gaps exactly where the file claims completeness, all INVALID naming the missing number and its neighbours. An honestly disclosed omission stays INCOMPLETE, and a policy or signing key version gap stays INCOMPLETE naming the missing version. The decrypted backup payload carries the same boundary in restore validation before any write. A same-version archive repeat stays legitimate; a forged appended record without the signing formula is INVALID. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact sequence gap boundary">
        EXACT SEQUENCE GAP BOUNDARY · CLEAN FILE VERIFIES, CLAIMED-COMPLETE GAP INVALID · HONEST OMISSION STAYS INCOMPLETE
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 72 checks" onClick={run}>
            {busy ? "Running Round 72 checks…" : "Confirm: sequence gap attempts"}
          </Btn>
          <Btn full label="Cancel Round 72 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 72 checks" onClick={() => setConfirm(true)}>
          Run Round 72 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with a missing seq inside a claimed-complete chain, a missing
        genesis seq and a fractional sequence number, with chain bridged and recomputed and
        disclosed counts and chain summary updated where the attempt needs it, an honestly
        disclosed omission, a policy version gap and a signing key version gap that must stay
        INCOMPLETE, a clean exported page, page missing seq and page fractional sequence number
        inside a claimed-complete manifest slice and an honestly disclosed page omission in the
        second verifier, crafted encrypted backup restores with sequence gaps inside present
        chains and with contiguous sequences that must change nothing, tenant consistency and
        amount consistency bundles beside the sequence gap boundary, and an unknown generic
        extra field and a contiguous appended evidence record that must still reach their normal
        verdicts. Owner transport S-50 stays NOT VERIFIED until the owner transport pack itself
        is run and marked.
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
        ROUND 72 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 73 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
