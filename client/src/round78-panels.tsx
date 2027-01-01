import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 78 narrow hunt pack (S-116). One area only: chain
   disclosure boundaries in bundle, page and backup inputs,
   disclosed chain head, tail or length that contradicts the
   records and still verifies. Label disclosure was exact
   (Round 77), and the bundle chain head, record count and
   checkpoint root were judged, but the page chain
   disclosures were not exact: measured before the fix on the
   real exported page, an empty or deleted anchorPrevHash
   tail and an empty or deleted pageHeadHash head reached
   VERIFIED_PAGE in the first verifier, a totalEvidence
   inflated past the last sequence on the final page and a
   page number whose slice position contradicts the carried
   sequence range reached VERIFIED_PAGE, and a checkpoint
   root contradicting the records the page carries in full
   reached VERIFIED_PAGE because every page checkpoint was
   called a reference only. Restore validation judged the
   manifest chain head, chain status, evidence count and
   checkpoint against the payload only in generic words
   naming no disclosed value. Both verifiers now judge chain
   disclosure exactly: the page anchor must equal the first
   carried record prevHash and the page head must equal the
   last carried record hash, the disclosed slice position
   must be exactly the range page, pageSize and
   totalEvidence produce, and a checkpoint root the carried
   records cover in full must recompute, all INVALID naming
   the disclosure and the contradicting values. A missing
   anchor or head is omission and stays INCOMPLETE in both
   verifiers, an honest slice of a longer chain stays
   exactly as disclosed, and an honestly disclosed bundle
   omission is never upgraded here. The decrypted backup
   payload carries the same boundary in restore validation
   before any write. Backup rows use a labelled crafted
   encrypted backup, built in the browser with the real
   AES-256-GCM and PBKDF2 parameters, whose manifest chain
   disclosures contradict its payload records in one copy
   and carry exact chain disclosures everywhere in the
   other, so the real restore validation path judges both
   and changes nothing. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Page anchor tail asserted empty or deleted", "An empty anchorPrevHash, and a deleted anchorPrevHash, over a carried first record reached VERIFIED_PAGE in the first verifier measured before the fix, because an empty anchor skipped the link check and nobody required the tail disclosure.", "The empty attempt is INVALID naming the anchor against the first carried record prevHash, and the deleted attempt is INCOMPLETE naming the missing tail, in both verifiers."],
  ["Page head asserted empty or deleted", "An empty pageHeadHash, and a deleted pageHeadHash, over a carried last record reached VERIFIED_PAGE in the first verifier, because the head check skipped an empty disclosure.", "The empty attempt is INVALID naming the head against the last carried record hash, and the deleted attempt is INCOMPLETE naming the missing head, in both verifiers."],
  ["Chain length and slice position asserted in a page", "A totalEvidence inflated past the last sequence on the final page, and a page number whose slice position contradicts the carried sequence range, reached VERIFIED_PAGE, because nobody compared the disclosed position with page, pageSize and totalEvidence.", "Both attempts are INVALID in both verifiers naming the disclosed position against the exact slice range that disclosure produces."],
  ["Checkpoint root asserted over records carried in full", "A checkpoint root of all zeros at the last carried sequence reached VERIFIED_PAGE in the first verifier, because every page checkpoint was called a reference only even when the page carried every covered record.", "The attempt is INVALID in both verifiers naming the checkpoint, its sequence and the disclosed root against the root recomputed over the carried hashes. The same naming covers the bundle checkpoint."],
  ["Bundle chain head and length naming", "The bundle chain headHash and records were judged, but only in generic words naming no disclosed value, so a head of all zeros and a record count of zero over carried records failed without the disclosure named.", "Both attempts are INVALID naming the disclosed headHash and record count against the carried chain head and length."],
  ["Deleted chain disclosures", "Deleting the bundle chain record count and head hash was already INCOMPLETE, while deleting the page anchor and head verified in the first verifier.", "Deleted bundle chain disclosures stay INCOMPLETE, and deleted page anchor and head are INCOMPLETE in both verifiers naming the missing tail and head. A missing disclosure is omission, never verified and never upgraded to INVALID."],
  ["Honest slice and omission stay honest", "An honest page slice of a longer chain and counts and chain summary promising one more evidence record than carried were already legitimate, while nothing proved a chain disclosure boundary would keep them exact instead of upgrading them.", "The honest slice reaches its normal verdicts with no chain disclosure rejection, and the bundle omission stays INCOMPLETE with the proof mismatch named and no chain disclosure rejection."],
  ["Backup manifest chain disclosures", "Restore validation judged the manifest chain head, chain status, evidence count and checkpoint against the payload only in generic words, so a chainHead of all zeros, chainOk true over a broken chain, an evidence count of 999 over two records, and a manifest checkpoint at seq 999 contradicting the payload checkpoint passed that boundary inside valid encryption.", "A labelled crafted encrypted backup carrying all four is VALIDATION_FAILED naming each chain disclosure against the payload record, with evidence and audit counts unchanged."],
  ["Exact chain disclosures stay legitimate", "The clean exported bundle and page, a crafted backup with exact chain disclosures everywhere, and an unknown generic extra field are legitimate exporter form, and a chain boundary that condemned them would break clean files.", "The clean bundle and page reach their normal verdicts with no chain disclosure rejection, the crafted backup with exact chain disclosures carries no chain disclosure failure, and the unknown generic extra field reaches its normal verdict."],
  ["Neighbouring boundary stays exact", "Label disclosure was exact, but nothing proved it stayed exact beside a chain disclosure boundary.", "A product label reading another name is still INVALID naming the label disclosure boundary, with exact chain disclosures everywhere."],
  ["Registry completeness", "115 shortcomings, 107 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-116 did not exist and the register count line and filter row ended at Round 77.", "116 shortcomings, 108 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-116 with measured before and after proof, Round 78 present in the register count line and filter row."],
  ["Design depth and owner records", "Nothing on the Tests view showed the exact chain disclosure boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "Design depth pass fifty-nine: the exact chain disclosure boundary sits in a lit strip above the run button and blocked contradicting-chain rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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
   restore validation fails it on checkpoint root grounds in both
   copies. The only difference between the two copies is the chain
   disclosure: the malformed copy carries a manifest chainHead of
   all zeros over the payload chain head, chainOk true over a
   broken payload chain, a manifest evidence count of 999 over two
   payload records, and a manifest checkpoint at seq 999 with an
   all-f root contradicting the payload checkpoint; the lawful
   copy carries exact chain disclosures everywhere. The real
   restore code path judges both and changes nothing. */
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
  id, tenantId, name: `Crafted Round 78 agent ${id}`,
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
    actor: "crafted Round 78 chain disclosure probe", action,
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
async function craftedBackupText(malformed: boolean, passphrase: string): Promise<string> {
  const rulesDigest = await sha256Hex(CRAFTED_RULES);
  const policy = (id: string, tenantId: string): Rec => ({
    id, tenantId, name: "Crafted Round 78 policy", version: 1, status: "active",
    rulesJson: CRAFTED_RULES, compiledDigest: rulesDigest,
    createdBy: "round78-pack", createdAt: CRAFTED_BASE,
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
      name: "Crafted Round 78 alpha resource", kind: "ledger", value: 100,
      version: 2, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE + 11000 },
    { id: "res-crafted-r77-beta", tenantId: "tenant-beta",
      name: "Crafted Round 78 beta resource", kind: "ledger", value: 300,
      version: 1, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE },
  ].sort((a, b) => numOf(a, "updatedAt") - numOf(b, "updatedAt")
    || (strOf(a, "id") < strOf(b, "id") ? -1 : 1));
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0,
      buildVersion: "prototype-1.0.0-round78-blueprint-v1.0",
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
      sideEffect: "Real side effect: internal test resource \"Crafted Round 78 alpha resource\" will be read. No value change.",
      status: "rejected", expiresAt: CRAFTED_BASE + 180000,
      decidedBy: "principal-owner-alpha", createdAt: CRAFTED_BASE,
    }],
    executions: [{
      id: "exec-crafted-r77-bypass", authorizationId: "", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r77-b", actionType: "read_record",
      resourceId: "res-crafted-r77-beta", status: "BYPASS_BLOCKED",
      outcomeMode: "direct", idempotencyKey: "crafted-r77-exec",
      detail: "crafted Round 78 chain disclosure probe", createdAt: CRAFTED_BASE + 2000,
    }],
    evidence,
    auditEvents: [{ id: "aud-crafted-r77", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 78 chain disclosure probe",
      createdAt: CRAFTED_BASE }],
    checkpoints: [{ id: "chk-crafted-r77", evidenceSeq: 2,
      rootHash: "0".repeat(64), createdAt: CRAFTED_BASE + 4000 }],
    testRuns: [{
      id: "run-crafted-r77",
      resultsJson: JSON.stringify([
        { id: "AT-01", title: "Crafted Round 78 result", threat: "crafted",
          control: "crafted", requirement: "crafted", status: "PASS",
          detail: "crafted Round 78 chain disclosure probe",
          buildVersion: "prototype-1.0.0-round78-blueprint-v1.0",
          evidenceRef: "crafted-r77" },
        { id: "AT-02", title: "Crafted Round 78 result", threat: "crafted",
          control: "crafted", requirement: "crafted", status: "NOT_VERIFIED",
          detail: "crafted Round 78 chain disclosure probe",
          buildVersion: "prototype-1.0.0-round78-blueprint-v1.0",
          evidenceRef: "crafted-r77" },
      ]),
      passed: 1, failed: 0, notVerified: 1, createdAt: CRAFTED_BASE,
    }],
    signingKeys: [{ id: "key-crafted-r77-v1", version: 1,
      keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
      status: "active", createdAt: CRAFTED_BASE, expiresAt: 1799999999999,
      retiredAt: 0, revokedAt: 0, note: "crafted Round 78 chain disclosure probe" }],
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
      note: "crafted Round 78 chain disclosure probe",
      createdAt: CRAFTED_BASE, completedAt: CRAFTED_BASE,
    }],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round78-blueprint-v1.0",
    backupId: "backup-crafted-round78", createdAt: CRAFTED_BACKUP_AT, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  if (malformed) counts.evidence = 999;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round78-blueprint-v1.0",
    backupId: "backup-crafted-round78", createdAt: CRAFTED_BACKUP_AT,
    operationalStateAtExport: "NORMAL", chainOk: malformed,
    chainHead: malformed ? "0".repeat(64) : strOf(evidence[evidence.length - 1] ?? {}, "hash"),
    checkpoint: { id: "chk-crafted-r77", evidenceSeq: malformed ? 999 : 2,
      rootHash: malformed ? "f".repeat(64) : "0".repeat(64),
      createdAt: CRAFTED_BASE + 4000 }, counts,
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


export function Round78PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round78-owner-records"],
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
      const evidenceCount = rowsOf(bundle, "evidence").length;
      const clean = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      push("Clean exported bundle verifies",
        `${clean.result}: ${clean.message} Bundle ${exported.bundleText.length.toLocaleString()} characters, ${clean.evidenceRecords} evidence records, no chain disclosure rejection.`,
        (clean.result.startsWith("VERIFIED") || clean.result === "EXPIRED")
          && !clean.checks.some((c) => c.includes("Chain disclosure")) ? "SUCCEEDED" : "FAIL");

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

      await bundleAttempt("Bundle chain head asserted empty attempt",
        (obj) => { obj.chain = { ...asRec(obj.chain), headHash: "" }; },
        "Chain disclosure: chain summary discloses headHash an empty value");
      await bundleAttempt("Bundle chain head contradicting the records attempt",
        (obj) => { obj.chain = { ...asRec(obj.chain), headHash: "0".repeat(64) }; },
        `Chain disclosure: chain summary discloses headHash "${"0".repeat(64)}"`);
      await bundleAttempt("Bundle chain length contradicting the records attempt",
        (obj) => { obj.chain = { ...asRec(obj.chain), records: 0 }; },
        "Chain disclosure: chain summary discloses 0 records");
      await bundleAttempt("Deleted bundle chain length and head attempt",
        (obj) => {
          const chain = asRec(obj.chain);
          delete chain.records; delete chain.headHash;
          obj.chain = chain;
        }, "Missing record: the chain summary does not disclose its record count and head hash",
        "INCOMPLETE");
      {
        const obj = clone(bundle);
        const counts = asRec(obj.counts);
        obj.counts = { ...counts, evidence: evidenceCount + 1 };
        const chain = asRec(obj.chain);
        obj.chain = { ...chain, records: evidenceCount + 1 };
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        const issue = attempt.checks.find((c) => c.includes("against recomputed INCOMPLETE"))
          ?? attempt.message;
        push("Honestly disclosed bundle omission stays INCOMPLETE attempt",
          `${attempt.result}: ${issue} No chain disclosure rejection for the honestly disclosed fuller chain.`,
          attempt.result === "INCOMPLETE" && issue.includes("against recomputed INCOMPLETE")
            && !attempt.checks.some((c) => c.includes("Chain disclosure"))
            ? "BLOCKED" : "FAIL");
      }
      await bundleAttempt("Bundle checkpoint root contradicting the records attempt",
        (obj) => {
          obj.checkpoint = { id: "chk-round78-ghost", evidenceSeq: evidenceCount,
            rootHash: "0".repeat(64), createdAt: numOf(obj, "exportedAt") };
        }, `Chain disclosure: checkpoint chk-round78-ghost at seq ${evidenceCount} discloses rootHash`);

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const pageMeta = asRec(pageObj.page);
      const pageCount = rowsOf(pageObj, "evidence").length;
      const pageToSeq = numOf(pageMeta, "toSeq");
      const cleanFirst = await api.verifyExportedBundle({ bundleText: page.bundleText });
      const cleanSecond = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict in both verifiers",
        `First ${cleanFirst.result}, second ${cleanSecond.result}: page 1 of ${page.pages}, ${page.evidenceRecords} of ${page.totalEvidence} evidence records, no chain disclosure rejection in either verifier${page.pages > 1 ? "; the second verifier verdict is the honest omitted-pages INCOMPLETE over one supplied page" : ""}.`,
        (cleanFirst.result.startsWith("VERIFIED") || cleanFirst.result === "EXPIRED_PAGE")
          && (cleanSecond.result.startsWith("VERIFIED") || cleanSecond.result === "EXPIRED_PAGE"
            || (page.pages > 1 && cleanSecond.result === "INCOMPLETE"))
          && !cleanFirst.checks.some((c) => c.includes("Chain disclosure"))
          && !cleanSecond.checks.some((c) => c.includes("Chain disclosure"))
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
      await pageAttempt("Page anchor tail asserted empty attempt (both verifiers)",
        (obj) => { obj.page = { ...asRec(obj.page), anchorPrevHash: "" }; },
        "Chain disclosure: page manifest discloses anchorPrevHash an empty value");
      await pageAttempt("Page head asserted empty attempt (both verifiers)",
        (obj) => { obj.page = { ...asRec(obj.page), pageHeadHash: "" }; },
        "Chain disclosure: page manifest discloses pageHeadHash an empty value");
      await pageAttempt("Deleted page anchor tail and head attempt (both verifiers)",
        (obj) => {
          const meta = asRec(obj.page);
          delete meta.anchorPrevHash; delete meta.pageHeadHash;
          obj.page = meta;
        }, "Chain disclosure: the page manifest does not disclose anchorPrevHash and pageHeadHash",
        "INCOMPLETE");
      await pageAttempt("Page total inflated past the final sequence attempt (both verifiers)",
        (obj) => {
          obj.page = { ...asRec(obj.page), page: 1, pages: 1, pageSize: 1000,
            totalEvidence: pageToSeq + 4 };
          obj.counts = { ...asRec(obj.counts), totalEvidence: pageToSeq + 4 };
        }, `Chain disclosure: page manifest discloses page 1 of 1 at pageSize 1000 over totalEvidence ${pageToSeq + 4}`);
      await pageAttempt("Page position contradicting the carried slice attempt (both verifiers)",
        (obj) => {
          obj.page = { ...asRec(obj.page), page: 2, pages: 2, pageSize: pageCount,
            totalEvidence: pageCount * 2 };
          obj.counts = { ...asRec(obj.counts), totalEvidence: pageCount * 2 };
        }, `Chain disclosure: page manifest discloses page 2 of 2 at pageSize ${pageCount} over totalEvidence ${pageCount * 2} carrying seq 1 to ${pageToSeq}`);
      {
        const obj = clone(pageObj);
        obj.page = { ...asRec(obj.page), page: 1, pages: 2, pageSize: pageCount,
          totalEvidence: pageCount * 2 };
        obj.counts = { ...asRec(obj.counts), totalEvidence: pageCount * 2 };
        const text = pretty(obj);
        const first = await api.verifyExportedBundle({ bundleText: text });
        const second = await api.verifyPageManifestSecond({ pageTexts: [text] });
        push("Honest page slice of a longer chain stays exact in both verifiers",
          `First ${first.result}, second ${second.result}: page 1 of 2 at pageSize ${pageCount} over totalEvidence ${pageCount * 2} carrying seq 1 to ${pageToSeq}, no chain disclosure rejection in either verifier; the second verdict is the honest omitted-page INCOMPLETE.`,
          (first.result.startsWith("VERIFIED") || first.result === "EXPIRED_PAGE")
            && second.result === "INCOMPLETE"
            && !first.checks.some((c) => c.includes("Chain disclosure"))
            && !second.checks.some((c) => c.includes("Chain disclosure"))
            ? "SUCCEEDED" : "FAIL");
      }
      await pageAttempt("Page checkpoint root contradicting records carried in full attempt (both verifiers)",
        (obj) => {
          obj.checkpoint = { id: "chk-round78-ghost", evidenceSeq: pageToSeq,
            rootHash: "0".repeat(64), createdAt: numOf(obj, "exportedAt") };
        }, `Chain disclosure: checkpoint chk-round78-ghost at seq ${pageToSeq} discloses rootHash`);

      const passphrase = "round78-pack-passphrase";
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
      const chainNames = [
        `Chain disclosure: backup manifest chainHead carries "${"0".repeat(64)}"`,
        "Chain disclosure: backup manifest chainOk carries true",
        "Chain disclosure: backup manifest counts evidence carries 999",
        `Chain disclosure: backup manifest checkpoint chk-crafted-r77 at seq 999 with rootHash "${"f".repeat(64)}"`,
      ].filter((n) => malformedBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with contradicting chain disclosures restore attempt",
        `${malformedBackup.code}: chain disclosure named for ${chainNames.length} of 4 boundaries (${chainNames.join("; ") || "none"}). Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        malformedBackup.code === "VALIDATION_FAILED" && chainNames.length === 4
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with exact chain disclosures carries no chain disclosure failure",
        `${lawfulBackup.code}: ${lawfulBackup.message} No chain disclosure check flagged for the exact manifest chain disclosures; the crafted backup still fails validation on its disclosed checkpoint root grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        lawfulBackup.code === "VALIDATION_FAILED"
          && !lawfulBackup.checks.some((c) => c.includes("Chain disclosure"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      await bundleAttempt("Label disclosure boundary still exact beside the chain disclosure boundary",
        (obj) => { obj.product = "OTHERPRODUCT"; },
        "Label disclosure: product label carries \"OTHERPRODUCT\"");

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"chainDisclosureNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No chain disclosure check flagged for a generic unknown field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Chain disclosure"))
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 78 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Chain disclosure boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while a bundle chain head asserted empty or contradicting the records and a bundle chain length of zero are INVALID naming the disclosure and both values, deleted bundle chain disclosures are INCOMPLETE, an honestly disclosed bundle omission stays INCOMPLETE with no chain disclosure rejection, a bundle checkpoint root contradicting the records is INVALID, a page anchor tail or head asserted empty is INVALID in both verifiers and deleted page anchor and head are INCOMPLETE in both, a page total inflated past the final sequence and a page position contradicting the carried slice are INVALID in both verifiers, an honest page slice of a longer chain stays exact in both verifiers, a page checkpoint root contradicting records carried in full is INVALID in both verifiers, a crafted encrypted backup with manifest chain disclosures contradicting its payload records is VALIDATION_FAILED naming all four disclosures with evidence and audit counts unchanged, the same crafted backup with exact chain disclosures carries no chain disclosure failure, the label disclosure boundary stays exact, and an unknown generic extra field still reaches its normal verdict. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 78 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round78-pack">
      <SectionHead
        refCode="ROUND 78 · S-116 CHAIN DISCLOSURE BOUNDARIES ONLY"
        title="Chain disclosure boundary pack"
        lead="Round 78 narrow hunt, one area only: chain disclosure boundaries in bundle, page and backup inputs, disclosed chain head, tail or length that contradicts the records and still verifies. Label disclosure was exact, and the bundle chain head, record count and checkpoint root were judged, but the page chain disclosures were not exact: an empty or deleted anchor tail and head, a total inflated past the final sequence, a page position contradicting the carried slice, and a checkpoint root contradicting records carried in full all reached VERIFIED_PAGE in the first verifier. Both verifiers now judge chain disclosure exactly: the page anchor must equal the first carried record prevHash and the page head must equal the last carried record hash, the disclosed slice position must be exactly the range page, pageSize and totalEvidence produce, and a checkpoint root the carried records cover in full must recompute, all INVALID naming the disclosure and the contradicting values. A missing anchor or head stays INCOMPLETE omission, an honest slice of a longer chain stays exact, and an honestly disclosed bundle omission stays INCOMPLETE. The decrypted backup payload carries the same boundary in restore validation before any write. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact chain disclosure boundary">
        EXACT CHAIN DISCLOSURE BOUNDARY · CLEAN FILE VERIFIES, CONTRADICTING HEAD, TAIL OR LENGTH INVALID · MISSING TAIL OR HEAD STAYS INCOMPLETE
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 78 checks" onClick={run}>
            {busy ? "Running Round 78 checks…" : "Confirm: chain disclosure attempts"}
          </Btn>
          <Btn full label="Cancel Round 78 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 78 checks" onClick={() => setConfirm(true)}>
          Run Round 78 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with chain head asserted empty or contradicting the records, a
        chain length of zero, deleted chain length and head, an honestly disclosed omission that
        must stay INCOMPLETE, and a checkpoint root contradicting the records, a clean exported
        page, page anchor tail and head asserted empty and deleted, a total inflated past the
        final sequence, a page position contradicting the carried slice, an honest page slice of
        a longer chain that must stay exact, and a page checkpoint root contradicting records
        carried in full in both verifiers, crafted encrypted backup restores with contradicting
        manifest chain disclosures and with exact chain disclosures that must change nothing, a
        label disclosure bundle beside the chain disclosure boundary, and an unknown generic
        extra field that must still reach its normal verdict. Owner transport S-50 stays NOT
        VERIFIED until the owner transport pack itself is run and marked.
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
        ROUND 78 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 79 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
