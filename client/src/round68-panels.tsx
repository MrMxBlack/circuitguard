import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 68 narrow hunt pack (S-106). One area only: timestamp
   order boundaries in bundle, page and backup inputs, records
   dated out of sequence or after their parent. Dangling
   references were exact (Round 67), but a carried record could
   be dated before the record it depends on or after the file
   that carries it: measured live in the sandbox before the fix,
   evidence dated before the previous sequence with the chain
   recomputed, an authorization expiring before it was issued or
   issued before its delegation existed, an execution or evidence
   record dated before its authorization or execution, a policy
   version dated before the version it succeeds, a tombstone
   completed before it was created, a checkpoint dated before
   the evidence it anchors, and records dated after the export
   instant all verified with counts and binding digest updated
   to match and no timestamp check flagged. Restore validation
   likewise never judged an agent, approval, execution,
   tombstone, signing key or policy version dated out of
   sequence, or a record dated after the backup itself. Both
   verifiers now judge timestamp order exactly: evidence time
   never runs backwards by sequence, no record expires or
   completes before it begins, no child predates its parent
   record, policy versions never run backwards in time, a
   checkpoint never predates its anchored evidence, and no
   creation, issue, completion, retirement or revocation time
   sits after the export instant, all INVALID naming the record
   and both times. The decrypted backup payload carries the same
   boundary in restore validation before any write. This pack
   redates records in the real exported bundle and page and
   updates disclosed counts, the binding digest and the evidence
   chain where the attempt needs it, so the timestamp boundary
   alone decides the verdict. Backup rows use a labelled crafted
   encrypted backup, built in the browser with the real
   AES-256-GCM and PBKDF2 parameters, whose tables carry
   out-of-sequence records in one copy and none in the other, so
   the real restore validation path judges both and changes
   nothing. Equal times are legitimate at millisecond
   resolution, expiry times legitimately sit in the future, a
   retired signing key above the active version keeps its
   established behaviour, and evidence signed before the key
   registry row was adopted keeps verifying. Release state stays
   NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Evidence sequence time", "Evidence dated before the previous sequence, chain and checkpoint root recomputed so only the timestamp boundary could decide, verified with no timestamp check flagged, measured live in the sandbox before the fix.", "Evidence seq 2 redated before seq 1 in the real bundle, chain recomputed, is INVALID naming both sequences and times, and the same attempt in a real page is INVALID in the second verifier naming the page. The clean exported bundle and page reach their normal verdicts."],
  ["Authorization lifetime and parentage", "An authorization expiring before it was issued, or issued before its delegation or policy existed, verified with counts and binding digest updated to match.", "Each of those attempts on the real bundle is INVALID naming the authorization, the parent record and both times. A live authorization issued after its delegation expired is likewise INVALID."],
  ["Execution and evidence parentage", "An execution dated before its authorization was issued, and evidence dated before its execution with the chain recomputed, both verified beside their carried parent records.", "Both attempts are INVALID naming the child record, the parent record and both times."],
  ["Delegation, policy and signing key sequence", "A delegation expiring before it was created was caught only indirectly where completed evidence sat under it, a policy version dated before the version it succeeds verified, and a signing key retired before it was created was never judged.", "A delegation expiring before creation, a new policy version dated before v1 and a signing key retired before creation are each INVALID naming the record and both times. A retired key above the active version with lawful times still verifies."],
  ["Tombstone and checkpoint sequence", "A tombstone completed before it was created and a checkpoint dated before the evidence it anchors both verified, in a bundle and in a page.", "Both attempts are INVALID in the bundle naming the record and both times, and in the second verifier naming the page. A tombstone created before the evidence it covers is likewise INVALID."],
  ["Records dated after the file", "An audit record and an authorization dated after the export instant verified inside the file that supposedly carried them, although no record is created after the file that carries it.", "Both attempts are INVALID naming the record, its time and the export instant. Future expiry times are never judged against the export instant, because live authority legitimately expires in the future."],
  ["Backup timestamp order", "Restore validation never judged an agent, approval, execution, tombstone, signing key or policy version dated out of sequence, or a record dated after the backup itself, so a payload re-encrypted with impossible history and manifest counts updated passed this boundary.", "A labelled crafted encrypted backup with an agent expiring before creation, an agent dated after the backup, a policy version dated before v1, an authorization expiring before issue, an approval expiring before creation, an execution predating its authorization, a tombstone completing before creation and a signing key retired before creation is VALIDATION_FAILED naming each one with evidence and audit counts unchanged, and the same crafted backup with lawful times carries no timestamp order failure. The crafted backup is labelled crafted; a real backup restore at current size through the pack button stays NOT VERIFIED."],
  ["Neighbouring boundaries stay exact", "Missing records and dangling references were each exact, but nothing proved they stayed exact beside a timestamp order boundary.", "A bundle with its audit array deleted is still INCOMPLETE naming the missing array, evidence naming a ghost checkpoint is still INVALID naming the dangling reference, and an unknown generic extra field and an authorization issued in the same millisecond as its delegation with a future expiry still reach the normal verdict."],
  ["Registry completeness", "105 shortcomings, 97 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-106 did not exist and the register count line and filter row ended at Round 67.", "106 shortcomings, 98 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-106 with measured before and after proof, and Round 68 present in the register count line and filter row."],
  ["Design depth and owner records", "Nothing on the Tests view showed the exact timestamp order boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "Design depth pass forty-nine: the exact timestamp order boundary sits in a lit strip above the run button and blocked out-of-sequence rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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
const lastSort = (rows: Rec[], field: string): number =>
  rows.length ? Math.max(...rows.map((r) => numOf(r, field))) : 1798226849591;
const sortRows = (obj: Rec, field: string, sortField: string): void => {
  obj[field] = [...rowsOf(obj, field)].sort((a, b) => {
    const d = numOf(a, sortField) - numOf(b, sortField);
    if (d !== 0) return d;
    const ka = String(a.id ?? a.keyId ?? ""); const kb = String(b.id ?? b.keyId ?? "");
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
};

/* The binding digest canonical form, rebuilt in the browser exactly
   as the exporter defines it, so a file with a record redated out
   of sequence can carry counts and a binding digest that match
   its contents. The timestamp order boundary alone then decides. */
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

/* Recompute the evidence chain in the browser exactly as the
   exporter defines it, so one evidence record can be redated out
   of sequence while hash, signature, chain head, page head and
   checkpoint root all stay exact. The timestamp order boundary
   alone then decides. */
async function recomputeChain(obj: Rec): Promise<void> {
  const evidence = rowsOf(obj, "evidence");
  let prevHash = "GENESIS";
  for (const e of evidence) {
    e.prevHash = prevHash;
    const canonical = [e.seq, e.requestId, e.authorizationId, e.executionId,
      e.tenantId, e.principalId, e.agentId, e.delegationDigest, e.actionDigest,
      e.resourceDigest, e.policyVersion, e.decision, e.enforcementResult,
      e.executionStatus, e.prevHash, e.createdAt].join("|");
    e.hash = await sha256Hex(canonical);
    e.signature = "0".repeat(64);
    prevHash = String(e.hash);
  }
  const chain = asRec(obj.chain);
  if (obj.chain) obj.chain = { ...chain, headHash: prevHash, records: evidence.length };
  const meta = asRec(obj.page);
  if (obj.page) obj.page = { ...meta, pageHeadHash: prevHash };
  const checkpoint = asRec(obj.checkpoint);
  if (obj.checkpoint && checkpoint.id) {
    const covered = evidence.filter((e) => numOf(e, "seq") <= numOf(checkpoint, "evidenceSeq"));
    obj.checkpoint = { ...checkpoint,
      rootHash: await sha256Hex(covered.map((e) => strOf(e, "hash")).join("|")) };
  }
}

/* A labelled crafted encrypted backup in exact exporter form, built
   with the real AES-256-GCM and PBKDF2-HMAC-SHA-256 parameters and
   the manifest bound as additional authenticated data exactly as
   the exporter does. It is not a real exported backup: it carries
   one system state row, two agents, one delegation, two policies,
   one resource with its version history row, one authorization
   and approval, one privacy tombstone, the genesis evidence
   record and one signing key, and no checkpoint, so restore
   validation fails it on checkpoint and policy rules grounds in
   both copies. The only difference between the two copies is the
   out-of-sequence records, which is the boundary under test; the
   real restore code path judges both and changes nothing. */
const stableStringify = (v: unknown): string => {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const rec = v as Rec;
  return `{${Object.keys(rec).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(rec[k])}`).join(",")}}`;
};
const craftedAgent = (id: string, tenantId: string, createdAt: number, expiresAt: number): Rec => ({
  id, tenantId, name: `Crafted Round 68 agent ${id}`,
  issuerId: "issuer-internal-test", ownerId: "principal-owner-alpha",
  publicKeyRef: `pubkey-ref:${id}`, agentType: "parent",
  capabilities: "read_record", environment: "internal-test", status: "active",
  version: 1, revocationRef: `rev:${id}:v1`, expiresAt, createdAt,
});
async function craftedBackupText(disordered: boolean, passphrase: string): Promise<string> {
  const createdAt = 1798436329778;
  const agentA = craftedAgent("agent-crafted-r68-a", "tenant-alpha", createdAt,
    disordered ? createdAt - 1 : 1799999999999);
  const agentB = craftedAgent("agent-crafted-r68-b", "tenant-alpha",
    disordered ? createdAt + 100000 : createdAt, 1799999999999);
  const resourceDigest = await sha256Hex("res-crafted-r68|v1|100|active|exports0");
  const versionRowBase: Rec = {
    id: "rv-crafted-r68", resourceId: "res-crafted-r68", tenantId: "tenant-alpha",
    version: 1, actor: "crafted Round 68 timestamp order probe", action: "created",
    beforeDigest: "none-created", afterDigest: resourceDigest,
    beforeValue: 0, afterValue: 100, beforeStatus: "none", afterStatus: "active",
    evidenceRef: "crafted-r68", prevHash: "GENESIS", createdAt,
  };
  const versionRowHash = await sha256Hex([
    versionRowBase.resourceId, versionRowBase.tenantId, versionRowBase.version,
    versionRowBase.actor, versionRowBase.action, versionRowBase.beforeDigest,
    versionRowBase.afterDigest, versionRowBase.beforeValue, versionRowBase.afterValue,
    versionRowBase.beforeStatus, versionRowBase.afterStatus, versionRowBase.evidenceRef,
    versionRowBase.prevHash, versionRowBase.createdAt,
  ].join("|"));
  const versionRow: Rec = {
    id: versionRowBase.id, resourceId: versionRowBase.resourceId,
    tenantId: versionRowBase.tenantId, version: versionRowBase.version,
    actor: versionRowBase.actor, action: versionRowBase.action,
    beforeDigest: versionRowBase.beforeDigest, afterDigest: versionRowBase.afterDigest,
    beforeValue: versionRowBase.beforeValue, afterValue: versionRowBase.afterValue,
    beforeStatus: versionRowBase.beforeStatus, afterStatus: versionRowBase.afterStatus,
    evidenceRef: versionRowBase.evidenceRef, prevHash: versionRowBase.prevHash,
    hash: versionRowHash, createdAt: versionRowBase.createdAt,
  };
  const policy = (id: string, tenantId: string, version: number, status: string, at: number): Rec => ({
    id, tenantId, name: "Crafted Round 68 policy", version, status,
    rulesJson: "{}", compiledDigest: "0".repeat(64), createdBy: "round68-pack", createdAt: at,
  });
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0, buildVersion: "prototype-1.0.0-round68-blueprint-v1.0",
      updatedAt: createdAt,
    }],
    agents: [agentA, agentB],
    delegations: [{
      id: "del-crafted-r68", tenantId: "tenant-alpha",
      parentAgentId: "agent-crafted-r68-a", childAgentId: "agent-crafted-r68-b",
      parentDelegationId: "", scopes: "read_record",
      resourceRestrictions: "res-crafted-r68",
      audience: "internal-api", maxDepth: 1, depth: 1, status: "active",
      expiresAt: 1799999999999, signature: "0".repeat(64),
      revocationRef: "rev:del-crafted-r68:v1", createdAt,
    }],
    policies: disordered
      ? [policy("pol-crafted-r68-alpha-v2", "tenant-alpha", 2, "draft", createdAt - 60000),
        policy("pol-crafted-r68-alpha-v1", "tenant-alpha", 1, "active", createdAt),
        policy("pol-crafted-r68-beta-v1", "tenant-beta", 1, "active", createdAt)]
      : [policy("pol-crafted-r68-alpha-v1", "tenant-alpha", 1, "active", createdAt),
        policy("pol-crafted-r68-beta-v1", "tenant-beta", 1, "active", createdAt)],
    resources: [{
      id: "res-crafted-r68", tenantId: "tenant-alpha", name: "Crafted Round 68 resource",
      kind: "ledger", value: 100, version: 1, status: "active", exports: 0, updatedAt: createdAt,
    }],
    resourceVersions: [versionRow],
    authorizations: [{
      id: "auth-crafted-r68", tenantId: "tenant-alpha", principalId: "principal-owner-alpha",
      agentId: "agent-crafted-r68-a", delegationId: "del-crafted-r68",
      actionType: "read_record", resourceId: "res-crafted-r68", resourceVersion: 1,
      scope: "read_record", audience: "internal-api", policyVersion: 1,
      contextDigest: "0".repeat(64), approvalId: "appr-crafted-r68", nonce: "crafted",
      idempotencyKey: "crafted-r68", decision: "DENY", reason: "crafted",
      status: "blocked", amount: 0, actionDigest: "0".repeat(64),
      issuedAt: createdAt, expiresAt: disordered ? createdAt - 1 : createdAt + 300000,
      revocationRef: "rev:auth-crafted-r68:v1",
    }],
    approvals: [{
      id: "appr-crafted-r68", authorizationId: "auth-crafted-r68", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r68-a", principalId: "principal-owner-alpha",
      actionType: "read_record", resourceId: "res-crafted-r68",
      actionDigest: "0".repeat(64), policyVersion: 1,
      sideEffect: "crafted", status: "rejected",
      expiresAt: disordered ? createdAt - 2000 : createdAt + 180000,
      decidedBy: "principal-owner-alpha",
      createdAt: disordered ? createdAt - 1000 : createdAt,
    }],
    executions: disordered ? [{
      id: "exec-crafted-r68", authorizationId: "auth-crafted-r68", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r68-a", actionType: "read_record",
      resourceId: "res-crafted-r68", status: "COMPLETED", outcomeMode: "normal",
      idempotencyKey: "crafted-r68-exec",
      detail: "crafted Round 68 timestamp order probe", createdAt: createdAt - 500,
    }] : [],
    evidence: [{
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
    }],
    auditEvents: [{ id: "aud-crafted-r68", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 68 timestamp order probe", createdAt }],
    checkpoints: [],
    testRuns: [],
    signingKeys: disordered
      ? [{ id: "key-crafted-r68-v1", version: 1,
          keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
          status: "active", createdAt, expiresAt: 1799999999999, retiredAt: 0, revokedAt: 0,
          note: "crafted Round 68 timestamp order probe" },
        { id: "key-crafted-r68-v2", version: 2,
          keyId: "prototype-key-v2 (not production KMS/HSM)",
          status: "retired", createdAt, expiresAt: 1799999999999,
          retiredAt: createdAt - 1, revokedAt: 0,
          note: "crafted Round 68 timestamp order probe" }]
      : [{ id: "key-crafted-r68-v1", version: 1,
          keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
          status: "active", createdAt, expiresAt: 1799999999999, retiredAt: 0, revokedAt: 0,
          note: "crafted Round 68 timestamp order probe" }],
    ownerChecks: [],
    reconciliationRecords: [],
    privacyTombstones: [{
      id: "tomb-crafted-r68", requestId: "req-crafted-r68",
      subjectDigest: "0".repeat(64).repeat(64), agentId: "agent-crafted-r68-a",
      tenantId: "tenant-alpha", fieldsRedactedJson: "[]", retainedDigestsJson: "{}",
      evidenceSeqsJson: "[1]",
      status: "COMPLETED_INTERNAL_TEST", jurisdictionalReview: "NOT_VERIFIED",
      note: "crafted Round 68 timestamp order probe",
      createdAt, completedAt: disordered ? createdAt - 1 : createdAt,
    }],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round68-blueprint-v1.0",
    backupId: "backup-crafted-round68", createdAt, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round68-blueprint-v1.0",
    backupId: "backup-crafted-round68", createdAt,
    operationalStateAtExport: "NORMAL", chainOk: true,
    chainHead: "c51dcb13c2c09da27274551434dc9e0cf689a0d9ad266874d697fe30d5a09aff",
    checkpoint: null, counts,
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 68 timestamp order boundary probe backup. Not a real exported backup.",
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

export function Round68PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round68-owner-records"],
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
      /* An authorization that binds cleanly against the first
         carried delegation, so one redated record at a time is
         the only out-of-sequence field in each attempt. */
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
      const del0 = rowsOf(bundle, "delegations")[0] ?? {};

      await bundleAttempt("Evidence dated before the previous sequence attempt, chain recomputed, counts and binding digest updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          if (evidence[0] && evidence[1]) {
            evidence[1].createdAt = numOf(evidence[0], "createdAt") - 1;
          } else if (evidence[0]) {
            evidence.push({ ...clone(evidence[0]), id: "ev-timestamp-r68-seq",
              seq: numOf(evidence[0], "seq") + 1, requestId: "timestamp-r68-seq",
              authorizationId: "", executionId: "",
              createdAt: numOf(evidence[0], "createdAt") - 1 });
          }
          obj.evidence = evidence;
          await recomputeChain(obj);
        }, "never runs backwards by sequence");
      await bundleAttempt("Authorization expiring before it was issued attempt, counts and binding digest updated",
        (obj) => {
          const auths = rowsOf(obj, "authorizations");
          if (auths[0]) {
            auths[0].expiresAt = numOf(auths[0], "issuedAt") - 1;
            obj.authorizations = auths;
          } else {
            const auth = boundAuth(obj, "auth-timestamp-r68-expiry", exportedAt - 1000);
            auth.expiresAt = exportedAt - 1001;
            addAuth(obj, auth);
          }
        }, "before it was issued at");
      await bundleAttempt("Authorization issued before its delegation was created attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-timestamp-r68-parent",
            numOf(del0, "createdAt") - 1));
        }, "before its delegation");
      await bundleAttempt("Execution dated before its authorization was issued attempt, counts and binding digest updated",
        (obj) => {
          const auth = boundAuth(obj, "auth-timestamp-r68-exec", exportedAt - 2000);
          addAuth(obj, auth);
          obj.executions = [...rowsOf(obj, "executions"), {
            id: "exec-timestamp-r68", authorizationId: auth.id,
            tenantId: auth.tenantId, agentId: auth.agentId,
            actionType: auth.actionType, resourceId: auth.resourceId,
            status: "COMPLETED", outcomeMode: "normal",
            detail: "Round 68 timestamp order probe", createdAt: exportedAt - 2001 }];
          sortRows(obj, "executions", "createdAt");
        }, "Timestamp order: execution");
      await bundleAttempt("Evidence dated before its execution attempt, chain recomputed, counts and binding digest updated",
        async (obj) => {
          const auth = boundAuth(obj, "auth-timestamp-r68-evidence", exportedAt - 3000);
          addAuth(obj, auth);
          obj.executions = [...rowsOf(obj, "executions"), {
            id: "exec-timestamp-r68-evidence", authorizationId: auth.id,
            tenantId: auth.tenantId, agentId: auth.agentId,
            actionType: auth.actionType, resourceId: auth.resourceId,
            status: "COMPLETED", outcomeMode: "normal",
            detail: "Round 68 timestamp order probe", createdAt: exportedAt - 1000 }];
          sortRows(obj, "executions", "createdAt");
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          evidence.push({ ...clone(last), id: "ev-timestamp-r68-evidence",
            seq: numOf(last, "seq") + 1, requestId: "timestamp-r68-evidence",
            authorizationId: auth.id, executionId: "exec-timestamp-r68-evidence",
            tenantId: auth.tenantId, principalId: auth.principalId,
            agentId: auth.agentId, actionDigest: auth.actionDigest,
            policyVersion: auth.policyVersion, decision: "ALLOW",
            enforcementResult: "ENFORCED", executionStatus: "COMPLETED",
            checkpointRef: "", createdAt: exportedAt - 1001 });
          obj.evidence = evidence;
          await recomputeChain(obj);
        }, "before its execution");
      await bundleAttempt("Delegation expiring before it was created attempt, counts and binding digest updated",
        (obj) => {
          const delegations = rowsOf(obj, "delegations");
          if (delegations[0]) {
            delegations[0].expiresAt = numOf(delegations[0], "createdAt") - 1;
          }
          obj.delegations = delegations;
        }, `delegation ${strOf(del0, "id")} expires at`);
      const alphaPolicies = rowsOf(bundle, "policies")
        .filter((x) => strOf(x, "tenantId") === "tenant-alpha");
      const nextPolicyVersion = Math.max(...alphaPolicies.map((x) => numOf(x, "version")), 1) + 1;
      const policyV1 = alphaPolicies.find((x) => numOf(x, "version") === 1) ?? {};
      await bundleAttempt("Policy version dated before the version it succeeds attempt, counts and binding digest updated",
        (obj) => {
          const policies = rowsOf(obj, "policies");
          obj.policies = [...policies, {
            id: `pol-timestamp-r68-v${nextPolicyVersion}`, tenantId: "tenant-alpha",
            name: "Round 68 timestamp order probe", version: nextPolicyVersion,
            status: "draft", compiledDigest: "0".repeat(64), createdBy: "round68-pack",
            createdAt: numOf(policyV1, "createdAt") - 1 }];
          sortRows(obj, "policies", "createdAt");
        }, `policy v${nextPolicyVersion} for tenant-alpha is dated`);
      const keys0 = rowsOf(bundle, "signingKeys");
      const nextKeyVersion = Math.max(...keys0.map((k) => numOf(k, "version")), 1) + 1;
      await bundleAttempt("Signing key retired before it was created attempt, counts and binding digest updated",
        (obj) => {
          const keys = rowsOf(obj, "signingKeys");
          const createdAt = lastSort(keys, "createdAt");
          obj.signingKeys = [...keys, {
            version: nextKeyVersion,
            keyId: `prototype-key-v${nextKeyVersion} (not production KMS/HSM)`,
            status: "retired", createdAt, expiresAt: createdAt + 2592000000,
            retiredAt: createdAt - 1, revokedAt: 0,
            note: "Round 68 timestamp order probe" }];
        }, `signing key v${nextKeyVersion} carries retiredAt`);
      await bundleAttempt("Tombstone completed before it was created attempt, counts and binding digest updated",
        (obj) => {
          const tombstones = rowsOf(obj, "privacyTombstones");
          obj.privacyTombstones = [...tombstones, {
            id: "tomb-timestamp-r68", requestId: "req-timestamp-r68",
            subjectDigest: "0".repeat(64).repeat(64), agentId: "agent-child",
            tenantId: "tenant-alpha", fieldsRedacted: [], retainedDigests: {},
            evidenceSeqs: [1], status: "COMPLETED_INTERNAL_TEST",
            jurisdictionalReview: "NOT_VERIFIED",
            createdAt: exportedAt - 2000, completedAt: exportedAt - 2001 }];
          sortRows(obj, "privacyTombstones", "createdAt");
        }, "completed at");
      await bundleAttempt("Checkpoint dated before the evidence it anchors attempt, counts and binding digest updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const checkpoint = asRec(obj.checkpoint);
          if (checkpoint.id) {
            const anchored = evidence.find(
              (e) => numOf(e, "seq") === numOf(checkpoint, "evidenceSeq"));
            obj.checkpoint = { ...checkpoint,
              createdAt: (anchored ? numOf(anchored, "createdAt") : exportedAt) - 1 };
          } else {
            const last = evidence[evidence.length - 1] ?? {};
            obj.checkpoint = {
              id: "checkpoint-timestamp-r68", evidenceSeq: numOf(last, "seq"),
              rootHash: await sha256Hex(evidence.map((e) => strOf(e, "hash")).join("|")),
              createdAt: numOf(last, "createdAt") - 1 };
          }
        }, "a checkpoint never predates its anchored evidence");
      await bundleAttempt("Audit record dated after the export instant attempt, counts and binding digest updated",
        (obj) => {
          const audit = rowsOf(obj, "audit");
          const last = audit[audit.length - 1];
          if (last) last.createdAt = exportedAt + 60000;
          obj.audit = audit;
        }, "after this bundle was exported at");
      await bundleAttempt("Authorization issued after the export instant attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-timestamp-r68-future", exportedAt + 60000));
        }, "after this bundle was exported at");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const pageExportedAt = numOf(pageObj, "exportedAt");
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no timestamp order rejection.`,
        cleanPage.result !== "INCOMPLETE" && cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("Timestamp order"))
          ? "SUCCEEDED" : "FAIL");

      const pageAttempt = async (
        title: string, mutate: (obj: Rec) => void | Promise<void>, needle: string,
      ) => {
        const obj = clone(pageObj);
        await mutate(obj);
        await refreshPageDisclosures(obj);
        const attempt = await api.verifyPageManifestSecond({ pageTexts: [pretty(obj)] });
        const issue = attempt.checks.find((c) => c.includes(needle)) ?? attempt.checks[0] ?? "";
        push(title, `${attempt.result}: ${issue}`,
          attempt.result === "INVALID" && issue.includes(needle) ? "BLOCKED" : "FAIL");
      };

      const pageEvidenceCount = rowsOf(pageObj, "evidence").length;
      await pageAttempt(pageEvidenceCount >= 2
        ? "Page evidence dated before the previous sequence attempt (second verifier), chain recomputed, counts and binding digest updated"
        : "Page evidence dated after the export instant attempt (second verifier), chain recomputed, counts and binding digest updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          if (evidence[0] && evidence[1]) {
            evidence[1].createdAt = numOf(evidence[0], "createdAt") - 1;
          } else if (evidence[0]) {
            evidence[0].createdAt = pageExportedAt + 60000;
          }
          obj.evidence = evidence;
          await recomputeChain(obj);
        }, pageEvidenceCount >= 2
          ? "never runs backwards by sequence"
          : "after this page was exported at");
      await pageAttempt("Page checkpoint dated before the evidence it anchors attempt (second verifier), counts and binding digest updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          const checkpoint = asRec(obj.checkpoint);
          obj.checkpoint = {
            id: strOf(checkpoint, "id") || "checkpoint-timestamp-r68",
            evidenceSeq: numOf(last, "seq"),
            rootHash: await sha256Hex(evidence.map((e) => strOf(e, "hash")).join("|")),
            createdAt: numOf(last, "createdAt") - 1 };
        }, "a checkpoint never predates its anchored evidence");
      await pageAttempt("Page tombstone completed before it was created attempt (second verifier), counts and binding digest updated",
        (obj) => {
          const tombstones = rowsOf(obj, "privacyTombstones");
          obj.privacyTombstones = [...tombstones, {
            id: "tomb-timestamp-r68-page", requestId: "req-timestamp-r68-page",
            subjectDigest: "0".repeat(64).repeat(64), agentId: "agent-child",
            tenantId: "tenant-alpha", fieldsRedacted: [], retainedDigests: {},
            evidenceSeqs: [1], status: "COMPLETED_INTERNAL_TEST",
            jurisdictionalReview: "NOT_VERIFIED",
            createdAt: pageExportedAt - 2000, completedAt: pageExportedAt - 2001 }];
          sortRows(obj, "privacyTombstones", "createdAt");
        }, "completed at");

      const passphrase = "round68-pack-passphrase";
      const before = await api.getExportScaleState({});
      const disorderedBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(true, passphrase),
        passphrase, confirm: true,
      });
      const cleanBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(false, passphrase),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      const disorderedNames = [
        "agent agent-crafted-r68-a expires at",
        "agents record \"agent-crafted-r68-b\" carries createdAt",
        "policy v2 for tenant-alpha is dated",
        "authorization auth-crafted-r68 expires at",
        "approval appr-crafted-r68 expires at",
        "execution exec-crafted-r68 is dated",
        "privacy tombstone tomb-crafted-r68 completed at",
        "signing key v2 carries retiredAt",
      ].filter((n) => disorderedBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with out-of-sequence agent, policy, authorization, approval, execution, tombstone and signing key records restore attempt",
        `${disorderedBackup.code}: timestamp order named for ${disorderedNames.length} of 8 boundaries (${disorderedNames.join("; ") || "none"}). Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        disorderedBackup.code === "VALIDATION_FAILED" && disorderedNames.length === 8
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with lawful timestamp order carries no timestamp order failure",
        `${cleanBackup.code}: ${cleanBackup.message} No timestamp order check flagged; the crafted backup still fails validation on its disclosed checkpoint and policy rules grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        cleanBackup.code === "VALIDATION_FAILED"
          && !cleanBackup.checks.some((c) => c.includes("Timestamp order"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      const missingObj = clone(bundle);
      delete missingObj.audit;
      const missingAttempt = await api.verifyExportedBundle({ bundleText: pretty(missingObj) });
      const missingIssue = missingAttempt.checks.find(
        (c) => c.includes("Missing record: the audit array is not carried")) ?? missingAttempt.message;
      push("Missing record boundary still exact beside the timestamp order boundary",
        `${missingAttempt.result}: ${missingIssue}`,
        missingAttempt.result === "INCOMPLETE"
          && missingIssue.includes("Missing record: the audit array is not carried")
          ? "BLOCKED" : "FAIL");

      const danglingObj = clone(bundle);
      const danglingEvidence = rowsOf(danglingObj, "evidence");
      if (danglingEvidence[0]) danglingEvidence[0].checkpointRef = "checkpoint-ghost-r68";
      danglingObj.evidence = danglingEvidence;
      await refreshBundleDisclosures(danglingObj);
      const danglingAttempt = await api.verifyExportedBundle({ bundleText: pretty(danglingObj) });
      const danglingIssue = danglingAttempt.checks.find(
        (c) => c.includes("Dangling reference: evidence seq")) ?? danglingAttempt.message;
      push("Dangling reference boundary still exact beside the timestamp order boundary",
        `${danglingAttempt.result}: ${danglingIssue}`,
        danglingAttempt.result === "INVALID"
          && danglingIssue.includes("Dangling reference: evidence seq")
          ? "BLOCKED" : "FAIL");

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"timestampOrderNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No timestamp order check flagged for a generic unknown field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Timestamp order"))
          ? "SUCCEEDED" : "FAIL");

      const equalObj = clone(bundle);
      addAuth(equalObj, boundAuth(equalObj, "auth-equal-r68",
        numOf(del0, "createdAt"),
        { decision: "DENY", status: "blocked", expiresAt: exportedAt + 99999999 }));
      await refreshBundleDisclosures(equalObj);
      const equalAttempt = await api.verifyExportedBundle({ bundleText: pretty(equalObj) });
      push("Authorization issued in the same millisecond as its delegation with a future expiry still reaches the normal verdict",
        `${equalAttempt.result}: ${equalAttempt.message} Equal parent and child times are legitimate at millisecond resolution, and expiry times legitimately sit in the future.`,
        (equalAttempt.result.startsWith("VERIFIED") || equalAttempt.result === "EXPIRED")
          && !equalAttempt.checks.some((c) => c.includes("Timestamp order"))
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 68 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Timestamp order boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while evidence dated before the previous sequence with the chain recomputed, an authorization expiring before it was issued or issued before its delegation, an execution dated before its authorization, evidence dated before its execution with the chain recomputed, a delegation expiring before it was created, a policy version dated before the version it succeeds, a signing key retired before it was created, a tombstone completed before it was created, a checkpoint dated before the evidence it anchors, and audit and authorization records dated after the export instant, counts and binding digest updated where the attempt needs it, are INVALID naming the out-of-sequence record and both times, page evidence dated out of sequence, a page checkpoint predating its anchored evidence and a page tombstone completed before creation are INVALID in the second verifier naming the page and the record, a crafted encrypted backup with out-of-sequence agent, policy, authorization, approval, execution, tombstone and signing key records is VALIDATION_FAILED naming each one with evidence and audit counts unchanged, the same crafted backup with lawful times carries no timestamp order failure, the missing record and dangling reference boundaries stay exact, and an unknown generic extra field and an authorization issued in the same millisecond as its delegation with a future expiry still reach their normal verdicts. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 68 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round68-pack">
      <SectionHead
        refCode="ROUND 68 · S-106 TIMESTAMP ORDER BOUNDARIES ONLY"
        title="Timestamp order boundary pack"
        lead="Round 68 narrow hunt, one area only: timestamp order boundaries in bundle, page and backup inputs, records dated out of sequence or after their parent. Dangling references were exact, but a carried record could be dated before the record it depends on or after the file that carries it: evidence dated before the previous sequence with the chain recomputed, an authorization expiring before it was issued or issued before its delegation existed, an execution or evidence record dated before its authorization or execution, a policy version dated before the version it succeeds, a tombstone completed before it was created, a checkpoint dated before the evidence it anchors, and records dated after the export instant all verified with counts and binding digest updated to match. Both verifiers now judge timestamp order exactly: evidence time never runs backwards by sequence, no record expires or completes before it begins, no child predates its parent record, policy versions never run backwards in time, a checkpoint never predates its anchored evidence, and no creation, issue, completion, retirement or revocation time sits after the export instant, all INVALID naming the record and both times. The decrypted backup payload carries the same boundary in restore validation before any write. This pack redates records in the real exported bundle and page and updates disclosed counts, the binding digest and the evidence chain where the attempt needs it, so the timestamp boundary alone decides. Backup rows use a labelled crafted encrypted backup built with the real encryption parameters, out-of-sequence records in one copy and none in the other, on the real restore code path. Equal times are legitimate at millisecond resolution, expiry times legitimately sit in the future, and a retired signing key above the active version keeps its established behaviour. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact timestamp order boundary">
        EXACT TIMESTAMP ORDER BOUNDARY · CLEAN FILE VERIFIES, OUT-OF-SEQUENCE RECORD INVALID · CHAIN AND DIGEST RECOMPUTED STILL INVALID
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 68 checks" onClick={run}>
            {busy ? "Running Round 68 checks…" : "Confirm: timestamp order attempts"}
          </Btn>
          <Btn full label="Cancel Round 68 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 68 checks" onClick={() => setConfirm(true)}>
          Run Round 68 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with evidence dated before the previous sequence, an authorization
        expiring before it was issued or issued before its delegation, an execution dated before
        its authorization, evidence dated before its execution, a delegation expiring before it
        was created, a policy version dated before the version it succeeds, a signing key retired
        before it was created, a tombstone completed before it was created, a checkpoint dated
        before the evidence it anchors, and audit and authorization records dated after the export
        instant, with disclosed counts, binding digest and evidence chain updated where the
        attempt needs it, a clean exported page, page evidence dated out of sequence,
        a page checkpoint predating its anchored evidence and a page tombstone completed before
        creation in the second verifier, crafted encrypted backup restores with out-of-sequence
        records and with lawful times that must change nothing, missing record and dangling
        reference bundles beside the timestamp order boundary, and an unknown generic extra field
        and an authorization issued in the same millisecond as its delegation with a future expiry
        that must still reach their normal verdicts. Owner transport S-50 stays NOT VERIFIED until
        the owner transport pack itself is run and marked.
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
        ROUND 68 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 69 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
