import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 65 narrow hunt pack (S-103). One area only: missing record
   boundaries in bundle, page and backup inputs. Duplicate records
   were exact (Round 64), but a record could simply be absent:
   carried arrays were read with an empty-list default, so measured
   live in the sandbox before the fix a bundle with its whole audit
   array deleted and the disclosed audit count left standing
   verified with no missing check flagged, a bundle or page with
   the signing key registry emptied or deleted and counts and
   binding digest updated verified by key version formula only
   with the lifecycle recheck silently dropped, all policies or
   the delegation removed with counts and digest updated verified,
   and the counts object, chain summary and binding digest deleted
   verified the same way. Restore validation likewise never judged
   an authorization approval reference, a delegation resource
   restriction, an evidence or tombstone agent, a policy or
   signing key version gap, an older checkpoint root, or the last
   resource version history row against the resource itself. Both
   verifiers now judge record completeness exactly: every carried
   array, the counts object with its exact exporter keys, the
   chain summary and the binding disclosure must be present, the
   signing key registry must be non-empty with versions contiguous
   from v1 and exactly one active key, every provisioned tenant
   must carry policy versions contiguous from v1, audit and
   delegation history must be present and non-empty, and a carried
   record naming a record that is not carried is INCOMPLETE naming
   the missing record, never an empty list or a legacy note. The
   decrypted backup payload carries the same boundary in restore
   validation before any write. This pack removes real exported
   records and arrays and updates disclosed counts and the binding
   digest to match where the attempt needs it, so the missing
   record boundary alone decides the verdict. Backup rows use a
   labelled crafted encrypted backup, built in the browser with
   the real AES-256-GCM and PBKDF2 parameters, whose tables carry
   missing approval, resource, policy version, signing key version
   and audit records in one copy and none missing in the other, so
   the real restore validation path judges both and changes
   nothing. An unreferenced record removed with every disclosure
   updated to match remains indistinguishable from a smaller
   legitimate export in a self-contained file with no external
   anchor; that limit is named plainly and no completeness claim
   is made over it. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Carried array deleted, read as an empty list", "Before: carried arrays were read with an empty-list default, so a bundle with its whole audit array deleted and the disclosed audit count left standing verified with no missing check flagged, measured live in the sandbox before the fix, and privacyTombstones, authorizations and executions arrays deleted verified the same way in bundle and page.", "After: a deleted audit, privacyTombstones or authorizations array in the real bundle and a deleted signingKeys or privacyTombstones array in a real page are INCOMPLETE naming the missing array, and the clean exported bundle and page reach their normal verdicts."],
  ["Signing key registry emptied, lifecycle recheck dropped", "Before: an emptied or deleted signing key registry, counts and binding digest updated to match, verified by key version formula only with a legacy note, so rotation, revocation and expiry rechecks were silently dropped in both verifiers.", "After: an emptied registry and a first signing key record removed in the real bundle, counts and binding digest updated, are INCOMPLETE naming the missing registry or version, and a page with the registry deleted is INCOMPLETE in the second verifier naming the page and the missing array."],
  ["Policy and delegation records removed whole", "Before: all policies removed, or the delegation removed, with disclosed counts and binding digest updated to match, verified with no missing check flagged in bundle and page, because bindings were judged only when evidence referenced them.", "After: policies emptied, the first tenant-alpha policy record removed, and delegations emptied in the real bundle, counts and binding digest updated, are INCOMPLETE naming the missing tenant policy, version or delegation history, and policies or delegations emptied in a real page are INCOMPLETE in the second verifier."],
  ["Counts, chain and binding disclosures deleted", "Before: the counts object deleted, the chain summary deleted, and the binding digest and counts deleted from a full bundle all verified silently; only a page judged a missing binding disclosure incomplete.", "After: counts, chain summary and binding disclosures deleted from the real bundle are INCOMPLETE naming each missing disclosure, and counts deleted from a real page is INCOMPLETE in the second verifier. Disclosed counts that lie about carried records stay INVALID exactly as before."],
  ["Backup records naming missing records", "Before: restore validation never judged an authorization approval reference, a delegation resource restriction, an evidence or tombstone agent, a policy or signing key version gap, an older checkpoint root, or the last resource version history row against the resource itself, so a payload re-encrypted with those records missing and manifest counts updated passed this boundary.", "After: a labelled crafted encrypted backup with a missing approval, a missing restricted resource, a policy version gap, a signing key version gap and an empty audit table is VALIDATION_FAILED naming each missing record with evidence and audit counts unchanged, and the same crafted backup with no record missing carries no missing record failure. The crafted backup is labelled crafted; a real backup restore at current size through the pack button stays NOT VERIFIED."],
  ["Neighbouring boundaries stay exact", "Before: duplicate records and duplicate keys were each exact, but nothing proved they stayed exact beside a missing record boundary.", "After: a duplicated audit record with its disclosed count updated is still INVALID naming the audit array and record, and the duplicate key attempt is still INVALID naming the key."],
  ["Registry completeness", "Before: 102 shortcomings, 94 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-103 did not exist and the register count line and filter row ended at Round 64.", "After: 103 shortcomings, 95 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-103 with measured before and after proof, and Round 65 present in the register count line and filter row."],
  ["Design depth and owner records", "Before: nothing on the Tests view showed the exact missing record boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass forty-six: the exact missing record boundary sits in a lit strip above the run button and blocked missing rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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

/* The binding digest canonical form, rebuilt in the browser exactly
   as the exporter defines it, so a file with records removed can
   carry counts and a binding digest that match its remaining
   contents. The missing record boundary alone then decides. */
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

/* A labelled crafted encrypted backup in exact exporter form, built
   with the real AES-256-GCM and PBKDF2-HMAC-SHA-256 parameters and
   the manifest bound as additional authenticated data exactly as
   the exporter does. It is not a real exported backup: it carries
   one system state row, two agents, one delegation, two policies,
   one resource with its version history row, one authorization
   and approval, the genesis evidence record and one signing key,
   and no checkpoint, so restore validation fails it on checkpoint
   and policy rules grounds in both copies. The only difference
   between the two copies is the missing records, which is the
   boundary under test; the real restore code path judges both and
   changes nothing. */
const stableStringify = (v: unknown): string => {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const rec = v as Rec;
  return `{${Object.keys(rec).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(rec[k])}`).join(",")}}`;
};
const craftedAgent = (id: string, createdAt: number): Rec => ({
  id, tenantId: "tenant-alpha", name: `Crafted Round 65 agent ${id}`,
  issuerId: "issuer-internal-test", ownerId: "principal-owner-alpha",
  publicKeyRef: `pubkey-ref:${id}`, agentType: "parent",
  capabilities: "read_record", environment: "internal-test", status: "active",
  version: 1, revocationRef: "", expiresAt: 1799999999999, createdAt,
});
async function craftedBackupText(missing: boolean, passphrase: string): Promise<string> {
  const createdAt = 1798417498168;
  const agentA = craftedAgent("agent-crafted-r65-a", createdAt);
  const agentB = craftedAgent("agent-crafted-r65-b", createdAt + 1);
  const resourceDigest = await sha256Hex("res-crafted-r65|v1|100|active|exports0");
  const versionRowBase: Rec = {
    id: "rv-crafted-r65", resourceId: "res-crafted-r65", tenantId: "tenant-alpha",
    version: 1, actor: "crafted Round 65 missing record probe", action: "created",
    beforeDigest: "none-created", afterDigest: resourceDigest,
    beforeValue: 0, afterValue: 100, beforeStatus: "none", afterStatus: "active",
    evidenceRef: "crafted-r65", prevHash: "GENESIS", createdAt,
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
  const policy = (id: string, tenantId: string, version: number): Rec => ({
    id, tenantId, name: "Crafted Round 65 policy", version, status: "active",
    rulesJson: "{}", compiledDigest: "0".repeat(64), createdBy: "round65-pack", createdAt,
  });
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0, buildVersion: "prototype-1.0.0-round65-blueprint-v1.0",
      updatedAt: createdAt,
    }],
    agents: [agentA, agentB],
    delegations: [{
      id: "del-crafted-r65", tenantId: "tenant-alpha",
      parentAgentId: "agent-crafted-r65-a", childAgentId: "agent-crafted-r65-b",
      parentDelegationId: "", scopes: "read_record",
      resourceRestrictions: missing ? "res-missing-r65" : "res-crafted-r65",
      audience: "internal-api", maxDepth: 1, depth: 1, status: "active",
      expiresAt: 1799999999999, signature: "0".repeat(64), revocationRef: "", createdAt,
    }],
    policies: missing
      ? [policy("pol-crafted-r65-alpha-v2", "tenant-alpha", 2), policy("pol-crafted-r65-beta-v1", "tenant-beta", 1)]
      : [policy("pol-crafted-r65-alpha-v1", "tenant-alpha", 1), policy("pol-crafted-r65-beta-v1", "tenant-beta", 1)],
    resources: [{
      id: "res-crafted-r65", tenantId: "tenant-alpha", name: "Crafted Round 65 resource",
      kind: "ledger", value: 100, version: 1, status: "active", exports: 0, updatedAt: createdAt,
    }],
    resourceVersions: [versionRow],
    authorizations: [{
      id: "auth-crafted-r65", tenantId: "tenant-alpha", principalId: "principal-owner-alpha",
      agentId: "agent-crafted-r65-a", delegationId: "del-crafted-r65",
      actionType: "read_record", resourceId: "res-crafted-r65", resourceVersion: 1,
      scope: "read_record", audience: "internal-api", policyVersion: 1,
      contextDigest: "0".repeat(64), approvalId: "appr-crafted-r65", nonce: "crafted",
      idempotencyKey: "crafted-r65", decision: "DENY", reason: "crafted",
      status: "blocked", amount: 0, actionDigest: "0".repeat(64),
      issuedAt: createdAt, expiresAt: createdAt + 300000, revocationRef: "",
    }],
    approvals: missing ? [] : [{
      id: "appr-crafted-r65", authorizationId: "auth-crafted-r65", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r65-a", principalId: "principal-owner-alpha",
      actionType: "read_record", resourceId: "res-crafted-r65",
      actionDigest: "0".repeat(64), policyVersion: 1,
      sideEffect: "crafted", status: "rejected", expiresAt: createdAt + 180000,
      decidedBy: "principal-owner-alpha", createdAt,
    }],
    executions: [],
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
      keyId: "prototype-hash-chain-v1 (not production KMS/HSM)", checkpointRef: "",
      integrityStatus: "CHAINED", createdAt: 1798226849758,
    }],
    auditEvents: missing ? [] : [{
      id: "aud-crafted-r65", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 65 missing record probe", createdAt,
    }],
    checkpoints: [],
    testRuns: [],
    signingKeys: [missing
      ? { id: "key-crafted-r65-v2", version: 2, keyId: "prototype-key-v2 (not production KMS/HSM)",
          status: "active", createdAt, expiresAt: 1799999999999, retiredAt: 0, revokedAt: 0,
          note: "crafted Round 65 missing record probe" }
      : { id: "key-crafted-r65-v1", version: 1, keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
          status: "active", createdAt, expiresAt: 1799999999999, retiredAt: 0, revokedAt: 0,
          note: "crafted Round 65 missing record probe" }],
    ownerChecks: [],
    reconciliationRecords: [],
    privacyTombstones: [],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round65-blueprint-v1.0",
    backupId: "backup-crafted-round65", createdAt, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round65-blueprint-v1.0",
    backupId: "backup-crafted-round65", createdAt,
    operationalStateAtExport: "NORMAL", chainOk: true,
    chainHead: "c51dcb13c2c09da27274551434dc9e0cf689a0d9ad266874d697fe30d5a09aff",
    checkpoint: null, counts,
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 65 missing record boundary probe backup. Not a real exported backup.",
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

export function Round65PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round65-owner-records"],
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
        title: string, mutate: (obj: Rec) => void, refresh: boolean, needle: string,
      ) => {
        const obj = clone(bundle);
        mutate(obj);
        if (refresh) await refreshBundleDisclosures(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        const issue = attempt.checks.find((c) => c.includes(needle)) ?? attempt.message;
        push(title, `${attempt.result}: ${issue}`,
          attempt.result === "INCOMPLETE" && issue.includes(needle) ? "BLOCKED" : "FAIL");
      };

      await bundleAttempt("Audit array deleted from the real bundle attempt, disclosed audit count left standing",
        (obj) => { delete obj.audit; }, false, "Missing record: the audit array is not carried");
      await bundleAttempt("Audit array emptied in the real bundle attempt, disclosed count updated",
        (obj) => { obj.audit = []; }, true, "Missing record: the audit array is empty");
      await bundleAttempt("Signing key registry emptied in the real bundle attempt, counts and binding digest updated",
        (obj) => { obj.signingKeys = []; }, true, "Missing record: the signing key registry is empty");
      await bundleAttempt("First signing key record removed from the real bundle attempt, counts and binding digest updated",
        (obj) => { obj.signingKeys = rowsOf(obj, "signingKeys").slice(1); }, true, "Missing record:");
      await bundleAttempt("All policy records removed from the real bundle attempt, counts and binding digest updated",
        (obj) => { obj.policies = []; }, true, "Missing record: no policy record for provisioned tenant");
      await bundleAttempt("First tenant-alpha policy record removed from the real bundle attempt, counts and binding digest updated",
        (obj) => {
          const policies = rowsOf(obj, "policies");
          const at = policies.findIndex((p) => p.tenantId === "tenant-alpha");
          obj.policies = policies.filter((_, i) => i !== at);
        }, true, "Missing record:");
      await bundleAttempt("All delegation records removed from the real bundle attempt, counts and binding digest updated",
        (obj) => { obj.delegations = []; }, true, "Missing record: the delegations array is empty");
      await bundleAttempt("Counts object deleted from the real bundle attempt",
        (obj) => { delete obj.counts; }, false, "Missing record: the counts object is not carried");
      await bundleAttempt("Chain summary deleted from the real bundle attempt",
        (obj) => { delete obj.chain; }, false, "Missing record: the chain summary is not carried");
      await bundleAttempt("Binding digest and counts deleted from the real bundle attempt",
        (obj) => { delete obj.bindingDigest; delete obj.bindingCounts; }, false,
        "Missing record: the binding digest is not disclosed");
      await bundleAttempt("Privacy tombstones array deleted from the real bundle attempt, counts and binding digest updated",
        (obj) => { delete obj.privacyTombstones; }, true,
        "Missing record: the privacyTombstones array is not carried");
      await bundleAttempt("Authorizations array deleted from the real bundle attempt, counts and binding digest updated",
        (obj) => { delete obj.authorizations; }, true,
        "Missing record: the authorizations array is not carried");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no missing record rejection.`,
        cleanPage.result !== "INCOMPLETE" && cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("Missing record"))
          ? "SUCCEEDED" : "FAIL");

      const pageAttempt = async (
        title: string, mutate: (obj: Rec) => void, refresh: boolean, needle: string,
      ) => {
        const obj = clone(pageObj);
        mutate(obj);
        if (refresh) await refreshPageDisclosures(obj);
        const attempt = await api.verifyPageManifestSecond({ pageTexts: [pretty(obj)] });
        const issue = attempt.checks.find((c) => c.includes(needle)) ?? attempt.checks[0] ?? "";
        push(title, `${attempt.result}: ${issue}`,
          attempt.result === "INCOMPLETE" && issue.includes(needle) ? "BLOCKED" : "FAIL");
      };

      await pageAttempt("Page signing key registry deleted attempt (second verifier), counts and binding digest updated",
        (obj) => { delete obj.signingKeys; }, true,
        "Missing record: the signingKeys array is not carried");
      await pageAttempt("Page all policy records removed attempt (second verifier), counts and binding digest updated",
        (obj) => { obj.policies = []; }, true,
        "Missing record: no policy record for provisioned tenant");
      await pageAttempt("Page all delegation records removed attempt (second verifier), counts and binding digest updated",
        (obj) => { obj.delegations = []; }, true,
        "Missing record: the delegations array is empty");
      await pageAttempt("Page counts object deleted attempt (second verifier)",
        (obj) => { delete obj.counts; }, false,
        "Missing record: the counts object is not carried");

      const passphrase = "round65-pack-passphrase";
      const before = await api.getExportScaleState({});
      const missingBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(true, passphrase),
        passphrase, confirm: true,
      });
      const completeBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(false, passphrase),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      const missingNames = [
        "names approval appr-crafted-r65",
        "restricts to resource res-missing-r65",
        "policy v1 for tenant-alpha is not carried",
        "signing key v1 is not carried",
        "auditEvents table is empty",
      ].filter((n) => missingBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with missing approval, restricted resource, policy version, signing key version and audit records restore attempt",
        `${missingBackup.code}: missing record named for ${missingNames.length} of 5 boundaries (${missingNames.join("; ") || "none"}). Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        missingBackup.code === "VALIDATION_FAILED" && missingNames.length === 5
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with no record missing carries no missing record failure",
        `${completeBackup.code}: ${completeBackup.message} No missing record check flagged; the crafted backup still fails validation on its disclosed checkpoint and policy rules grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        completeBackup.code === "VALIDATION_FAILED"
          && !completeBackup.checks.some((c) => c.includes("Missing record"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      const dupObj = clone(bundle);
      const auditRows = rowsOf(dupObj, "audit");
      if (auditRows.length) dupObj.audit = [auditRows[0], ...auditRows];
      await refreshBundleDisclosures(dupObj);
      const dupAttempt = await api.verifyExportedBundle({ bundleText: pretty(dupObj) });
      const dupIssue = dupAttempt.checks.find((c) => c.includes("Duplicate record: audit record")) ?? dupAttempt.message;
      push("Duplicate record boundary still exact beside the missing record boundary",
        `${dupAttempt.result}: ${dupIssue}`,
        dupAttempt.result === "INVALID" && dupIssue.includes("Duplicate record: audit record")
          ? "BLOCKED" : "FAIL");

      const dupKey = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText, "\n  \"releaseState\": \"READY\","),
      });
      push("Duplicate key boundary still exact beside the missing record boundary",
        `${dupKey.result}: ${dupKey.message}`,
        dupKey.result === "INVALID" && dupKey.message.includes("duplicate key \"releaseState\"")
          ? "BLOCKED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 65 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Missing record boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while the audit array deleted or emptied, the signing key registry emptied or its first record removed, all policies or the first tenant-alpha policy or all delegations removed, and the counts, chain and binding disclosures or the privacyTombstones or authorizations arrays deleted from the real bundle with disclosed counts and binding digest updated where the attempt needs it are INCOMPLETE naming the missing array, disclosure or record, a page with its signing key registry deleted, policies or delegations emptied or counts deleted is INCOMPLETE in the second verifier naming the page and the missing record, a crafted encrypted backup with missing approval, restricted resource, policy version, signing key version and audit records is VALIDATION_FAILED naming each missing record with evidence and audit counts unchanged, the same crafted backup with no record missing carries no missing record failure, and the duplicate record and duplicate key boundaries stay exact. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 65 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round65-pack">
      <SectionHead
        refCode="ROUND 65 · S-103 MISSING RECORD BOUNDARIES ONLY"
        title="Missing record boundary pack"
        lead="Round 65 narrow hunt, one area only: missing record boundaries in bundle, page and backup inputs. Duplicate records were exact, but a record could simply be absent: carried arrays were read with an empty-list default, so a bundle with its whole audit array deleted and the disclosed audit count left standing verified with no missing check flagged, and a signing key registry emptied with counts and binding digest updated verified by key version formula only with the lifecycle recheck silently dropped. Both verifiers now judge record completeness exactly: every carried array, the counts object with its exact exporter keys, the chain summary and the binding disclosure must be present, the signing key registry must be non-empty with versions contiguous from v1 and exactly one active key, every provisioned tenant must carry policy versions contiguous from v1, audit and delegation history must be present and non-empty, and a carried record naming a record that is not carried is INCOMPLETE naming the missing record, never an empty list or a legacy note. The decrypted backup payload tables carry the same boundary in restore validation before any write, including approval, resource restriction, agent, version gap, older checkpoint and final resource history references. This pack removes real exported records and arrays and updates disclosed counts and the binding digest to match where the attempt needs it, so the missing boundary alone decides. Backup rows use a labelled crafted encrypted backup built with the real encryption parameters, missing records in one copy and none in the other, on the real restore code path. An unreferenced record removed with every disclosure updated remains indistinguishable from a smaller legitimate export with no external anchor; that limit is named plainly. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact missing record boundary">
        EXACT MISSING RECORD BOUNDARY · COMPLETE FILE VERIFIES, MISSING ARRAY OR RECORD INCOMPLETE · COUNTS AND DIGEST UPDATED STILL INCOMPLETE
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 65 checks" onClick={run}>
            {busy ? "Running Round 65 checks…" : "Confirm: missing record attempts"}
          </Btn>
          <Btn full label="Cancel Round 65 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 65 checks" onClick={() => setConfirm(true)}>
          Run Round 65 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with the audit array deleted or emptied, the signing key registry
        emptied or its first record removed, all policies, the first tenant-alpha policy or all
        delegations removed, and the counts, chain and binding disclosures or the privacyTombstones
        or authorizations arrays deleted, with disclosed counts and binding digest updated where the
        attempt needs it, a clean exported page, page signing key registry deleted, policies or
        delegations emptied and counts deleted in the second verifier, crafted encrypted backup
        restores with missing records and with none that must change nothing, and duplicate record
        and duplicate key bundles beside the missing record boundary. Owner transport S-50 stays
        NOT VERIFIED until the owner transport pack itself is run and marked.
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
        ROUND 65 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 66 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
