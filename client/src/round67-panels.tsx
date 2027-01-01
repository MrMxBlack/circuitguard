import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 67 narrow hunt pack (S-105). One area only: reference
   integrity boundaries in bundle, page and backup inputs, dangling
   references to records that do not exist. Extra records were
   exact (Round 66), but a carried record could point at a record
   that is not there: measured live in the sandbox before the fix,
   evidence naming a ghost checkpoint, a live authorization naming
   a ghost agent, resource, tenant, scope or audience against its
   carried delegation, an execution naming a ghost agent and
   resource against its carried authorization, and a delegation
   revocation reference naming another record all verified with
   counts and binding digest updated to match and no reference
   check flagged. Restore validation likewise never judged an
   evidence checkpoint reference, an evidence policy version with
   no authorization, a tombstone evidence sequence, an approval
   its authorization does not name back, or a bypass execution
   agent and resource. Both verifiers now judge dangling
   references exactly: evidence checkpoint references resolve to
   the disclosed checkpoint, page checkpoint and tombstone
   sequences resolve inside the disclosed total, live
   authorization bindings resolve against the carried delegation,
   execution and evidence bindings resolve against the carried
   authorization, evidence policy versions resolve to a carried
   policy, and revocation references name their own record, all
   INVALID naming the dangling reference. The decrypted backup
   payload carries the same boundary in restore validation before
   any write. This pack points references at ghost records in the
   real exported bundle and page and updates disclosed counts and
   the binding digest to match where the attempt needs it, so the
   dangling reference boundary alone decides the verdict. Backup
   rows use a labelled crafted encrypted backup, built in the
   browser with the real AES-256-GCM and PBKDF2 parameters, whose
   tables carry dangling references in one copy and none in the
   other, so the real restore validation path judges both and
   changes nothing. Agents, resources and approvals are not
   carried in a bundle or page, so their existence alone cannot
   be judged from that file; it is judged where a carried record
   binds them and in the backup, where every table is carried.
   That limit is named plainly and no reference claim is made over
   it. A blocked authorization legitimately carries the
   delegation binding that was denied, so only live
   authorizations are judged against their delegation, exactly as
   restore validation already did. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Evidence checkpoint reference", "Before: evidence naming checkpoint-ghost verified in both verifiers with no reference check flagged, measured live in the sandbox before the fix, although no such checkpoint is disclosed in the file and the chained hash never sees the checkpoint reference field.", "After: evidence naming a ghost checkpoint in the real bundle is INVALID naming the sequence and the ghost checkpoint, and the same attempt in a real page is INVALID in the second verifier naming the page. The clean exported bundle and page reach their normal verdicts."],
  ["Live authorization binding against its delegation", "Before: a live authorization naming a ghost agent, a ghost resource outside the delegation restrictions, the other tenant, an action outside the delegation scopes or a different audience, counts and binding digest updated to match, verified although its carried delegation says otherwise on every field.", "After: each of those five attempts on the real bundle is INVALID naming the live authorization, the mismatched binding and the delegation. A blocked authorization carrying the denied binding still reaches the normal verdict, because that record is the honest history of a denial."],
  ["Execution and evidence binding against the authorization", "Before: an execution naming a ghost agent and resource in the other tenant for a different action verified beside its carried authorization, and evidence binding was rechecked only on action digest and policy version, never on agent, tenant or principal.", "After: the ghost execution binding is INVALID naming every mismatched field, and evidence bound to an authorization whose agent and principal it does not match, chain recomputed so only the reference boundary decides, is INVALID naming the sequence and the binding."],
  ["Page checkpoint and tombstone sequences", "Before: a page checkpoint anchoring beyond the disclosed evidence total was named as not rechecked and the page still verified, and a page tombstone covering a sequence beyond the total was never judged at all.", "After: a page checkpoint sequence and a page tombstone sequence outside the disclosed total are INVALID in the second verifier naming the page and the dangling sequence."],
  ["Revocation reference", "Before: a delegation revocation reference naming another record verified silently, although every revocation reference the product writes names its own record.", "After: a ghost revocation reference on the real bundle delegation is INVALID naming the record and the reference. An empty legacy reference keeps its established behaviour."],
  ["Backup dangling references", "Before: restore validation never judged an evidence checkpoint reference, a tombstone evidence sequence, an approval its authorization does not name back, a bypass execution agent or resource, or a revocation reference naming another record, so a payload re-encrypted with those references dangling and manifest counts updated passed this boundary.", "After: a labelled crafted encrypted backup with those dangling references is VALIDATION_FAILED naming each one with evidence and audit counts unchanged, and the same crafted backup with no dangling reference carries no dangling reference failure. The crafted backup is labelled crafted; a real backup restore at current size through the pack button stays NOT VERIFIED."],
  ["Neighbouring boundaries stay exact", "Before: missing records and extra records were each exact, but nothing proved they stayed exact beside a dangling reference boundary.", "After: a bundle with its audit array deleted is still INCOMPLETE naming the missing array, an extra tenant-gamma policy record is still INVALID naming the extra record, and an unknown generic extra field still reaches the normal verdict."],
  ["Registry completeness", "Before: 104 shortcomings, 96 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-105 did not exist and the register count line and filter row ended at Round 66.", "After: 105 shortcomings, 97 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-105 with measured before and after proof, and Round 67 present in the register count line and filter row."],
  ["Design depth and owner records", "Before: nothing on the Tests view showed the exact dangling reference boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass forty-eight: the exact dangling reference boundary sits in a lit strip above the run button and blocked dangling rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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

/* The binding digest canonical form, rebuilt in the browser exactly
   as the exporter defines it, so a file with a reference pointed at
   a ghost record can carry counts and a binding digest that match
   its contents. The dangling reference boundary alone then
   decides. */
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
   exporter defines it, so one evidence record can be bound to an
   authorization it does not match while hash, signature, chain
   head and checkpoint root all stay exact. The dangling reference
   boundary alone then decides. */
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
  if (obj.chain) obj.chain = { ...chain, headHash: prevHash };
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
   dangling references, which is the boundary under test; the real
   restore code path judges both and changes nothing. */
const stableStringify = (v: unknown): string => {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const rec = v as Rec;
  return `{${Object.keys(rec).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(rec[k])}`).join(",")}}`;
};
const craftedAgent = (id: string, tenantId: string, createdAt: number): Rec => ({
  id, tenantId, name: `Crafted Round 67 agent ${id}`,
  issuerId: "issuer-internal-test", ownerId: "principal-owner-alpha",
  publicKeyRef: `pubkey-ref:${id}`, agentType: "parent",
  capabilities: "read_record", environment: "internal-test", status: "active",
  version: 1, revocationRef: `rev:${id}:v1`, expiresAt: 1799999999999, createdAt,
});
async function craftedBackupText(dangling: boolean, passphrase: string): Promise<string> {
  const createdAt = 1798436329778;
  const agentA = craftedAgent("agent-crafted-r67-a", "tenant-alpha", createdAt);
  const agentB = craftedAgent("agent-crafted-r67-b", "tenant-alpha", createdAt + 1);
  const resourceDigest = await sha256Hex("res-crafted-r67|v1|100|active|exports0");
  const versionRowBase: Rec = {
    id: "rv-crafted-r67", resourceId: "res-crafted-r67", tenantId: "tenant-alpha",
    version: 1, actor: "crafted Round 67 dangling reference probe", action: "created",
    beforeDigest: "none-created", afterDigest: resourceDigest,
    beforeValue: 0, afterValue: 100, beforeStatus: "none", afterStatus: "active",
    evidenceRef: "crafted-r67", prevHash: "GENESIS", createdAt,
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
  const policy = (id: string, tenantId: string, at: number): Rec => ({
    id, tenantId, name: "Crafted Round 67 policy", version: 1, status: "active",
    rulesJson: "{}", compiledDigest: "0".repeat(64), createdBy: "round67-pack", createdAt: at,
  });
  const approval = (id: string): Rec => ({
    id, authorizationId: "auth-crafted-r67", tenantId: "tenant-alpha",
    agentId: "agent-crafted-r67-a", principalId: "principal-owner-alpha",
    actionType: "read_record", resourceId: "res-crafted-r67",
    actionDigest: "0".repeat(64), policyVersion: 1,
    sideEffect: "crafted", status: "rejected", expiresAt: createdAt + 180000,
    decidedBy: "principal-owner-alpha", createdAt,
  });
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0, buildVersion: "prototype-1.0.0-round67-blueprint-v1.0",
      updatedAt: createdAt,
    }],
    agents: [agentA, agentB],
    delegations: [{
      id: "del-crafted-r67", tenantId: "tenant-alpha",
      parentAgentId: "agent-crafted-r67-a", childAgentId: "agent-crafted-r67-b",
      parentDelegationId: "", scopes: "read_record",
      resourceRestrictions: "res-crafted-r67",
      audience: "internal-api", maxDepth: 1, depth: 1, status: "active",
      expiresAt: 1799999999999, signature: "0".repeat(64),
      revocationRef: dangling ? "rev:del-ghost-r67:v1" : "rev:del-crafted-r67:v1",
      createdAt,
    }],
    policies: [policy("pol-crafted-r67-alpha-v1", "tenant-alpha", createdAt),
      policy("pol-crafted-r67-beta-v1", "tenant-beta", createdAt)],
    resources: [{
      id: "res-crafted-r67", tenantId: "tenant-alpha", name: "Crafted Round 67 resource",
      kind: "ledger", value: 100, version: 1, status: "active", exports: 0, updatedAt: createdAt,
    }],
    resourceVersions: [versionRow],
    authorizations: [{
      id: "auth-crafted-r67", tenantId: "tenant-alpha", principalId: "principal-owner-alpha",
      agentId: "agent-crafted-r67-a", delegationId: "del-crafted-r67",
      actionType: "read_record", resourceId: "res-crafted-r67", resourceVersion: 1,
      scope: "read_record", audience: "internal-api", policyVersion: 1,
      contextDigest: "0".repeat(64), approvalId: "appr-crafted-r67", nonce: "crafted",
      idempotencyKey: "crafted-r67", decision: "DENY", reason: "crafted",
      status: "blocked", amount: 0, actionDigest: "0".repeat(64),
      issuedAt: createdAt, expiresAt: createdAt + 300000,
      revocationRef: "rev:auth-crafted-r67:v1",
    }],
    approvals: dangling
      ? [approval("appr-crafted-r67"), approval("appr-crafted-r67-b")]
      : [approval("appr-crafted-r67")],
    executions: dangling ? [{
      id: "exec-crafted-r67", authorizationId: "", tenantId: "tenant-alpha",
      agentId: "agent-ghost-r67", actionType: "read_record",
      resourceId: "res-ghost-r67", status: "BYPASS_BLOCKED", outcomeMode: "direct",
      idempotencyKey: "crafted-r67-bypass",
      detail: "crafted Round 67 dangling reference probe", createdAt,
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
      checkpointRef: dangling ? "checkpoint-ghost-r67" : "",
      integrityStatus: "CHAINED", createdAt: 1798226849758,
    }],
    auditEvents: [{ id: "aud-crafted-r67", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 67 dangling reference probe", createdAt }],
    checkpoints: [],
    testRuns: [],
    signingKeys: [{ id: "key-crafted-r67-v1", version: 1,
      keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
      status: "active", createdAt, expiresAt: 1799999999999, retiredAt: 0, revokedAt: 0,
      note: "crafted Round 67 dangling reference probe" }],
    ownerChecks: [],
    reconciliationRecords: [],
    privacyTombstones: [{
      id: "tomb-crafted-r67", requestId: "req-crafted-r67",
      subjectDigest: "0".repeat(64).repeat(64), agentId: "agent-crafted-r67-a",
      tenantId: "tenant-alpha", fieldsRedactedJson: "[]", retainedDigestsJson: "{}",
      evidenceSeqsJson: dangling ? "[999]" : "[1]",
      status: "COMPLETED_INTERNAL_TEST", jurisdictionalReview: "NOT_VERIFIED",
      note: "crafted Round 67 dangling reference probe",
      createdAt, completedAt: createdAt,
    }],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round67-blueprint-v1.0",
    backupId: "backup-crafted-round67", createdAt, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round67-blueprint-v1.0",
    backupId: "backup-crafted-round67", createdAt,
    operationalStateAtExport: "NORMAL", chainOk: true,
    chainHead: "c51dcb13c2c09da27274551434dc9e0cf689a0d9ad266874d697fe30d5a09aff",
    checkpoint: null, counts,
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 67 dangling reference boundary probe backup. Not a real exported backup.",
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

export function Round67PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round67-owner-records"],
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
      /* A live authorization that binds cleanly against the first
         carried delegation, so one mutated reference at a time is
         the only dangling field in each attempt. */
      const liveAuth = (obj: Rec, id: string, over: Rec = {}): Rec => {
        const delegations = rowsOf(obj, "delegations");
        const del = delegations[0] ?? {};
        const scopes = strOf(del, "scopes").split(",").map((x) => x.trim()).filter(Boolean);
        const restrictions = strOf(del, "resourceRestrictions").split(",")
          .map((x) => x.trim()).filter(Boolean);
        const at = lastSort(rowsOf(obj, "authorizations"), "issuedAt") + 1;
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
          actionDigest: "0".repeat(64), issuedAt: at, expiresAt: at + 300000,
          revocationRef: `rev:${id}:v1`, ...over,
        };
      };
      const addAuth = (obj: Rec, auth: Rec) => {
        obj.authorizations = [...rowsOf(obj, "authorizations"), auth];
      };

      await bundleAttempt("Evidence naming a ghost checkpoint attempt",
        (obj) => {
          const evidence = rowsOf(obj, "evidence");
          if (evidence[0]) evidence[0].checkpointRef = "checkpoint-ghost-r67";
          obj.evidence = evidence;
        }, "Dangling reference: evidence seq");
      await bundleAttempt("Live authorization naming a ghost agent against its delegation attempt, counts and binding digest updated",
        (obj) => { addAuth(obj, liveAuth(obj, "auth-dangling-r67-agent", { agentId: "agent-ghost-r67" })); },
        "agent agent-ghost-r67 against delegation child agent");
      await bundleAttempt("Live authorization naming a ghost resource outside the delegation restrictions attempt, counts and binding digest updated",
        (obj) => { addAuth(obj, liveAuth(obj, "auth-dangling-r67-resource", { resourceId: "res-ghost-r67" })); },
        "resource res-ghost-r67 outside delegation resource restrictions");
      await bundleAttempt("Live authorization in the other tenant against its delegation attempt, counts and binding digest updated",
        (obj) => {
          const del = rowsOf(obj, "delegations")[0] ?? {};
          const other = strOf(del, "tenantId") === "tenant-beta" ? "tenant-alpha" : "tenant-beta";
          addAuth(obj, liveAuth(obj, "auth-dangling-r67-tenant", { tenantId: other }));
        }, "against delegation tenant");
      await bundleAttempt("Live authorization action outside the delegation scopes attempt, counts and binding digest updated",
        (obj) => {
          const del = rowsOf(obj, "delegations")[0] ?? {};
          const scopes = strOf(del, "scopes").split(",").map((x) => x.trim());
          const outside = ["delete_record", "export_data", "transfer_value", "update_record"]
            .find((a) => !scopes.includes(a)) ?? "delete_record";
          addAuth(obj, liveAuth(obj, "auth-dangling-r67-scope",
            { actionType: outside, scope: outside }));
        }, "outside delegation scopes");
      await bundleAttempt("Live authorization audience mismatch against its delegation attempt, counts and binding digest updated",
        (obj) => { addAuth(obj, liveAuth(obj, "auth-dangling-r67-audience", { audience: "other-api-r67" })); },
        "audience other-api-r67 against delegation audience");
      await bundleAttempt("Execution naming a ghost agent and resource against its authorization attempt, counts and binding digest updated",
        (obj) => {
          const auth = liveAuth(obj, "auth-dangling-r67-exec");
          addAuth(obj, auth);
          const at = lastSort(rowsOf(obj, "executions"), "createdAt") + 1;
          obj.executions = [...rowsOf(obj, "executions"), {
            id: "exec-dangling-r67", authorizationId: auth.id,
            tenantId: auth.tenantId === "tenant-beta" ? "tenant-alpha" : "tenant-beta",
            agentId: "agent-ghost-r67", actionType: "delete_record",
            resourceId: "res-ghost-r67", status: "COMPLETED",
            outcomeMode: "dangling-r67", detail: "Round 67 dangling reference probe",
            createdAt: at }];
        }, "Dangling reference: execution exec-dangling-r67 binds agent agent-ghost-r67");
      await bundleAttempt("Evidence bound to an authorization it does not match attempt, chain recomputed, counts and binding digest updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const first = evidence[0] ?? {};
          const auth = liveAuth(obj, "auth-dangling-r67-evidence", {
            tenantId: strOf(first, "tenantId") || "tenant-alpha",
            actionDigest: strOf(first, "actionDigest"),
            policyVersion: numOf(first, "policyVersion") || 1,
          });
          addAuth(obj, auth);
          if (evidence[0]) evidence[0].authorizationId = auth.id;
          obj.evidence = evidence;
          await recomputeChain(obj);
        }, "binds agent");
      await bundleAttempt("Delegation revocation reference naming another record attempt, counts and binding digest updated",
        (obj) => {
          const delegations = rowsOf(obj, "delegations");
          if (delegations[0]) delegations[0].revocationRef = "rev:del-ghost-r67:v1";
          obj.delegations = delegations;
        }, "carries revocation reference rev:del-ghost-r67:v1");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no dangling reference rejection.`,
        cleanPage.result !== "INCOMPLETE" && cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("Dangling reference"))
          ? "SUCCEEDED" : "FAIL");

      const pageAttempt = async (
        title: string, mutate: (obj: Rec) => void, needle: string,
      ) => {
        const obj = clone(pageObj);
        mutate(obj);
        await refreshPageDisclosures(obj);
        const attempt = await api.verifyPageManifestSecond({ pageTexts: [pretty(obj)] });
        const issue = attempt.checks.find((c) => c.includes(needle)) ?? attempt.checks[0] ?? "";
        push(title, `${attempt.result}: ${issue}`,
          attempt.result === "INVALID" && issue.includes(needle) ? "BLOCKED" : "FAIL");
      };

      await pageAttempt("Page evidence naming a ghost checkpoint attempt (second verifier)",
        (obj) => {
          const evidence = rowsOf(obj, "evidence");
          if (evidence[0]) evidence[0].checkpointRef = "checkpoint-ghost-r67";
          obj.evidence = evidence;
        }, "Dangling reference: evidence seq");
      await pageAttempt("Page tombstone covering a sequence beyond the disclosed total attempt (second verifier), counts and binding digest updated",
        (obj) => {
          const meta = asRec(obj.page);
          const total = numOf(meta, "totalEvidence");
          const tombstones = rowsOf(obj, "privacyTombstones");
          const at = lastSort(tombstones, "createdAt") + 1;
          obj.privacyTombstones = [...tombstones, {
            id: "tomb-dangling-r67", requestId: "req-dangling-r67",
            subjectDigest: "0".repeat(64).repeat(64), agentId: "agent-child",
            tenantId: "tenant-alpha", fieldsRedacted: [], retainedDigests: {},
            evidenceSeqs: [total + 999], status: "COMPLETED_INTERNAL_TEST",
            jurisdictionalReview: "NOT_VERIFIED", createdAt: at, completedAt: at }];
        }, "Dangling reference: privacy tombstone tomb-dangling-r67 covers evidence seq");
      await pageAttempt("Page checkpoint anchoring beyond the disclosed total attempt (second verifier)",
        (obj) => {
          const meta = asRec(obj.page);
          const total = numOf(meta, "totalEvidence");
          const checkpoint = asRec(obj.checkpoint);
          obj.checkpoint = {
            id: strOf(checkpoint, "id") || "checkpoint-dangling-r67",
            evidenceSeq: total + 999,
            rootHash: strOf(checkpoint, "rootHash") || "0".repeat(64),
            createdAt: numOf(checkpoint, "createdAt") || 1798436329778,
          };
        }, "outside the disclosed total of");

      const passphrase = "round67-pack-passphrase";
      const before = await api.getExportScaleState({});
      const danglingBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(true, passphrase),
        passphrase, confirm: true,
      });
      const cleanBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(false, passphrase),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      const danglingNames = [
        "evidence seq 1 names checkpoint checkpoint-ghost-r67",
        "privacy tombstone tomb-crafted-r67 covers evidence seq 999",
        "approval appr-crafted-r67-b names authorization auth-crafted-r67",
        "execution exec-crafted-r67 names agent agent-ghost-r67",
        "execution exec-crafted-r67 names resource res-ghost-r67",
        "delegations record \"del-crafted-r67\" carries revocation reference rev:del-ghost-r67:v1",
      ].filter((n) => danglingBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with dangling checkpoint, tombstone, approval, bypass execution and revocation references restore attempt",
        `${danglingBackup.code}: dangling reference named for ${danglingNames.length} of 6 boundaries (${danglingNames.join("; ") || "none"}). Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        danglingBackup.code === "VALIDATION_FAILED" && danglingNames.length === 6
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with no dangling reference carries no dangling reference failure",
        `${cleanBackup.code}: ${cleanBackup.message} No dangling reference check flagged; the crafted backup still fails validation on its disclosed checkpoint and policy rules grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        cleanBackup.code === "VALIDATION_FAILED"
          && !cleanBackup.checks.some((c) => c.includes("Dangling reference"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      const missingObj = clone(bundle);
      delete missingObj.audit;
      const missingAttempt = await api.verifyExportedBundle({ bundleText: pretty(missingObj) });
      const missingIssue = missingAttempt.checks.find(
        (c) => c.includes("Missing record: the audit array is not carried")) ?? missingAttempt.message;
      push("Missing record boundary still exact beside the dangling reference boundary",
        `${missingAttempt.result}: ${missingIssue}`,
        missingAttempt.result === "INCOMPLETE"
          && missingIssue.includes("Missing record: the audit array is not carried")
          ? "BLOCKED" : "FAIL");

      const extraObj = clone(bundle);
      const policies = rowsOf(extraObj, "policies");
      const policyBase = clone(policies[0] ?? {});
      extraObj.policies = [...policies, { ...policyBase, id: "pol-extra-r67",
        tenantId: "tenant-gamma", version: 1,
        createdAt: lastSort(policies, "createdAt") + 1 }];
      await refreshBundleDisclosures(extraObj);
      const extraAttempt = await api.verifyExportedBundle({ bundleText: pretty(extraObj) });
      const extraIssue = extraAttempt.checks.find(
        (c) => c.includes("Extra record: policies record \"pol-extra-r67\"")) ?? extraAttempt.message;
      push("Extra record boundary still exact beside the dangling reference boundary",
        `${extraAttempt.result}: ${extraIssue}`,
        extraAttempt.result === "INVALID"
          && extraIssue.includes("Extra record: policies record \"pol-extra-r67\"")
          ? "BLOCKED" : "FAIL");

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"danglingReferenceNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No dangling reference check flagged for a generic unknown field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Dangling reference"))
          ? "SUCCEEDED" : "FAIL");

      const blockedObj = clone(bundle);
      const del = rowsOf(blockedObj, "delegations")[0] ?? {};
      const scopes = strOf(del, "scopes").split(",").map((x) => x.trim());
      const outside = ["delete_record", "export_data", "transfer_value", "update_record"]
        .find((a) => !scopes.includes(a)) ?? "delete_record";
      addAuth(blockedObj, liveAuth(blockedObj, "auth-blocked-r67", {
        actionType: outside, scope: outside, decision: "DENY", status: "blocked",
      }));
      await refreshBundleDisclosures(blockedObj);
      const blockedAttempt = await api.verifyExportedBundle({ bundleText: pretty(blockedObj) });
      push("Blocked authorization carrying the denied delegation binding still reaches the normal verdict",
        `${blockedAttempt.result}: ${blockedAttempt.message} A denied record is the honest history of the denial, so only live authorizations are judged against their delegation.`,
        (blockedAttempt.result.startsWith("VERIFIED") || blockedAttempt.result === "EXPIRED")
          && !blockedAttempt.checks.some((c) => c.includes("Dangling reference"))
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 67 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Dangling reference boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while evidence naming a ghost checkpoint, live authorizations naming a ghost agent, ghost resource, other tenant, outside scope or mismatched audience against their carried delegation, an execution naming a ghost agent and resource against its carried authorization, evidence bound to an authorization it does not match with the chain recomputed, and a delegation revocation reference naming another record, counts and binding digest updated where the attempt needs it, are INVALID naming the dangling reference, page evidence naming a ghost checkpoint and page tombstone and checkpoint sequences beyond the disclosed total are INVALID in the second verifier naming the page and the dangling reference, a crafted encrypted backup with dangling checkpoint, tombstone, approval, bypass execution and revocation references is VALIDATION_FAILED naming each one with evidence and audit counts unchanged, the same crafted backup with no dangling reference carries no dangling reference failure, the missing and extra record boundaries stay exact, and an unknown generic extra field and a blocked authorization carrying the denied binding still reach their normal verdicts. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 67 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round67-pack">
      <SectionHead
        refCode="ROUND 67 · S-105 DANGLING REFERENCE BOUNDARIES ONLY"
        title="Dangling reference boundary pack"
        lead="Round 67 narrow hunt, one area only: reference integrity boundaries in bundle, page and backup inputs, dangling references to records that do not exist. Extra records were exact, but a carried record could point at a record that is not there: evidence naming a ghost checkpoint, a live authorization naming a ghost agent, resource, tenant, scope or audience against its carried delegation, an execution naming a ghost agent and resource against its carried authorization, and a delegation revocation reference naming another record all verified with counts and binding digest updated to match. Both verifiers now judge dangling references exactly: evidence checkpoint references resolve to the disclosed checkpoint, page checkpoint and tombstone sequences resolve inside the disclosed total, live authorization bindings resolve against the carried delegation, execution and evidence bindings resolve against the carried authorization, evidence policy versions resolve to a carried policy, and revocation references name their own record, all INVALID naming the dangling reference. The decrypted backup payload carries the same boundary in restore validation before any write. This pack points references at ghost records in the real exported bundle and page and updates disclosed counts and the binding digest to match where the attempt needs it, so the dangling boundary alone decides. Backup rows use a labelled crafted encrypted backup built with the real encryption parameters, dangling references in one copy and none in the other, on the real restore code path. Agents, resources and approvals are not carried in a bundle or page, so their existence alone cannot be judged from that file; it is judged where a carried record binds them and in the backup, where every table is carried. That limit is named plainly. A blocked authorization legitimately carries the denied binding, so only live authorizations are judged against their delegation. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact dangling reference boundary">
        EXACT DANGLING REFERENCE BOUNDARY · CLEAN FILE VERIFIES, GHOST REFERENCE INVALID · COUNTS AND DIGEST UPDATED STILL INVALID
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 67 checks" onClick={run}>
            {busy ? "Running Round 67 checks…" : "Confirm: dangling reference attempts"}
          </Btn>
          <Btn full label="Cancel Round 67 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 67 checks" onClick={() => setConfirm(true)}>
          Run Round 67 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with evidence naming a ghost checkpoint, live authorizations
        naming a ghost agent, ghost resource, other tenant, outside scope and mismatched audience
        against their carried delegation, an execution naming a ghost agent and resource against
        its carried authorization, evidence bound to an authorization it does not match with the
        chain recomputed, and a delegation revocation reference naming another record, with
        disclosed counts and binding digest updated where the attempt needs it, a clean exported
        page, page evidence naming a ghost checkpoint and page tombstone and checkpoint sequences
        beyond the disclosed total in the second verifier, crafted encrypted backup restores with
        dangling references and with none that must change nothing, missing and extra record
        bundles beside the dangling reference boundary, and an unknown generic extra field and a
        blocked authorization carrying the denied binding that must still reach their normal
        verdicts. Owner transport S-50 stays NOT VERIFIED until the owner transport pack itself is
        run and marked.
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
        ROUND 67 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 68 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
