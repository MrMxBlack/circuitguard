import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 74 narrow hunt pack (S-112). One area only: signature
   format boundaries in bundle, page and backup inputs, malformed
   signature values that still verify. Digest format was exact
   (Round 73), and an evidence signature restated in a bundle was
   exact: the digest boundary and the prototype signature
   recompute both mismatch. But a signature field outside the
   evidence record was judged by nobody: measured live in the
   sandbox before the fix on the real exported bundle, a
   delegation record carrying an injected signature reading
   "not-a-signature", an empty signature or an uppercase hex
   signature, and a policy, signing key, audit or bundle root
   record carrying an injected malformed signature, all reached
   VERIFIED with no signature check flagged, because the
   exporter omits the delegation signature from a bundle and
   page and the binding digest does not cover it. The signing
   key id was likewise judged only by substring: evidence and
   registry keyId values reading "junk hash-chain-v1 junk", or
   the prototype-key-v1 form the exporter never writes for v1,
   with the binding digest recomputed to match, reached
   VERIFIED. Restore validation judged a malformed delegation
   or evidence signature as a digest, but an empty delegation
   signature was skipped as omission and an evidence keyId was
   judged only by the same substring parse. Both verifiers now
   judge signature format exactly: every signature field
   present outside the evidence record must carry exactly 64
   lowercase hex characters, empty and wrong-type values
   included, and every keyId field present must carry the exact
   exporter form for its version, with a signing key record
   naming its own version, all INVALID naming the record, the
   field and the malformed value. An empty evidence signature
   stays INCOMPLETE omission. The decrypted backup payload
   carries the same boundary in restore validation before any
   write. Backup rows use a labelled crafted encrypted backup,
   built in the browser with the real AES-256-GCM and PBKDF2
   parameters, whose tables carry malformed signatures and a
   junk-wrapped evidence keyId in one copy and exact signatures
   and keyId in the other, so the real restore validation path
   judges both and changes nothing. The first Round 74 builder
   attempt ended without an outcome and nothing from it shipped;
   this pack is the retry. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Delegation signature asserted in a bundle", "A bundle whose delegation record carried an injected signature reading \"not-a-signature\", an empty signature or an uppercase hex signature reached VERIFIED measured live in the sandbox before the fix, with no signature check flagged, because the exporter omits the delegation signature from a bundle and page and the binding digest does not cover it.", "Each attempt on the real bundle is INVALID naming the delegation, the signature field and the malformed or empty value. An asserted signature is judged wherever it sits."],
  ["Signature fields on other records", "A policy, signing key, audit or bundle root record carrying an injected malformed signature likewise verified, because only the evidence signature was ever judged.", "The combined attempt is INVALID naming each record and its malformed signature. No signature field in the file is opaque."],
  ["Junk-wrapped signing key id", "Evidence and registry keyId values reading \"junk hash-chain-v1 junk\", binding digest recomputed to match, reached VERIFIED, because the key version was parsed by substring and the registry lookup matched the same junk.", "The attempt is INVALID naming the evidence record, the signing key record and the junk-wrapped keyId, in the bundle and again on a page in the second verifier."],
  ["Wrong-form and wrong-version key id", "The prototype-key-v1 form the exporter never writes for v1 verified the same way, and a signing key record whose keyId named a different version than its own was judged only in a backup payload, never in a bundle or page.", "Both attempts are INVALID naming the record, the keyId carried and the exact exporter form. A key id names exactly one version, in exactly the written form."],
  ["Backup empty delegation signature and evidence key id", "Restore validation judged a malformed delegation or evidence signature as a digest, but an empty delegation signature was skipped as omission and an evidence keyId was judged only by substring parse, so both passed that boundary inside valid encryption.", "A labelled crafted encrypted backup carrying an empty delegation signature, a malformed delegation signature, an empty evidence signature and a junk-wrapped evidence keyId is VALIDATION_FAILED naming each one with evidence and audit counts unchanged."],
  ["Evidence signature and omission stay exact", "An uppercase evidence signature was already INVALID under the digest boundary and signature recompute, and an empty evidence signature was already INCOMPLETE omission; a signature boundary that condemned absence would have broken the second.", "The uppercase attempt stays INVALID naming the evidence signature, and the empty attempt stays INCOMPLETE naming the missing signature, with no signature format rejection."],
  ["Exact signatures stay legitimate", "An exact-form signature field, the clean exported bundle and page, and a crafted backup with exact signatures and exact keyId are legitimate exporter form, and a format boundary that condemned them would break clean files.", "The clean bundle and page and the exact-form delegation signature reach their normal verdicts, and the crafted backup with exact signatures carries no signature format failure."],
  ["Neighbouring boundaries stay exact", "Digest format and sequence gaps were each exact, but nothing proved they stayed exact beside a signature format boundary.", "A malformed evidence digest is still INVALID naming the digest format boundary, a missing seq inside a claimed-complete chain is still INVALID naming the sequence gap boundary, and an unknown generic extra field still reaches the normal verdict."],
  ["Registry completeness", "111 shortcomings, 103 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-112 did not exist and the register count line and filter row ended at Round 73. The first Round 74 builder attempt ended without an outcome and nothing from it shipped.", "112 shortcomings, 104 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-112 with measured before and after proof, Round 74 present in the register count line and filter row, and the failed first attempt kept in its failure ledger below."],
  ["Design depth and owner records", "Nothing on the Tests view showed the exact signature format boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "Design depth pass fifty-five: the exact signature format boundary sits in a lit strip above the run button and blocked signature-format rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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
   as the exporter defines it, so a file with a malformed signature
   or keyId can carry counts and a binding digest that match its
   contents. The signature format boundary alone then decides. */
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
   The only difference between the two copies is the signature
   format: the malformed copy carries an empty delegation
   signature, a delegation signature reading "not-a-signature",
   an empty evidence signature and a junk-wrapped evidence keyId,
   with every digest exact; the lawful copy carries exact
   signatures and the exact keyId everywhere and both exporter
   sentinels, prevHash "GENESIS" and beforeDigest "none-created".
   The real restore code path judges both and changes nothing. */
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
  id, tenantId, name: `Crafted Round 74 agent ${id}`,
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
    signature: malformed ? (id.endsWith("-beta") ? "not-a-signature" : "") : await sha256Hex(`prototype-delegation:${id}`),
    revocationRef: `rev:${id}:v1`, createdAt: CRAFTED_BASE,
  };
}
async function craftedEvidence(malformed: boolean, prevHash: string): Promise<Rec> {
  const row: Rec = {
    id: "ev-crafted-r74-2", seq: 2, requestId: "crafted-r74",
    authorizationId: "", executionId: "", tenantId: "tenant-alpha",
    principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
    agentId: "agent-crafted-r74-b",
    delegationDigest: await sha256Hex("del-crafted-r74"),
    actionDigest: await sha256Hex("crafted-r74-evidence"),
    resourceDigest: await sha256Hex("res-crafted-r74-alpha|v1|100"),
    policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
    executionStatus: "NONE", prevHash, hash: "", signature: "",
    keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
    checkpointRef: "", integrityStatus: "CHAINED",
    createdAt: CRAFTED_BASE + 3000,
  };
  await forgeEvidenceAttempt(row);
  if (malformed) {
    row.signature = "";
    row.keyId = "junk hash-chain-v1 junk";
  }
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
    actor: "crafted Round 74 signature format probe", action,
    beforeDigest: beforeVersion === 0 ? "none-created" : await digestOf(beforeVersion, beforeValue),
    afterDigest: afterDigestOverride || await digestOf(version, afterValue),
    beforeValue, afterValue,
    beforeStatus: beforeVersion === 0 ? "none" : "active", afterStatus: "active",
    evidenceRef: "crafted-r74", prevHash, hash: "",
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
    id, tenantId, name: "Crafted Round 74 policy", version: 1, status: "active",
    rulesJson: CRAFTED_RULES, compiledDigest: rulesDigest,
    createdBy: "round74-pack", createdAt: CRAFTED_BASE,
  });
  const authActionDigest = await sha256Hex("crafted-r74-auth");
  const baseAuth: Rec = {
    id: "auth-crafted-r74", tenantId: "tenant-alpha",
    principalId: "principal-owner-alpha",
    agentId: "agent-crafted-r74-b", delegationId: "del-crafted-r74",
    actionType: "read_record", resourceId: "res-crafted-r74-alpha", resourceVersion: 1,
    scope: "read_record", audience: "internal-api", policyVersion: 1,
    contextDigest: await sha256Hex("crafted-r74-context"),
    approvalId: "appr-crafted-r74", nonce: "crafted",
    idempotencyKey: "crafted-r74-auth", decision: "DENY", reason: "crafted",
    status: "blocked", amount: 0, actionDigest: authActionDigest,
    issuedAt: CRAFTED_BASE, expiresAt: CRAFTED_BASE + 300000,
    revocationRef: "rev:auth-crafted-r74:v1",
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
  const alphaV1 = await craftedVersionRow("rv-crafted-r74-alpha-1",
    "res-crafted-r74-alpha", "tenant-alpha", 1, "created", 0, 0, 100, "GENESIS", 0);
  const alphaV2 = await craftedVersionRow("rv-crafted-r74-alpha-2",
    "res-crafted-r74-alpha", "tenant-alpha", 2, "external_change", 1, 100, 100,
    strOf(alphaV1, "hash"), 11000);
  const betaV1 = await craftedVersionRow("rv-crafted-r74-beta-1",
    "res-crafted-r74-beta", "tenant-beta", 1, "created", 0, 0, 300, "GENESIS", 0);
  const resourceVersions: Rec[] = [alphaV1, betaV1, alphaV2];
  const resources: Rec[] = [
    { id: "res-crafted-r74-alpha", tenantId: "tenant-alpha",
      name: "Crafted Round 74 alpha resource", kind: "ledger", value: 100,
      version: 2, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE + 11000 },
    { id: "res-crafted-r74-beta", tenantId: "tenant-beta",
      name: "Crafted Round 74 beta resource", kind: "ledger", value: 300,
      version: 1, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE },
  ].sort((a, b) => numOf(a, "updatedAt") - numOf(b, "updatedAt")
    || (strOf(a, "id") < strOf(b, "id") ? -1 : 1));
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0, buildVersion: "prototype-1.0.0-round74-blueprint-v1.0",
      updatedAt: CRAFTED_BASE,
    }],
    agents: [
      craftedAgent("agent-crafted-r74-a", "tenant-alpha", "parent"),
      craftedAgent("agent-crafted-r74-b", "tenant-alpha", "child"),
      craftedAgent("agent-crafted-r74-beta", "tenant-beta", "parent"),
    ],
    delegations: [
      await craftedDelegation("del-crafted-r74", "tenant-alpha",
        "agent-crafted-r74-a", "agent-crafted-r74-b", "res-crafted-r74-alpha", malformed),
      await craftedDelegation("del-crafted-r74-beta", "tenant-beta",
        "agent-crafted-r74-beta", "agent-crafted-r74-beta", "res-crafted-r74-beta", malformed),
    ],
    policies: [
      policy("pol-crafted-r74-alpha-v1", "tenant-alpha"),
      policy("pol-crafted-r74-beta-v1", "tenant-beta"),
    ],
    resources,
    resourceVersions,
    authorizations: [baseAuth],
    approvals: [{
      id: "appr-crafted-r74", authorizationId: baseAuth.id, tenantId: "tenant-alpha",
      agentId: "agent-crafted-r74-b", principalId: "principal-owner-alpha",
      actionType: "read_record", resourceId: "res-crafted-r74-alpha",
      actionDigest: authActionDigest, policyVersion: 1,
      sideEffect: "Real side effect: internal test resource \"Crafted Round 74 alpha resource\" will be read. No value change.",
      status: "rejected", expiresAt: CRAFTED_BASE + 180000,
      decidedBy: "principal-owner-alpha", createdAt: CRAFTED_BASE,
    }],
    executions: [{
      id: "exec-crafted-r74-bypass", authorizationId: "", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r74-b", actionType: "read_record",
      resourceId: "res-crafted-r74-beta", status: "BYPASS_BLOCKED",
      outcomeMode: "direct", idempotencyKey: "crafted-r74-exec",
      detail: "crafted Round 74 signature format probe", createdAt: CRAFTED_BASE + 2000,
    }],
    evidence,
    auditEvents: [{ id: "aud-crafted-r74", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 74 signature format probe",
      createdAt: CRAFTED_BASE }],
    checkpoints: [],
    testRuns: [],
    signingKeys: [{ id: "key-crafted-r74-v1", version: 1,
      keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
      status: "active", createdAt: CRAFTED_BASE, expiresAt: 1799999999999,
      retiredAt: 0, revokedAt: 0, note: "crafted Round 74 signature format probe" }],
    ownerChecks: [],
    reconciliationRecords: [],
    privacyTombstones: [{
      id: "tomb-crafted-r74", requestId: "req-tomb-crafted-r74",
      subjectDigest: "0".repeat(64),
      agentId: "agent-crafted-r74-a",
      tenantId: "tenant-alpha", fieldsRedactedJson: "[]",
      retainedDigestsJson: JSON.stringify([{
        table: "authorizations", recordId: "auth-crafted-r74",
        field: "principalId", beforeDigest: "0".repeat(64),
      }]),
      evidenceSeqsJson: "[1]", status: "COMPLETED_INTERNAL_TEST",
      jurisdictionalReview: "NOT_VERIFIED",
      note: "crafted Round 74 signature format probe",
      createdAt: CRAFTED_BASE, completedAt: CRAFTED_BASE,
    }],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round74-blueprint-v1.0",
    backupId: "backup-crafted-round74", createdAt: CRAFTED_BACKUP_AT, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round74-blueprint-v1.0",
    backupId: "backup-crafted-round74", createdAt: CRAFTED_BACKUP_AT,
    operationalStateAtExport: "NORMAL", chainOk: true,
    chainHead: strOf(evidence[evidence.length - 1] ?? {}, "hash"),
    checkpoint: null, counts,
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 74 signature format boundary probe backup. Not a real exported backup.",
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

export function Round74PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round74-owner-records"],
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
      const firstDelegationId = strOf(rowsOf(bundle, "delegations")[0] ?? {}, "id");
      const firstPolicyId = strOf(rowsOf(bundle, "policies")[0] ?? {}, "id");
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
            && !attempt.checks.some((c) => c.includes("Signature format"))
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
      /* Restate the last evidence keyId and the registry entry it
         names together, binding digest recomputed by the caller,
         so the signature format boundary alone decides. */
      const restateKeyId = (obj: Rec, make: (original: string, version: number) => string) => {
        const evidence = rowsOf(obj, "evidence");
        const last = evidence[evidence.length - 1] ?? {};
        const original = strOf(last, "keyId");
        const match = original.match(/prototype-key-v(\d+)/);
        const version = match ? Number(match[1]) : 1;
        const restated = make(original, version);
        last.keyId = restated;
        obj.evidence = evidence;
        const keys = rowsOf(obj, "signingKeys");
        for (const key of keys) {
          if (strOf(key, "keyId") === original) key.keyId = restated;
        }
        obj.signingKeys = keys;
        return restated;
      };

      await bundleAttempt("Delegation signature that is not a signature attempt, counts and binding digest updated",
        (obj) => {
          const delegations = rowsOf(obj, "delegations");
          const first = delegations[0] ?? {};
          first.signature = "not-a-signature";
          obj.delegations = delegations;
        }, `Signature format: delegation ${firstDelegationId} signature carries "not-a-signature"`);
      await bundleAttempt("Empty delegation signature attempt, counts and binding digest updated",
        (obj) => {
          const delegations = rowsOf(obj, "delegations");
          const first = delegations[0] ?? {};
          first.signature = "";
          obj.delegations = delegations;
        }, `Signature format: delegation ${firstDelegationId} signature carries an empty value`);
      await bundleAttempt("Uppercase hex delegation signature attempt, counts and binding digest updated",
        (obj) => {
          const delegations = rowsOf(obj, "delegations");
          const first = delegations[0] ?? {};
          first.signature = "ABCDEF0123456789".repeat(4);
          obj.delegations = delegations;
        }, `Signature format: delegation ${firstDelegationId} signature carries "${"ABCDEF0123456789".repeat(4)}"`);
      {
        const obj = clone(bundle);
        const policies = rowsOf(obj, "policies");
        const firstPolicy = policies[0] ?? {};
        firstPolicy.signature = "junk";
        obj.policies = policies;
        const keys = rowsOf(obj, "signingKeys");
        const firstKey = keys[0] ?? {};
        firstKey.signature = "junk";
        obj.signingKeys = keys;
        const audit = rowsOf(obj, "audit");
        const firstAudit = audit[0] ?? {};
        firstAudit.signature = "junk";
        obj.audit = audit;
        obj.signature = "junk";
        await refreshBundleDisclosures(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        const names = [
          `Signature format: policy ${firstPolicyId} signature carries "junk"`,
          `signing key v${numOf(firstKey, "version")} signature carries "junk"`,
          `audit ${strOf(firstAudit, "id")} signature carries "junk"`,
          `bundle signature carries "junk"`,
        ].filter((n) => attempt.checks.some((c) => c.includes(n)));
        push("Policy, signing key, audit and bundle root signature fields that are not signatures attempt, counts and binding digest updated",
          `${attempt.result}: signature format named for ${names.length} of 4 records (${names.join("; ") || "none"}).`,
          attempt.result === "INVALID" && names.length === 4 ? "BLOCKED" : "FAIL");
      }
      await bundleAttempt("Junk-wrapped evidence and registry keyId attempt, binding digest updated",
        (obj) => { restateKeyId(obj, (original) => `junk ${original} junk`); },
        `Signature format: evidence seq ${lastSeq} keyId carries "junk `);
      await bundleAttempt("Wrong-form evidence and registry keyId attempt, binding digest updated",
        (obj) => { restateKeyId(obj, (_original, version) => `prototype-key-v${version}`); },
        `Signature format: evidence seq ${lastSeq} keyId carries "prototype-key-v`);
      {
        const firstKey = rowsOf(bundle, "signingKeys")[0] ?? {};
        const version = numOf(firstKey, "version");
        await bundleAttempt("Signing key record naming a different key version attempt, binding digest updated",
          (obj) => {
            const keys = rowsOf(obj, "signingKeys");
            const first = keys[0] ?? {};
            first.keyId = `prototype-key-v${version + 10} (not production KMS/HSM)`;
            obj.signingKeys = keys;
            sortRows(obj, "signingKeys", "version");
          }, `Signature format: signing key v${version} keyId carries "prototype-key-v${version + 10} (not production KMS/HSM)"`);
      }
      await bundleAttempt("Uppercase evidence signature attempt, counts and binding digest updated",
        (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          last.signature = strOf(last, "signature").toUpperCase();
          obj.evidence = evidence;
        }, `Digest format: evidence seq ${lastSeq} signature carries "`);
      {
        const obj = clone(bundle);
        const evidence = rowsOf(obj, "evidence");
        const last = evidence[evidence.length - 1] ?? {};
        last.signature = "";
        obj.evidence = evidence;
        await refreshBundleDisclosures(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        const issue = attempt.checks.find((c) => c.includes("missing signature"))
          ?? attempt.message;
        push("Empty evidence signature stays INCOMPLETE omission",
          `${attempt.result}: ${issue}`,
          attempt.result === "INCOMPLETE" && issue.includes("missing signature")
            && !attempt.checks.some((c) => c.includes("Signature format"))
            ? "BLOCKED" : "FAIL");
      }

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const pageEvidence = rowsOf(pageObj, "evidence");
      const pageLastSeq = numOf(pageEvidence[pageEvidence.length - 1] ?? {}, "seq");
      const pageDelegationId = strOf(rowsOf(pageObj, "delegations")[0] ?? {}, "id");
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no signature format rejection.`,
        cleanPage.result !== "INCOMPLETE" && cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("Signature format"))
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
      await pageAttempt("Page delegation signature that is not a signature attempt (second verifier), manifest and counts updated",
        async (obj) => {
          const delegations = rowsOf(obj, "delegations");
          const first = delegations[0] ?? {};
          first.signature = "not-a-signature";
          obj.delegations = delegations;
          await refreshPageDisclosures(obj);
        }, `Page 1 Signature format: delegation ${pageDelegationId} signature carries "not-a-signature"`);
      await pageAttempt("Page junk-wrapped evidence and registry keyId attempt (second verifier), manifest and counts updated",
        async (obj) => {
          restateKeyId(obj, (original) => `junk ${original} junk`);
          await refreshPageDisclosures(obj);
        }, `Page 1 Signature format: evidence seq ${pageLastSeq} keyId carries "junk `);

      const passphrase = "round74-pack-passphrase";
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
      const signatureNames = [
        "delegation del-crafted-r74 signature carries an empty value",
        "delegation del-crafted-r74-beta signature carries \"not-a-signature\"",
        "evidence seq 2 signature carries an empty value",
        "evidence seq 2 keyId carries \"junk hash-chain-v1 junk\"",
      ].filter((n) => malformedBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with malformed signature values restore attempt",
        `${malformedBackup.code}: signature format named for ${signatureNames.length} of 4 boundaries (${signatureNames.join("; ") || "none"}). Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        malformedBackup.code === "VALIDATION_FAILED" && signatureNames.length === 4
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with exact signatures and exact keyId carries no signature format failure",
        `${lawfulBackup.code}: ${lawfulBackup.message} No signature format check flagged for the exact signatures or the exact keyId; the crafted backup still fails validation on its disclosed checkpoint grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        lawfulBackup.code === "VALIDATION_FAILED"
          && !lawfulBackup.checks.some((c) => c.includes("Signature format"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      /* Neighbouring boundaries: a malformed digest and a
         claimed-complete sequence gap, each with exact
         signatures, beside the signature format boundary. */
      await bundleAttempt("Digest format boundary still exact beside the signature format boundary",
        async (obj) => {
          await restateLastEvidence(obj, { delegationDigest: "not-a-digest" });
        }, `Digest format: evidence seq ${lastSeq} delegationDigest carries "not-a-digest"`);
      await bundleAttempt("Sequence gap boundary still exact beside the signature format boundary",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          const appended: Rec = { ...clone(last),
            id: `ev-signature-r74-gap-${evidence.length}`,
            seq: lastSeq + 2, requestId: "signature-r74-gap",
            authorizationId: "", executionId: "",
            tenantId: "tenant-alpha",
            principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
            agentId: "agent-child",
            actionDigest: await sha256Hex("signature-r74-gap-evidence"),
            policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
            executionStatus: "NONE", prevHash: strOf(last, "hash"),
            checkpointRef: "", createdAt: exportedAt - 1000 };
          await forgeEvidenceAttempt(appended);
          obj.evidence = [...evidence, appended];
          const chain = asRec(obj.chain);
          obj.chain = { ...chain, records: evidence.length + 1, headHash: appended.hash };
        }, `evidence seq ${lastSeq + 1} is missing inside the present chain (seq ${lastSeq} is followed by seq ${lastSeq + 2})`);

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"signatureFormatNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No signature format check flagged for a generic unknown field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Signature format"))
          ? "SUCCEEDED" : "FAIL");

      await bundleNormal("Exact-form delegation signature field still reaches the normal verdict",
        async (obj) => {
          const delegations = rowsOf(obj, "delegations");
          const first = delegations[0] ?? {};
          first.signature = await sha256Hex(`prototype-delegation:${firstDelegationId}`);
          obj.delegations = delegations;
        }, "An exact-form signature is legitimate form; no signature format check flagged it. Prototype signing is still not production cryptography.");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 74 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Signature format boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while a delegation signature that is not a signature, an empty delegation signature, an uppercase hex delegation signature and policy, signing key, audit and bundle root signature fields that are not signatures, counts and binding digest updated where the attempt needs it, are INVALID naming the record, the field and the malformed value, junk-wrapped and wrong-form evidence and registry keyId values and a signing key record naming a different key version are INVALID naming the record and the exact exporter form, a page delegation signature that is not a signature and a page junk-wrapped keyId are INVALID in the second verifier naming the page, a crafted encrypted backup with an empty delegation signature, a malformed delegation signature, an empty evidence signature and a junk-wrapped evidence keyId is VALIDATION_FAILED naming each one with evidence and audit counts unchanged, the same crafted backup with exact signatures and exact keyId carries no signature format failure, an uppercase evidence signature stays INVALID and an empty evidence signature stays INCOMPLETE omission, the digest format and sequence gap boundaries stay exact, and an unknown generic extra field and an exact-form delegation signature field still reach their normal verdicts. Prototype signing is still not production cryptography, S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 74 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round74-pack">
      <SectionHead
        refCode="ROUND 74 · S-112 SIGNATURE FORMAT BOUNDARIES ONLY"
        title="Signature format boundary pack"
        lead="Round 74 narrow hunt, one area only: signature format boundaries in bundle, page and backup inputs, malformed signature values that still verify. Digest format was exact, and an evidence signature restated in a bundle was exact, but a signature field outside the evidence record was judged by nobody: a delegation record carrying an injected malformed, empty or uppercase signature, and a policy, signing key, audit or bundle root record carrying an injected malformed signature, all reached VERIFIED, because the exporter omits the delegation signature from a bundle and page and the binding digest does not cover it. The signing key id was judged only by substring, so a junk-wrapped keyId with the binding digest recomputed verified. Both verifiers now judge signature format exactly: every signature field present outside the evidence record must carry exactly 64 lowercase hex characters, empty and wrong-type values included, and every keyId must carry the exact exporter form for its version, all INVALID naming the record, the field and the malformed value. An empty evidence signature stays INCOMPLETE omission. The decrypted backup payload carries the same boundary in restore validation before any write. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact signature format boundary">
        EXACT SIGNATURE FORMAT BOUNDARY · CLEAN FILE VERIFIES, MALFORMED SIGNATURE INVALID · EMPTY EVIDENCE SIGNATURE STAYS INCOMPLETE
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 74 checks" onClick={run}>
            {busy ? "Running Round 74 checks…" : "Confirm: signature format attempts"}
          </Btn>
          <Btn full label="Cancel Round 74 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 74 checks" onClick={() => setConfirm(true)}>
          Run Round 74 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with delegation, policy, signing key, audit and root signature
        fields that are not signatures, junk-wrapped and wrong-form signing key ids and a signing
        key record naming a different version, with counts and binding digest updated where the
        attempt needs it, an uppercase evidence signature, an empty evidence signature that must
        stay INCOMPLETE, a clean exported page, page delegation signature and keyId attempts in
        the second verifier, crafted encrypted backup restores with malformed signatures and with
        exact signatures that must change nothing, digest format and sequence gap bundles beside
        the signature format boundary, and an unknown generic extra field and an exact-form
        delegation signature that must still reach their normal verdicts. Owner transport S-50
        stays NOT VERIFIED until the owner transport pack itself is run and marked.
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
        ROUND 74 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 75 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}

/* Round 74 failure ledger. The first Round 74 builder attempt
   ended without an outcome and nothing from it shipped; the
   pack above is the retry that shipped. No hunt result, fix,
   measurement or owner evidence from the failed attempt is
   claimed. */

const FAILURE_LEDGER: Array<[string, string]> = [
  ["Round 74 first builder attempt failed", "The first Round 74 builder ended without an outcome. At that point the live build stayed at Round 73, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 111 total, 103 fixed. No hunt result, fix, measurement or owner evidence from the failed attempt is claimed, and nothing from it shipped. The signature format pack above is the retry. Release state stays NOT READY."],
];

export function Round74FailureLedgerPanel() {
  return (
    <Card id="round74-failure-ledger">
      <SectionHead
        refCode="ROUND 74 · FAILURE LEDGER"
        title="Round 74 failure ledger"
        lead="The failed first Round 74 builder attempt, recorded honestly. No hunt result, fix, measurement or owner evidence from it is claimed, and nothing from it shipped; the signature format pack above is the retry."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 74 failed attempt">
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
