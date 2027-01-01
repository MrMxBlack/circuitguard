import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 73 narrow hunt pack (S-111). One area only: digest
   format boundaries in bundle, page and backup inputs, malformed
   digest values that still verify. Sequence gaps were exact
   (Round 72), and a digest recomputed from its source was exact:
   the evidence hash and signature, the binding digest, the
   checkpoint root and the disclosed head hashes all mismatch
   when restated. But a digest field nothing recomputes was
   judged only as an opaque string: measured live in the sandbox
   before the fix, a bundle whose evidence delegationDigest read
   "not-a-digest", actionDigest "ALSO-NOT-A-DIGEST" and
   resourceDigest "xyz", whose policy compiledDigest values were
   not digests, and whose tombstone subjectDigest carried
   plaintext with a retained beforeDigest "short", chain and
   binding digest recomputed to match, reached VERIFIED with no
   digest check flagged. Restore validation likewise judged only
   the tombstone subject digest format and the policy compiled
   digest recompute. Both verifiers now judge digest format
   exactly: every digest-named field the exporter writes as a
   SHA-256 value must carry exactly 64 lowercase hex characters,
   all INVALID naming the record, the field and the malformed
   value. The exporter sentinels prevHash "GENESIS" and
   beforeDigest "none-created" and an exact principal digest
   token stay legitimate, and an empty digest stays omission.
   The decrypted backup payload carries the same boundary in
   restore validation before any write. This pack restates
   records in the real exported bundle and page and updates
   disclosed counts, chain summary, manifest and binding digest
   where the attempt needs it, so the digest format boundary
   alone decides the verdict. Backup rows use a labelled crafted
   encrypted backup, built in the browser with the real
   AES-256-GCM and PBKDF2 parameters, whose tables carry
   malformed digests in one copy and exact digests in the other,
   so the real restore validation path judges both and changes
   nothing. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Evidence digests that are not digests", "A bundle whose evidence delegationDigest read \"not-a-digest\", actionDigest \"ALSO-NOT-A-DIGEST\" and resourceDigest \"xyz\", chain recomputed to match, reached VERIFIED measured live in the sandbox before the fix, with no digest check flagged.", "The attempt on the real bundle is INVALID naming the evidence seq, each digest field and its malformed value. Chain and binding digest updated to match no longer launder a malformed digest."],
  ["Policy compiled digest and tombstone digests", "Policy compiledDigest values that were not digests, a tombstone subjectDigest carrying plaintext and a retained beforeDigest \"short\" all verified in the same measured bundle, because a bundle carries no policy rules to recompute from and nothing judged the tombstone digest format.", "Each attempt is INVALID naming the policy or tombstone, the field and the malformed value, in the bundle and again on a page in the second verifier."],
  ["Authorization action digest and principal token", "An authorization actionDigest that was not a digest verified as long as every copy agreed, and a principal digest token whose digest part was short or plaintext verified inside the recomputed chain.", "Both attempts are INVALID naming the authorization or evidence record, the field and the malformed value. Agreement between copies is not a digest."],
  ["Uppercase and short hex digests", "A 64 character uppercase hex value and a 63 character hex value are not what the exporter writes, but nothing judged the exact form, so either verified wherever no recompute bound it.", "Both attempts are INVALID naming the record and field. A digest is exactly 64 lowercase hex characters, never almost."],
  ["Page manifest digest", "A page whose manifest bindingDigest was not a digest failed only as a generic binding mismatch in the second verifier, with no digest format named.", "The attempt is INVALID in the second verifier naming the page, the manifest field and the malformed value, beside the binding mismatch."],
  ["Empty digest stays omission", "An empty evidence digest was already exact INCOMPLETE completeness omission, and a format boundary that condemned every empty value would have broken it.", "The empty digest attempt stays INCOMPLETE naming the missing field, with no digest format rejection. The boundary judges malformed values, not absence."],
  ["Backup digest fields", "Restore validation judged only the tombstone subject digest format and the policy compiled digest recompute, so a payload carrying a malformed authorization context or action digest, approval action digest, delegation signature, evidence digest or resource version digest passed this boundary.", "A labelled crafted encrypted backup carrying those malformed digests is VALIDATION_FAILED naming each record, field and value with evidence and audit counts unchanged."],
  ["Sentinels and exact digests stay legitimate", "prevHash \"GENESIS\" on a first record, beforeDigest \"none-created\" on a creation version row, an exact principal digest token and a contiguous appended record with exact digests are exact exporter output, and a format boundary that condemned them would break clean files.", "The clean exported bundle and page reach their normal verdicts, the crafted backup with exact digests and both sentinels carries no digest format failure, and the appended record with exact digests reaches the normal verdict."],
  ["Neighbouring boundaries stay exact", "Sequence gaps and tenant consistency were each exact, but nothing proved they stayed exact beside a digest format boundary.", "A missing seq inside a claimed-complete chain is still INVALID naming the sequence gap boundary, an expired ALLOW under another tenant's delegation is still INVALID naming the tenant consistency boundary, and an unknown generic extra field still reaches the normal verdict."],
  ["Registry completeness", "110 shortcomings, 102 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-111 did not exist and the register count line and filter row ended at Round 72.", "111 shortcomings, 103 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-111 with measured before and after proof, and Round 73 present in the register count line and filter row."],
  ["Design depth and owner records", "Nothing on the Tests view showed the exact digest format boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "Design depth pass fifty-four: the exact digest format boundary sits in a lit strip above the run button and blocked digest-format rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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
   as the exporter defines it, so a file with a malformed digest can
   carry counts and a binding digest that match its contents. The
   digest format boundary alone then decides. */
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

/* A labelled crafted encrypted backup in exact exporter form, built
   with the real AES-256-GCM and PBKDF2-HMAC-SHA-256 parameters and
   the manifest bound as additional authenticated data exactly as
   the exporter does. It is not a real exported backup: it carries
   one system state row, three agents across both tenants, two
   delegations, two policies, two resources with version history,
   one authorization, one approval, one bypass execution, evidence,
   one privacy tombstone and one signing key, and no checkpoint, so
   restore validation fails it on checkpoint grounds in both copies.
   The only difference between the two copies is the digest format:
   the malformed copy carries a delegation signature, authorization
   context and action digests, an approval action digest, evidence
   delegation, action and resource digests, a resource version
   after digest and tombstone subject and retained digests that are
   not digests, with chain and version hashes recomputed over them;
   the lawful copy carries exact digests everywhere and both
   exporter sentinels, prevHash "GENESIS" and beforeDigest
   "none-created". The real restore code path judges both and
   changes nothing. */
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
  id, tenantId, name: `Crafted Round 73 agent ${id}`,
  issuerId: "issuer-internal-test",
  ownerId: tenantId === "tenant-beta" ? "principal-owner-beta" : "principal-owner-alpha",
  publicKeyRef: `pubkey-ref:${id}`, agentType,
  capabilities: "read_record,update_record,transfer_value,delete_record,export_data",
  environment: "internal-test", status: "active",
  version: 1, revocationRef: `rev:${id}:v1`, expiresAt: 1799999999999,
  createdAt: CRAFTED_BASE,
});
async function craftedDelegation(id: string, tenantId: string, parent: string,
  child: string, restrictions: string, malformed: boolean): Promise<Rec> {
  return {
    id, tenantId, parentAgentId: parent, childAgentId: child,
    parentDelegationId: "",
    scopes: "read_record,update_record,transfer_value,delete_record,export_data",
    resourceRestrictions: restrictions,
    audience: "internal-api", maxDepth: 1, depth: 1, status: "active",
    expiresAt: 1799999999999,
    signature: malformed ? "crafted" : await sha256Hex(`prototype-delegation:${id}`),
    revocationRef: `rev:${id}:v1`, createdAt: CRAFTED_BASE,
  };
}
async function craftedEvidence(malformed: boolean, prevHash: string): Promise<Rec> {
  const row: Rec = {
    id: "ev-crafted-r73-2", seq: 2, requestId: "crafted-r73",
    authorizationId: "", executionId: "", tenantId: "tenant-alpha",
    principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
    agentId: "agent-crafted-r73-b",
    delegationDigest: malformed ? "not-a-digest" : await sha256Hex("del-crafted-r73"),
    actionDigest: malformed ? "ALSO-NOT-A-DIGEST" : await sha256Hex("crafted-r73-evidence"),
    resourceDigest: malformed ? "xyz" : await sha256Hex("res-crafted-r73-alpha|v1|100"),
    policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
    executionStatus: "NONE", prevHash, hash: "", signature: "",
    keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
    checkpointRef: "", integrityStatus: "CHAINED",
    createdAt: CRAFTED_BASE + 3000,
  };
  await forgeEvidenceAttempt(row);
  return row;
}
async function craftedVersionRow(
  id: string, resourceId: string, tenantId: string, version: number,
  action: string, beforeVersion: number, beforeValue: number, afterValue: number,
  prevHash: string, offset: number, afterDigestOverride = "",
): Promise<Rec> {
  const digestOf = async (v: number, value: number) =>
    sha256Hex(`${resourceId}|v${v}|${value}|active|exports0`);
  const row: Rec = {
    id, resourceId, tenantId, version,
    actor: "crafted Round 73 digest format probe", action,
    beforeDigest: beforeVersion === 0 ? "none-created" : await digestOf(beforeVersion, beforeValue),
    afterDigest: afterDigestOverride || await digestOf(version, afterValue),
    beforeValue, afterValue,
    beforeStatus: beforeVersion === 0 ? "none" : "active", afterStatus: "active",
    evidenceRef: "crafted-r73", prevHash, hash: "",
    createdAt: CRAFTED_BASE + offset,
  };
  row.hash = await sha256Hex([row.resourceId, row.tenantId, row.version, row.actor,
    row.action, row.beforeDigest, row.afterDigest, row.beforeValue, row.afterValue,
    row.beforeStatus, row.afterStatus, row.evidenceRef, row.prevHash, row.createdAt].join("|"));
  return row;
}
async function craftedBackupText(malformed: boolean, passphrase: string): Promise<string> {
  const rulesDigest = await sha256Hex(CRAFTED_RULES);
  const policy = (id: string, tenantId: string): Rec => ({
    id, tenantId, name: "Crafted Round 73 policy", version: 1, status: "active",
    rulesJson: CRAFTED_RULES, compiledDigest: rulesDigest,
    createdBy: "round73-pack", createdAt: CRAFTED_BASE,
  });
  const authActionDigest = malformed
    ? "crafted-action-digest" : await sha256Hex("crafted-r73-auth");
  const baseAuth: Rec = {
    id: "auth-crafted-r73", tenantId: "tenant-alpha",
    principalId: "principal-owner-alpha",
    agentId: "agent-crafted-r73-b", delegationId: "del-crafted-r73",
    actionType: "read_record", resourceId: "res-crafted-r73-alpha", resourceVersion: 1,
    scope: "read_record", audience: "internal-api", policyVersion: 1,
    contextDigest: malformed ? "crafted" : await sha256Hex("crafted-r73-context"),
    approvalId: "appr-crafted-r73", nonce: "crafted",
    idempotencyKey: "crafted-r73-auth", decision: "DENY", reason: "crafted",
    status: "blocked", amount: 0, actionDigest: authActionDigest,
    issuedAt: CRAFTED_BASE, expiresAt: CRAFTED_BASE + 300000,
    revocationRef: "rev:auth-crafted-r73:v1",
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
  const second = await craftedEvidence(malformed, strOf(genesis, "hash"));
  const evidence: Rec[] = [genesis, second];
  const alphaV1 = await craftedVersionRow("rv-crafted-r73-alpha-1",
    "res-crafted-r73-alpha", "tenant-alpha", 1, "created", 0, 0, 100, "GENESIS", 0);
  const alphaV2 = await craftedVersionRow("rv-crafted-r73-alpha-2",
    "res-crafted-r73-alpha", "tenant-alpha", 2, "external_change", 1, 100, 100,
    strOf(alphaV1, "hash"), 11000);
  const betaV1 = await craftedVersionRow("rv-crafted-r73-beta-1",
    "res-crafted-r73-beta", "tenant-beta", 1, "created", 0, 0, 300, "GENESIS", 0,
    malformed ? "short" : "");
  const resourceVersions: Rec[] = [alphaV1, betaV1, alphaV2];
  const resources: Rec[] = [
    { id: "res-crafted-r73-alpha", tenantId: "tenant-alpha",
      name: "Crafted Round 73 alpha resource", kind: "ledger", value: 100,
      version: 2, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE + 11000 },
    { id: "res-crafted-r73-beta", tenantId: "tenant-beta",
      name: "Crafted Round 73 beta resource", kind: "ledger", value: 300,
      version: 1, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE },
  ].sort((a, b) => numOf(a, "updatedAt") - numOf(b, "updatedAt")
    || (strOf(a, "id") < strOf(b, "id") ? -1 : 1));
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0, buildVersion: "prototype-1.0.0-round73-blueprint-v1.0",
      updatedAt: CRAFTED_BASE,
    }],
    agents: [
      craftedAgent("agent-crafted-r73-a", "tenant-alpha", "parent"),
      craftedAgent("agent-crafted-r73-b", "tenant-alpha", "child"),
      craftedAgent("agent-crafted-r73-beta", "tenant-beta", "parent"),
    ],
    delegations: [
      await craftedDelegation("del-crafted-r73", "tenant-alpha",
        "agent-crafted-r73-a", "agent-crafted-r73-b", "res-crafted-r73-alpha", malformed),
      await craftedDelegation("del-crafted-r73-beta", "tenant-beta",
        "agent-crafted-r73-beta", "agent-crafted-r73-beta", "res-crafted-r73-beta", malformed),
    ],
    policies: [
      policy("pol-crafted-r73-alpha-v1", "tenant-alpha"),
      policy("pol-crafted-r73-beta-v1", "tenant-beta"),
    ],
    resources,
    resourceVersions,
    authorizations: [baseAuth],
    approvals: [{
      id: "appr-crafted-r73", authorizationId: baseAuth.id, tenantId: "tenant-alpha",
      agentId: "agent-crafted-r73-b", principalId: "principal-owner-alpha",
      actionType: "read_record", resourceId: "res-crafted-r73-alpha",
      actionDigest: authActionDigest, policyVersion: 1,
      sideEffect: "Real side effect: internal test resource \"Crafted Round 73 alpha resource\" will be read. No value change.",
      status: "rejected", expiresAt: CRAFTED_BASE + 180000,
      decidedBy: "principal-owner-alpha", createdAt: CRAFTED_BASE,
    }],
    executions: [{
      id: "exec-crafted-r73-bypass", authorizationId: "", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r73-b", actionType: "read_record",
      resourceId: "res-crafted-r73-beta", status: "BYPASS_BLOCKED",
      outcomeMode: "direct", idempotencyKey: "crafted-r73-exec",
      detail: "crafted Round 73 digest format probe", createdAt: CRAFTED_BASE + 2000,
    }],
    evidence,
    auditEvents: [{ id: "aud-crafted-r73", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 73 digest format probe",
      createdAt: CRAFTED_BASE }],
    checkpoints: [],
    testRuns: [],
    signingKeys: [{ id: "key-crafted-r73-v1", version: 1,
      keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
      status: "active", createdAt: CRAFTED_BASE, expiresAt: 1799999999999,
      retiredAt: 0, revokedAt: 0, note: "crafted Round 73 digest format probe" }],
    ownerChecks: [],
    reconciliationRecords: [],
    privacyTombstones: [{
      id: "tomb-crafted-r73", requestId: "req-tomb-crafted-r73",
      subjectDigest: malformed ? "plaintext-subject" : "0".repeat(64),
      agentId: "agent-crafted-r73-a",
      tenantId: "tenant-alpha", fieldsRedactedJson: "[]",
      retainedDigestsJson: JSON.stringify([{
        table: "authorizations", recordId: "auth-crafted-r73",
        field: "principalId", beforeDigest: malformed ? "short" : "0".repeat(64),
      }]),
      evidenceSeqsJson: "[1]", status: "COMPLETED_INTERNAL_TEST",
      jurisdictionalReview: "NOT_VERIFIED",
      note: "crafted Round 73 digest format probe",
      createdAt: CRAFTED_BASE, completedAt: CRAFTED_BASE,
    }],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round73-blueprint-v1.0",
    backupId: "backup-crafted-round73", createdAt: CRAFTED_BACKUP_AT, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round73-blueprint-v1.0",
    backupId: "backup-crafted-round73", createdAt: CRAFTED_BACKUP_AT,
    operationalStateAtExport: "NORMAL", chainOk: true,
    chainHead: strOf(evidence[evidence.length - 1] ?? {}, "hash"),
    checkpoint: null, counts,
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 73 digest format boundary probe backup. Not a real exported backup.",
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

export function Round73PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round73-owner-records"],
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
      /* Restate the last carried evidence record in place and
         recompute its hash and the disclosed chain head and give it
         an invalid signature, so the digest format boundary is
         named by the server verifier. */
      const restateLastEvidence = async (obj: Rec, over: Rec) => {
        const evidence = rowsOf(obj, "evidence");
        const last = evidence[evidence.length - 1] ?? {};
        Object.assign(last, over);
        await forgeEvidenceAttempt(last);
        obj.evidence = evidence;
        const chain = asRec(obj.chain);
        obj.chain = { ...chain, records: evidence.length, headHash: last.hash };
      };
      const boundAuth = async (obj: Rec, id: string, over: Rec = {}): Promise<Rec> => {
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
          actionDigest: await sha256Hex(`digest-r73-${id}`),
          issuedAt: exportedAt - 3000,
          expiresAt: exportedAt + 300000,
          revocationRef: `rev:${id}:v1`, ...over,
        };
      };

      await bundleAttempt("Evidence delegation, action and resource digests that are not digests attempt, chain recomputed, counts and binding digest updated",
        async (obj) => {
          await restateLastEvidence(obj, {
            delegationDigest: "not-a-digest",
            actionDigest: "ALSO-NOT-A-DIGEST",
            resourceDigest: "xyz",
          });
        }, `Digest format: evidence seq ${lastSeq} delegationDigest carries "not-a-digest"`);
      await bundleAttempt("Principal digest token with a malformed digest part attempt, chain recomputed, counts and binding digest updated",
        async (obj) => {
          await restateLastEvidence(obj, { principalId: "principal-digest:short" });
        }, `Digest format: evidence seq ${lastSeq} principal digest token carries "short"`);
      await bundleAttempt("Authorization action digest that is not a digest attempt, counts and binding digest updated",
        async (obj) => {
          obj.authorizations = [...rowsOf(obj, "authorizations"),
            await boundAuth(obj, "auth-digest-r73-action", { actionDigest: "not-a-digest" })];
          sortRows(obj, "authorizations", "issuedAt");
        }, "Digest format: authorization auth-digest-r73-action actionDigest carries \"not-a-digest\"");
      const alphaPolicies = rowsOf(bundle, "policies")
        .filter((p) => strOf(p, "tenantId") === "tenant-alpha");
      const alphaMaxPolicy = Math.max(...alphaPolicies.map((p) => numOf(p, "version")), 1);
      await bundleAttempt("Policy compiled digest that is not a digest attempt, counts and binding digest updated",
        (obj) => {
          obj.policies = [...rowsOf(obj, "policies"), {
            id: `pol-digest-r73-alpha-v${alphaMaxPolicy + 1}`,
            tenantId: "tenant-alpha", name: "Digest format probe policy",
            version: alphaMaxPolicy + 1, status: "superseded",
            compiledDigest: "NOT-A-DIGEST", createdBy: "round73-pack",
            createdAt: exportedAt - 1000,
          }];
          sortRows(obj, "policies", "createdAt");
        }, `Digest format: policy pol-digest-r73-alpha-v${alphaMaxPolicy + 1} compiledDigest carries "NOT-A-DIGEST"`);
      await bundleAttempt("Tombstone subject and retained digests that are not digests attempt, counts and binding digest updated",
        (obj) => {
          const del = rowsOf(obj, "delegations")[0] ?? {};
          obj.privacyTombstones = [...rowsOf(obj, "privacyTombstones"), {
            id: "tomb-digest-r73", requestId: "req-tomb-digest-r73",
            subjectDigest: "plaintext-subject",
            agentId: strOf(del, "parentAgentId") || "agent-parent",
            tenantId: "tenant-alpha", fieldsRedacted: [],
            retainedDigests: [{
              table: "authorizations", recordId: "auth-digest-r73-action",
              field: "principalId", beforeDigest: "short",
            }],
            evidenceSeqs: [1], status: "COMPLETED_INTERNAL_TEST",
            jurisdictionalReview: "NOT_VERIFIED",
            createdAt: exportedAt - 1000, completedAt: exportedAt - 1000,
          }];
          sortRows(obj, "privacyTombstones", "createdAt");
        }, "Digest format: privacy tombstone tomb-digest-r73 subjectDigest carries \"plaintext-subject\"");
      await bundleAttempt("Uppercase hex policy compiled digest attempt, counts and binding digest updated",
        (obj) => {
          const policies = rowsOf(obj, "policies");
          const first = policies[0] ?? {};
          first.compiledDigest = "ABCDEF0123456789".repeat(4);
          obj.policies = policies;
        }, `compiledDigest carries "${"ABCDEF0123456789".repeat(4)}"`);
      await bundleAttempt("Short hex authorization action digest attempt, counts and binding digest updated",
        async (obj) => {
          obj.authorizations = [...rowsOf(obj, "authorizations"),
            await boundAuth(obj, "auth-digest-r73-short", { actionDigest: "a".repeat(63) })];
          sortRows(obj, "authorizations", "issuedAt");
        }, `Digest format: authorization auth-digest-r73-short actionDigest carries "${"a".repeat(63)}"`);
      {
        const obj = clone(bundle);
        await restateLastEvidence(obj, { delegationDigest: "" });
        await refreshBundleDisclosures(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        const issue = attempt.checks.find((c) => c.includes("missing delegationDigest"))
          ?? attempt.message;
        push("Empty evidence digest stays INCOMPLETE omission, chain recomputed",
          `${attempt.result}: ${issue}`,
          attempt.result === "INCOMPLETE" && issue.includes("missing delegationDigest")
            && !attempt.checks.some((c) => c.includes("Digest format"))
            ? "BLOCKED" : "FAIL");
      }

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const pageEvidence = rowsOf(pageObj, "evidence");
      const pageLastSeq = numOf(pageEvidence[pageEvidence.length - 1] ?? {}, "seq");
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no digest format rejection.`,
        cleanPage.result !== "INCOMPLETE" && cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("Digest format"))
          ? "SUCCEEDED" : "FAIL");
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
      await pageAttempt("Page evidence digest that is not a digest attempt (second verifier), chain recomputed, manifest and counts updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          last.delegationDigest = "not-a-digest";
          await forgeEvidenceAttempt(last);
          obj.evidence = evidence;
          const meta = asRec(obj.page);
          obj.page = { ...meta, pageHeadHash: last.hash };
          await refreshPageDisclosures(obj);
        }, `Page 1 Digest format: evidence seq ${pageLastSeq} delegationDigest carries "not-a-digest"`);
      await pageAttempt("Page policy compiled digest that is not a digest attempt (second verifier), manifest and counts updated",
        async (obj) => {
          const policies = rowsOf(obj, "policies");
          const first = policies[0] ?? {};
          first.compiledDigest = "NOT-A-DIGEST";
          obj.policies = policies;
          await refreshPageDisclosures(obj);
        }, "Digest format: policy");
      await pageAttempt("Page manifest binding digest that is not a digest attempt (second verifier)",
        async (obj) => {
          await refreshPageDisclosures(obj);
          const meta = asRec(obj.page);
          obj.page = { ...meta, bindingDigest: "not-a-digest" };
        }, "Digest format: page manifest bindingDigest carries \"not-a-digest\"");

      const passphrase = "round73-pack-passphrase";
      const before = await api.getExportScaleState({});
      const malformedBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(true, passphrase),
        passphrase, confirm: true,
      });
      const lawfulBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(false, passphrase),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      const digestNames = [
        "delegation del-crafted-r73 signature carries \"crafted\"",
        "authorization auth-crafted-r73 contextDigest carries \"crafted\"",
        "authorization auth-crafted-r73 actionDigest carries \"crafted-action-digest\"",
        "approval appr-crafted-r73 actionDigest carries \"crafted-action-digest\"",
        "evidence seq 2 delegationDigest carries \"not-a-digest\"",
        "evidence seq 2 resourceDigest carries \"xyz\"",
        "resource version rv-crafted-r73-beta-1 afterDigest carries \"short\"",
        "privacy tombstone tomb-crafted-r73 retained beforeDigest carries \"short\"",
      ].filter((n) => malformedBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with malformed digest values restore attempt",
        `${malformedBackup.code}: digest format named for ${digestNames.length} of 8 boundaries (${digestNames.join("; ") || "none"}). Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        malformedBackup.code === "VALIDATION_FAILED" && digestNames.length === 8
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with exact digests and both sentinels carries no digest format failure",
        `${lawfulBackup.code}: ${lawfulBackup.message} No digest format check flagged for the exact digests, the GENESIS prevHash or the none-created beforeDigest; the crafted backup still fails validation on its disclosed checkpoint grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        lawfulBackup.code === "VALIDATION_FAILED"
          && !lawfulBackup.checks.some((c) => c.includes("Digest format"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      /* Neighbouring boundaries: a claimed-complete sequence gap
         and a tenant crossing, each with exact digests, beside
         the digest format boundary. */
      await bundleAttempt("Sequence gap boundary still exact beside the digest format boundary",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          const appended: Rec = { ...clone(last),
            id: `ev-digest-r73-gap-${evidence.length}`,
            seq: lastSeq + 2, requestId: "digest-r73-gap",
            authorizationId: "", executionId: "",
            tenantId: "tenant-alpha",
            principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
            agentId: "agent-child",
            actionDigest: await sha256Hex("digest-r73-gap-evidence"),
            policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
            executionStatus: "NONE", prevHash: strOf(last, "hash"),
            checkpointRef: "", createdAt: exportedAt - 1000 };
          await forgeEvidenceAttempt(appended);
          obj.evidence = [...evidence, appended];
          const chain = asRec(obj.chain);
          obj.chain = { ...chain, records: evidence.length + 1, headHash: appended.hash };
        }, `evidence seq ${lastSeq + 1} is missing inside the present chain (seq ${lastSeq} is followed by seq ${lastSeq + 2})`);
      await bundleAttempt("Tenant consistency boundary still exact beside the digest format boundary",
        async (obj) => {
          obj.delegations = [...rowsOf(obj, "delegations"), {
            id: "del-digest-r73-beta", tenantId: "tenant-beta",
            parentAgentId: "agent-beta", childAgentId: "agent-beta",
            parentDelegationId: "",
            scopes: "read_record,update_record,transfer_value,delete_record,export_data",
            resourceRestrictions: "res-beta-ledger", audience: "internal-api",
            maxDepth: 1, depth: 1, status: "active",
            expiresAt: exportedAt + 86400000,
            revocationRef: "rev:del-digest-r73-beta:v1",
            createdAt: exportedAt - 4000,
          }];
          sortRows(obj, "delegations", "createdAt");
          obj.authorizations = [...rowsOf(obj, "authorizations"),
            await boundAuth(obj, "auth-digest-r73-tenant",
              { delegationId: "del-digest-r73-beta", status: "expired",
                expiresAt: exportedAt - 1000 })];
          sortRows(obj, "authorizations", "issuedAt");
        }, "authorization auth-digest-r73-tenant carries decision ALLOW with status expired in tenant-alpha under delegation del-digest-r73-beta in tenant-beta");

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"digestFormatNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No digest format check flagged for a generic unknown field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Digest format"))
          ? "SUCCEEDED" : "FAIL");

      await bundleAttempt("Forged appended evidence record with exact digests and no signing formula attempt, counts and binding digest updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          const appended: Rec = { ...clone(last),
            id: `ev-digest-r73-${evidence.length}`,
            seq: lastSeq + 1, requestId: "digest-r73",
            authorizationId: "", executionId: "",
            tenantId: "tenant-alpha",
            principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
            agentId: "agent-child",
            actionDigest: await sha256Hex("digest-r73-evidence"),
            policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
            executionStatus: "NONE", prevHash: strOf(last, "hash"),
            checkpointRef: "", createdAt: exportedAt - 1000 };
          await forgeEvidenceAttempt(appended);
          obj.evidence = [...evidence, appended];
          const chain = asRec(obj.chain);
          obj.chain = { ...chain, records: evidence.length + 1, headHash: appended.hash };
        }, "Prototype signature mismatch at seq");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 73 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Digest format boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while evidence delegation, action and resource digests that are not digests, a principal digest token with a malformed digest part, an authorization action digest that is not a digest, a policy compiled digest that is not a digest, tombstone subject and retained digests that are not digests, an uppercase hex digest and a short hex digest, chain and binding digest recomputed where the attempt needs it, are INVALID naming the record, the field and the malformed value, page evidence and policy digests and a page manifest binding digest that are not digests are INVALID in the second verifier naming the page, a crafted encrypted backup with malformed delegation, authorization, approval, evidence, resource version and tombstone digests is VALIDATION_FAILED naming each one with evidence and audit counts unchanged, the same crafted backup with exact digests and both sentinels carries no digest format failure, an empty evidence digest stays INCOMPLETE omission, the sequence gap and tenant consistency boundaries stay exact, and an unknown generic extra field still reaches its normal verdict, while a forged appended evidence record with exact digests and no signing formula is INVALID naming the signature mismatch. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 73 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round73-pack">
      <SectionHead
        refCode="ROUND 73 · S-111 DIGEST FORMAT BOUNDARIES ONLY"
        title="Digest format boundary pack"
        lead="Round 73 narrow hunt, one area only: digest format boundaries in bundle, page and backup inputs, malformed digest values that still verify. Sequence gaps were exact, and a digest recomputed from its source was exact, but a digest field nothing recomputes was judged only as an opaque string: a bundle whose evidence delegation, action and resource digests were not digests, whose policy compiled digests were not digests, and whose tombstone subject digest carried plaintext, chain and binding digest recomputed to match, reached VERIFIED. Both verifiers now judge digest format exactly: every digest-named field must carry exactly 64 lowercase hex characters, all INVALID naming the record, the field and the malformed value. The GENESIS and none-created sentinels and an exact principal digest token stay legitimate, and an empty digest stays INCOMPLETE omission. The decrypted backup payload carries the same boundary in restore validation before any write. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact digest format boundary">
        EXACT DIGEST FORMAT BOUNDARY · CLEAN FILE VERIFIES, MALFORMED DIGEST INVALID · EMPTY DIGEST STAYS INCOMPLETE
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 73 checks" onClick={run}>
            {busy ? "Running Round 73 checks…" : "Confirm: digest format attempts"}
          </Btn>
          <Btn full label="Cancel Round 73 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 73 checks" onClick={() => setConfirm(true)}>
          Run Round 73 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with evidence, authorization, policy and tombstone digests that
        are not digests, a malformed principal digest token, an uppercase hex digest and a short
        hex digest, with chain and binding digest recomputed where the attempt needs it, an empty
        evidence digest that must stay INCOMPLETE, a clean exported page, page evidence, policy
        and manifest digests that are not digests in the second verifier, crafted encrypted
        backup restores with malformed digests and with exact digests that must change nothing,
        sequence gap and tenant consistency bundles beside the digest format boundary, and an
        unknown generic extra field and an appended evidence record with exact digests that must
        still reach their normal verdicts. Owner transport S-50 stays NOT VERIFIED until the
        owner transport pack itself is run and marked.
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
        ROUND 73 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 74 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
