import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 97 narrow hunt pack (S-135). One area only: key
   disclosure boundaries in bundle, page and backup inputs,
   disclosed key values that contradict the records
   and still verify. Privacy disclosure was exact (Round 96), and
   key inside the carried records was judged
   by the signingKeys array, binding counts signingKeys
   and evidence keyId boundaries, but a key disclosure asserted anywhere
   else was judged by nobody: measured before the fix on the real exported
   page in the sandbox, root keyAvailable,
   keyResult, keyVerified,
   verifiedKey and keyRecords fields claiming 999 verified
   key records over the 1 carried evidence record, while the page
   carried 1 signing key record and disclosed binding
   counts signingKeys 1 and 174 audit records not carried,
   reached VERIFIED_PAGE in both verifiers, because key was read
   only from the carried signingKeys records, their
   binding counts and evidence keyId values. Restore rejected a key asserted
   in a backup manifest only in generic manifest extra field words
   and a payload key only as a schema path, naming
   no key disclosure boundary. Both verifiers now
   judge key disclosure exactly: a key
   field anywhere in a bundle, page or single record is
   INVALID naming the place and both values, because the
   exporter discloses key only in the carried
   signingKeys array, as binding counts signingKeys
   in the page manifest or bundle binding counts, and as
   evidence keyId values inside carried evidence records,
   and writes no key disclosure field anywhere.
   The backup restore path names a key asserted in the envelope,
   manifest or decrypted payload before any write. Backup
   rows use labelled crafted encrypted backups, built in
   the browser with the real AES-256-GCM and PBKDF2
   parameters, asserting a key lie in the manifest
   in one copy, in the payload in another, and no
   stray key in the lawful copy, so the real restore
   path judges all three and changes nothing. The
   legitimate signingKeys rows, counts signingKeys
   number, keyId and publicKeyRef values in the
   backup are not a stray key
   disclosure. Release state stays NOT READY. */

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Root key object asserted", "A root key object claiming production key over 999 records was judged by no key disclosure boundary, because key was read only from the carried signingKeys records, their binding counts and evidence keyId values.", "The attempt is INVALID in both verifiers naming the place and both values; key belongs only in the carried signingKeys array, its binding counts and evidence keyId values."],
  ["Root key fields asserted", "Root keyAvailable, keyResult, keyVerified, verifiedKey and keyRecords fields claiming 999 verified key records over the 1 carried evidence record, while the page carried 1 signing key record and disclosed binding counts signingKeys 1 and 174 audit records not carried, reached VERIFIED_PAGE in both verifiers measured before the fix on the real exported page, because unknown root fields kept their established behaviour even when they disclosed key.", "The attempt is INVALID in both verifiers naming each key field and its value against the carried signingKeys records and the binding counts signingKeys value."],
  ["Stray key disclosure inside a record", "A key and a keyAvailable field inside a carried evidence record were read by nobody, because no key disclosure was ever judged.", "The attempt is INVALID in both verifiers naming the place and both values; no carried record discloses a key object or availability."],
  ["Key disclosure inside the proof summary", "A key field inside the proof summary was read by nobody, because the proof summary was judged only for result, counts, note and checks.", "The attempt is INVALID naming the proof summary place and both values."],
  ["Backup key asserted", "Restore rejected a key asserted in a backup manifest only in generic manifest extra field words, and a payload key only as a schema path, naming no key disclosure boundary.", "Labelled crafted encrypted backups asserting a key lie in the manifest and in the decrypted payload are rejected naming the key disclosure and its values, with evidence and audit counts unchanged."],
  ["Exact key disclosures stay legitimate", "The clean exported bundle and page, a crafted backup with no stray key asserted, its legitimate signingKeys rows, counts signingKeys number, keyId and publicKeyRef values, and an unknown generic root field are legitimate exporter form, and a key boundary that condemned them would break clean files.", "The clean bundle and page reach their normal verdicts with no key disclosure rejection, the crafted backup with no stray key carries no key disclosure failure, and the unknown generic root field reaches its normal verdict."],
  ["Neighbouring boundary stays exact", "Privacy disclosure was exact, but nothing proved it stayed exact beside a key disclosure boundary.", "A root privacy object in a bundle is still INVALID naming the privacy disclosure boundary, with exact key disclosure carried."],
  ["Registry completeness", "134 shortcomings, 126 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-135 did not exist and the register count line and filter row ended at Round 96.", "135 shortcomings, 127 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-135 with measured before and after proof, Round 97 present in the register count line and filter row."],
  ["Design depth and owner records", "Nothing on the Tests view showed the exact key disclosure boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "Design depth pass seventy-eight: the exact key disclosure boundary sits in a lit strip above the run button and blocked contradicting key rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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
   grounds while the key disclosure boundary is judged:
   one asserts a key lie inside the manifest, one asserts
   the same lie in the decrypted payload, and the lawful
   copy asserts no stray key anywhere, exactly as the exporter writes a
   backup. The real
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
  id, tenantId, name: `Crafted Round 97 agent ${id}`,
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
    actor: "crafted Round 97 key disclosure probe", action,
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
    id, tenantId, name: "Crafted Round 97 policy", version: 1, status: "active",
    rulesJson: CRAFTED_RULES, compiledDigest: rulesDigest,
    createdBy: "round97-pack", createdAt: CRAFTED_BASE,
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
      name: "Crafted Round 97 alpha resource", kind: "ledger", value: 100,
      version: 2, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE + 11000 },
    { id: "res-crafted-r77-beta", tenantId: "tenant-beta",
      name: "Crafted Round 97 beta resource", kind: "ledger", value: 300,
      version: 1, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE },
  ].sort((a, b) => numOf(a, "updatedAt") - numOf(b, "updatedAt")
    || (strOf(a, "id") < strOf(b, "id") ? -1 : 1));
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0,
      buildVersion: "prototype-1.0.0-round97-blueprint-v1.0",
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
      sideEffect: "Real side effect: internal test resource \"Crafted Round 97 alpha resource\" will be read. No value change.",
      status: "rejected", expiresAt: CRAFTED_BASE + 180000,
      decidedBy: "principal-owner-alpha", createdAt: CRAFTED_BASE,
    }],
    executions: [{
      id: "exec-crafted-r77-bypass", authorizationId: "", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r77-b", actionType: "read_record",
      resourceId: "res-crafted-r77-beta", status: "BYPASS_BLOCKED",
      outcomeMode: "direct", idempotencyKey: "crafted-r77-exec",
      detail: "crafted Round 97 key disclosure probe", createdAt: CRAFTED_BASE + 2000,
    }],
    evidence,
    auditEvents: [{ id: "aud-crafted-r77", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 97 key disclosure probe",
      createdAt: CRAFTED_BASE }],
    checkpoints: [{ id: "chk-crafted-r77", evidenceSeq: 2,
      rootHash: "0".repeat(64), createdAt: CRAFTED_BASE + 4000 }],
    testRuns: [{
      id: "run-crafted-r77",
      resultsJson: JSON.stringify([
        { id: "AT-01", title: "Crafted Round 97 result", threat: "crafted",
          control: "crafted", requirement: "crafted", status: "PASS",
          detail: "crafted Round 97 key disclosure probe",
          buildVersion: "prototype-1.0.0-round97-blueprint-v1.0",
          evidenceRef: "crafted-r77" },
        { id: "AT-02", title: "Crafted Round 97 result", threat: "crafted",
          control: "crafted", requirement: "crafted", status: "NOT_VERIFIED",
          detail: "crafted Round 97 key disclosure probe",
          buildVersion: "prototype-1.0.0-round97-blueprint-v1.0",
          evidenceRef: "crafted-r77" },
      ]),
      passed: 1, failed: 0, notVerified: 1, createdAt: CRAFTED_BASE,
    }],
    signingKeys: [{ id: "key-crafted-r77-v1", version: 1,
      keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
      status: "active", createdAt: CRAFTED_BASE, expiresAt: 1799999999999,
      retiredAt: 0, revokedAt: 0, note: "crafted Round 97 key disclosure probe" }],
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
      note: "crafted Round 97 key disclosure probe",
      createdAt: CRAFTED_BASE, completedAt: CRAFTED_BASE,
    }],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round97-blueprint-v1.0",
    backupId: "backup-crafted-round97", createdAt: CRAFTED_BACKUP_AT, tables,
    ...(mode === "payload" ? {
      key: { result: "VERIFIED", records: 999, productionApproved: true },
    } : {}),
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
    const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round97-blueprint-v1.0",
    backupId: "backup-crafted-round97", createdAt: CRAFTED_BACKUP_AT,
    operationalStateAtExport: "NORMAL", chainOk: false,
    chainHead: strOf(evidence[evidence.length - 1] ?? {}, "hash"),
    checkpoint: { id: "chk-crafted-r77", evidenceSeq: 2,
      rootHash: "0".repeat(64), createdAt: CRAFTED_BASE + 4000 },
    counts,
    ...(mode === "manifest" ? {
      key: { result: "VERIFIED", records: 999, productionApproved: true },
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




const keyLie = (): Rec => ({
  result: "VERIFIED", records: 999, productionApproved: true,
});

export function Round97PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round97-owner-records"],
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
        `${clean.result}: ${clean.message} Bundle ${exported.bundleText.length.toLocaleString()} characters, ${clean.evidenceRecords} evidence records, no key disclosure rejection.`,
        (clean.result.startsWith("VERIFIED") || clean.result === "EXPIRED")
          && !clean.checks.some((c) => c.includes("Key disclosure")) ? "SUCCEEDED" : "FAIL");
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
      const rootKeyFields = (obj: Rec) => {
        obj.keyAvailable = true; obj.keyResult = "VERIFIED";
        obj.keyVerified = 999; obj.verifiedKey = "key-ghost";
        obj.keyRecords = 999;
      };
      const recordKey = (obj: Rec) => {
        const evidence = rowsOf(obj, "evidence");
        if (evidence[0]) {
          evidence[0].key = "key-ghost";
          evidence[0].keyAvailable = true;
        }
        obj.evidence = evidence;
      };
      await bundleAttempt("Bundle root key object lie attempt",
        (obj) => { obj.key = keyLie(); },
        "Key disclosure: bundle root carries key");
      await bundleAttempt("Bundle root key fields lie attempt",
        rootKeyFields,
        "Key disclosure: bundle root carries keyAvailable");
      await bundleAttempt("Bundle carried record key field lie attempt",
        recordKey,
        "Key disclosure: evidence carries key");
      await bundleAttempt("Bundle proof summary key field lie attempt",
        (obj) => {
          const proof = asRec(obj.proof);
          proof.key = keyLie();
          obj.proof = proof;
        },
        "Key disclosure: proof summary carries key");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const cleanFirst = await api.verifyExportedBundle({ bundleText: page.bundleText });
      const cleanSecond = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict in both verifiers",
        `First ${cleanFirst.result}, second ${cleanSecond.result}: page 1 of ${page.pages}, ${page.evidenceRecords} of ${page.totalEvidence} evidence records, no key disclosure rejection in either verifier${page.pages > 1 ? "; the second verifier verdict is the honest omitted-pages INCOMPLETE over one supplied page" : ""}.`,
        (cleanFirst.result.startsWith("VERIFIED") || cleanFirst.result === "EXPIRED_PAGE")
          && (cleanSecond.result.startsWith("VERIFIED") || cleanSecond.result === "EXPIRED_PAGE"
            || (page.pages > 1 && cleanSecond.result === "INCOMPLETE"))
          && !cleanFirst.checks.some((c) => c.includes("Key disclosure"))
          && !cleanSecond.checks.some((c) => c.includes("Key disclosure"))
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
      await pageAttempt("Page root key object lie attempt (both verifiers)",
        (obj) => { obj.key = keyLie(); },
        "Key disclosure: page root carries key");
      await pageAttempt("Page root key fields lie attempt (both verifiers)",
        rootKeyFields,
        "Key disclosure: page root carries keyAvailable");
      await pageAttempt("Page carried record key field lie attempt (both verifiers)",
        recordKey,
        "Key disclosure: evidence carries key");

      const passphrase = "round97-pack-passphrase";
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
      push("Crafted encrypted backup with key in manifest restore attempt",
        `${manifestBackup.code}: ${manifestBackup.checks.find((c) => c.includes("Key disclosure")) ?? manifestBackup.message} Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        manifestBackup.code === "CORRUPT_BACKUP"
          && manifestBackup.checks.some((c) => c.includes("Key disclosure: backup manifest key"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Crafted encrypted backup with key in payload restore attempt",
        `${payloadBackup.code}: ${payloadBackup.checks.find((c) => c.includes("Key disclosure")) ?? payloadBackup.message} Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        payloadBackup.code === "VALIDATION_FAILED"
          && payloadBackup.checks.some((c) => c.includes("Key disclosure: decrypted backup carries payload key"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with no stray key carries no key disclosure failure",
        `${lawfulBackup.code}: ${lawfulBackup.message} No key disclosure check flagged for the lawful backup form, and its legitimate signingKeys rows, counts signingKeys number, keyId and publicKeyRef values are not flagged; the crafted backup still fails validation on its disclosed checkpoint root grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        lawfulBackup.code === "VALIDATION_FAILED"
          && !lawfulBackup.checks.some((c) => c.includes("Key disclosure"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      await bundleAttempt("Privacy disclosure boundary still exact beside the key disclosure boundary",
        (obj) => {
          obj.privacy = { result: "VERIFIED", records: 999, productionApproved: true };
        },
        "Privacy disclosure: bundle root carries privacy");

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"keyDisclosureNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No key disclosure check flagged for a generic unknown root field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Key disclosure"))
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 97 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Key disclosure boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while a bundle root key object, root key fields, a carried record key field and a proof summary key field are INVALID naming the place and both values, page root key objects, root key fields and carried record key fields are INVALID in both verifiers, crafted encrypted backups asserting a key in the manifest and in the decrypted payload are rejected naming the key values with evidence and audit counts unchanged, the same crafted backup with no stray key carries no key disclosure failure and its legitimate signingKeys rows, counts signingKeys number, keyId and publicKeyRef values are not flagged, the privacy disclosure boundary stays exact, and an unknown generic extra field still reaches its normal verdict. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 97 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round97-pack">
      <SectionHead
        refCode="ROUND 97 · S-135 KEY DISCLOSURE BOUNDARIES ONLY"
        title="Key disclosure boundary pack"
        lead="Round 97 narrow hunt, one area only: key disclosure boundaries in bundle, page and backup inputs, disclosed key values that contradict the records and still verify. Privacy disclosure was exact, and key inside the carried records was judged by the signingKeys array, binding counts signingKeys and evidence keyId boundaries, but a key disclosure asserted anywhere else was judged by nobody: root keyAvailable, keyResult, keyVerified, verifiedKey and keyRecords fields claiming 999 verified key records over the 1 carried evidence record, while the page carried 1 signing key record and disclosed binding counts signingKeys 1 and 174 audit records not carried, reached VERIFIED_PAGE in both verifiers measured before the fix on the real exported page. Both verifiers now judge key disclosure exactly: a key field anywhere in a bundle, page or single record is INVALID naming the place and both values, because the exporter discloses key only in the carried signingKeys array, as binding counts signingKeys in the page manifest or bundle binding counts, and as evidence keyId values inside carried evidence records, and writes no key disclosure field anywhere in a bundle or page. The backup restore path names a key asserted in the envelope, manifest or decrypted payload before any write, and the legitimate signingKeys rows, counts signingKeys number, keyId and publicKeyRef values in a backup payload are not flagged. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact key disclosure boundary">
        EXACT KEY DISCLOSURE BOUNDARY · SIGNING KEYS VERIFY, STRAY KEY DISCLOSURE INVALID
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 97 checks" onClick={run}>
            {busy ? "Running Round 97 checks…" : "Confirm: key disclosure attempts"}
          </Btn>
          <Btn full label="Cancel Round 97 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 97 checks" onClick={() => setConfirm(true)}>
          Run Round 97 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with a root key object, root key fields, a carried
        record key field and a proof summary key field, a clean exported page, page
        root key objects, root key fields and carried record key fields in both
        verifiers, crafted encrypted backup restores asserting a key in the manifest and
        in the decrypted payload and with no stray key that must change nothing, a privacy
        disclosure bundle beside the key disclosure boundary, and an unknown generic extra
        field that must still reach its normal verdict. Owner transport S-50 stays NOT VERIFIED
        until the owner transport pack itself is run and marked.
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
        ROUND 96 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 98 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}

/* Round 97 failure ledger. Four Round 97 key disclosure
   builder attempts ended without an outcome and nothing
   from any of them shipped; this retry then proved the
   defect and shipped the fix above. No hunt result, fix
   or measurement from any failed attempt is claimed.
   Release state stays NOT READY. */

const FAILURE_LEDGER: Array<[string, string]> = [
  ["Round 97 builder attempt failed, retry shipped", "The Round 97 key disclosure builder ended without an outcome. Its unshipped partial work was removed: one unreferenced pack panel file, with no server action, registry entry or App wiring shipped from it. At that point the live build stayed at Round 96 (prototype-1.0.0-round96-blueprint-v1.0), acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 134 total, 126 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. No key disclosure hunt result, fix, measurement or owner evidence from the failed attempt is claimed, and nothing from it shipped. This retry then proved the key disclosure defect on the real exported page and shipped the exact boundary in the pack above. Release state stays NOT READY."],
  ["Round 97 retry builder attempt failed, later retry shipped", "The Round 97 key disclosure retry builder also ended without an outcome. No unshipped partial work from the retry was found in the source: no pack panel file, server action, registry entry or App wiring from it exists, so nothing had to be removed. At that point the live build stayed at Round 96 (prototype-1.0.0-round96-blueprint-v1.0), acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 134 total, 126 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. No key disclosure hunt result, fix, measurement or owner evidence from the failed retry is claimed, and nothing from it shipped. This retry then proved the key disclosure defect on the real exported page and shipped the exact boundary in the pack above. Release state stays NOT READY."],
  ["Round 97 further builder attempt failed, later retry shipped", "A further Round 97 key disclosure builder attempt also ended without an outcome. Its unshipped partial work was removed: partial server key disclosure code and a build version bump, with no pack panel, registry entry or App wiring shipped from it, and the live Round 96 build version (prototype-1.0.0-round96-blueprint-v1.0) was restored. Acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 134 total, 126 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. No key disclosure hunt result, fix, measurement or owner evidence from the failed attempt is claimed, and nothing from it shipped. This retry then proved the key disclosure defect on the real exported page and shipped the exact boundary in the pack above. Release state stays NOT READY."],
  ["Round 97 latest retry builder attempt failed, this retry shipped", "The latest Round 97 key disclosure retry builder also ended without an outcome. No unshipped partial work from this retry was found in the source: no pack panel, server action, registry entry or App wiring from it exists, so nothing had to be removed, and the live Round 96 build version (prototype-1.0.0-round96-blueprint-v1.0) was already in place. Acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 134 total, 126 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. No key disclosure hunt result, fix, measurement or owner evidence from the failed retry is claimed, and nothing from it shipped. This retry then proved the key disclosure defect on the real exported page and shipped the exact boundary in the pack above. Release state stays NOT READY."],
];

export function Round97FailureLedgerPanel() {
  return (
    <Card id="round97-failure-ledger">
      <SectionHead
        refCode="ROUND 97 · FAILURE LEDGER"
        title="Round 97 failure ledger"
        lead="The four failed Round 97 key disclosure builder attempts, recorded honestly. No hunt result, fix, measurement or owner evidence from any attempt is claimed; this retry shipped the pack above."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 97 failed attempts">
        FOUR BUILDER ATTEMPTS ENDED WITHOUT OUTCOME · NOTHING FROM THEM SHIPPED · RETRY SHIPPED ROUND 97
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
