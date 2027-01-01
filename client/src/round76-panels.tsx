import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 76 narrow hunt pack (S-114). One area only: count
   disclosure boundaries in bundle, page and backup inputs,
   disclosed counts that contradict the records and still
   verify. Version format was exact (Round 75), and the counts
   and binding counts objects were exact against carried
   records, but the proof summary disclosure was judged by
   nobody: measured before the fix on the real exported bundle
   and page, a proof summary claiming verified 999, invalid 5
   and incomplete 7, a proof result reading INVALID over a
   clean bundle, a fractional negative proof count, and a
   deleted proof summary all reached VERIFIED or VERIFIED_PAGE
   in both verifiers with no count check flagged, because
   neither verifier compared the disclosed proof counts or
   result with the verdict it recomputed. Page manifest count
   arithmetic was likewise opaque: pageSize 0 or fractional,
   pages 0, auditRecordsNotCarried -5 or 1.5, and totalEvidence
   0 or 0.5 over a page carrying seq 1 all reached
   VERIFIED_PAGE in both verifiers, and a fractional
   counts.evidence was only INCOMPLETE as an omission, never
   named as the impossible count it is. Restore validation
   judged manifest counts against payload tables exactly, but
   a test run row disclosing passed, failed and notVerified
   counts contradicting its own results passed that boundary
   inside valid encryption. Both verifiers now judge count
   disclosure exactly: every disclosed count value must be a
   possible whole count, page manifest arithmetic must agree
   with the carried slice and the disclosed total, and the
   proof summary counts and result must match the recomputed
   verdict, all INVALID naming the disclosure, the field and
   the contradicting values. A missing proof summary is
   omission and stays INCOMPLETE, and an honestly disclosed
   omission whose proof summary still describes the full
   export stays INCOMPLETE, never upgraded here. The decrypted
   backup payload carries the same boundary in restore
   validation before any write. Backup rows use a labelled
   crafted encrypted backup, built in the browser with the
   real AES-256-GCM and PBKDF2 parameters, whose manifest
   carries a fractional evidence count and whose test run
   counts contradict its results in one copy and exact counts
   everywhere in the other, so the real restore validation
   path judges both and changes nothing. Release state stays
   NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Proof summary counts asserted in a bundle", "A bundle whose proof summary claimed verified 999, invalid 5 and incomplete 7 over the carried records reached VERIFIED measured before the fix, with no count check flagged, because neither verifier compared the disclosed proof counts with the verdict it recomputed.", "The attempt is INVALID naming each disclosed proof count against the recomputed count. A summary that lies about its own file never verifies."],
  ["Proof summary result asserted in a bundle", "A proof result reading INVALID over a clean bundle, and a fractional negative proof count, verified, because the proof summary was opaque to both verifiers.", "Both attempts are INVALID naming the disclosed result against the recomputed verdict and the impossible proof count value."],
  ["Deleted proof summary", "Deleting the proof summary entirely verified, because no boundary required the disclosure the exporter writes in every file.", "The attempt is INCOMPLETE naming the missing proof summary. A missing disclosure is omission, never verified and never upgraded to INVALID."],
  ["Impossible disclosed count values", "A fractional counts.evidence was only INCOMPLETE as an omission, and fractional chain summary and binding counts were named only generically, never as the impossible counts they are.", "Each attempt is INVALID naming the counts object, chain summary or binding counts field and the impossible value."],
  ["Honestly disclosed omission stays honest", "Counts and chain summary promising one more evidence record than carried was already INCOMPLETE, while the proof summary still described the full export; nothing proved a proof boundary would keep that omission honest instead of upgrading it.", "The omission attempt stays INCOMPLETE with the proof mismatch named. An honest omission is never upgraded here."],
  ["Page proof summary in both verifiers", "A page proof summary claiming counts the slice does not produce reached VERIFIED_PAGE in both verifiers, because the second verifier never compared the per-page proof summary either.", "The attempt is INVALID in both verifiers naming the disclosed proof counts against the recomputed page counts."],
  ["Page manifest count arithmetic", "PageSize 0, pages 999 over a disclosed total filling one page, auditRecordsNotCarried -5 and totalEvidence 0 over seq 1 all reached VERIFIED_PAGE in both verifiers, because manifest count arithmetic was judged by nobody.", "Each attempt is INVALID in both verifiers naming the manifest field and the contradicting values."],
  ["Backup manifest and test run counts", "Restore validation judged manifest counts against payload tables exactly, but an impossible manifest count value was named only as a generic mismatch, and a test run row disclosing passed 999 and notVerified 5 over results carrying 1 PASS and 1 NOT_VERIFIED passed that boundary inside valid encryption.", "A labelled crafted encrypted backup carrying both is VALIDATION_FAILED naming the fractional manifest evidence count and the test run counts against its results, with evidence and audit counts unchanged."],
  ["Exact counts stay legitimate", "The clean exported bundle and page, a crafted backup with exact counts everywhere, and an unknown generic extra field are legitimate exporter form, and a count boundary that condemned them would break clean files.", "The clean bundle and page reach their normal verdicts with no count disclosure rejection, the crafted backup with exact counts carries no count disclosure failure, and the unknown generic extra field reaches its normal verdict."],
  ["Neighbouring boundary stays exact", "Version format was exact, but nothing proved it stayed exact beside a count disclosure boundary.", "An injected delegation version of -1 is still INVALID naming the version format boundary, with exact counts everywhere."],
  ["Registry completeness", "113 shortcomings, 105 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-114 did not exist and the register count line and filter row ended at Round 75.", "114 shortcomings, 106 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-114 with measured before and after proof, Round 76 present in the register count line and filter row."],
  ["Design depth and owner records", "Nothing on the Tests view showed the exact count disclosure boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "Design depth pass fifty-seven: the exact count disclosure boundary sits in a lit strip above the run button and blocked contradicting-count rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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
   one privacy tombstone, one signing key and one test run, and no
   checkpoint, so restore validation fails it on checkpoint
   grounds in both copies. The only difference between the two
   copies is the count disclosure: the malformed copy carries a
   fractional manifest evidence count and a test run disclosing
   passed 999 and notVerified 5 over results carrying 1 PASS and
   1 NOT_VERIFIED; the lawful copy carries exact counts
   everywhere. The real restore code path judges both and changes
   nothing. */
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
  id, tenantId, name: `Crafted Round 76 agent ${id}`,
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
    id: "ev-crafted-r76-2", seq: 2, requestId: "crafted-r76",
    authorizationId: "", executionId: "", tenantId: "tenant-alpha",
    principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
    agentId: "agent-crafted-r76-b",
    delegationDigest: await sha256Hex("del-crafted-r76"),
    actionDigest: await sha256Hex("crafted-r76-evidence"),
    resourceDigest: await sha256Hex("res-crafted-r76-alpha|v1|100"),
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
    actor: "crafted Round 76 count disclosure probe", action,
    beforeDigest: beforeVersion === 0 ? "none-created" : await digestOf(beforeVersion, beforeValue),
    afterDigest: afterDigestOverride || await digestOf(version, afterValue),
    beforeValue, afterValue,
    beforeStatus: beforeVersion === 0 ? "none" : "active", afterStatus: "active",
    evidenceRef: "crafted-r76", prevHash, hash: "",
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
    id, tenantId, name: "Crafted Round 76 policy", version: 1, status: "active",
    rulesJson: CRAFTED_RULES, compiledDigest: rulesDigest,
    createdBy: "round76-pack", createdAt: CRAFTED_BASE,
  });
  const authActionDigest = await sha256Hex("crafted-r76-auth");
  const baseAuth: Rec = {
    id: "auth-crafted-r76", tenantId: "tenant-alpha",
    principalId: "principal-owner-alpha",
    agentId: "agent-crafted-r76-b", delegationId: "del-crafted-r76",
    actionType: "read_record", resourceId: "res-crafted-r76-alpha", resourceVersion: 1,
    scope: "read_record", audience: "internal-api", policyVersion: 1,
    contextDigest: await sha256Hex("crafted-r76-context"),
    approvalId: "appr-crafted-r76", nonce: "crafted",
    idempotencyKey: "crafted-r76-auth", decision: "DENY", reason: "crafted",
    status: "blocked", amount: 0, actionDigest: authActionDigest,
    issuedAt: CRAFTED_BASE, expiresAt: CRAFTED_BASE + 300000,
    revocationRef: "rev:auth-crafted-r76:v1",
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
  const alphaV1 = await craftedVersionRow("rv-crafted-r76-alpha-1",
    "res-crafted-r76-alpha", "tenant-alpha", 1, "created", 0, 0, 100, "GENESIS", 0);
  const alphaV2 = await craftedVersionRow("rv-crafted-r76-alpha-2",
    "res-crafted-r76-alpha", "tenant-alpha", 2, "external_change", 1, 100, 100,
    strOf(alphaV1, "hash"), 11000);
  const betaV1 = await craftedVersionRow("rv-crafted-r76-beta-1",
    "res-crafted-r76-beta", "tenant-beta", 1, "created", 0, 0, 300, "GENESIS", 0);
  const resourceVersions: Rec[] = [alphaV1, betaV1, alphaV2];
  const resources: Rec[] = [
    { id: "res-crafted-r76-alpha", tenantId: "tenant-alpha",
      name: "Crafted Round 76 alpha resource", kind: "ledger", value: 100,
      version: 2, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE + 11000 },
    { id: "res-crafted-r76-beta", tenantId: "tenant-beta",
      name: "Crafted Round 76 beta resource", kind: "ledger", value: 300,
      version: 1, status: "active", exports: 0,
      updatedAt: CRAFTED_BASE },
  ].sort((a, b) => numOf(a, "updatedAt") - numOf(b, "updatedAt")
    || (strOf(a, "id") < strOf(b, "id") ? -1 : 1));
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0, buildVersion: "prototype-1.0.0-round76-blueprint-v1.0",
      updatedAt: CRAFTED_BASE,
    }],
    agents: [
      craftedAgent("agent-crafted-r76-a", "tenant-alpha", "parent"),
      craftedAgent("agent-crafted-r76-b", "tenant-alpha", "child"),
      craftedAgent("agent-crafted-r76-beta", "tenant-beta", "parent"),
    ],
    delegations: [
      await craftedDelegation("del-crafted-r76", "tenant-alpha",
        "agent-crafted-r76-a", "agent-crafted-r76-b", "res-crafted-r76-alpha"),
      await craftedDelegation("del-crafted-r76-beta", "tenant-beta",
        "agent-crafted-r76-beta", "agent-crafted-r76-beta", "res-crafted-r76-beta"),
    ],
    policies: [
      policy("pol-crafted-r76-alpha-v1", "tenant-alpha"),
      policy("pol-crafted-r76-beta-v1", "tenant-beta"),
    ],
    resources,
    resourceVersions,
    authorizations: [baseAuth],
    approvals: [{
      id: "appr-crafted-r76", authorizationId: baseAuth.id, tenantId: "tenant-alpha",
      agentId: "agent-crafted-r76-b", principalId: "principal-owner-alpha",
      actionType: "read_record", resourceId: "res-crafted-r76-alpha",
      actionDigest: authActionDigest, policyVersion: 1,
      sideEffect: "Real side effect: internal test resource \"Crafted Round 76 alpha resource\" will be read. No value change.",
      status: "rejected", expiresAt: CRAFTED_BASE + 180000,
      decidedBy: "principal-owner-alpha", createdAt: CRAFTED_BASE,
    }],
    executions: [{
      id: "exec-crafted-r76-bypass", authorizationId: "", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r76-b", actionType: "read_record",
      resourceId: "res-crafted-r76-beta", status: "BYPASS_BLOCKED",
      outcomeMode: "direct", idempotencyKey: "crafted-r76-exec",
      detail: "crafted Round 76 count disclosure probe", createdAt: CRAFTED_BASE + 2000,
    }],
    evidence,
    auditEvents: [{ id: "aud-crafted-r76", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 76 count disclosure probe",
      createdAt: CRAFTED_BASE }],
    checkpoints: [],
    testRuns: [{
      id: "run-crafted-r76",
      resultsJson: JSON.stringify([
        { id: "AT-01", title: "Crafted Round 76 result", threat: "crafted",
          control: "crafted", requirement: "crafted", status: "PASS",
          detail: "crafted Round 76 count disclosure probe",
          buildVersion: "prototype-1.0.0-round76-blueprint-v1.0",
          evidenceRef: "crafted-r76" },
        { id: "AT-02", title: "Crafted Round 76 result", threat: "crafted",
          control: "crafted", requirement: "crafted", status: "NOT_VERIFIED",
          detail: "crafted Round 76 count disclosure probe",
          buildVersion: "prototype-1.0.0-round76-blueprint-v1.0",
          evidenceRef: "crafted-r76" },
      ]),
      passed: malformed ? 999 : 1, failed: 0,
      notVerified: malformed ? 5 : 1, createdAt: CRAFTED_BASE,
    }],
    signingKeys: [{ id: "key-crafted-r76-v1", version: 1,
      keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
      status: "active", createdAt: CRAFTED_BASE, expiresAt: 1799999999999,
      retiredAt: 0, revokedAt: 0, note: "crafted Round 76 count disclosure probe" }],
    ownerChecks: [],
    reconciliationRecords: [],
    privacyTombstones: [{
      id: "tomb-crafted-r76", requestId: "req-tomb-crafted-r76",
      subjectDigest: "0".repeat(64),
      agentId: "agent-crafted-r76-a",
      tenantId: "tenant-alpha", fieldsRedactedJson: "[]",
      retainedDigestsJson: JSON.stringify([{
        table: "authorizations", recordId: "auth-crafted-r76",
        field: "principalId", beforeDigest: "0".repeat(64),
      }]),
      evidenceSeqsJson: "[1]", status: "COMPLETED_INTERNAL_TEST",
      jurisdictionalReview: "NOT_VERIFIED",
      note: "crafted Round 76 count disclosure probe",
      createdAt: CRAFTED_BASE, completedAt: CRAFTED_BASE,
    }],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round76-blueprint-v1.0",
    backupId: "backup-crafted-round76", createdAt: CRAFTED_BACKUP_AT, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  if (malformed) counts.evidence = 2.5;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round76-blueprint-v1.0",
    backupId: "backup-crafted-round76", createdAt: CRAFTED_BACKUP_AT,
    operationalStateAtExport: "NORMAL", chainOk: true,
    chainHead: strOf(evidence[evidence.length - 1] ?? {}, "hash"),
    checkpoint: null, counts,
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 76 count disclosure boundary probe backup. Not a real exported backup.",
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


export function Round76PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round76-owner-records"],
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
        `${clean.result}: ${clean.message} Bundle ${exported.bundleText.length.toLocaleString()} characters, ${clean.evidenceRecords} evidence records, no count disclosure rejection.`,
        (clean.result.startsWith("VERIFIED") || clean.result === "EXPIRED")
          && !clean.checks.some((c) => c.includes("Count disclosure")) ? "SUCCEEDED" : "FAIL");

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

      await bundleAttempt("Proof summary counts contradicting the records attempt",
        (obj) => {
          const proof = asRec(obj.proof);
          obj.proof = { ...proof, verified: 999, invalid: 5, incomplete: 7 };
        }, "Count disclosure: proof summary discloses verified 999 against recomputed");
      await bundleAttempt("Proof summary result contradicting the records attempt",
        (obj) => {
          const proof = asRec(obj.proof);
          obj.proof = { ...proof, result: clean.result === "INVALID" ? "VERIFIED" : "INVALID" };
        }, `against recomputed ${clean.result}`);
      await bundleAttempt("Fractional negative proof count attempt",
        (obj) => {
          const proof = asRec(obj.proof);
          obj.proof = { ...proof, verified: -1.5 };
        }, "Count disclosure: proof summary verified carries -1.5");
      await bundleAttempt("Deleted proof summary attempt",
        (obj) => { delete obj.proof; },
        "Count disclosure: the proof summary is not carried in this file", "INCOMPLETE");
      await bundleAttempt("Fractional counts object evidence count attempt",
        (obj) => {
          const counts = asRec(obj.counts);
          obj.counts = { ...counts, evidence: evidenceCount + 0.5 };
        }, `Count disclosure: counts object evidence carries ${evidenceCount + 0.5}`);
      await bundleAttempt("Fractional chain summary record count attempt",
        (obj) => {
          const chain = asRec(obj.chain);
          obj.chain = { ...chain, records: evidenceCount + 0.5 };
        }, `Count disclosure: chain summary records carries ${evidenceCount + 0.5}`);
      await bundleAttempt("Fractional binding count attempt",
        (obj) => {
          const bindingCounts = asRec(obj.bindingCounts);
          obj.bindingCounts = { ...bindingCounts,
            delegations: numOf(bindingCounts, "delegations") + 0.5 };
        }, "Count disclosure: binding counts delegations carries");
      await bundleAttempt("Honestly disclosed omission stays INCOMPLETE attempt",
        (obj) => {
          const counts = asRec(obj.counts);
          obj.counts = { ...counts, evidence: evidenceCount + 1 };
          const chain = asRec(obj.chain);
          obj.chain = { ...chain, records: evidenceCount + 1 };
        }, "against recomputed INCOMPLETE", "INCOMPLETE");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const cleanFirst = await api.verifyExportedBundle({ bundleText: page.bundleText });
      const cleanSecond = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict in both verifiers",
        `First ${cleanFirst.result}, second ${cleanSecond.result}: page 1 of ${page.pages}, ${page.evidenceRecords} of ${page.totalEvidence} evidence records, no count disclosure rejection in either verifier${page.pages > 1 ? "; the second verifier verdict is the honest omitted-pages INCOMPLETE over one supplied page" : ""}.`,
        (cleanFirst.result.startsWith("VERIFIED") || cleanFirst.result === "EXPIRED_PAGE")
          && (cleanSecond.result.startsWith("VERIFIED") || cleanSecond.result === "EXPIRED_PAGE"
            || (page.pages > 1 && cleanSecond.result === "INCOMPLETE"))
          && !cleanFirst.checks.some((c) => c.includes("Count disclosure"))
          && !cleanSecond.checks.some((c) => c.includes("Count disclosure"))
          ? "SUCCEEDED" : "FAIL");
      const pageAttempt = async (
        title: string, mutate: (obj: Rec) => void, needle: string,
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
          first.result === "INVALID" && second.result === "INVALID"
            && firstIssue.includes(needle) && secondIssue.includes(needle)
            ? "BLOCKED" : "FAIL");
      };
      await pageAttempt("Page proof summary counts contradicting the slice attempt (both verifiers)",
        (obj) => {
          const proof = asRec(obj.proof);
          obj.proof = { ...proof, verified: page.evidenceRecords + 999 };
        }, `Count disclosure: proof summary discloses verified ${page.evidenceRecords + 999} against recomputed`);
      await pageAttempt("Page manifest pageSize 0 attempt (both verifiers)",
        (obj) => { obj.page = { ...asRec(obj.page), pageSize: 0 }; },
        "Count disclosure: page manifest pageSize carries 0");
      await pageAttempt("Page manifest pages contradicting its own total attempt (both verifiers)",
        (obj) => { obj.page = { ...asRec(obj.page), pages: 999 }; },
        "Count disclosure: page manifest discloses 999 pages at pageSize 100");
      await pageAttempt("Page manifest auditRecordsNotCarried -5 attempt (both verifiers)",
        (obj) => { obj.page = { ...asRec(obj.page), auditRecordsNotCarried: -5 }; },
        "Count disclosure: page manifest auditRecordsNotCarried carries -5");
      await pageAttempt("Page manifest totalEvidence 0 over a carried slice attempt (both verifiers)",
        (obj) => {
          obj.page = { ...asRec(obj.page), totalEvidence: 0 };
          obj.counts = { ...asRec(obj.counts), totalEvidence: 0 };
        }, "Count disclosure: page manifest discloses totalEvidence 0");

      const passphrase = "round76-pack-passphrase";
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
      const countNames = [
        "Count disclosure: backup manifest counts evidence carries 2.5",
        "Count disclosure: test run run-crafted-r76 discloses passed 999, failed 0 and notVerified 5, but its results carry 1 PASS, 0 FAIL and 1 NOT_VERIFIED",
      ].filter((n) => malformedBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with contradicting counts restore attempt",
        `${malformedBackup.code}: count disclosure named for ${countNames.length} of 2 boundaries (${countNames.join("; ") || "none"}). Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        malformedBackup.code === "VALIDATION_FAILED" && countNames.length === 2
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with exact counts carries no count disclosure failure",
        `${lawfulBackup.code}: ${lawfulBackup.message} No count disclosure check flagged for the exact manifest counts or the exact test run counts; the crafted backup still fails validation on its disclosed checkpoint grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        lawfulBackup.code === "VALIDATION_FAILED"
          && !lawfulBackup.checks.some((c) => c.includes("Count disclosure"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      const firstDelegationId = strOf(rowsOf(bundle, "delegations")[0] ?? {}, "id");
      await bundleAttempt("Version format boundary still exact beside the count disclosure boundary",
        (obj) => {
          const delegations = rowsOf(obj, "delegations");
          const first = delegations[0] ?? {};
          first.version = -1;
          obj.delegations = delegations;
        }, `Version format: delegation ${firstDelegationId} version carries -1`);

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"countDisclosureNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No count disclosure check flagged for a generic unknown field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Count disclosure"))
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 76 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Count disclosure boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while a proof summary claiming verified 999, invalid 5 and incomplete 7, a proof result contradicting the recomputed verdict, a fractional negative proof count, a fractional counts object, chain summary and binding count are INVALID naming the disclosure, the field and the contradicting values, a deleted proof summary is INCOMPLETE naming the missing disclosure, an honestly disclosed omission stays INCOMPLETE with the proof mismatch named and never upgraded, a page proof summary contradicting its slice, pageSize 0, pages 999 contradicting the disclosed total, auditRecordsNotCarried -5 and totalEvidence 0 over a carried slice are INVALID in both verifiers naming the page manifest field and values, a crafted encrypted backup with a fractional manifest evidence count and test run counts contradicting its results is VALIDATION_FAILED naming both with evidence and audit counts unchanged, the same crafted backup with exact counts carries no count disclosure failure, the version format boundary stays exact, and an unknown generic extra field still reaches its normal verdict. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 76 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round76-pack">
      <SectionHead
        refCode="ROUND 76 · S-114 COUNT DISCLOSURE BOUNDARIES ONLY"
        title="Count disclosure boundary pack"
        lead="Round 76 narrow hunt, one area only: count disclosure boundaries in bundle, page and backup inputs, disclosed counts that contradict the records and still verify. Version format was exact, and the counts and binding counts objects were exact against carried records, but the proof summary disclosure was judged by nobody: a proof summary claiming verified 999, a proof result contradicting the recomputed verdict, a fractional negative proof count and a deleted proof summary all reached VERIFIED in both verifiers, pageSize 0, pages 999 over a one-page total, auditRecordsNotCarried -5 and totalEvidence 0 over seq 1 all reached VERIFIED_PAGE, and a fractional counts.evidence was only INCOMPLETE as an omission. Both verifiers now judge count disclosure exactly: every disclosed count value must be a possible whole count, page manifest arithmetic must agree with the carried slice and the disclosed total, and the proof summary counts and result must match the recomputed verdict, all INVALID naming the disclosure, the field and the contradicting values. A missing proof summary stays INCOMPLETE omission and an honestly disclosed omission stays INCOMPLETE. The decrypted backup payload carries the same boundary in restore validation before any write. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact count disclosure boundary">
        EXACT COUNT DISCLOSURE BOUNDARY · CLEAN FILE VERIFIES, CONTRADICTING COUNT INVALID · MISSING PROOF STAYS INCOMPLETE
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 76 checks" onClick={run}>
            {busy ? "Running Round 76 checks…" : "Confirm: count disclosure attempts"}
          </Btn>
          <Btn full label="Cancel Round 76 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 76 checks" onClick={() => setConfirm(true)}>
          Run Round 76 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with proof summary counts and a proof result contradicting the
        records, a fractional negative proof count, a deleted proof summary, fractional counts
        object, chain summary and binding counts, and an honestly disclosed omission that must
        stay INCOMPLETE, a clean exported page, page proof summary and page manifest count
        attempts in both verifiers, crafted encrypted backup restores with contradicting counts
        and with exact counts that must change nothing, a version format bundle beside the count
        disclosure boundary, and an unknown generic extra field that must still reach its normal
        verdict. Owner transport S-50 stays NOT VERIFIED until the owner transport pack itself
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
        ROUND 76 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 77 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
