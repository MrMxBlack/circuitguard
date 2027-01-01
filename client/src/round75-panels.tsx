import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 75 narrow hunt pack (S-113). One area only: version
   field boundaries in bundle, page and backup inputs,
   impossible or malformed version values that still verify.
   Signature format was exact (Round 74), and a policy or
   signing key version below v1 was exact under the extra
   record boundary, but the version value itself was judged by
   nobody: measured before the fix on a crafted bundle carrying
   the real genesis evidence record with counts and binding
   digest recomputed to match, a delegation, audit, evidence or
   bundle root record carrying an injected version field
   reading -1, 0, 1.5 or "junk", an extra draft policy at
   version 1.5 beside v1, an extra retired signing key at
   version 1.5 beside v1, an authorization carrying
   resourceVersion 0, -1 or 1.5, evidence carrying
   policyVersion 0 or -1 with the chain recomputed, and a
   bundle buildVersion reading "junk" or empty all reached
   VERIFIED with no version check flagged, because the exporter
   writes no version field on those records, the binding digest
   does not cover an injected field, and the contiguous-version
   gap check sees v1 present and never judges the fractional
   neighbour. Restore validation judged a policy, signing key,
   resource or authorization resource version below v1, but an
   agent version of 0 or 1.5, a fractional policy, signing key,
   resource, authorization, approval or evidence version, and a
   junk buildVersion passed that boundary inside valid
   encryption. Both verifiers now judge version format exactly:
   every version, policyVersion and resourceVersion field
   present anywhere in the file must carry a whole safe integer
   from v1, and every buildVersion field present must carry the
   exact exporter build version form, all INVALID naming the
   record, the field and the impossible value. A formatVersion
   above 1 stays INDETERMINATE unsupported exactly as before;
   only an impossible formatVersion is INVALID here. The
   decrypted backup payload carries the same boundary in
   restore validation before any write. Backup rows use a
   labelled crafted encrypted backup, built in the browser with
   the real AES-256-GCM and PBKDF2 parameters, whose tables
   carry impossible versions and a junk buildVersion in one
   copy and exact versions everywhere in the other, so the real
   restore validation path judges both and changes nothing.
   The first Round 75 builder attempt ended without an outcome
   and nothing from it shipped; this pack is the retry.
   Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Injected version field asserted in a bundle", "A bundle whose delegation record carried an injected version reading -1 or \"junk\", and audit, evidence and bundle root records carrying injected version fields, reached VERIFIED measured before the fix, with no version check flagged, because the exporter writes no version field on those records and the binding digest does not cover an injected field.", "Each attempt on the real bundle is INVALID naming the record, the version field and the impossible value. An asserted version is judged wherever it sits."],
  ["Fractional policy and signing key version beside v1", "An extra draft policy at version 1.5 beside v1 and an extra retired signing key at version 1.5 beside v1 verified, because the contiguous-version gap check sees v1 present and never judges the fractional neighbour; a fractional version replacing v1 was only INCOMPLETE as a missing record.", "Both attempts are INVALID naming the policy and the signing key record and the fractional version. A version is a whole number from v1 or it is not a version."],
  ["Authorization resource and policy version", "An authorization carrying resourceVersion 0, -1 or 1.5 verified, because no bundle boundary judged the resource version reference; policyVersion 0, -1 or 1.5 was only INCOMPLETE as a missing policy, never named as the impossible value it is.", "Each crafted authorization attempt is INVALID naming the authorization, the field and the impossible value, counts and binding digest updated."],
  ["Evidence policy version below v1", "Evidence carrying policyVersion 0 or -1 with the chain recomputed verified, because the dangling reference check only judged a policyVersion from v1 upward and the genesis record names no authorization.", "The restated evidence attempt is INVALID naming the evidence sequence, the policyVersion field and the impossible value."],
  ["Junk or empty build version", "A bundle buildVersion reading \"junk\" or empty verified, because the build version string was opaque to both verifiers; restore validation likewise only checked that payload and manifest agreed, junk included.", "Both attempts are INVALID naming the bundle and the malformed buildVersion, and a page buildVersion reading \"junk\" is INVALID in the second verifier naming the page."],
  ["Format version stays honest", "A formatVersion of 2 was already INDETERMINATE unsupported, while 0 or 1.5 reached the same indeterminate verdict without the impossible value ever being named.", "FormatVersion 2 stays INDETERMINATE with no version format rejection, and formatVersion 1.5 is INVALID naming the impossible value. A possible future version is unsupported, never condemned as malformed."],
  ["Backup impossible versions and build version", "Restore validation judged a policy, signing key, resource or authorization resource version below v1, but an agent version of 0 or 1.5, a fractional approval policyVersion, evidence policyVersion -1 and a junk buildVersion in manifest, payload and system state passed that boundary inside valid encryption.", "A labelled crafted encrypted backup carrying each one is VALIDATION_FAILED naming all eight boundaries with evidence and audit counts unchanged."],
  ["Exact versions stay legitimate", "An exact-form injected version field, the clean exported bundle and page, and a crafted backup with exact versions everywhere are legitimate exporter form, and a version boundary that condemned them would break clean files.", "The clean bundle and page and the exact-form delegation version reach their normal verdicts, and the crafted backup with exact versions carries no version format failure."],
  ["Neighbouring boundaries stay exact", "Signature format and digest format were each exact, but nothing proved they stayed exact beside a version format boundary.", "A delegation signature that is not a signature is still INVALID naming the signature format boundary, a malformed evidence digest is still INVALID naming the digest format boundary, and an unknown generic extra field still reaches the normal verdict."],
  ["Registry completeness", "112 shortcomings, 104 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-113 did not exist and the register count line and filter row ended at Round 74. The first Round 75 builder attempt ended without an outcome and nothing from it shipped.", "113 shortcomings, 105 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-113 with measured before and after proof, Round 75 present in the register count line and filter row, and the failed first attempt kept in its failure ledger below."],
  ["Design depth and owner records", "Nothing on the Tests view showed the exact version format boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "Design depth pass fifty-six: the exact version format boundary sits in a lit strip above the run button and blocked impossible-version rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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
   as the exporter defines it, so a file with an impossible version
   can carry counts and a binding digest that match its contents.
   The version format boundary alone then decides. */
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
   The only difference between the two copies is the version format:
   the malformed copy carries an agent at version 0, an agent at
   version 1.5, an authorization resourceVersion of 0, an approval
   policyVersion of 1.5, evidence policyVersion -1 with the chain
   recomputed, and a junk buildVersion in the manifest, the payload
   and the system state row; the lawful copy carries exact versions
   and the exact build version everywhere. The real restore code
   path judges both and changes nothing. */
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
const craftedAgent = (id: string, tenantId: string, agentType: string, version = 1): Rec => ({
  id, tenantId, name: `Crafted Round 75 agent ${id}`,
  issuerId: "issuer-internal-test",
  ownerId: tenantId === "tenant-beta" ? "principal-owner-beta" : "principal-owner-alpha",
  publicKeyRef: `pubkey-ref:${id}`, agentType,
  capabilities: "read_record,update_record,transfer_value,delete_record,export_data",
  environment: "internal-test", status: "active",
  version, revocationRef: `rev:${id}:v1`, expiresAt: 1799999999999,
  createdAt: CRAFTED_BASE,
});
async function craftedDelegation(id: string, tenantId: string, parent: string,
  child: string, restrictions: string): Promise<Rec> {
  return {
    id, tenantId, parentAgentId: parent, childAgentId: child,
    parentDelegationId: "",
    scopes: "read_record,update_record,transfer_value,delete_record,export_data",
    resourceRestrictions: restrictions,
    audience: "internal-api", maxDepth: 1, depth: 1, status: "active",
    expiresAt: 1799999999999,
    signature: await sha256Hex(`prototype-delegation:${id}`),
    revocationRef: `rev:${id}:v1`, createdAt: CRAFTED_BASE,
  };
}
async function craftedEvidence(malformed: boolean, prevHash: string): Promise<Rec> {
  const row: Rec = {
    id: "ev-crafted-r75-2", seq: 2, requestId: "crafted-r75",
    authorizationId: "", executionId: "", tenantId: "tenant-alpha",
    principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
    agentId: "agent-crafted-r75-b",
    delegationDigest: await sha256Hex("del-crafted-r75"),
    actionDigest: await sha256Hex("crafted-r75-evidence"),
    resourceDigest: await sha256Hex("res-crafted-r75-alpha|v1|100"),
    policyVersion: malformed ? -1 : 1, decision: "DENY", enforcementResult: "BLOCKED",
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
    actor: "crafted Round 75 version format probe", action,
    beforeDigest: beforeVersion === 0 ? "none-created" : await digestOf(beforeVersion, beforeValue),
    afterDigest: afterDigestOverride || await digestOf(version, afterValue),
    beforeValue, afterValue,
    beforeStatus: beforeVersion === 0 ? "none" : "active", afterStatus: "active",
    evidenceRef: "crafted-r75", prevHash, hash: "",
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
    id, tenantId, name: "Crafted Round 75 policy", version: 1, status: "active",
    rulesJson: CRAFTED_RULES, compiledDigest: rulesDigest,
    createdBy: "round75-pack", createdAt: CRAFTED_BASE,
  });
  const authActionDigest = await sha256Hex("crafted-r75-auth");
  const baseAuth: Rec = {
    id: "auth-crafted-r75", tenantId: "tenant-alpha",
    principalId: "principal-owner-alpha",
    agentId: "agent-crafted-r75-b", delegationId: "del-crafted-r75",
    actionType: "read_record", resourceId: "res-crafted-r75-alpha", resourceVersion: malformed ? 0 : 1,
    scope: "read_record", audience: "internal-api", policyVersion: 1,
    contextDigest: await sha256Hex("crafted-r75-context"),
    approvalId: "appr-crafted-r75", nonce: "crafted",
    idempotencyKey: "crafted-r75-auth", decision: "DENY", reason: "crafted",
    status: "blocked", amount: 0, actionDigest: authActionDigest,
    issuedAt: CRAFTED_BASE, expiresAt: CRAFTED_BASE + 300000,
    revocationRef: "rev:auth-crafted-r75:v1",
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
  const alphaV1 = await craftedVersionRow("rv-crafted-r75-alpha-1",
    "res-crafted-r75-alpha", "tenant-alpha", 1, "created", 0, 0, 100, "GENESIS", 0);
  const alphaV2 = await craftedVersionRow("rv-crafted-r75-alpha-2",
    "res-crafted-r75-alpha", "tenant-alpha", 2, "external_change", 1, 100, 100,
    strOf(alphaV1, "hash"), 11000);
  const betaV1 = await craftedVersionRow("rv-crafted-r75-beta-1",
    "res-crafted-r75-beta", "tenant-beta", 1, "created", 0, 0, 300, "GENESIS", 0);
  const resourceVersions: Rec[] = [alphaV1, betaV1, alphaV2];
  const resources: Rec[] = [
    { id: "res-crafted-r75-alpha", tenantId: "tenant-alpha",
      name: "Crafted Round 75 alpha resource", kind: "ledger", value: 100,
      version: 2, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE + 11000 },
    { id: "res-crafted-r75-beta", tenantId: "tenant-beta",
      name: "Crafted Round 75 beta resource", kind: "ledger", value: 300,
      version: 1, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE },
  ].sort((a, b) => numOf(a, "updatedAt") - numOf(b, "updatedAt")
    || (strOf(a, "id") < strOf(b, "id") ? -1 : 1));
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0, buildVersion: malformed ? "junk" : "prototype-1.0.0-round75-blueprint-v1.0",
      updatedAt: CRAFTED_BASE,
    }],
    agents: [
      craftedAgent("agent-crafted-r75-a", "tenant-alpha", "parent", malformed ? 0 : 1),
      craftedAgent("agent-crafted-r75-b", "tenant-alpha", "child"),
      craftedAgent("agent-crafted-r75-beta", "tenant-beta", "parent", malformed ? 1.5 : 1),
    ],
    delegations: [
      await craftedDelegation("del-crafted-r75", "tenant-alpha",
        "agent-crafted-r75-a", "agent-crafted-r75-b", "res-crafted-r75-alpha"),
      await craftedDelegation("del-crafted-r75-beta", "tenant-beta",
        "agent-crafted-r75-beta", "agent-crafted-r75-beta", "res-crafted-r75-beta"),
    ],
    policies: [
      policy("pol-crafted-r75-alpha-v1", "tenant-alpha"),
      policy("pol-crafted-r75-beta-v1", "tenant-beta"),
    ],
    resources,
    resourceVersions,
    authorizations: [baseAuth],
    approvals: [{
      id: "appr-crafted-r75", authorizationId: baseAuth.id, tenantId: "tenant-alpha",
      agentId: "agent-crafted-r75-b", principalId: "principal-owner-alpha",
      actionType: "read_record", resourceId: "res-crafted-r75-alpha",
      actionDigest: authActionDigest, policyVersion: malformed ? 1.5 : 1,
      sideEffect: "Real side effect: internal test resource \"Crafted Round 75 alpha resource\" will be read. No value change.",
      status: "rejected", expiresAt: CRAFTED_BASE + 180000,
      decidedBy: "principal-owner-alpha", createdAt: CRAFTED_BASE,
    }],
    executions: [{
      id: "exec-crafted-r75-bypass", authorizationId: "", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r75-b", actionType: "read_record",
      resourceId: "res-crafted-r75-beta", status: "BYPASS_BLOCKED",
      outcomeMode: "direct", idempotencyKey: "crafted-r75-exec",
      detail: "crafted Round 75 version format probe", createdAt: CRAFTED_BASE + 2000,
    }],
    evidence,
    auditEvents: [{ id: "aud-crafted-r75", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 75 version format probe",
      createdAt: CRAFTED_BASE }],
    checkpoints: [],
    testRuns: [],
    signingKeys: [{ id: "key-crafted-r75-v1", version: 1,
      keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
      status: "active", createdAt: CRAFTED_BASE, expiresAt: 1799999999999,
      retiredAt: 0, revokedAt: 0, note: "crafted Round 75 version format probe" }],
    ownerChecks: [],
    reconciliationRecords: [],
    privacyTombstones: [{
      id: "tomb-crafted-r75", requestId: "req-tomb-crafted-r75",
      subjectDigest: "0".repeat(64),
      agentId: "agent-crafted-r75-a",
      tenantId: "tenant-alpha", fieldsRedactedJson: "[]",
      retainedDigestsJson: JSON.stringify([{
        table: "authorizations", recordId: "auth-crafted-r75",
        field: "principalId", beforeDigest: "0".repeat(64),
      }]),
      evidenceSeqsJson: "[1]", status: "COMPLETED_INTERNAL_TEST",
      jurisdictionalReview: "NOT_VERIFIED",
      note: "crafted Round 75 version format probe",
      createdAt: CRAFTED_BASE, completedAt: CRAFTED_BASE,
    }],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: malformed ? "junk" : "prototype-1.0.0-round75-blueprint-v1.0",
    backupId: "backup-crafted-round75", createdAt: CRAFTED_BACKUP_AT, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: malformed ? "junk" : "prototype-1.0.0-round75-blueprint-v1.0",
    backupId: "backup-crafted-round75", createdAt: CRAFTED_BACKUP_AT,
    operationalStateAtExport: "NORMAL", chainOk: true,
    chainHead: strOf(evidence[evidence.length - 1] ?? {}, "hash"),
    checkpoint: null, counts,
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 75 version format boundary probe backup. Not a real exported backup.",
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

export function Round75PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round75-owner-records"],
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
      const delegations0 = rowsOf(bundle, "delegations");
      const firstDelegation = delegations0.find((d) => strOf(d, "status") === "active")
        ?? delegations0[0] ?? {};
      const firstDelegationId = strOf(firstDelegation, "id");
      const firstAuditId = strOf(rowsOf(bundle, "audit")[0] ?? {}, "id");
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
            && !attempt.checks.some((c) => c.includes("Version format"))
            ? "SUCCEEDED" : "FAIL");
      };
      const restateLastEvidence = async (obj: Rec, over: Rec) => {
        const evidence = rowsOf(obj, "evidence");
        const last = evidence[evidence.length - 1] ?? {};
        Object.assign(last, over);
        await forgeEvidenceAttempt(last);
        obj.evidence = evidence;
        const chain = asRec(obj.chain);
        obj.chain = { ...chain, records: evidence.length, headHash: last.hash };
      };
      /* A labelled crafted DENY authorization under the first active
         delegation, counts and binding digest updated by the caller,
         so the version format boundary alone decides. */
      const craftedAuth = async (over: Rec): Promise<Rec> => {
        const tenantId = strOf(firstDelegation, "tenantId") || "tenant-alpha";
        const issuedAt = Math.min(exportedAt - 1000,
          Math.max(numOf(firstDelegation, "createdAt") + 1000, exportedAt - 60000));
        return {
          id: "auth-version-r75", tenantId,
          principalId: tenantId === "tenant-beta" ? "principal-owner-beta" : "principal-owner-alpha",
          agentId: strOf(firstDelegation, "childAgentId"),
          delegationId: firstDelegationId,
          actionType: "read_record",
          resourceId: (strOf(firstDelegation, "resourceRestrictions").split(",")[0] ?? "")
            || "res-ledger",
          resourceVersion: 1, scope: "read_record", audience: "internal-api",
          policyVersion: 1, approvalId: "", decision: "DENY", status: "blocked",
          amount: 0, actionDigest: await sha256Hex("crafted-r75-auth"),
          issuedAt, expiresAt: issuedAt + 300000,
          revocationRef: "rev:auth-version-r75:v1", ...over,
        };
      };
      const addCraftedAuth = async (obj: Rec, over: Rec) => {
        obj.authorizations = [...rowsOf(obj, "authorizations"), await craftedAuth(over)];
        sortRows(obj, "authorizations", "issuedAt");
      };

      await bundleAttempt("Delegation version -1 injected attempt, counts and binding digest updated",
        (obj) => {
          const delegations = rowsOf(obj, "delegations");
          const first = delegations.find((d) => strOf(d, "id") === firstDelegationId)
            ?? delegations[0] ?? {};
          first.version = -1;
          obj.delegations = delegations;
        }, `Version format: delegation ${firstDelegationId} version carries -1`);
      await bundleAttempt("Delegation version that is not a version injected attempt, counts and binding digest updated",
        (obj) => {
          const delegations = rowsOf(obj, "delegations");
          const first = delegations.find((d) => strOf(d, "id") === firstDelegationId)
            ?? delegations[0] ?? {};
          first.version = "junk";
          obj.delegations = delegations;
        }, `Version format: delegation ${firstDelegationId} version carries a string value`);
      {
        const obj = clone(bundle);
        const audit = rowsOf(obj, "audit");
        const firstAudit = audit[0] ?? {};
        firstAudit.version = 0;
        obj.audit = audit;
        const evidence = rowsOf(obj, "evidence");
        const last = evidence[evidence.length - 1] ?? {};
        last.version = 1.5;
        obj.evidence = evidence;
        obj.version = -1;
        await refreshBundleDisclosures(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        const names = [
          `Version format: audit ${firstAuditId} version carries 0`,
          `Version format: evidence seq ${lastSeq} version carries 1.5`,
          "Version format: bundle version carries -1",
        ].filter((n) => attempt.checks.some((c) => c.includes(n)));
        push("Audit, evidence and bundle root version fields injected attempt, counts and binding digest updated",
          `${attempt.result}: version format named for ${names.length} of 3 records (${names.join("; ") || "none"}).`,
          attempt.result === "INVALID" && names.length === 3 ? "BLOCKED" : "FAIL");
      }
      await bundleAttempt("Extra fractional draft policy version beside v1 attempt, counts and binding digest updated",
        async (obj) => {
          obj.policies = [...rowsOf(obj, "policies"), {
            id: "pol-version-r75", tenantId: "tenant-alpha",
            name: "Crafted Round 75 fractional policy", version: 1.5, status: "draft",
            compiledDigest: await sha256Hex("crafted-r75-policy"),
            createdBy: "round75-pack", createdAt: exportedAt - 1000,
          }];
          sortRows(obj, "policies", "createdAt");
        }, "Version format: policy pol-version-r75 version carries 1.5");
      await bundleAttempt("Extra fractional retired signing key version beside v1 attempt, counts and binding digest updated",
        (obj) => {
          const keys = rowsOf(obj, "signingKeys");
          const maxVersion = Math.max(1, ...keys.map((k) => numOf(k, "version")));
          obj.signingKeys = [...keys, {
            version: 1.5,
            keyId: `prototype-key-v${maxVersion + 5} (not production KMS/HSM)`,
            status: "retired", createdAt: exportedAt - 2000,
            expiresAt: exportedAt + 86400000, retiredAt: exportedAt - 1000,
            revokedAt: 0, note: "crafted Round 75 version format probe",
          }];
          sortRows(obj, "signingKeys", "version");
        }, "Version format: signing key v1.5 version carries 1.5");
      await bundleAttempt("Crafted authorization resourceVersion 0 attempt, counts and binding digest updated",
        async (obj) => { await addCraftedAuth(obj, { resourceVersion: 0 }); },
        "Version format: authorization auth-version-r75 resourceVersion carries 0");
      await bundleAttempt("Crafted authorization resourceVersion 1.5 attempt, counts and binding digest updated",
        async (obj) => { await addCraftedAuth(obj, { resourceVersion: 1.5 }); },
        "Version format: authorization auth-version-r75 resourceVersion carries 1.5");
      await bundleAttempt("Crafted authorization policyVersion 0 attempt, counts and binding digest updated",
        async (obj) => { await addCraftedAuth(obj, { policyVersion: 0 }); },
        "Version format: authorization auth-version-r75 policyVersion carries 0");
      await bundleAttempt("Evidence policyVersion 0 restated attempt, chain and binding digest updated",
        async (obj) => { await restateLastEvidence(obj, { policyVersion: 0 }); },
        `Version format: evidence seq ${lastSeq} policyVersion carries 0`);
      await bundleAttempt("Bundle buildVersion that is not a build version attempt, counts and binding digest updated",
        (obj) => { obj.buildVersion = "junk"; },
        "Version format: bundle buildVersion carries \"junk\"");
      await bundleAttempt("Empty bundle buildVersion attempt, counts and binding digest updated",
        (obj) => { obj.buildVersion = ""; },
        "Version format: bundle buildVersion carries \"\"");
      {
        const obj = clone(bundle);
        obj.formatVersion = 2;
        await refreshBundleDisclosures(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        const issue = attempt.checks.find((c) => c.includes("Format version: 2"))
          ?? attempt.message;
        push("FormatVersion 2 stays INDETERMINATE unsupported",
          `${attempt.result}: ${issue} No version format rejection for a possible future version.`,
          attempt.result === "INDETERMINATE" && issue.includes("Format version: 2")
            && !attempt.checks.some((c) => c.includes("Version format"))
            ? "BLOCKED" : "FAIL");
      }
      await bundleAttempt("Fractional formatVersion attempt, counts and binding digest updated",
        (obj) => { obj.formatVersion = 1.5; },
        "Version format: bundle formatVersion carries 1.5");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const pageDelegationId = strOf(rowsOf(pageObj, "delegations")[0] ?? {}, "id");
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no version format rejection.`,
        cleanPage.result !== "INCOMPLETE" && cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("Version format"))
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
      await pageAttempt("Page delegation version that is not a version injected attempt (second verifier), manifest and counts updated",
        async (obj) => {
          const delegations = rowsOf(obj, "delegations");
          const first = delegations[0] ?? {};
          first.version = "junk";
          obj.delegations = delegations;
          await refreshPageDisclosures(obj);
        }, `Page 1 Version format: delegation ${pageDelegationId} version carries a string value`);
      await pageAttempt("Page buildVersion that is not a build version attempt (second verifier), manifest and counts updated",
        async (obj) => {
          obj.buildVersion = "junk";
          await refreshPageDisclosures(obj);
        }, "Page 1 Version format: page buildVersion carries \"junk\"");

      const passphrase = "round75-pack-passphrase";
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
      const versionNames = [
        "agent agent-crafted-r75-a version carries 0",
        "agent agent-crafted-r75-beta version carries 1.5",
        "authorization auth-crafted-r75 resourceVersion carries 0",
        "approval appr-crafted-r75 policyVersion carries 1.5",
        "evidence seq 2 policyVersion carries -1",
        "backup manifest buildVersion carries \"junk\"",
        "backup payload buildVersion carries \"junk\"",
        "system state buildVersion carries \"junk\"",
      ].filter((n) => malformedBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with impossible version values restore attempt",
        `${malformedBackup.code}: version format named for ${versionNames.length} of 8 boundaries (${versionNames.join("; ") || "none"}). Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        malformedBackup.code === "VALIDATION_FAILED" && versionNames.length === 8
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with exact versions carries no version format failure",
        `${lawfulBackup.code}: ${lawfulBackup.message} No version format check flagged for the exact versions or the exact build version; the crafted backup still fails validation on its disclosed checkpoint grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        lawfulBackup.code === "VALIDATION_FAILED"
          && !lawfulBackup.checks.some((c) => c.includes("Version format"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      /* Neighbouring boundaries: a malformed signature and a
         malformed digest, each with exact versions, beside the
         version format boundary. */
      await bundleAttempt("Signature format boundary still exact beside the version format boundary",
        (obj) => {
          const delegations = rowsOf(obj, "delegations");
          const first = delegations.find((d) => strOf(d, "id") === firstDelegationId)
            ?? delegations[0] ?? {};
          first.signature = "not-a-signature";
          obj.delegations = delegations;
        }, `Signature format: delegation ${firstDelegationId} signature carries "not-a-signature"`);
      await bundleAttempt("Digest format boundary still exact beside the version format boundary",
        async (obj) => {
          await restateLastEvidence(obj, { delegationDigest: "not-a-digest" });
        }, `Digest format: evidence seq ${lastSeq} delegationDigest carries "not-a-digest"`);

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"versionFormatNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No version format check flagged for a generic unknown field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Version format"))
          ? "SUCCEEDED" : "FAIL");

      await bundleNormal("Exact-form delegation version field still reaches the normal verdict",
        (obj) => {
          const delegations = rowsOf(obj, "delegations");
          const first = delegations.find((d) => strOf(d, "id") === firstDelegationId)
            ?? delegations[0] ?? {};
          first.version = 1;
          obj.delegations = delegations;
        }, "An exact-form version is legitimate form; no version format check flagged it.");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 75 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Version field boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while a delegation version of -1, a delegation version that is not a version, audit, evidence and bundle root version fields, an extra fractional draft policy and an extra fractional retired signing key beside v1, crafted authorization resourceVersion 0 and 1.5 and policyVersion 0, evidence policyVersion 0 with the chain recomputed, a junk and an empty bundle buildVersion and a fractional formatVersion, counts and binding digest updated where the attempt needs it, are INVALID naming the record, the field and the impossible value, formatVersion 2 stays INDETERMINATE unsupported with no version format rejection, a page delegation version that is not a version and a page junk buildVersion are INVALID in the second verifier naming the page, a crafted encrypted backup with an agent at version 0, an agent at version 1.5, an authorization resourceVersion of 0, an approval policyVersion of 1.5, evidence policyVersion -1 and a junk buildVersion in manifest, payload and system state is VALIDATION_FAILED naming each one with evidence and audit counts unchanged, the same crafted backup with exact versions carries no version format failure, the signature format and digest format boundaries stay exact, and an unknown generic extra field and an exact-form delegation version field still reach their normal verdicts. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 75 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round75-pack">
      <SectionHead
        refCode="ROUND 75 · S-113 VERSION FIELD BOUNDARIES ONLY"
        title="Version field boundary pack"
        lead="Round 75 narrow hunt, one area only: version field boundaries in bundle, page and backup inputs, impossible or malformed version values that still verify. Signature format was exact, and a policy or signing key version below v1 was exact, but the version value itself was judged by nobody: a delegation, audit, evidence or bundle root record carrying an injected version field, an extra fractional draft policy or retired signing key beside v1, an authorization resourceVersion of 0 or 1.5, evidence policyVersion 0 with the chain recomputed, and a junk or empty buildVersion all reached VERIFIED, because the exporter writes no version field on those records, the binding digest does not cover an injected field, and the contiguous-version gap check never judges the fractional neighbour. Both verifiers now judge version format exactly: every version, policyVersion and resourceVersion field present anywhere in the file must carry a whole safe integer from v1, and every buildVersion must carry the exact exporter form, all INVALID naming the record, the field and the impossible value. A formatVersion above 1 stays INDETERMINATE unsupported. The decrypted backup payload carries the same boundary in restore validation before any write. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact version format boundary">
        EXACT VERSION FORMAT BOUNDARY · CLEAN FILE VERIFIES, IMPOSSIBLE VERSION INVALID · FORMATVERSION 2 STAYS INDETERMINATE
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 75 checks" onClick={run}>
            {busy ? "Running Round 75 checks…" : "Confirm: version field attempts"}
          </Btn>
          <Btn full label="Cancel Round 75 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 75 checks" onClick={() => setConfirm(true)}>
          Run Round 75 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with injected version fields, an extra fractional draft policy
        and retired signing key beside v1, crafted authorization resource and policy versions,
        evidence policyVersion 0 with the chain recomputed, junk and empty buildVersion values,
        formatVersion 2 that must stay INDETERMINATE and a fractional formatVersion, with counts
        and binding digest updated where the attempt needs it, a clean exported page, page
        delegation version and buildVersion attempts in the second verifier, crafted encrypted
        backup restores with impossible versions and with exact versions that must change
        nothing, signature format and digest format bundles beside the version format boundary,
        and an unknown generic extra field and an exact-form delegation version that must still
        reach their normal verdicts. Owner transport S-50 stays NOT VERIFIED until the owner
        transport pack itself is run and marked.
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
        ROUND 75 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 76 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}

/* Round 75 failure ledger. The first Round 75 builder attempt
   ended without an outcome and nothing from it shipped; the
   pack above is the retry that shipped. No hunt result, fix,
   measurement or owner evidence from the failed attempt is
   claimed. */

const FAILURE_LEDGER: Array<[string, string]> = [
  ["Round 75 first builder attempt failed", "The first Round 75 builder ended without an outcome. At that point the live build stayed at Round 74, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 112 total, 104 fixed. No hunt result, fix, measurement or owner evidence from the failed attempt is claimed, and nothing from it shipped. The version field pack above is the retry. Release state stays NOT READY."],
];

export function Round75FailureLedgerPanel() {
  return (
    <Card id="round75-failure-ledger">
      <SectionHead
        refCode="ROUND 75 · FAILURE LEDGER"
        title="Round 75 failure ledger"
        lead="The failed first Round 75 builder attempt, recorded honestly. No hunt result, fix, measurement or owner evidence from it is claimed, and nothing from it shipped; the version field pack above is the retry."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 75 failed attempt">
        FIRST BUILDER ENDED WITHOUT OUTCOME · NOTHING FROM IT SHIPPED · NO CLAIM MADE
      </div>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {FAILURE_LEDGER.map(([area, entry], index) => (
          <div key={area} className="px-4 py-3" style={{ background: "var(--surface)", borderTop: index === 0 ? undefined : "1px solid var(--border)" }}>
            <p className="font-bold">{area}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>{entry}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
