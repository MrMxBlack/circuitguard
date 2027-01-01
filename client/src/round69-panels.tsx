import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 69 narrow hunt pack (S-107). One area only: status
   consistency boundaries in bundle, page and backup inputs,
   records whose status contradicts their linked records.
   Timestamp order was exact (Round 68), but a carried record
   could claim a status no sequence of product transitions can
   produce beside its linked records: measured live in the
   sandbox before the fix, a DENY authorization carried active or
   consumed, an ALLOW waiting for approval, a REQUIRE_APPROVAL
   consumed with no approval record, a COMPLETED execution under
   an active or blocked authorization, two committed executions
   under one single-use authorization, a consumed authorization
   with no committed execution, two active policy versions for
   one tenant, an active signing key with a retirement recorded,
   a retired or revoked key with no instant recorded, a COMPLETED
   execution with a partial outcome mode, evidence denying a
   completed execution with the chain recomputed, and unknown
   status values all verified with counts and binding digest
   updated to match and no status check flagged. Restore
   validation likewise never judged an approval whose status
   contradicts its authorization or an expired record whose
   expiry still sits in the future. Both verifiers now judge
   status consistency exactly, all INVALID naming both records,
   and the decrypted backup payload carries the same boundary in
   restore validation before any write. This pack restates
   records in the real exported bundle and page and updates
   disclosed counts, the binding digest and the evidence chain
   where the attempt needs it, so the status boundary alone
   decides the verdict. Backup rows use a labelled crafted
   encrypted backup, built in the browser with the real
   AES-256-GCM and PBKDF2 parameters, whose tables carry
   contradictory statuses in one copy and none in the other, so
   the real restore validation path judges both and changes
   nothing. A snapshot status that merely aged beside its parent
   stays legitimate history: an active authorization under a
   delegation revoked after issue and a REQUIRE_APPROVAL blocked
   with no approval record keep their normal verdicts. Release
   state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Authorization decision and status", "A DENY authorization carried active or consumed, an ALLOW waiting for approval with an approval record, and a REQUIRE_APPROVAL consumed with no approval record all verified with counts and binding digest updated to match, measured live in the sandbox before the fix.", "Each of those attempts on the real bundle is INVALID naming the authorization, its decision and its status. A REQUIRE_APPROVAL blocked with no approval record, the approval service down shape, still reaches the normal verdict."],
  ["Execution and authorization status", "A COMPLETED execution under an active or blocked authorization, two committed executions under one single-use authorization, and a consumed authorization with no committed execution all verified beside their linked records.", "Each attempt is INVALID naming the execution and the authorization status, the two committed executions, or the consumed authorization with no committed execution. A COMPLETED execution with a partial outcome mode is likewise INVALID."],
  ["Policy and signing key status", "Two active policy versions for one tenant verified in a bundle and in a page, although restore validation already refused them, and an active signing key with a retirement recorded and a retired key with retiredAt 0 verified in both verifiers.", "Two active policies are INVALID in the bundle and in the second verifier naming the page, and the signing key attempts are INVALID naming the key, its status and its recorded instants."],
  ["Evidence decision and execution status", "Evidence denying a completed execution, chain and checkpoint root recomputed so only the status boundary could decide, verified in a bundle, and page evidence restated the same way verified in the second verifier.", "Both attempts are INVALID naming the evidence sequence, its decision and its execution status, the page attempt naming the page."],
  ["Unknown status values", "Unknown status values on authorization, delegation, policy, execution and tombstone records verified in a bundle, although restore validation already refused most of them in a backup.", "An authorization and a delegation carrying an unknown status are each INVALID naming the record, the value and the exact exporter vocabulary."],
  ["Backup status consistency", "Restore validation never judged an approval whose status contradicts its authorization, an expired agent or delegation whose expiry still sits after the backup, a committed execution under an unconsumed authorization, or an unknown tombstone status, so a payload re-encrypted with contradictory statuses and manifest counts updated passed this boundary.", "A labelled crafted encrypted backup with an expired agent and delegation carrying future expiries, a DENY authorization carried active beside a rejected approval, two committed executions under it, one with a partial outcome mode, a retired signing key with retiredAt 0 and an unknown tombstone status is VALIDATION_FAILED naming each one with evidence and audit counts unchanged, and the same crafted backup with lawful statuses carries no status consistency failure. The crafted backup is labelled crafted; a real backup restore at current size through the pack button stays NOT VERIFIED."],
  ["Neighbouring boundaries stay exact", "Dangling references and timestamp order were each exact, but nothing proved they stayed exact beside a status consistency boundary.", "Evidence naming a ghost checkpoint is still INVALID naming the dangling reference, an audit record dated after the export instant is still INVALID naming the timestamp order, and an unknown generic extra field still reaches the normal verdict."],
  ["Legitimate aged snapshots", "An active authorization under a delegation revoked after issue is a real snapshot the product produces, and nothing proved a status boundary would not condemn legitimate history.", "That attempt still reaches the normal verdict with no status consistency check flagged, because execution revalidation, not the export snapshot, is what refuses it. The same holds for an authorization under a superseded policy and a blocked authorization carrying the denied binding."],
  ["Registry completeness", "106 shortcomings, 98 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-107 did not exist and the register count line and filter row ended at Round 68.", "107 shortcomings, 99 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-107 with measured before and after proof, and Round 69 present in the register count line and filter row."],
  ["Design depth and owner records", "Nothing on the Tests view showed the exact status consistency boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "Design depth pass fifty: the exact status consistency boundary sits in a lit strip above the run button and blocked contradictory-status rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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
   as the exporter defines it, so a file with a record restated with a
   contradictory status can carry counts and a binding digest that match
   its contents. The status consistency boundary alone then decides. */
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
   exporter defines it, so one evidence record can be restated
   with a contradictory decision while hash, signature, chain head, page head and
   checkpoint root all stay exact. The status consistency boundary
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
   contradictory statuses, which is the boundary under test; the
   real restore code path judges both and changes nothing. */
const stableStringify = (v: unknown): string => {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const rec = v as Rec;
  return `{${Object.keys(rec).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(rec[k])}`).join(",")}}`;
};
const craftedAgent = (id: string, tenantId: string, createdAt: number, status: string): Rec => ({
  id, tenantId, name: `Crafted Round 69 agent ${id}`,
  issuerId: "issuer-internal-test", ownerId: "principal-owner-alpha",
  publicKeyRef: `pubkey-ref:${id}`, agentType: "parent",
  capabilities: "read_record", environment: "internal-test", status,
  version: 1, revocationRef: `rev:${id}:v1`, expiresAt: 1799999999999, createdAt,
});
async function craftedBackupText(contradictory: boolean, passphrase: string): Promise<string> {
  const createdAt = 1798436329778;
  const resourceDigest = await sha256Hex("res-crafted-r69|v1|100|active|exports0");
  const versionRowBase: Rec = {
    id: "rv-crafted-r69", resourceId: "res-crafted-r69", tenantId: "tenant-alpha",
    version: 1, actor: "crafted Round 69 status consistency probe", action: "created",
    beforeDigest: "none-created", afterDigest: resourceDigest,
    beforeValue: 0, afterValue: 100, beforeStatus: "none", afterStatus: "active",
    evidenceRef: "crafted-r69", prevHash: "GENESIS", createdAt,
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
  const policy = (id: string, tenantId: string): Rec => ({
    id, tenantId, name: "Crafted Round 69 policy", version: 1, status: "active",
    rulesJson: "{}", compiledDigest: "0".repeat(64), createdBy: "round69-pack", createdAt,
  });
  const craftedExec = (id: string, outcomeMode: string): Rec => ({
    id, authorizationId: "auth-crafted-r69", tenantId: "tenant-alpha",
    agentId: "agent-crafted-r69-b", actionType: "read_record",
    resourceId: "res-crafted-r69", status: "COMPLETED", outcomeMode,
    idempotencyKey: `crafted-r69-${id}`,
    detail: "crafted Round 69 status consistency probe", createdAt,
  });
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0, buildVersion: "prototype-1.0.0-round69-blueprint-v1.0",
      updatedAt: createdAt,
    }],
    agents: [
      craftedAgent("agent-crafted-r69-a", "tenant-alpha", createdAt,
        contradictory ? "expired" : "active"),
      craftedAgent("agent-crafted-r69-b", "tenant-alpha", createdAt, "active"),
    ],
    delegations: [{
      id: "del-crafted-r69", tenantId: "tenant-alpha",
      parentAgentId: "agent-crafted-r69-a", childAgentId: "agent-crafted-r69-b",
      parentDelegationId: "", scopes: "read_record",
      resourceRestrictions: "res-crafted-r69",
      audience: "internal-api", maxDepth: 1, depth: 1,
      status: contradictory ? "expired" : "active",
      expiresAt: 1799999999999, signature: "0".repeat(64),
      revocationRef: "rev:del-crafted-r69:v1", createdAt,
    }],
    policies: [
      policy("pol-crafted-r69-alpha-v1", "tenant-alpha"),
      policy("pol-crafted-r69-beta-v1", "tenant-beta"),
    ],
    resources: [{
      id: "res-crafted-r69", tenantId: "tenant-alpha", name: "Crafted Round 69 resource",
      kind: "ledger", value: 100, version: 1, status: "active", exports: 0, updatedAt: createdAt,
    }],
    resourceVersions: [versionRow],
    authorizations: [{
      id: "auth-crafted-r69", tenantId: "tenant-alpha", principalId: "principal-owner-alpha",
      agentId: "agent-crafted-r69-b", delegationId: "del-crafted-r69",
      actionType: "read_record", resourceId: "res-crafted-r69", resourceVersion: 1,
      scope: "read_record", audience: "internal-api", policyVersion: 1,
      contextDigest: "0".repeat(64), approvalId: "appr-crafted-r69", nonce: "crafted",
      idempotencyKey: "crafted-r69", decision: "DENY", reason: "crafted",
      status: contradictory ? "active" : "blocked", amount: 0,
      actionDigest: "0".repeat(64),
      issuedAt: createdAt, expiresAt: createdAt + 300000,
      revocationRef: "rev:auth-crafted-r69:v1",
    }],
    approvals: [{
      id: "appr-crafted-r69", authorizationId: "auth-crafted-r69", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r69-b", principalId: "principal-owner-alpha",
      actionType: "read_record", resourceId: "res-crafted-r69",
      actionDigest: "0".repeat(64), policyVersion: 1,
      sideEffect: "crafted", status: "rejected",
      expiresAt: createdAt + 180000,
      decidedBy: "principal-owner-alpha",
      createdAt,
    }],
    executions: contradictory
      ? [craftedExec("exec-crafted-r69-a", "normal"), craftedExec("exec-crafted-r69-b", "partial")]
      : [],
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
    auditEvents: [{ id: "aud-crafted-r69", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 69 status consistency probe", createdAt }],
    checkpoints: [],
    testRuns: [],
    signingKeys: contradictory
      ? [{ id: "key-crafted-r69-v1", version: 1,
          keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
          status: "active", createdAt, expiresAt: 1799999999999, retiredAt: 0, revokedAt: 0,
          note: "crafted Round 69 status consistency probe" },
        { id: "key-crafted-r69-v2", version: 2,
          keyId: "prototype-key-v2 (not production KMS/HSM)",
          status: "retired", createdAt, expiresAt: 1799999999999,
          retiredAt: 0, revokedAt: 0,
          note: "crafted Round 69 status consistency probe" }]
      : [{ id: "key-crafted-r69-v1", version: 1,
          keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
          status: "active", createdAt, expiresAt: 1799999999999, retiredAt: 0, revokedAt: 0,
          note: "crafted Round 69 status consistency probe" }],
    ownerChecks: [],
    reconciliationRecords: [],
    privacyTombstones: [{
      id: "tomb-crafted-r69", requestId: "req-crafted-r69",
      subjectDigest: "0".repeat(64).repeat(64), agentId: "agent-crafted-r69-a",
      tenantId: "tenant-alpha", fieldsRedactedJson: "[]", retainedDigestsJson: "{}",
      evidenceSeqsJson: "[1]",
      status: contradictory ? "BANANA" : "COMPLETED_INTERNAL_TEST",
      jurisdictionalReview: "NOT_VERIFIED",
      note: "crafted Round 69 status consistency probe",
      createdAt, completedAt: createdAt,
    }],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round69-blueprint-v1.0",
    backupId: "backup-crafted-round69", createdAt, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round69-blueprint-v1.0",
    backupId: "backup-crafted-round69", createdAt,
    operationalStateAtExport: "NORMAL", chainOk: true,
    chainHead: "c51dcb13c2c09da27274551434dc9e0cf689a0d9ad266874d697fe30d5a09aff",
    checkpoint: null, counts,
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 69 status consistency boundary probe backup. Not a real exported backup.",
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

export function Round69PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round69-owner-records"],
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
         carried delegation, so one restated status at a time is
         the only contradictory field in each attempt. */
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
      const addExec = (obj: Rec, auth: Rec, id: string, status: string, over: Rec = {}) => {
        obj.executions = [...rowsOf(obj, "executions"), {
          id, authorizationId: auth.id,
          tenantId: auth.tenantId, agentId: auth.agentId,
          actionType: auth.actionType, resourceId: auth.resourceId,
          status, outcomeMode: "normal",
          detail: "Round 69 status consistency probe",
          createdAt: exportedAt - 2000, ...over }];
        sortRows(obj, "executions", "createdAt");
      };

      await bundleAttempt("DENY authorization carried active attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-status-r69-deny", exportedAt - 3000,
            { decision: "DENY", status: "active" }));
        }, "authorization auth-status-r69-deny carries decision DENY with status active");
      await bundleAttempt("ALLOW authorization waiting for approval attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-status-r69-allow", exportedAt - 3000,
            { decision: "ALLOW", status: "approval_pending", approvalId: "appr-status-r69" }));
        }, "authorization auth-status-r69-allow carries decision ALLOW with status approval_pending");
      await bundleAttempt("REQUIRE_APPROVAL authorization consumed with no approval record attempt, counts and binding digest updated",
        (obj) => {
          const auth = boundAuth(obj, "auth-status-r69-require", exportedAt - 3000,
            { decision: "REQUIRE_APPROVAL", status: "consumed" });
          addAuth(obj, auth);
          addExec(obj, auth, "exec-status-r69-require", "COMPLETED");
        }, "authorization auth-status-r69-require carries decision REQUIRE_APPROVAL with status consumed and no approval record");
      await bundleAttempt("COMPLETED execution under an active authorization attempt, counts and binding digest updated",
        (obj) => {
          const auth = boundAuth(obj, "auth-status-r69-active", exportedAt - 3000);
          addAuth(obj, auth);
          addExec(obj, auth, "exec-status-r69-active", "COMPLETED");
        }, "execution exec-status-r69-active carries status COMPLETED under authorization auth-status-r69-active with status active");
      await bundleAttempt("Two committed executions under one single-use authorization attempt, counts and binding digest updated",
        (obj) => {
          const auth = boundAuth(obj, "auth-status-r69-twice", exportedAt - 3000,
            { status: "consumed" });
          addAuth(obj, auth);
          addExec(obj, auth, "exec-status-r69-twice-a", "COMPLETED");
          addExec(obj, auth, "exec-status-r69-twice-b", "COMPLETED",
            { createdAt: exportedAt - 1000 });
        }, "authorization auth-status-r69-twice carries 2 committed executions");
      await bundleAttempt("Consumed authorization with no committed execution attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-status-r69-consumed", exportedAt - 3000,
            { status: "consumed" }));
        }, "authorization auth-status-r69-consumed carries status consumed with no committed execution");
      const alphaPolicies = rowsOf(bundle, "policies")
        .filter((x) => strOf(x, "tenantId") === "tenant-alpha");
      const nextPolicyVersion = Math.max(...alphaPolicies.map((x) => numOf(x, "version")), 1) + 1;
      const addActivePolicy = (obj: Rec, at: number) => {
        obj.policies = [...rowsOf(obj, "policies"), {
          id: `pol-status-r69-v${nextPolicyVersion}`, tenantId: "tenant-alpha",
          name: "Round 69 status consistency probe", version: nextPolicyVersion,
          status: "active", compiledDigest: "0".repeat(64), createdBy: "round69-pack",
          createdAt: at }];
        sortRows(obj, "policies", "createdAt");
      };
      await bundleAttempt("Two active policy versions for one tenant attempt, counts and binding digest updated",
        (obj) => { addActivePolicy(obj, exportedAt - 1000); },
        "tenant tenant-alpha carries 2 active policy versions");
      const restateActiveKey = (obj: Rec, at: number) => {
        const keys = rowsOf(obj, "signingKeys");
        const active = keys.find((k) => strOf(k, "status") === "active") ?? keys[0];
        if (active) active.retiredAt = Math.min(numOf(active, "createdAt") + 1000, at);
        obj.signingKeys = keys;
      };
      await bundleAttempt("Active signing key with a retirement recorded attempt, counts and binding digest updated",
        (obj) => { restateActiveKey(obj, exportedAt); },
        "carries status active with retiredAt");
      const keys0 = rowsOf(bundle, "signingKeys");
      const nextKeyVersion = Math.max(...keys0.map((k) => numOf(k, "version")), 1) + 1;
      await bundleAttempt("Retired signing key with retiredAt 0 attempt, counts and binding digest updated",
        (obj) => {
          const keys = rowsOf(obj, "signingKeys");
          obj.signingKeys = [...keys, {
            version: nextKeyVersion,
            keyId: `prototype-key-v${nextKeyVersion} (not production KMS/HSM)`,
            status: "retired", createdAt: exportedAt - 2000,
            expiresAt: exportedAt + 2592000000,
            retiredAt: 0, revokedAt: 0,
            note: "Round 69 status consistency probe" }];
        }, `signing key v${nextKeyVersion} carries status retired with retiredAt 0`);
      await bundleAttempt("COMPLETED execution with a partial outcome mode attempt, counts and binding digest updated",
        (obj) => {
          const auth = boundAuth(obj, "auth-status-r69-mode", exportedAt - 3000,
            { status: "consumed" });
          addAuth(obj, auth);
          addExec(obj, auth, "exec-status-r69-mode", "COMPLETED",
            { outcomeMode: "partial" });
        }, "execution exec-status-r69-mode carries status COMPLETED with outcomeMode partial");
      await bundleAttempt("Evidence denying a completed execution attempt, chain recomputed, counts and binding digest updated",
        async (obj) => {
          const auth = boundAuth(obj, "auth-status-r69-evidence", exportedAt - 3000,
            { status: "consumed" });
          addAuth(obj, auth);
          addExec(obj, auth, "exec-status-r69-evidence", "COMPLETED");
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          evidence.push({ ...clone(last), id: "ev-status-r69-evidence",
            seq: numOf(last, "seq") + 1, requestId: "status-r69-evidence",
            authorizationId: auth.id, executionId: "exec-status-r69-evidence",
            tenantId: auth.tenantId, principalId: auth.principalId,
            agentId: auth.agentId, actionDigest: auth.actionDigest,
            policyVersion: auth.policyVersion, decision: "DENY",
            enforcementResult: "ENFORCED_GATEWAY", executionStatus: "COMPLETED",
            checkpointRef: "", createdAt: exportedAt - 1000 });
          obj.evidence = evidence;
          await recomputeChain(obj);
        }, "carries decision DENY with execution status COMPLETED");
      await bundleAttempt("Authorization with an unknown status attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-status-r69-unknown", exportedAt - 3000,
            { status: "banana" }));
        }, "authorization auth-status-r69-unknown carries status \"banana\"");
      await bundleAttempt("Delegation with an unknown status attempt, counts and binding digest updated",
        (obj) => {
          const delegations = rowsOf(obj, "delegations");
          if (delegations[0]) delegations[0].status = "banana";
          obj.delegations = delegations;
        }, "carries status \"banana\"");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const pageExportedAt = numOf(pageObj, "exportedAt");
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no status consistency rejection.`,
        cleanPage.result !== "INCOMPLETE" && cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("Status consistency"))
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

      await pageAttempt("Page with two active policy versions for one tenant attempt (second verifier), counts and binding digest updated",
        (obj) => { addActivePolicy(obj, pageExportedAt - 1000); },
        "tenant tenant-alpha carries 2 active policy versions");
      await pageAttempt("Page active signing key with a retirement recorded attempt (second verifier), counts and binding digest updated",
        (obj) => { restateActiveKey(obj, pageExportedAt); },
        "carries status active with retiredAt");
      await pageAttempt("Page evidence denying a completed execution attempt (second verifier), chain recomputed, counts and binding digest updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          if (evidence[0]) {
            evidence[0].decision = "DENY";
            evidence[0].executionStatus = "COMPLETED";
          }
          obj.evidence = evidence;
          await recomputeChain(obj);
        }, "carries decision DENY with execution status COMPLETED");

      const passphrase = "round69-pack-passphrase";
      const before = await api.getExportScaleState({});
      const contradictoryBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(true, passphrase),
        passphrase, confirm: true,
      });
      const cleanBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(false, passphrase),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      const contradictoryNames = [
        "agent agent-crafted-r69-a carries status expired",
        "delegation del-crafted-r69 carries status expired",
        "authorization auth-crafted-r69 carries decision DENY with status active",
        "approval appr-crafted-r69 carries status rejected beside authorization",
        "execution exec-crafted-r69-a carries status COMPLETED under authorization",
        "authorization auth-crafted-r69 carries 2 committed executions",
        "execution exec-crafted-r69-b carries status COMPLETED with outcomeMode partial",
        "signing key v2 carries status retired with retiredAt 0",
        "privacy tombstone tomb-crafted-r69 carries status \"BANANA\"",
      ].filter((n) => contradictoryBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with contradictory agent, delegation, authorization, approval, execution, signing key and tombstone statuses restore attempt",
        `${contradictoryBackup.code}: status consistency named for ${contradictoryNames.length} of 9 boundaries (${contradictoryNames.join("; ") || "none"}). Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        contradictoryBackup.code === "VALIDATION_FAILED" && contradictoryNames.length === 9
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with lawful statuses carries no status consistency failure",
        `${cleanBackup.code}: ${cleanBackup.message} No status consistency check flagged; the crafted backup still fails validation on its disclosed checkpoint and policy rules grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        cleanBackup.code === "VALIDATION_FAILED"
          && !cleanBackup.checks.some((c) => c.includes("Status consistency"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      const danglingObj = clone(bundle);
      const danglingEvidence = rowsOf(danglingObj, "evidence");
      if (danglingEvidence[0]) danglingEvidence[0].checkpointRef = "checkpoint-ghost-r69";
      danglingObj.evidence = danglingEvidence;
      await refreshBundleDisclosures(danglingObj);
      const danglingAttempt = await api.verifyExportedBundle({ bundleText: pretty(danglingObj) });
      const danglingIssue = danglingAttempt.checks.find(
        (c) => c.includes("Dangling reference: evidence seq")) ?? danglingAttempt.message;
      push("Dangling reference boundary still exact beside the status consistency boundary",
        `${danglingAttempt.result}: ${danglingIssue}`,
        danglingAttempt.result === "INVALID"
          && danglingIssue.includes("Dangling reference: evidence seq")
          ? "BLOCKED" : "FAIL");

      const timestampObj = clone(bundle);
      const timestampAudit = rowsOf(timestampObj, "audit");
      const lastAudit = timestampAudit[timestampAudit.length - 1];
      if (lastAudit) lastAudit.createdAt = exportedAt + 60000;
      timestampObj.audit = timestampAudit;
      await refreshBundleDisclosures(timestampObj);
      const timestampAttempt = await api.verifyExportedBundle({ bundleText: pretty(timestampObj) });
      const timestampIssue = timestampAttempt.checks.find(
        (c) => c.includes("Timestamp order:")) ?? timestampAttempt.message;
      push("Timestamp order boundary still exact beside the status consistency boundary",
        `${timestampAttempt.result}: ${timestampIssue}`,
        timestampAttempt.result === "INVALID" && timestampIssue.includes("Timestamp order:")
          ? "BLOCKED" : "FAIL");

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"statusConsistencyNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No status consistency check flagged for a generic unknown field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Status consistency"))
          ? "SUCCEEDED" : "FAIL");

      const agedObj = clone(bundle);
      const agedDel = { ...(rowsOf(agedObj, "delegations")[0] ?? {}),
        id: "del-status-r69-aged", parentDelegationId: "", status: "revoked",
        revocationRef: "rev:del-status-r69-aged:v1", createdAt: exportedAt - 2000,
        expiresAt: exportedAt + 2592000000 };
      agedObj.delegations = [...rowsOf(agedObj, "delegations"), agedDel];
      sortRows(agedObj, "delegations", "createdAt");
      const agedAuth = boundAuth(agedObj, "auth-status-r69-aged", exportedAt - 1000);
      agedAuth.delegationId = "del-status-r69-aged";
      addAuth(agedObj, agedAuth);
      await refreshBundleDisclosures(agedObj);
      const agedAttempt = await api.verifyExportedBundle({ bundleText: pretty(agedObj) });
      push("Active authorization under a delegation revoked after issue still reaches the normal verdict",
        `${agedAttempt.result}: ${agedAttempt.message} A snapshot status that merely aged beside its parent is legitimate history; execution revalidation is what refuses it, and no status consistency check flagged it.`,
        (agedAttempt.result.startsWith("VERIFIED") || agedAttempt.result === "EXPIRED")
          && !agedAttempt.checks.some((c) => c.includes("Status consistency"))
          ? "SUCCEEDED" : "FAIL");

      const blockedObj = clone(bundle);
      addAuth(blockedObj, boundAuth(blockedObj, "auth-status-r69-blocked", exportedAt - 1000,
        { decision: "REQUIRE_APPROVAL", status: "blocked" }));
      await refreshBundleDisclosures(blockedObj);
      const blockedAttempt = await api.verifyExportedBundle({ bundleText: pretty(blockedObj) });
      push("REQUIRE_APPROVAL blocked with no approval record still reaches the normal verdict",
        `${blockedAttempt.result}: ${blockedAttempt.message} That is the approval service down shape the product itself writes, and no status consistency check flagged it.`,
        (blockedAttempt.result.startsWith("VERIFIED") || blockedAttempt.result === "EXPIRED")
          && !blockedAttempt.checks.some((c) => c.includes("Status consistency"))
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 69 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Status consistency boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while a DENY authorization carried active, an ALLOW waiting for approval, a REQUIRE_APPROVAL consumed with no approval record, a COMPLETED execution under an active authorization, two committed executions under one single-use authorization, a consumed authorization with no committed execution, two active policy versions for one tenant, an active signing key with a retirement recorded, a retired signing key with retiredAt 0, a COMPLETED execution with a partial outcome mode, evidence denying a completed execution with the chain recomputed, and unknown authorization and delegation statuses, counts and binding digest updated where the attempt needs it, are INVALID naming both records, page two active policies, a page active signing key with a retirement recorded and page evidence denying a completed execution are INVALID in the second verifier naming the page and both records, a crafted encrypted backup with contradictory agent, delegation, authorization, approval, execution, signing key and tombstone statuses is VALIDATION_FAILED naming each one with evidence and audit counts unchanged, the same crafted backup with lawful statuses carries no status consistency failure, the dangling reference and timestamp order boundaries stay exact, and an unknown generic extra field, an active authorization under a delegation revoked after issue and a REQUIRE_APPROVAL blocked with no approval record still reach their normal verdicts. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 69 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round69-pack">
      <SectionHead
        refCode="ROUND 69 · S-107 STATUS CONSISTENCY BOUNDARIES ONLY"
        title="Status consistency boundary pack"
        lead="Round 69 narrow hunt, one area only: status consistency boundaries in bundle, page and backup inputs, records whose status contradicts their linked records. Timestamp order was exact, but a carried record could claim a status no sequence of product transitions can produce beside its linked records: a DENY authorization carried active or consumed, an ALLOW waiting for approval, a REQUIRE_APPROVAL consumed with no approval record, a COMPLETED execution under an active or blocked authorization, two committed executions under one single-use authorization, a consumed authorization with no committed execution, two active policy versions for one tenant, an active signing key with a retirement recorded, a retired or revoked key with no instant recorded, a COMPLETED execution with a partial outcome mode, evidence denying a completed execution with the chain recomputed, and unknown status values all verified with counts and binding digest updated to match. Both verifiers now judge status consistency exactly, all INVALID naming both records. The decrypted backup payload carries the same boundary in restore validation before any write. This pack restates records in the real exported bundle and page and updates disclosed counts, the binding digest and the evidence chain where the attempt needs it, so the status boundary alone decides. Backup rows use a labelled crafted encrypted backup built with the real encryption parameters, contradictory statuses in one copy and none in the other, on the real restore code path. A snapshot status that merely aged beside its parent stays legitimate history, and a REQUIRE_APPROVAL blocked with no approval record keeps its normal verdict. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact status consistency boundary">
        EXACT STATUS CONSISTENCY BOUNDARY · CLEAN FILE VERIFIES, CONTRADICTORY STATUS INVALID · CHAIN AND DIGEST RECOMPUTED STILL INVALID
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 69 checks" onClick={run}>
            {busy ? "Running Round 69 checks…" : "Confirm: status consistency attempts"}
          </Btn>
          <Btn full label="Cancel Round 69 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 69 checks" onClick={() => setConfirm(true)}>
          Run Round 69 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with a DENY authorization carried active, an ALLOW waiting for
        approval, a REQUIRE_APPROVAL consumed with no approval record, a COMPLETED execution under
        an active authorization, two committed executions under one single-use authorization, a
        consumed authorization with no committed execution, two active policy versions for one
        tenant, an active signing key with a retirement recorded, a retired signing key with
        retiredAt 0, a COMPLETED execution with a partial outcome mode, evidence denying a
        completed execution, and unknown authorization and delegation statuses, with disclosed
        counts, binding digest and evidence chain updated where the attempt needs it, a clean
        exported page, page two active policies, a page active signing key with a retirement
        recorded and page evidence denying a completed execution in the second verifier, crafted
        encrypted backup restores with contradictory statuses and with lawful statuses that must
        change nothing, dangling reference and timestamp order bundles beside the status
        consistency boundary, and an unknown generic extra field, an active authorization under a
        delegation revoked after issue and a REQUIRE_APPROVAL blocked with no approval record that
        must still reach their normal verdicts. Owner transport S-50 stays NOT VERIFIED until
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
        ROUND 69 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 70 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
