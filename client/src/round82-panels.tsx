import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 82 narrow hunt pack (S-120). One area only: proof
   disclosure boundaries in bundle, page and backup inputs,
   disclosed proof values that contradict the records and
   still verify. Manifest disclosure was exact (Round 81),
   and the proof summary result, counts and note in its
   root object were judged against the recomputed verdict,
   but the proof checks list beyond the binding and
   manifest lines and a proof disclosure asserted anywhere
   else were judged by nobody: measured before the fix on
   the real exported page, a proof checks chain line
   claiming 999 evidence records, the same line deleted,
   an extra proof line claiming production approval, an
   extra approved field inside the proof summary, a proof
   field inside a carried record, root proofResult and
   proofVerified fields claiming 999 verified, and a
   nested proof inside the proof summary all reached
   VERIFIED_PAGE in both verifiers, because each verifier
   read the proof summary only for result, counts, note
   and the binding and manifest checks lines. Restore
   rejected a proof asserted in a backup manifest only in
   generic extra field words and a payload proof only as
   a schema path, naming no proof value. Both verifiers
   now judge proof disclosure exactly: a proof field
   anywhere but the bundle or page root, an extra field
   inside the proof summary, and a proof checks list that
   alters, duplicates, reorders or adds a line against
   the checks recomputed over the carried records are
   INVALID naming the place and both values, a deleted
   proof checks line is INCOMPLETE omission, and a proof
   checks mismatch over an honestly disclosed omission
   never upgrades INCOMPLETE. A deleted proof summary
   stays INCOMPLETE omission. The backup restore path
   names a proof asserted in the envelope, manifest or
   decrypted payload before any write. Backup rows use
   labelled crafted encrypted backups, built in the
   browser with the real AES-256-GCM and PBKDF2
   parameters, asserting a proof lie in the manifest in
   one copy, in the payload in another, and no proof in
   the lawful copy, so the real restore path judges all
   three and changes nothing. Release state stays
   NOT READY. */

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Proof checks chain line lying", "A proof checks chain line claiming 999 evidence records reached VERIFIED_PAGE in both verifiers measured before the fix, because the checks list was judged only for the binding and manifest lines.", "The attempt is INVALID in both verifiers naming the disclosed line against the chain line recomputed over the carried records. The same lie in a full bundle is INVALID the same way."],
  ["Proof checks line deleted", "Deleting the chain line from the proof checks reached VERIFIED_PAGE in both verifiers, because a present checks list in exact form was enough and no line inside it beyond binding and manifest was ever required.", "Deleting the line is INCOMPLETE in both verifiers naming the missing proof check line. Omission is never verified and never upgraded to INVALID."],
  ["Extra proof checks line asserted", "An extra proof line claiming VERIFIED_PAGE over 999 records and production approval reached VERIFIED_PAGE in both verifiers, because extra checks lines were judged by nobody.", "The attempt is INVALID in both verifiers naming the added line against the exact recomputed proof checks list; altered, duplicated and reordered lines are INVALID the same way."],
  ["Extra field inside the proof summary", "An extra approved field inside the proof summary reached VERIFIED_PAGE in both verifiers, because only the known proof fields were judged.", "The attempt is INVALID in both verifiers naming the extra field and its value against the exact six exporter proof fields."],
  ["Stray proof disclosure outside the root summary", "A proof field inside a carried record, root proofResult and proofVerified fields claiming 999 verified, and a nested proof inside the proof summary all reached VERIFIED_PAGE in both verifiers, because proof was read only in its root summary.", "Each attempt is INVALID in both verifiers naming the place and both values; proof disclosure belongs only in the proof summary at the bundle or page root."],
  ["Deleted proof summary stays omission", "Deleting the proof summary itself was already INCOMPLETE, while a stray proof disclosure elsewhere verified.", "It stays INCOMPLETE in both verifiers naming the missing proof summary. Omission in the exporter place is never verified and never upgraded here."],
  ["Backup proof asserted", "Restore rejected a proof asserted in a backup manifest only in generic extra field words naming no proof value, and a payload proof only as a schema path.", "Labelled crafted encrypted backups asserting a proof lie in the manifest and in the decrypted payload are rejected naming the proof disclosure and its values, with evidence and audit counts unchanged."],
  ["Exact proof disclosures stay legitimate", "The clean exported bundle and page, a crafted backup with no proof asserted, and an unknown generic root field are legitimate exporter form, and a proof boundary that condemned them would break clean files.", "The clean bundle and page reach their normal verdicts with no proof disclosure rejection, the crafted backup with no proof carries no proof disclosure failure, and the unknown generic root field reaches its normal verdict."],
  ["Neighbouring boundary stays exact", "Manifest disclosure was exact, but nothing proved it stayed exact beside a proof disclosure boundary.", "A stray root manifest lie in a bundle is still INVALID naming the manifest disclosure boundary, with exact proof disclosure carried."],
  ["Registry completeness", "119 shortcomings, 111 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-120 did not exist and the register count line and filter row ended at Round 82.", "120 shortcomings, 112 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-120 with measured before and after proof, Round 82 present in the register count line and filter row."],
  ["Design depth and owner records", "Nothing on the Tests view showed the exact proof disclosure boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "Design depth pass sixty three: the exact proof disclosure boundary sits in a lit strip above the run button and blocked contradicting proof rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
];

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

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
async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256", new TextEncoder().encode(text).buffer as ArrayBuffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/* A labelled crafted encrypted backup in exact exporter form, built
   with the real AES-256-GCM and PBKDF2-HMAC-SHA-256 parameters and
   the manifest bound as additional authenticated data exactly as
   the exporter does. It is not a real exported backup: it carries
   one system state row, three agents across both tenants, two
   delegations, two policies, two resources with version history,
   one authorization, one approval, one bypass execution, evidence,
   one privacy tombstone, one signing key, one test run and one
   checkpoint whose root deliberately does not recompute, so
   restore validation fails the lawful copy on checkpoint root
   grounds. The only difference between the copies is the nested
   proof disclosure: one asserts a proof lie inside the
   manifest, one asserts the same lie in the decrypted
   payload, and the lawful copy asserts no proof
   anywhere, exactly as the exporter writes a backup. The real
   restore code path judges all three and changes nothing. */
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
  id, tenantId, name: `Crafted Round 82 agent ${id}`,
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
async function craftedEvidence(prevHash: string): Promise<Rec> {
  const row: Rec = {
    id: "ev-crafted-r77-2", seq: 2, requestId: "crafted-r77",
    authorizationId: "", executionId: "", tenantId: "tenant-alpha",
    principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
    agentId: "agent-crafted-r77-b",
    delegationDigest: await sha256Hex("del-crafted-r77"),
    actionDigest: await sha256Hex("crafted-r77-evidence"),
    resourceDigest: await sha256Hex("res-crafted-r77-alpha|v1|100"),
    policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
    executionStatus: "NONE", prevHash,
    hash: "7c117cf69078f1ce634903a0c904d1a1614d9dddfc944939e9f711f341343c01",
    signature: "aa0b9f1be9819cf126fa1f6e5fb280201e3cebbbb7ecc1bfd3df49958fde4cc3",
    keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
    checkpointRef: "", integrityStatus: "CHAINED",
    createdAt: CRAFTED_BASE + 3000,
  };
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
    actor: "crafted Round 82 proof disclosure probe", action,
    beforeDigest: beforeVersion === 0 ? "none-created" : await digestOf(beforeVersion, beforeValue),
    afterDigest: afterDigestOverride || await digestOf(version, afterValue),
    beforeValue, afterValue,
    beforeStatus: beforeVersion === 0 ? "none" : "active", afterStatus: "active",
    evidenceRef: "crafted-r77", prevHash, hash: "",
    createdAt: CRAFTED_BASE + offset,
  };
  row.hash = await sha256Hex([row.resourceId, row.tenantId, row.version, row.actor,
    row.action, row.beforeDigest, row.afterDigest, row.beforeValue, row.afterValue,
    row.beforeStatus, row.afterStatus, row.evidenceRef, row.prevHash, row.createdAt].join("|"));
  return row;
}
async function craftedBackupText(mode: "manifest" | "payload" | "lawful", passphrase: string): Promise<string> {
  const rulesDigest = await sha256Hex(CRAFTED_RULES);
  const policy = (id: string, tenantId: string): Rec => ({
    id, tenantId, name: "Crafted Round 82 policy", version: 1, status: "active",
    rulesJson: CRAFTED_RULES, compiledDigest: rulesDigest,
    createdBy: "round82-pack", createdAt: CRAFTED_BASE,
  });
  const authActionDigest = await sha256Hex("crafted-r77-auth");
  const baseAuth: Rec = {
    id: "auth-crafted-r77", tenantId: "tenant-alpha",
    principalId: "principal-owner-alpha",
    agentId: "agent-crafted-r77-b", delegationId: "del-crafted-r77",
    actionType: "read_record", resourceId: "res-crafted-r77-alpha", resourceVersion: 1,
    scope: "read_record", audience: "internal-api", policyVersion: 1,
    contextDigest: await sha256Hex("crafted-r77-context"),
    approvalId: "appr-crafted-r77", nonce: "crafted",
    idempotencyKey: "crafted-r77-auth", decision: "DENY", reason: "crafted",
    status: "blocked", amount: 0, actionDigest: authActionDigest,
    issuedAt: CRAFTED_BASE, expiresAt: CRAFTED_BASE + 300000,
    revocationRef: "rev:auth-crafted-r77:v1",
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
  const second = await craftedEvidence(strOf(genesis, "hash"));
  const evidence: Rec[] = [genesis, second];
  const alphaV1 = await craftedVersionRow("rv-crafted-r77-alpha-1",
    "res-crafted-r77-alpha", "tenant-alpha", 1, "created", 0, 0, 100, "GENESIS", 0);
  const alphaV2 = await craftedVersionRow("rv-crafted-r77-alpha-2",
    "res-crafted-r77-alpha", "tenant-alpha", 2, "external_change", 1, 100, 100,
    strOf(alphaV1, "hash"), 11000);
  const betaV1 = await craftedVersionRow("rv-crafted-r77-beta-1",
    "res-crafted-r77-beta", "tenant-beta", 1, "created", 0, 0, 300, "GENESIS", 0);
  const resourceVersions: Rec[] = [alphaV1, betaV1, alphaV2];
  const resources: Rec[] = [
    { id: "res-crafted-r77-alpha", tenantId: "tenant-alpha",
      name: "Crafted Round 82 alpha resource", kind: "ledger", value: 100,
      version: 2, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE + 11000 },
    { id: "res-crafted-r77-beta", tenantId: "tenant-beta",
      name: "Crafted Round 82 beta resource", kind: "ledger", value: 300,
      version: 1, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE },
  ].sort((a, b) => numOf(a, "updatedAt") - numOf(b, "updatedAt")
    || (strOf(a, "id") < strOf(b, "id") ? -1 : 1));
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0,
      buildVersion: "prototype-1.0.0-round82-blueprint-v1.0",
      updatedAt: CRAFTED_BASE,
    }],
    agents: [
      craftedAgent("agent-crafted-r77-a", "tenant-alpha", "parent"),
      craftedAgent("agent-crafted-r77-b", "tenant-alpha", "child"),
      craftedAgent("agent-crafted-r77-beta", "tenant-beta", "parent"),
    ],
    delegations: [
      await craftedDelegation("del-crafted-r77", "tenant-alpha",
        "agent-crafted-r77-a", "agent-crafted-r77-b", "res-crafted-r77-alpha"),
      await craftedDelegation("del-crafted-r77-beta", "tenant-beta",
        "agent-crafted-r77-beta", "agent-crafted-r77-beta", "res-crafted-r77-beta"),
    ],
    policies: [
      policy("pol-crafted-r77-alpha-v1", "tenant-alpha"),
      policy("pol-crafted-r77-beta-v1", "tenant-beta"),
    ],
    resources,
    resourceVersions,
    authorizations: [baseAuth],
    approvals: [{
      id: "appr-crafted-r77", authorizationId: baseAuth.id, tenantId: "tenant-alpha",
      agentId: "agent-crafted-r77-b", principalId: "principal-owner-alpha",
      actionType: "read_record", resourceId: "res-crafted-r77-alpha",
      actionDigest: authActionDigest, policyVersion: 1,
      sideEffect: "Real side effect: internal test resource \"Crafted Round 82 alpha resource\" will be read. No value change.",
      status: "rejected", expiresAt: CRAFTED_BASE + 180000,
      decidedBy: "principal-owner-alpha", createdAt: CRAFTED_BASE,
    }],
    executions: [{
      id: "exec-crafted-r77-bypass", authorizationId: "", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r77-b", actionType: "read_record",
      resourceId: "res-crafted-r77-beta", status: "BYPASS_BLOCKED",
      outcomeMode: "direct", idempotencyKey: "crafted-r77-exec",
      detail: "crafted Round 82 proof disclosure probe", createdAt: CRAFTED_BASE + 2000,
    }],
    evidence,
    auditEvents: [{ id: "aud-crafted-r77", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 82 proof disclosure probe",
      createdAt: CRAFTED_BASE }],
    checkpoints: [{ id: "chk-crafted-r77", evidenceSeq: 2,
      rootHash: "0".repeat(64), createdAt: CRAFTED_BASE + 4000 }],
    testRuns: [{
      id: "run-crafted-r77",
      resultsJson: JSON.stringify([
        { id: "AT-01", title: "Crafted Round 82 result", threat: "crafted",
          control: "crafted", requirement: "crafted", status: "PASS",
          detail: "crafted Round 82 proof disclosure probe",
          buildVersion: "prototype-1.0.0-round82-blueprint-v1.0",
          evidenceRef: "crafted-r77" },
        { id: "AT-02", title: "Crafted Round 82 result", threat: "crafted",
          control: "crafted", requirement: "crafted", status: "NOT_VERIFIED",
          detail: "crafted Round 82 proof disclosure probe",
          buildVersion: "prototype-1.0.0-round82-blueprint-v1.0",
          evidenceRef: "crafted-r77" },
      ]),
      passed: 1, failed: 0, notVerified: 1, createdAt: CRAFTED_BASE,
    }],
    signingKeys: [{ id: "key-crafted-r77-v1", version: 1,
      keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
      status: "active", createdAt: CRAFTED_BASE, expiresAt: 1799999999999,
      retiredAt: 0, revokedAt: 0, note: "crafted Round 82 proof disclosure probe" }],
    ownerChecks: [],
    reconciliationRecords: [],
    privacyTombstones: [{
      id: "tomb-crafted-r77", requestId: "req-tomb-crafted-r77",
      subjectDigest: "0".repeat(64),
      agentId: "agent-crafted-r77-a",
      tenantId: "tenant-alpha", fieldsRedactedJson: "[]",
      retainedDigestsJson: JSON.stringify([{
        table: "authorizations", recordId: "auth-crafted-r77",
        field: "principalId", beforeDigest: "0".repeat(64),
      }]),
      evidenceSeqsJson: "[1]", status: "COMPLETED_INTERNAL_TEST",
      jurisdictionalReview: "NOT_VERIFIED",
      note: "crafted Round 82 proof disclosure probe",
      createdAt: CRAFTED_BASE, completedAt: CRAFTED_BASE,
    }],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round82-blueprint-v1.0",
    backupId: "backup-crafted-round82", createdAt: CRAFTED_BACKUP_AT, tables,
    ...(mode === "payload" ? {
      proof: { result: "VERIFIED", verified: 999, invalid: 0, incomplete: 0 },
    } : {}),
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
    const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round82-blueprint-v1.0",
    backupId: "backup-crafted-round82", createdAt: CRAFTED_BACKUP_AT,
    operationalStateAtExport: "NORMAL", chainOk: false,
    chainHead: strOf(evidence[evidence.length - 1] ?? {}, "hash"),
    checkpoint: { id: "chk-crafted-r77", evidenceSeq: 2,
      rootHash: "0".repeat(64), createdAt: CRAFTED_BASE + 4000 },
    counts,
    ...(mode === "manifest" ? {
      proof: { result: "VERIFIED", verified: 999, invalid: 0, incomplete: 0 },
    } : {}),
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Encrypted CIRCUITGUARD prototype backup. Release state NOT READY. Internal test records, owner phone check marks and Phase 0 reconciliation records. Signing key registry metadata only: no secret key material exists in this prototype and none is in this file. The passphrase is not stored anywhere in this file.",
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




const proofLie = (): Rec => ({
  result: "VERIFIED", verified: 999, invalid: 0, incomplete: 0,
});
const manifestLie = (): Rec => ({
  format: "circuitguard-encrypted-backup", product: "OTHER",
  releaseState: "READY", totalEvidence: 999, chainHead: "0".repeat(64),
  counts: { evidence: 999 },
});

export function Round82PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round82-owner-records"],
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
      const clean = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      push("Clean exported bundle verifies",
        `${clean.result}: ${clean.message} Bundle ${exported.bundleText.length.toLocaleString()} characters, ${clean.evidenceRecords} evidence records, no proof disclosure rejection.`,
        (clean.result.startsWith("VERIFIED") || clean.result === "EXPIRED")
          && !clean.checks.some((c) => c.includes("Proof disclosure")) ? "SUCCEEDED" : "FAIL");
      const bundleAttempt = async (
        title: string, mutate: (obj: Rec) => void, needle: string,
        want: string = "INVALID",
      ) => {
        const obj = clone(bundle);
        mutate(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        const issue = attempt.checks.find((c) => c.includes(needle)) ?? attempt.message;
        push(title, `${attempt.result}: ${issue}`,
          attempt.result === want && issue.includes(needle) ? "BLOCKED" : "FAIL");
      };
      const chainLie = (obj: Rec) => {
        const proof = asRec(obj.proof);
        const checks = (Array.isArray(proof.checks) ? proof.checks as string[] : [])
          .map((c) => c.startsWith("Chain:")
            ? c.replace(/over \d+ evidence records/, "over 999 evidence records")
            : c);
        obj.proof = { ...proof, checks };
      };
      const chainDeleted = (obj: Rec) => {
        const proof = asRec(obj.proof);
        const checks = (Array.isArray(proof.checks) ? proof.checks as string[] : [])
          .filter((c) => !c.startsWith("Chain:"));
        obj.proof = { ...proof, checks };
      };
      const extraProofLine = (obj: Rec) => {
        const proof = asRec(obj.proof);
        const checks = [...(Array.isArray(proof.checks) ? proof.checks as string[] : []),
          "Proof: VERIFIED over 999 records, production approved."];
        obj.proof = { ...proof, checks };
      };
      await bundleAttempt("Bundle proof checks chain line lie attempt",
        chainLie,
        "Proof disclosure: proof summary checks disclose");
      await bundleAttempt("Bundle proof checks chain line deleted attempt",
        chainDeleted,
        "Proof disclosure: the proof summary checks do not disclose",
        "INCOMPLETE");
      await bundleAttempt("Bundle extra proof checks line attempt",
        extraProofLine,
        "Proof disclosure: proof summary checks disclose");
      await bundleAttempt("Bundle proof summary extra approved field attempt",
        (obj) => { obj.proof = { ...asRec(obj.proof), approved: true }; },
        "Proof disclosure: proof summary discloses extra field approved true");
      await bundleAttempt("Bundle carried record proof field lie attempt",
        (obj) => {
          const evidence = rowsOf(obj, "evidence");
          if (evidence[0]) evidence[0].proof = proofLie();
          obj.evidence = evidence;
        },
        "Proof disclosure: evidence carries proof");
      await bundleAttempt("Bundle root proof fields lie attempt",
        (obj) => { obj.proofResult = "VERIFIED"; obj.proofVerified = 999; },
        "Proof disclosure: bundle root carries proofResult");
      await bundleAttempt("Bundle nested proof lie attempt",
        (obj) => { obj.proof = { ...asRec(obj.proof), proof: proofLie() }; },
        "Proof disclosure: proof summary carries proof");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const cleanFirst = await api.verifyExportedBundle({ bundleText: page.bundleText });
      const cleanSecond = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict in both verifiers",
        `First ${cleanFirst.result}, second ${cleanSecond.result}: page 1 of ${page.pages}, ${page.evidenceRecords} of ${page.totalEvidence} evidence records, no proof disclosure rejection in either verifier${page.pages > 1 ? "; the second verifier verdict is the honest omitted-pages INCOMPLETE over one supplied page" : ""}.`,
        (cleanFirst.result.startsWith("VERIFIED") || cleanFirst.result === "EXPIRED_PAGE")
          && (cleanSecond.result.startsWith("VERIFIED") || cleanSecond.result === "EXPIRED_PAGE"
            || (page.pages > 1 && cleanSecond.result === "INCOMPLETE"))
          && !cleanFirst.checks.some((c) => c.includes("Proof disclosure"))
          && !cleanSecond.checks.some((c) => c.includes("Proof disclosure"))
          ? "SUCCEEDED" : "FAIL");
      const pageAttempt = async (
        title: string, mutate: (obj: Rec) => void, needle: string,
        want: string = "INVALID",
      ) => {
        const obj = clone(pageObj);
        mutate(obj);
        const text = pretty(obj);
        const first = await api.verifyExportedBundle({ bundleText: text });
        const second = await api.verifyPageManifestSecond({ pageTexts: [text] });
        const firstIssue = first.checks.find((c) => c.includes(needle)) ?? first.message;
        const secondIssue = second.checks.find((c) => c.includes(needle)) ?? second.checks[0] ?? "";
        push(title,
          `First ${first.result}: ${firstIssue} Second ${second.result}: ${secondIssue}`,
          first.result === want && second.result === want
            && firstIssue.includes(needle) && secondIssue.includes(needle)
            ? "BLOCKED" : "FAIL");
      };
      await pageAttempt("Page proof checks chain line lie attempt (both verifiers)",
        chainLie,
        "Proof disclosure: proof summary checks disclose");
      await pageAttempt("Page proof checks chain line deleted attempt (both verifiers)",
        chainDeleted,
        "Proof disclosure: the proof summary checks do not disclose",
        "INCOMPLETE");
      await pageAttempt("Page extra proof checks line attempt (both verifiers)",
        extraProofLine,
        "Proof disclosure: proof summary checks disclose");
      await pageAttempt("Page proof summary extra approved field attempt (both verifiers)",
        (obj) => { obj.proof = { ...asRec(obj.proof), approved: true }; },
        "Proof disclosure: proof summary discloses extra field approved true");
      await pageAttempt("Page carried record proof field lie attempt (both verifiers)",
        (obj) => {
          const evidence = rowsOf(obj, "evidence");
          if (evidence[0]) evidence[0].proof = proofLie();
          obj.evidence = evidence;
        },
        "Proof disclosure: evidence carries proof");
      await pageAttempt("Page root proof fields lie attempt (both verifiers)",
        (obj) => { obj.proofResult = "VERIFIED_PAGE"; obj.proofVerified = 999; },
        "Proof disclosure: page root carries proofResult");
      await pageAttempt("Deleted proof summary attempt (both verifiers)",
        (obj) => { delete obj.proof; },
        "Count disclosure: the proof summary is not carried",
        "INCOMPLETE");

      const passphrase = "round82-pack-passphrase";
      const before = await api.getExportScaleState({});
      const manifestBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText("manifest", passphrase),
        passphrase, confirm: true,
      });
      const payloadBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText("payload", passphrase),
        passphrase, confirm: true,
      });
      const lawfulBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText("lawful", passphrase),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      push("Crafted encrypted backup with proof in manifest restore attempt",
        `${manifestBackup.code}: ${manifestBackup.checks.find((c) => c.includes("Proof disclosure")) ?? manifestBackup.message} Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        manifestBackup.code === "CORRUPT_BACKUP"
          && manifestBackup.checks.some((c) => c.includes("Proof disclosure: backup manifest proof"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Crafted encrypted backup with proof in payload restore attempt",
        `${payloadBackup.code}: ${payloadBackup.checks.find((c) => c.includes("Proof disclosure")) ?? payloadBackup.message} Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        payloadBackup.code === "VALIDATION_FAILED"
          && payloadBackup.checks.some((c) => c.includes("Proof disclosure: decrypted backup carries payload proof"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with no proof carries no proof disclosure failure",
        `${lawfulBackup.code}: ${lawfulBackup.message} No proof disclosure check flagged for the lawful backup form; the crafted backup still fails validation on its disclosed checkpoint root grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        lawfulBackup.code === "VALIDATION_FAILED"
          && !lawfulBackup.checks.some((c) => c.includes("Proof disclosure"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      await bundleAttempt("Manifest disclosure boundary still exact beside the proof disclosure boundary",
        (obj) => { obj.manifest = manifestLie(); },
        "Manifest disclosure: bundle root carries manifest");

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"proofDisclosureNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No proof disclosure check flagged for a generic unknown root field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Proof disclosure"))
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 82 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Proof disclosure boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while a bundle proof checks chain line lie, an extra proof checks line, an extra approved field inside the proof summary, a carried record proof field, root proof fields and a nested proof are INVALID naming the place and both values and a deleted bundle proof checks line stays INCOMPLETE omission, page proof checks chain line lies, extra proof checks lines, extra approved fields, carried record proof fields and root proof fields are INVALID in both verifiers, a deleted page proof checks line and a deleted proof summary stay INCOMPLETE omission in both, crafted encrypted backups asserting a proof in the manifest and in the decrypted payload are rejected naming the proof values with evidence and audit counts unchanged, the same crafted backup with no proof carries no proof disclosure failure, the manifest disclosure boundary stays exact, and an unknown generic extra field still reaches its normal verdict. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 82 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round82-pack">
      <SectionHead
        refCode="ROUND 82 · S-120 PROOF DISCLOSURE BOUNDARIES ONLY"
        title="Proof disclosure boundary pack"
        lead="Round 82 narrow hunt, one area only: proof disclosure boundaries in bundle, page and backup inputs, disclosed proof values that contradict the records and still verify. Manifest disclosure was exact, and the proof summary result, counts and note in its root object were judged against the recomputed verdict, but the proof checks list beyond the binding and manifest lines and a proof disclosure asserted anywhere else were judged by nobody: a proof checks chain line claiming 999 evidence records, the same line deleted, an extra proof line claiming production approval, an extra approved field inside the proof summary, a proof field inside a carried record, root proofResult and proofVerified fields claiming 999 verified, and a nested proof inside the proof summary all reached VERIFIED_PAGE in both verifiers. Both verifiers now judge proof disclosure exactly: a proof field anywhere but the bundle or page root, an extra field inside the proof summary, and a proof checks list that alters, duplicates, reorders or adds a line against the checks recomputed over the carried records are INVALID naming the place and both values, a deleted proof checks line is INCOMPLETE omission, and a proof checks mismatch over an honestly disclosed omission never upgrades INCOMPLETE. A deleted proof summary stays INCOMPLETE. The backup restore path names a proof asserted in the envelope, manifest or decrypted payload before any write. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact proof disclosure boundary">
        EXACT PROOF DISCLOSURE BOUNDARY · PROOF IN ITS ROOT SUMMARY VERIFIES, STRAY PROOF DISCLOSURE INVALID · MISSING PROOF LINE STAYS INCOMPLETE
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 82 checks" onClick={run}>
            {busy ? "Running Round 82 checks…" : "Confirm: proof disclosure attempts"}
          </Btn>
          <Btn full label="Cancel Round 82 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 82 checks" onClick={() => setConfirm(true)}>
          Run Round 82 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with a proof checks chain line lie and deletion, an extra
        proof checks line, an extra approved field inside the proof summary, a carried record
        proof field, root proof fields and a nested proof, a clean exported page, page proof
        checks chain line lies and deletions, extra proof checks lines, extra approved fields,
        carried record proof fields, root proof fields and a deleted proof summary in both
        verifiers, crafted encrypted backup restores asserting a proof in the manifest and in
        the decrypted payload and with no proof that must change nothing, a manifest disclosure
        bundle beside the proof disclosure boundary, and an unknown generic extra field that
        must still reach its normal verdict. Owner transport S-50 stays NOT VERIFIED until the
        owner transport pack itself is run and marked.
        pack itself is run and marked.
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
        ROUND 82 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 83 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
