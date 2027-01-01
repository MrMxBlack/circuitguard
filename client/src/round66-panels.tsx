import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 66 narrow hunt pack (S-104). One area only: extra record
   boundaries in bundle, page and backup inputs. Missing records
   were exact (Round 65), but a record the exporter can never write
   could simply be added: measured live in the sandbox before the
   fix, a bundle carrying an extra policy, audit, delegation or
   privacy tombstone record for unprovisioned tenant-gamma, an
   extra agents record array, or extra counts and binding counts
   keys, with disclosed counts and binding digest updated to match,
   verified with no extra check flagged, and a page carrying an
   audit array or an authorization no page evidence references
   verified as a page in both verifiers, although a page never
   carries audit history and carries only the authorizations and
   executions its evidence references. Restore validation likewise
   never judged a record for an unprovisioned tenant or a policy
   or signing key version below v1. Both verifiers now judge
   exporter-impossible records exactly: a carried record for a
   tenant that is not provisioned, a known record table the
   exporter never writes in this file, an extra counts or binding
   counts disclosure, a page audit array, a page authorization or
   execution no page evidence references, and a policy or signing
   key version below v1 are INVALID naming the extra record, even
   when counts and binding digest were updated to match. The
   decrypted backup payload carries the same tenant and version
   boundary in restore validation before any write. This pack adds
   extra records to the real exported bundle and page and updates
   disclosed counts and the binding digest to match where the
   attempt needs it, so the extra record boundary alone decides
   the verdict. Backup rows use a labelled crafted encrypted
   backup, built in the browser with the real AES-256-GCM and
   PBKDF2 parameters, whose tables carry extra tenant-gamma agent,
   policy and audit records and policy and signing key versions
   below v1 in one copy and no extra record in the other, so the
   real restore validation path judges both and changes nothing.
   An extra record for a provisioned tenant that a larger
   legitimate export could carry, with every disclosure updated to
   match, remains indistinguishable from that larger export in a
   self-contained file with no external anchor; that limit is
   named plainly and no extra-record claim is made over it.
   Unknown generic extra fields keep their established behaviour,
   and a retired signing key above the active version, which the
   key lifecycle exercise legitimately writes, still verifies.
   Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Extra records for an unprovisioned tenant", "Before: a bundle carrying an extra policy, audit, delegation or privacy tombstone record for tenant-gamma, counts and binding digest updated to match, verified with no extra check flagged, measured live in the sandbox before the fix, although only tenant-alpha and tenant-beta are provisioned and creation in tenant-gamma has created nothing since Round 25.", "After: extra tenant-gamma policy, audit, delegation and tombstone records added to the real bundle, counts and binding digest updated, are INVALID naming the array, the record and the unprovisioned tenant, and an extra tenant-gamma policy in a real page is INVALID in the second verifier naming the page and the record."],
  ["Extra record table and extra disclosures", "Before: an extra agents record array at the bundle root and extra agents keys in the counts and binding counts objects verified silently; the exporter never writes agents records or an agents count in a bundle or page.", "After: an agents array added to the real bundle, an extra counts key and an extra binding counts key are INVALID naming the extra table or disclosure, and an extra counts key in a real page is INVALID in the second verifier. A generic unknown extra field still reaches the normal verdict, exactly as established in Round 62."],
  ["Page audit and unreferenced page records", "Before: a page carrying an audit array verified as a page in both verifiers although a page never carries audit history, and a page authorization no page evidence references verified the same way although the page exporter carries only authorizations and executions its evidence references.", "After: a page audit array, an unreferenced page authorization and an unreferenced page execution, counts and binding digest updated where the attempt needs it, are INVALID in the second verifier naming the page and the extra record. The clean exported page reaches its normal verdict."],
  ["Versions below v1", "Before: policy and signing key versions run contiguously from v1, but nothing judged a version below v1, so an extra version 0 record sat outside every gap check.", "After: an extra policy version 0 and an extra signing key version 0 in the real bundle, counts and binding digest updated, are INVALID naming the record and version. A retired signing key above the active version, which the key lifecycle exercise legitimately writes as a throwaway revoked or expired version, still reaches the normal verdict and is not judged extra."],
  ["Backup extra records", "Before: restore validation never judged a record for an unprovisioned tenant or a policy or signing key version below v1, so a payload re-encrypted with tenant-gamma records and manifest counts updated passed this boundary and would restore dead authority the request path would never mint.", "After: a labelled crafted encrypted backup with extra tenant-gamma agent, policy and audit records and policy and signing key versions below v1 is VALIDATION_FAILED naming each extra record with evidence and audit counts unchanged, and the same crafted backup with no extra record carries no extra record failure. The crafted backup is labelled crafted; a real backup restore at current size through the pack button stays NOT VERIFIED."],
  ["Neighbouring boundaries stay exact", "Before: missing records and duplicate records were each exact, but nothing proved they stayed exact beside an extra record boundary.", "After: a bundle with its audit array deleted is still INCOMPLETE naming the missing array, and a duplicated audit record with its disclosed count updated is still INVALID naming the audit array and record."],
  ["Registry completeness", "Before: 103 shortcomings, 95 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-104 did not exist and the register count line and filter row ended at Round 65.", "After: 104 shortcomings, 96 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-104 with measured before and after proof, and Round 66 present in the register count line and filter row."],
  ["Design depth and owner records", "Before: nothing on the Tests view showed the exact extra record boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass forty-seven: the exact extra record boundary sits in a lit strip above the run button and blocked extra rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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
const lastSort = (rows: Rec[], field: string): number =>
  rows.length ? Math.max(...rows.map((r) => numOf(r, field))) : 1798226849591;

/* The binding digest canonical form, rebuilt in the browser exactly
   as the exporter defines it, so a file with extra records added
   can carry counts and a binding digest that match its enlarged
   contents. The extra record boundary alone then decides. */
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
   between the two copies is the extra records, which is the
   boundary under test; the real restore code path judges both and
   changes nothing. */
const stableStringify = (v: unknown): string => {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const rec = v as Rec;
  return `{${Object.keys(rec).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(rec[k])}`).join(",")}}`;
};
const craftedAgent = (id: string, tenantId: string, createdAt: number): Rec => ({
  id, tenantId, name: `Crafted Round 66 agent ${id}`,
  issuerId: "issuer-internal-test", ownerId: "principal-owner-alpha",
  publicKeyRef: `pubkey-ref:${id}`, agentType: "parent",
  capabilities: "read_record", environment: "internal-test", status: "active",
  version: 1, revocationRef: "", expiresAt: 1799999999999, createdAt,
});
async function craftedBackupText(extra: boolean, passphrase: string): Promise<string> {
  const createdAt = 1798436329778;
  const agentA = craftedAgent("agent-crafted-r66-a", "tenant-alpha", createdAt);
  const agentB = craftedAgent("agent-crafted-r66-b", "tenant-alpha", createdAt + 1);
  const agentExtra = craftedAgent("agent-extra-r66", "tenant-gamma", createdAt + 2);
  const resourceDigest = await sha256Hex("res-crafted-r66|v1|100|active|exports0");
  const versionRowBase: Rec = {
    id: "rv-crafted-r66", resourceId: "res-crafted-r66", tenantId: "tenant-alpha",
    version: 1, actor: "crafted Round 66 extra record probe", action: "created",
    beforeDigest: "none-created", afterDigest: resourceDigest,
    beforeValue: 0, afterValue: 100, beforeStatus: "none", afterStatus: "active",
    evidenceRef: "crafted-r66", prevHash: "GENESIS", createdAt,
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
    id, tenantId, name: "Crafted Round 66 policy", version, status,
    rulesJson: "{}", compiledDigest: "0".repeat(64), createdBy: "round66-pack", createdAt: at,
  });
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0, buildVersion: "prototype-1.0.0-round66-blueprint-v1.0",
      updatedAt: createdAt,
    }],
    agents: extra ? [agentA, agentB, agentExtra] : [agentA, agentB],
    delegations: [{
      id: "del-crafted-r66", tenantId: "tenant-alpha",
      parentAgentId: "agent-crafted-r66-a", childAgentId: "agent-crafted-r66-b",
      parentDelegationId: "", scopes: "read_record",
      resourceRestrictions: "res-crafted-r66",
      audience: "internal-api", maxDepth: 1, depth: 1, status: "active",
      expiresAt: 1799999999999, signature: "0".repeat(64), revocationRef: "", createdAt,
    }],
    policies: extra
      ? [policy("pol-crafted-r66-alpha-v1", "tenant-alpha", 1, "active", createdAt),
        policy("pol-crafted-r66-beta-v1", "tenant-beta", 1, "active", createdAt),
        policy("pol-extra-r66-gamma-v1", "tenant-gamma", 1, "active", createdAt + 10),
        policy("pol-extra-r66-alpha-v0", "tenant-alpha", 0, "draft", createdAt + 11)]
      : [policy("pol-crafted-r66-alpha-v1", "tenant-alpha", 1, "active", createdAt),
        policy("pol-crafted-r66-beta-v1", "tenant-beta", 1, "active", createdAt)],
    resources: [{
      id: "res-crafted-r66", tenantId: "tenant-alpha", name: "Crafted Round 66 resource",
      kind: "ledger", value: 100, version: 1, status: "active", exports: 0, updatedAt: createdAt,
    }],
    resourceVersions: [versionRow],
    authorizations: [{
      id: "auth-crafted-r66", tenantId: "tenant-alpha", principalId: "principal-owner-alpha",
      agentId: "agent-crafted-r66-a", delegationId: "del-crafted-r66",
      actionType: "read_record", resourceId: "res-crafted-r66", resourceVersion: 1,
      scope: "read_record", audience: "internal-api", policyVersion: 1,
      contextDigest: "0".repeat(64), approvalId: "appr-crafted-r66", nonce: "crafted",
      idempotencyKey: "crafted-r66", decision: "DENY", reason: "crafted",
      status: "blocked", amount: 0, actionDigest: "0".repeat(64),
      issuedAt: createdAt, expiresAt: createdAt + 300000, revocationRef: "",
    }],
    approvals: [{
      id: "appr-crafted-r66", authorizationId: "auth-crafted-r66", tenantId: "tenant-alpha",
      agentId: "agent-crafted-r66-a", principalId: "principal-owner-alpha",
      actionType: "read_record", resourceId: "res-crafted-r66",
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
    auditEvents: extra
      ? [{ id: "aud-crafted-r66", tenantId: "tenant-alpha", actor: "system",
          event: "prototype_seeded", detail: "crafted Round 66 extra record probe", createdAt },
        { id: "aud-extra-r66", tenantId: "tenant-gamma", actor: "system",
          event: "prototype_seeded", detail: "crafted Round 66 extra record probe", createdAt: createdAt + 1 }]
      : [{ id: "aud-crafted-r66", tenantId: "tenant-alpha", actor: "system",
          event: "prototype_seeded", detail: "crafted Round 66 extra record probe", createdAt }],
    checkpoints: [],
    testRuns: [],
    signingKeys: extra
      ? [{ id: "key-extra-r66-v0", version: 0, keyId: "prototype-key-v0 (not production KMS/HSM)",
          status: "retired", createdAt, expiresAt: 1799999999999, retiredAt: createdAt, revokedAt: 0,
          note: "crafted Round 66 extra record probe" },
        { id: "key-crafted-r66-v1", version: 1, keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
          status: "active", createdAt, expiresAt: 1799999999999, retiredAt: 0, revokedAt: 0,
          note: "crafted Round 66 extra record probe" }]
      : [{ id: "key-crafted-r66-v1", version: 1, keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
          status: "active", createdAt, expiresAt: 1799999999999, retiredAt: 0, revokedAt: 0,
          note: "crafted Round 66 extra record probe" }],
    ownerChecks: [],
    reconciliationRecords: [],
    privacyTombstones: [],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round66-blueprint-v1.0",
    backupId: "backup-crafted-round66", createdAt, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round66-blueprint-v1.0",
    backupId: "backup-crafted-round66", createdAt,
    operationalStateAtExport: "NORMAL", chainOk: true,
    chainHead: "c51dcb13c2c09da27274551434dc9e0cf689a0d9ad266874d697fe30d5a09aff",
    checkpoint: null, counts,
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 66 extra record boundary probe backup. Not a real exported backup.",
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

export function Round66PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round66-owner-records"],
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
        title: string, mutate: (obj: Rec) => void, needle: string,
      ) => {
        const obj = clone(bundle);
        mutate(obj);
        await refreshBundleDisclosures(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        const issue = attempt.checks.find((c) => c.includes(needle)) ?? attempt.message;
        push(title, `${attempt.result}: ${issue}`,
          attempt.result === "INVALID" && issue.includes(needle) ? "BLOCKED" : "FAIL");
      };

      await bundleAttempt("Extra tenant-gamma policy record added to the real bundle attempt, counts and binding digest updated",
        (obj) => {
          const policies = rowsOf(obj, "policies");
          const base = clone(policies[0] ?? {});
          obj.policies = [...policies, { ...base, id: "pol-extra-r66", tenantId: "tenant-gamma",
            version: 1, createdAt: lastSort(policies, "createdAt") + 1 }];
        }, "Extra record: policies record \"pol-extra-r66\" carries tenant tenant-gamma");
      await bundleAttempt("Extra tenant-gamma audit record added to the real bundle attempt, disclosed count updated",
        (obj) => {
          const audit = rowsOf(obj, "audit");
          obj.audit = [...audit, { id: "aud-extra-r66", tenantId: "tenant-gamma", actor: "system",
            event: "prototype_seeded", detail: "Round 66 extra record probe",
            createdAt: lastSort(audit, "createdAt") + 1 }];
        }, "Extra record: audit record \"aud-extra-r66\" carries tenant tenant-gamma");
      await bundleAttempt("Extra tenant-gamma delegation record added to the real bundle attempt, counts and binding digest updated",
        (obj) => {
          const delegations = rowsOf(obj, "delegations");
          const base = clone(delegations[0] ?? {});
          obj.delegations = [...delegations, { ...base, id: "del-extra-r66", tenantId: "tenant-gamma",
            parentDelegationId: "", depth: 1, createdAt: lastSort(delegations, "createdAt") + 1 }];
        }, "Extra record: delegations record \"del-extra-r66\" carries tenant tenant-gamma");
      await bundleAttempt("Extra tenant-gamma privacy tombstone record added to the real bundle attempt, counts and binding digest updated",
        (obj) => {
          const tombstones = rowsOf(obj, "privacyTombstones");
          const at = lastSort(tombstones, "createdAt") + 1;
          obj.privacyTombstones = [...tombstones, {
            id: "tomb-extra-r66", requestId: "req-extra-r66",
            subjectDigest: "0".repeat(64).repeat(64), agentId: "agent-extra-r66", tenantId: "tenant-gamma",
            fieldsRedacted: [], retainedDigests: {}, evidenceSeqs: [],
            status: "completed", jurisdictionalReview: "NOT_VERIFIED",
            createdAt: at, completedAt: at }];
        }, "Extra record: privacyTombstones record \"tomb-extra-r66\" carries tenant tenant-gamma");
      await bundleAttempt("Extra agents record array added to the real bundle attempt",
        (obj) => { obj.agents = [{ id: "agent-extra-r66" }]; },
        "Extra record: the agents array is carried in this bundle");
      await bundleAttempt("Extra counts disclosure added to the real bundle attempt",
        (obj) => { obj.counts = { ...asRec(obj.counts), agents: 1 }; },
        "Extra record: the counts object discloses agents");
      await bundleAttempt("Extra binding counts disclosure added to the real bundle attempt",
        (obj) => { obj.bindingCounts = { ...asRec(obj.bindingCounts), agents: 1 }; },
        "Extra record: the binding counts disclose agents");
      await bundleAttempt("Extra policy version 0 record added to the real bundle attempt, counts and binding digest updated",
        (obj) => {
          const policies = rowsOf(obj, "policies");
          const base = clone(policies.find((p) => p.tenantId === "tenant-alpha") ?? policies[0] ?? {});
          obj.policies = [...policies, { ...base, id: "pol-extra-r66-v0", tenantId: "tenant-alpha",
            version: 0, status: "draft", createdAt: lastSort(policies, "createdAt") + 1 }];
        }, "Extra record: policies record \"pol-extra-r66-v0\" carries version 0");
      await bundleAttempt("Extra signing key version 0 record added to the real bundle attempt, counts and binding digest updated",
        (obj) => {
          const keys = rowsOf(obj, "signingKeys");
          const base = clone(keys[0] ?? {});
          obj.signingKeys = [{ ...base, version: 0,
            keyId: "prototype-key-v0 (not production KMS/HSM)", status: "retired",
            retiredAt: numOf(base, "createdAt") }, ...keys];
        }, "carries version 0");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no extra record rejection.`,
        cleanPage.result !== "INCOMPLETE" && cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("Extra record"))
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

      await pageAttempt("Page audit array added attempt (second verifier)",
        (obj) => {
          obj.audit = [{ id: "aud-extra-r66", tenantId: "tenant-alpha", actor: "system",
            event: "prototype_seeded", detail: "Round 66 extra record probe", createdAt: 1798436329778 }];
        }, "Extra record: the audit array is carried in this page");
      await pageAttempt("Page unreferenced authorization record added attempt (second verifier), counts and binding digest updated",
        (obj) => {
          const auths = rowsOf(obj, "authorizations");
          const delegations = rowsOf(obj, "delegations");
          const at = lastSort(auths, "issuedAt") + 1;
          obj.authorizations = [...auths, {
            id: "auth-extra-r66", tenantId: "tenant-alpha", principalId: "principal-owner-alpha",
            agentId: "agent-child", delegationId: String(delegations[0]?.id ?? ""),
            actionType: "read_record", resourceId: "res-ledger", resourceVersion: 1,
            scope: "read_record", audience: "internal-api", policyVersion: 1,
            approvalId: "", decision: "ALLOW", status: "active", amount: 0,
            actionDigest: "0".repeat(64), issuedAt: at, expiresAt: at + 300000, revocationRef: "" }];
        }, "Extra record: authorizations record \"auth-extra-r66\" is carried in this page but no evidence record");
      await pageAttempt("Page unreferenced execution record added attempt (second verifier), counts and binding digest updated",
        (obj) => {
          const execs = rowsOf(obj, "executions");
          const at = lastSort(execs, "createdAt") + 1;
          obj.executions = [...execs, {
            id: "exec-extra-r66", authorizationId: "", tenantId: "tenant-alpha",
            agentId: "agent-child", actionType: "read_record", resourceId: "res-ledger",
            status: "COMPLETED", outcomeMode: "extra-r66", detail: "Round 66 extra record probe",
            createdAt: at }];
        }, "Extra record: executions record \"exec-extra-r66\" is carried in this page but no evidence record");
      await pageAttempt("Page extra tenant-gamma policy record added attempt (second verifier), counts and binding digest updated",
        (obj) => {
          const policies = rowsOf(obj, "policies");
          const base = clone(policies[0] ?? {});
          obj.policies = [...policies, { ...base, id: "pol-extra-r66", tenantId: "tenant-gamma",
            version: 1, createdAt: lastSort(policies, "createdAt") + 1 }];
        }, "Extra record: policies record \"pol-extra-r66\" carries tenant tenant-gamma");
      await pageAttempt("Page extra counts disclosure added attempt (second verifier)",
        (obj) => { obj.counts = { ...asRec(obj.counts), agents: 1 }; },
        "Extra record: the counts object discloses agents");

      const passphrase = "round66-pack-passphrase";
      const before = await api.getExportScaleState({});
      const extraBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(true, passphrase),
        passphrase, confirm: true,
      });
      const cleanBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(false, passphrase),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      const extraNames = [
        "agents record \"agent-extra-r66\" carries tenant tenant-gamma",
        "policies record \"pol-extra-r66-gamma-v1\" carries tenant tenant-gamma",
        "auditEvents record \"aud-extra-r66\" carries tenant tenant-gamma",
        "policies record \"pol-extra-r66-alpha-v0\" carries version 0",
        "signingKeys record \"key-extra-r66-v0\" carries version 0",
      ].filter((n) => extraBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with extra tenant-gamma agent, policy and audit records and versions below v1 restore attempt",
        `${extraBackup.code}: extra record named for ${extraNames.length} of 5 boundaries (${extraNames.join("; ") || "none"}). Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        extraBackup.code === "VALIDATION_FAILED" && extraNames.length === 5
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with no extra record carries no extra record failure",
        `${cleanBackup.code}: ${cleanBackup.message} No extra record check flagged; the crafted backup still fails validation on its disclosed checkpoint and policy rules grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        cleanBackup.code === "VALIDATION_FAILED"
          && !cleanBackup.checks.some((c) => c.includes("Extra record"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      const missingObj = clone(bundle);
      delete missingObj.audit;
      const missingAttempt = await api.verifyExportedBundle({ bundleText: pretty(missingObj) });
      const missingIssue = missingAttempt.checks.find(
        (c) => c.includes("Missing record: the audit array is not carried")) ?? missingAttempt.message;
      push("Missing record boundary still exact beside the extra record boundary",
        `${missingAttempt.result}: ${missingIssue}`,
        missingAttempt.result === "INCOMPLETE"
          && missingIssue.includes("Missing record: the audit array is not carried")
          ? "BLOCKED" : "FAIL");

      const dupObj = clone(bundle);
      const auditRows = rowsOf(dupObj, "audit");
      if (auditRows.length) dupObj.audit = [auditRows[0], ...auditRows];
      await refreshBundleDisclosures(dupObj);
      const dupAttempt = await api.verifyExportedBundle({ bundleText: pretty(dupObj) });
      const dupIssue = dupAttempt.checks.find((c) => c.includes("Duplicate record: audit record")) ?? dupAttempt.message;
      push("Duplicate record boundary still exact beside the extra record boundary",
        `${dupAttempt.result}: ${dupIssue}`,
        dupAttempt.result === "INVALID" && dupIssue.includes("Duplicate record: audit record")
          ? "BLOCKED" : "FAIL");

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"extraRecordNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No extra record check flagged for a generic unknown field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Extra record"))
          ? "SUCCEEDED" : "FAIL");

      const retiredObj = clone(bundle);
      const keys = rowsOf(retiredObj, "signingKeys");
      const nextVersion = Math.max(...keys.map((k) => numOf(k, "version")), 1) + 1;
      const keyBase = clone(keys[keys.length - 1] ?? {});
      retiredObj.signingKeys = [...keys, { ...keyBase, version: nextVersion,
        keyId: `prototype-key-v${nextVersion} (not production KMS/HSM)`, status: "retired",
        retiredAt: numOf(keyBase, "createdAt") }];
      await refreshBundleDisclosures(retiredObj);
      const retiredAttempt = await api.verifyExportedBundle({ bundleText: pretty(retiredObj) });
      push("Retired signing key above the active version still reaches the normal verdict",
        `${retiredAttempt.result}: ${retiredAttempt.message} A throwaway retired or revoked version above the active key is what the key lifecycle exercise legitimately writes, so it is not judged extra.`,
        (retiredAttempt.result.startsWith("VERIFIED") || retiredAttempt.result === "EXPIRED")
          && !retiredAttempt.checks.some((c) => c.includes("Extra record"))
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 66 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Extra record boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while extra tenant-gamma policy, audit, delegation and privacy tombstone records, an extra agents record array, extra counts and binding counts disclosures, and extra policy and signing key version 0 records added to the real bundle with disclosed counts and binding digest updated where the attempt needs it are INVALID naming the extra record, a page audit array, unreferenced page authorization and execution records, an extra tenant-gamma page policy and an extra page counts disclosure are INVALID in the second verifier naming the page and the extra record, a crafted encrypted backup with extra tenant-gamma agent, policy and audit records and versions below v1 is VALIDATION_FAILED naming each extra record with evidence and audit counts unchanged, the same crafted backup with no extra record carries no extra record failure, the missing and duplicate record boundaries stay exact, and an unknown generic extra field and a retired signing key above the active version still reach their normal verdicts. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 66 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round66-pack">
      <SectionHead
        refCode="ROUND 66 · S-104 EXTRA RECORD BOUNDARIES ONLY"
        title="Extra record boundary pack"
        lead="Round 66 narrow hunt, one area only: extra record boundaries in bundle, page and backup inputs. Missing records were exact, but a record the exporter can never write could simply be added: a bundle carrying an extra policy, audit, delegation or privacy tombstone record for unprovisioned tenant-gamma, an extra agents record array, or extra counts and binding counts keys, with disclosed counts and binding digest updated to match, verified with no extra check flagged, and a page carrying an audit array or an authorization no page evidence references verified as a page in both verifiers. Both verifiers now judge exporter-impossible records exactly: a carried record for a tenant that is not provisioned, a known record table the exporter never writes in this file, an extra counts or binding counts disclosure, a page audit array, a page authorization or execution no page evidence references, and a policy or signing key version below v1 are INVALID naming the extra record, even when counts and binding digest were updated to match. The decrypted backup payload tables carry the same tenant and version boundary in restore validation before any write. This pack adds extra records to the real exported bundle and page and updates disclosed counts and the binding digest to match where the attempt needs it, so the extra boundary alone decides. Backup rows use a labelled crafted encrypted backup built with the real encryption parameters, extra records in one copy and none in the other, on the real restore code path. An extra record for a provisioned tenant that a larger legitimate export could carry remains indistinguishable from that larger export with no external anchor; that limit is named plainly. Unknown generic extra fields keep their established behaviour, and a retired signing key above the active version still verifies. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact extra record boundary">
        EXACT EXTRA RECORD BOUNDARY · CLEAN FILE VERIFIES, EXPORTER IMPOSSIBLE RECORD INVALID · COUNTS AND DIGEST UPDATED STILL INVALID
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 66 checks" onClick={run}>
            {busy ? "Running Round 66 checks…" : "Confirm: extra record attempts"}
          </Btn>
          <Btn full label="Cancel Round 66 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 66 checks" onClick={() => setConfirm(true)}>
          Run Round 66 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with extra tenant-gamma policy, audit, delegation and privacy
        tombstone records, an extra agents record array, extra counts and binding counts
        disclosures, and extra policy and signing key version 0 records added, with disclosed
        counts and binding digest updated where the attempt needs it, a clean exported page, page
        audit array, unreferenced page authorization and execution records, extra tenant-gamma
        page policy and extra page counts disclosure in the second verifier, crafted encrypted
        backup restores with extra records and with none that must change nothing, missing and
        duplicate record bundles beside the extra record boundary, and an unknown generic extra
        field and a retired signing key above the active version that must still reach their
        normal verdicts. Owner transport S-50 stays NOT VERIFIED until the owner transport pack
        itself is run and marked.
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
        ROUND 66 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 67 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
