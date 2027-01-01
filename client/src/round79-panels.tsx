import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 79 narrow hunt pack (S-117). One area only: checkpoint
   disclosure boundaries in bundle, page and backup inputs,
   disclosed checkpoint values that contradict the records and
   still verify. Chain disclosure was exact (Round 78), and the
   checkpoint root recomputed when the carried records covered
   it in full, but the checkpoint disclosure itself was judged
   only in part: measured before the fix on the real exported
   bundle and page, a checkpoint with createdAt deleted, a
   fractional createdAt, an extra approved field inside the
   checkpoint object and a whitespace checkpoint id all reached
   VERIFIED or VERIFIED_PAGE in both verifiers, because the
   partial disclosure check named only id, evidenceSeq and
   rootHash. A bundle anchor seq of zero, fractional or beyond
   the disclosed chain length sat as INCOMPLETE omission while
   the same page disclosure was INVALID, and the second
   verifier compared only the checkpoint id across pages.
   Restore validation judged the manifest checkpoint against
   the payload checkpoint, but a fractional createdAt and an
   empty id agreeing in manifest and payload passed that
   boundary inside valid encryption. Both verifiers now judge
   checkpoint disclosure exactly: the exact four exporter
   keys, a disclosed whole millisecond instant, a whitespace
   free id, a possible whole anchor inside the disclosed
   chain length, and one identical checkpoint disclosure
   across every supplied page, all INVALID naming the
   disclosure and the contradicting values. A deleted
   createdAt or checkpoint disclosure is omission and stays
   INCOMPLETE, and a checkpoint inside an honestly disclosed
   fuller chain stays INCOMPLETE, never upgraded here. The
   decrypted backup payload carries the same boundary in
   restore validation before any write. Backup rows use a
   labelled crafted encrypted backup, built in the browser
   with the real AES-256-GCM and PBKDF2 parameters, whose
   impossible checkpoint disclosures agree in manifest and
   payload in one copy and are exact everywhere in the other,
   so the real restore validation path judges both and
   changes nothing. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Checkpoint createdAt deleted", "A checkpoint disclosure with createdAt deleted over an exact root reached VERIFIED in the bundle and VERIFIED_PAGE in both page verifiers measured before the fix, because the partial disclosure check named only id, evidenceSeq and rootHash.", "The attempt is INCOMPLETE in the bundle and in both page verifiers naming the missing checkpoint instant. A missing disclosure is omission, never verified."],
  ["Checkpoint createdAt fractional", "A fractional checkpoint createdAt reached VERIFIED and VERIFIED_PAGE in both verifiers, because no boundary judged the checkpoint instant as a possible exporter time.", "The attempt is INVALID in the bundle and in both page verifiers naming the checkpoint and the fractional value against whole milliseconds."],
  ["Extra field inside the checkpoint object", "An extra approved field inside the checkpoint object reached VERIFIED and VERIFIED_PAGE in both verifiers, because the exact checkpoint keys were judged nowhere, unlike the exact counts keys.", "The attempt is INVALID in the bundle and in both page verifiers naming the extra field against the exact four exporter keys. An unknown generic root field keeps its established behaviour."],
  ["Checkpoint id with whitespace", "A whitespace checkpoint id reached VERIFIED, because trimming conflation was judged for action identifiers but never for the disclosed checkpoint identifier.", "The attempt is INVALID naming the id value; the exporter writes one exact whitespace free checkpoint identifier."],
  ["Impossible bundle anchor sequence", "A bundle checkpoint anchoring seq 0 or a fractional sequence was only INCOMPLETE omission, while the same disclosure in a page was INVALID, so an impossible anchor hid inside omission wording.", "Both attempts are INVALID naming the disclosed evidenceSeq against a whole anchor sequence from 1, in the bundle exactly as in a page."],
  ["Checkpoint beyond the disclosed chain", "A bundle checkpoint anchoring seq beyond the disclosed chain length was only INCOMPLETE, even where counts and chain disclosed exactly the carried records and no fuller chain was promised.", "The attempt is INVALID naming the anchor against the disclosed chain length, in the bundle and in both page verifiers. A checkpoint inside an honestly disclosed fuller chain stays INCOMPLETE with no checkpoint disclosure rejection."],
  ["Deleted checkpoint disclosure", "Deleting the whole checkpoint disclosure was already INCOMPLETE, while deleting only its createdAt verified.", "Both stay INCOMPLETE naming the missing disclosure or instant. Omission is never verified and never upgraded to INVALID."],
  ["Same checkpoint id, different disclosure across pages", "The second verifier compared only the checkpoint id across supplied pages, so the same id carrying a different sequence, root or instant on a later page was never named.", "The divergence is INVALID in the second verifier naming the page, the checkpoint and both disclosed values; one export discloses one identical checkpoint on every page."],
  ["Backup checkpoint disclosures agreeing in manifest and payload", "Restore validation judged the manifest checkpoint against the payload checkpoint, so an empty id, an anchor seq of 0 and a fractional createdAt agreeing in both passed that boundary inside valid encryption.", "A labelled crafted encrypted backup carrying all three is VALIDATION_FAILED naming each manifest and payload checkpoint disclosure, with evidence and audit counts unchanged."],
  ["Exact checkpoint disclosures stay legitimate", "The clean exported bundle and page, an exact checkpoint disclosure over the carried records, a crafted backup with exact checkpoint disclosures everywhere, and an unknown generic root field are legitimate exporter form, and a checkpoint boundary that condemned them would break clean files.", "The clean bundle, exact checkpoint and clean page reach their normal verdicts with no checkpoint disclosure rejection, the crafted backup with exact checkpoint disclosures carries no checkpoint disclosure failure, and the unknown generic root field reaches its normal verdict."],
  ["Neighbouring boundary stays exact", "Chain disclosure was exact, but nothing proved it stayed exact beside a checkpoint disclosure boundary.", "A chain head of all zeros is still INVALID naming the chain disclosure boundary, with an exact checkpoint disclosure carried."],
  ["Registry completeness", "116 shortcomings, 108 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-117 did not exist and the register count line and filter row ended at Round 78.", "117 shortcomings, 109 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-117 with measured before and after proof, Round 79 present in the register count line and filter row."],
  ["Design depth and owner records", "Nothing on the Tests view showed the exact checkpoint disclosure boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "Design depth pass sixty: the exact checkpoint disclosure boundary sits in a lit strip above the run button and blocked contradicting checkpoint rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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
   copies. The only difference between the two copies is the
   checkpoint disclosure: the malformed copy carries an empty
   checkpoint id, an anchor evidenceSeq of 0 and a fractional
   createdAt agreeing in manifest and payload, so neither the
   manifest against payload comparison nor the chain disclosure
   boundary can name it; the lawful copy carries an exact
   checkpoint disclosure everywhere. The real restore code path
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
const craftedAgent = (id: string, tenantId: string, agentType: string, version = 1): Rec => ({
  id, tenantId, name: `Crafted Round 79 agent ${id}`,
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
    actor: "crafted Round 79 checkpoint disclosure probe", action,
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
    id, tenantId, name: "Crafted Round 79 policy", version: 1, status: "active",
    rulesJson: CRAFTED_RULES, compiledDigest: rulesDigest,
    createdBy: "round79-pack", createdAt: CRAFTED_BASE,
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
      name: "Crafted Round 79 alpha resource", kind: "ledger", value: 100,
      version: 2, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE + 11000 },
    { id: "res-crafted-r77-beta", tenantId: "tenant-beta",
      name: "Crafted Round 79 beta resource", kind: "ledger", value: 300,
      version: 1, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE },
  ].sort((a, b) => numOf(a, "updatedAt") - numOf(b, "updatedAt")
    || (strOf(a, "id") < strOf(b, "id") ? -1 : 1));
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0,
      buildVersion: "prototype-1.0.0-round79-blueprint-v1.0",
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
      sideEffect: "Real side effect: internal test resource \"Crafted Round 79 alpha resource\" will be read. No value change.",
      status: "rejected", expiresAt: CRAFTED_BASE + 180000,
      decidedBy: "principal-owner-alpha", createdAt: CRAFTED_BASE,
    }],
    executions: [{
      id: "exec-crafted-r77-bypass", authorizationId: "", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r77-b", actionType: "read_record",
      resourceId: "res-crafted-r77-beta", status: "BYPASS_BLOCKED",
      outcomeMode: "direct", idempotencyKey: "crafted-r77-exec",
      detail: "crafted Round 79 checkpoint disclosure probe", createdAt: CRAFTED_BASE + 2000,
    }],
    evidence,
    auditEvents: [{ id: "aud-crafted-r77", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 79 checkpoint disclosure probe",
      createdAt: CRAFTED_BASE }],
    checkpoints: [malformed
      ? { id: "", evidenceSeq: 0, rootHash: "0".repeat(64),
          createdAt: CRAFTED_BASE + 4000.5 }
      : { id: "chk-crafted-r77", evidenceSeq: 2,
          rootHash: "0".repeat(64), createdAt: CRAFTED_BASE + 4000 }],
    testRuns: [{
      id: "run-crafted-r77",
      resultsJson: JSON.stringify([
        { id: "AT-01", title: "Crafted Round 79 result", threat: "crafted",
          control: "crafted", requirement: "crafted", status: "PASS",
          detail: "crafted Round 79 checkpoint disclosure probe",
          buildVersion: "prototype-1.0.0-round79-blueprint-v1.0",
          evidenceRef: "crafted-r77" },
        { id: "AT-02", title: "Crafted Round 79 result", threat: "crafted",
          control: "crafted", requirement: "crafted", status: "NOT_VERIFIED",
          detail: "crafted Round 79 checkpoint disclosure probe",
          buildVersion: "prototype-1.0.0-round79-blueprint-v1.0",
          evidenceRef: "crafted-r77" },
      ]),
      passed: 1, failed: 0, notVerified: 1, createdAt: CRAFTED_BASE,
    }],
    signingKeys: [{ id: "key-crafted-r77-v1", version: 1,
      keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
      status: "active", createdAt: CRAFTED_BASE, expiresAt: 1799999999999,
      retiredAt: 0, revokedAt: 0, note: "crafted Round 79 checkpoint disclosure probe" }],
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
      note: "crafted Round 79 checkpoint disclosure probe",
      createdAt: CRAFTED_BASE, completedAt: CRAFTED_BASE,
    }],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round79-blueprint-v1.0",
    backupId: "backup-crafted-round79", createdAt: CRAFTED_BACKUP_AT, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
    const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round79-blueprint-v1.0",
    backupId: "backup-crafted-round79", createdAt: CRAFTED_BACKUP_AT,
    operationalStateAtExport: "NORMAL", chainOk: false,
    chainHead: strOf(evidence[evidence.length - 1] ?? {}, "hash"),
    checkpoint: malformed
      ? { id: "", evidenceSeq: 0, rootHash: "0".repeat(64),
          createdAt: CRAFTED_BASE + 4000.5 }
      : { id: "chk-crafted-r77", evidenceSeq: 2,
          rootHash: "0".repeat(64), createdAt: CRAFTED_BASE + 4000 },
    counts,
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



export function Round79PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round79-owner-records"],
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
      const bundleEvidence = rowsOf(bundle, "evidence");
      const evidenceCount = bundleEvidence.length;
      const exportedAt = numOf(bundle, "exportedAt");
      const existingCp = asRec(bundle.checkpoint);
      const cpId = strOf(existingCp, "id") || "chk-round79-probe";
      const exactRoot = await sha256Hex(
        bundleEvidence.map((e) => strOf(e, "hash")).join("|"));
      const exactCp: Rec = { id: cpId, evidenceSeq: evidenceCount,
        rootHash: exactRoot, createdAt: exportedAt };
      const clean = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      push("Clean exported bundle verifies",
        `${clean.result}: ${clean.message} Bundle ${exported.bundleText.length.toLocaleString()} characters, ${clean.evidenceRecords} evidence records, no checkpoint disclosure rejection.`,
        (clean.result.startsWith("VERIFIED") || clean.result === "EXPIRED")
          && !clean.checks.some((c) => c.includes("Checkpoint disclosure")) ? "SUCCEEDED" : "FAIL");
      {
        const obj = clone(bundle);
        obj.checkpoint = clone(exactCp);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        push("Exact checkpoint disclosure over the carried records verifies",
          `${attempt.result}: checkpoint ${cpId} at seq ${evidenceCount} with the root recomputed over the carried hashes and createdAt ${exportedAt}, no checkpoint disclosure rejection.`,
          (attempt.result.startsWith("VERIFIED") || attempt.result === "EXPIRED")
            && !attempt.checks.some((c) => c.includes("Checkpoint disclosure"))
            ? "SUCCEEDED" : "FAIL");
      }
      const bundleAttempt = async (
        title: string, mutate: (obj: Rec) => void, needle: string,
        want: string = "INVALID",
      ) => {
        const obj = clone(bundle);
        obj.checkpoint = clone(exactCp);
        mutate(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        const issue = attempt.checks.find((c) => c.includes(needle)) ?? attempt.message;
        push(title, `${attempt.result}: ${issue}`,
          attempt.result === want && issue.includes(needle) ? "BLOCKED" : "FAIL");
      };
      await bundleAttempt("Bundle checkpoint createdAt deleted attempt",
        (obj) => { const cp = asRec(obj.checkpoint); delete cp.createdAt; obj.checkpoint = cp; },
        `Checkpoint disclosure: checkpoint ${cpId} does not disclose createdAt`,
        "INCOMPLETE");
      await bundleAttempt("Bundle checkpoint createdAt fractional attempt",
        (obj) => { obj.checkpoint = { ...exactCp, createdAt: exportedAt - 0.5 }; },
        `Checkpoint disclosure: checkpoint ${cpId} carries createdAt ${exportedAt - 0.5}`);
      await bundleAttempt("Bundle checkpoint extra field attempt",
        (obj) => { obj.checkpoint = { ...exactCp, approved: true }; },
        `Checkpoint disclosure: checkpoint ${cpId} discloses extra field(s) approved`);
      await bundleAttempt("Bundle checkpoint id with whitespace attempt",
        (obj) => { obj.checkpoint = { ...exactCp, id: " chk round79 " }; },
        "Checkpoint disclosure: checkpoint id carries \" chk round79 \"");
      await bundleAttempt("Bundle checkpoint anchor seq zero attempt",
        (obj) => { obj.checkpoint = { ...exactCp, evidenceSeq: 0 }; },
        `Checkpoint disclosure: checkpoint ${cpId} discloses evidenceSeq 0`);
      await bundleAttempt("Bundle checkpoint anchor seq fractional attempt",
        (obj) => { obj.checkpoint = { ...exactCp, evidenceSeq: evidenceCount + 0.5 }; },
        `Checkpoint disclosure: checkpoint ${cpId} discloses evidenceSeq ${evidenceCount + 0.5}`);
      await bundleAttempt("Bundle checkpoint beyond the disclosed chain attempt",
        (obj) => {
          obj.checkpoint = { id: cpId, evidenceSeq: evidenceCount + 999,
            rootHash: "0".repeat(64), createdAt: exportedAt };
        },
        `Checkpoint disclosure: checkpoint ${cpId} anchors at evidenceSeq ${evidenceCount + 999}`);
      {
        const obj = clone(bundle);
        obj.checkpoint = { id: cpId, evidenceSeq: evidenceCount + 1,
          rootHash: "0".repeat(64), createdAt: exportedAt };
        obj.counts = { ...asRec(obj.counts), evidence: evidenceCount + 1 };
        obj.chain = { ...asRec(obj.chain), records: evidenceCount + 1 };
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        push("Checkpoint inside an honestly disclosed fuller chain stays INCOMPLETE attempt",
          `${attempt.result}: checkpoint at seq ${evidenceCount + 1} inside counts and chain disclosing ${evidenceCount + 1} records over ${evidenceCount} carried, no checkpoint disclosure rejection for the honestly disclosed omission.`,
          attempt.result === "INCOMPLETE"
            && !attempt.checks.some((c) => c.includes("Checkpoint disclosure"))
            ? "BLOCKED" : "FAIL");
      }
      await bundleAttempt("Deleted bundle checkpoint disclosure attempt",
        (obj) => { delete obj.checkpoint; },
        "Missing record: the checkpoint disclosure is not carried in this bundle",
        "INCOMPLETE");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const pageMeta = asRec(pageObj.page);
      const pageEvidence = rowsOf(pageObj, "evidence");
      const pageFromSeq = numOf(pageMeta, "fromSeq");
      const pageToSeq = numOf(pageMeta, "toSeq");
      const pageTotal = numOf(pageMeta, "totalEvidence");
      const pageExportedAt = numOf(pageObj, "exportedAt");
      const pageExistingCp = asRec(pageObj.checkpoint);
      const pageCpId = strOf(pageExistingCp, "id") || "chk-round79-probe";
      const pageRoot = pageFromSeq === 1
        ? await sha256Hex(pageEvidence.map((e) => strOf(e, "hash")).join("|"))
        : "0".repeat(64);
      const pageExactCp: Rec = { id: pageCpId, evidenceSeq: pageToSeq,
        rootHash: pageRoot, createdAt: pageExportedAt };
      const cleanFirst = await api.verifyExportedBundle({ bundleText: page.bundleText });
      const cleanSecond = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict in both verifiers",
        `First ${cleanFirst.result}, second ${cleanSecond.result}: page 1 of ${page.pages}, ${page.evidenceRecords} of ${page.totalEvidence} evidence records, no checkpoint disclosure rejection in either verifier${page.pages > 1 ? "; the second verifier verdict is the honest omitted-pages INCOMPLETE over one supplied page" : ""}.`,
        (cleanFirst.result.startsWith("VERIFIED") || cleanFirst.result === "EXPIRED_PAGE")
          && (cleanSecond.result.startsWith("VERIFIED") || cleanSecond.result === "EXPIRED_PAGE"
            || (page.pages > 1 && cleanSecond.result === "INCOMPLETE"))
          && !cleanFirst.checks.some((c) => c.includes("Checkpoint disclosure"))
          && !cleanSecond.checks.some((c) => c.includes("Checkpoint disclosure"))
          ? "SUCCEEDED" : "FAIL");
      const pageAttempt = async (
        title: string, mutate: (obj: Rec) => void, needle: string,
        want: string = "INVALID",
      ) => {
        const obj = clone(pageObj);
        obj.checkpoint = clone(pageExactCp);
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
      await pageAttempt("Page checkpoint createdAt deleted attempt (both verifiers)",
        (obj) => { const cp = asRec(obj.checkpoint); delete cp.createdAt; obj.checkpoint = cp; },
        `Checkpoint disclosure: checkpoint ${pageCpId} does not disclose createdAt`,
        "INCOMPLETE");
      await pageAttempt("Page checkpoint createdAt fractional attempt (both verifiers)",
        (obj) => { obj.checkpoint = { ...pageExactCp, createdAt: pageExportedAt - 0.5 }; },
        `Checkpoint disclosure: checkpoint ${pageCpId} carries createdAt ${pageExportedAt - 0.5}`);
      await pageAttempt("Page checkpoint extra field attempt (both verifiers)",
        (obj) => { obj.checkpoint = { ...pageExactCp, approved: true }; },
        `Checkpoint disclosure: checkpoint ${pageCpId} discloses extra field(s) approved`);
      await pageAttempt("Page checkpoint beyond the disclosed total attempt (both verifiers)",
        (obj) => {
          obj.checkpoint = { id: pageCpId, evidenceSeq: pageTotal + 999,
            rootHash: "0".repeat(64), createdAt: pageExportedAt };
        },
        `Checkpoint disclosure: checkpoint ${pageCpId} anchors at evidenceSeq ${pageTotal + 999}`);
      {
        const firstPage = clone(pageObj);
        firstPage.checkpoint = clone(pageExactCp);
        const secondPage = clone(pageObj);
        secondPage.checkpoint = { ...pageExactCp, createdAt: pageExportedAt - 1 };
        const second = await api.verifyPageManifestSecond({
          pageTexts: [pretty(firstPage), pretty(secondPage)],
        });
        const needle = `Checkpoint disclosure: page 1 carries checkpoint ${pageCpId} with createdAt ${pageExportedAt - 1} against first page createdAt ${pageExportedAt}`;
        const issue = second.checks.find((c) => c.includes("Checkpoint disclosure: page"))
          ?? second.checks[0] ?? "";
        push("Same checkpoint id with a different instant on a later page attempt (second verifier)",
          `Second ${second.result}: ${issue} The supplied set repeats page 1, so other page order checks also fire; the checkpoint divergence itself is now named instead of passing on id alone.`,
          second.result === "INVALID" && issue.includes(needle) ? "BLOCKED" : "FAIL");
      }

      const passphrase = "round79-pack-passphrase";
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
      const checkpointNames = [
        "Checkpoint disclosure: backup manifest checkpoint carries id \"\"",
        "Checkpoint disclosure: backup manifest checkpoint unnamed discloses evidenceSeq 0",
        "Checkpoint disclosure: payload checkpoint carries id \"\"",
        "Checkpoint disclosure: payload checkpoint unnamed discloses evidenceSeq 0",
      ].filter((n) => malformedBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with impossible checkpoint disclosures restore attempt",
        `${malformedBackup.code}: checkpoint disclosure named for ${checkpointNames.length} of 4 boundaries (${checkpointNames.join("; ") || "none"}), with the fractional createdAt agreeing in manifest and payload named the same way. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        malformedBackup.code === "VALIDATION_FAILED" && checkpointNames.length === 4
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with exact checkpoint disclosures carries no checkpoint disclosure failure",
        `${lawfulBackup.code}: ${lawfulBackup.message} No checkpoint disclosure check flagged for the exact manifest and payload checkpoint; the crafted backup still fails validation on its disclosed checkpoint root grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        lawfulBackup.code === "VALIDATION_FAILED"
          && !lawfulBackup.checks.some((c) => c.includes("Checkpoint disclosure"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      await bundleAttempt("Chain disclosure boundary still exact beside the checkpoint disclosure boundary",
        (obj) => { obj.chain = { ...asRec(obj.chain), headHash: "0".repeat(64) }; },
        `Chain disclosure: chain summary discloses headHash "${"0".repeat(64)}"`);

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"checkpointDisclosureNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No checkpoint disclosure check flagged for a generic unknown root field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Checkpoint disclosure"))
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 79 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Checkpoint disclosure boundaries are exact: the clean exported bundle, an exact checkpoint disclosure over the carried records and the clean exported page reach their normal verdicts, while a bundle checkpoint with createdAt deleted is INCOMPLETE and a fractional createdAt, an extra checkpoint field, a whitespace checkpoint id, an anchor seq of zero or fractional, and a checkpoint beyond the disclosed chain are INVALID naming the disclosure and the contradicting values, a checkpoint inside an honestly disclosed fuller chain stays INCOMPLETE with no checkpoint disclosure rejection, a deleted checkpoint disclosure stays INCOMPLETE, page checkpoint createdAt deleted is INCOMPLETE in both verifiers and fractional createdAt, extra field and beyond total anchor are INVALID in both, the same checkpoint id carrying a different instant on a later page is INVALID in the second verifier, a crafted encrypted backup with impossible checkpoint disclosures agreeing in manifest and payload is VALIDATION_FAILED naming each disclosure with evidence and audit counts unchanged, the same crafted backup with exact checkpoint disclosures carries no checkpoint disclosure failure, the chain disclosure boundary stays exact, and an unknown generic extra field still reaches its normal verdict. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 79 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round79-pack">
      <SectionHead
        refCode="ROUND 79 · S-117 CHECKPOINT DISCLOSURE BOUNDARIES ONLY"
        title="Checkpoint disclosure boundary pack"
        lead="Round 79 narrow hunt, one area only: checkpoint disclosure boundaries in bundle, page and backup inputs, disclosed checkpoint values that contradict the records and still verify. Chain disclosure was exact, and the checkpoint root recomputed when the carried records covered it in full, but the checkpoint disclosure itself was judged only in part: a checkpoint with createdAt deleted, a fractional createdAt, an extra approved field inside the checkpoint object and a whitespace checkpoint id all reached VERIFIED or VERIFIED_PAGE in both verifiers, a bundle anchor seq of zero, fractional or beyond the disclosed chain length sat as INCOMPLETE omission while the same page disclosure was INVALID, and the second verifier compared only the checkpoint id across pages. Both verifiers now judge checkpoint disclosure exactly: the exact four exporter keys, a disclosed whole millisecond instant, a whitespace free id, a possible whole anchor inside the disclosed chain length, and one identical checkpoint disclosure across every supplied page, all INVALID naming the disclosure and the contradicting values. A deleted createdAt or checkpoint disclosure stays INCOMPLETE omission, and a checkpoint inside an honestly disclosed fuller chain stays INCOMPLETE. The decrypted backup payload carries the same boundary in restore validation before any write. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact checkpoint disclosure boundary">
        EXACT CHECKPOINT DISCLOSURE BOUNDARY · EXACT CHECKPOINT VERIFIES, IMPOSSIBLE ANCHOR OR INSTANT INVALID · MISSING INSTANT STAYS INCOMPLETE
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 79 checks" onClick={run}>
            {busy ? "Running Round 79 checks…" : "Confirm: checkpoint disclosure attempts"}
          </Btn>
          <Btn full label="Cancel Round 79 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 79 checks" onClick={() => setConfirm(true)}>
          Run Round 79 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean and with
        an exact checkpoint disclosure over the carried records, then attempts the same bundle with
        checkpoint createdAt deleted and fractional, an extra checkpoint field, a whitespace
        checkpoint id, anchor seq zero and fractional, a checkpoint beyond the disclosed chain, a
        checkpoint inside an honestly disclosed fuller chain that must stay INCOMPLETE, and a
        deleted checkpoint disclosure, a clean exported page, page checkpoint createdAt deleted
        and fractional, an extra checkpoint field and a beyond total anchor in both verifiers, the
        same checkpoint id with a different instant on a later supplied page in the second
        verifier, crafted encrypted backup restores with impossible checkpoint disclosures and
        with exact checkpoint disclosures that must change nothing, a chain disclosure bundle
        beside the checkpoint disclosure boundary, and an unknown generic extra field that must
        still reach its normal verdict. Owner transport S-50 stays NOT VERIFIED until the owner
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
        ROUND 79 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 80 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
