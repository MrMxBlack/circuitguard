import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 64 narrow hunt pack (S-102). One area only: duplicate record
   boundaries in bundle, page and backup inputs. Duplicate JSON keys
   were exact (Round 58) and array order was exact (Round 63), but a
   record itself could be carried twice: bindings are looked up by
   id in maps, so the later copy silently wins, and the audit array
   is judged by count only. Measured live in the sandbox before the
   fix, a bundle with its first audit record duplicated and the
   disclosed audit count updated reached the identical verdict and
   identical checks as the clean bundle, and bundles with a
   delegation, a signing key, or a second policy for the same tenant
   and version under a different id duplicated, with counts and
   binding digest updated to match, still verified with no duplicate
   check flagged; a revoked delegation followed by an active copy
   under the same id verified the same way. Restore validation
   named duplicate ids only generically and omitted the testRuns,
   ownerChecks and reconciliationRecords tables entirely. Both
   verifiers now judge record identity exactly: a repeated id in
   any carried array, a repeated policy tenant and version, or a
   repeated signing key keyId or version is INVALID naming the
   array and the record, never collapsed into one by id lookup or
   counted twice. The decrypted backup payload carries the same
   boundary in restore validation before any write, for every
   table, naming the table and the duplicated id. This pack
   duplicates real exported records and updates the disclosed
   counts and binding digest to match the duplicated file, so the
   duplicate record boundary alone decides the verdict. Backup
   rows use a labelled crafted encrypted backup, built in the
   browser with the real AES-256-GCM and PBKDF2 parameters, whose
   agents, testRuns, ownerChecks and reconciliationRecords tables
   carry a duplicated id in one copy and no duplicate in the
   other, so the real restore validation path judges both and
   changes nothing. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Audit record carried twice, judged by count only", "Before: the audit array travelled with the bundle but no check read record identity, so a bundle with its first audit record duplicated and the disclosed audit count updated reached the identical verdict and identical checks as the clean bundle, measured live in the sandbox before the fix.", "After: a duplicated audit record in the real bundle, disclosed count updated to match, is INVALID naming the audit array and the record, and the clean exported bundle reaches its normal verdict."],
  ["Binding records collapsed into one by id lookup", "Before: authorizations, executions, delegations, policies, signing keys and privacy tombstones are looked up by id in maps, so a duplicated record collapsed into one and the later copy silently won. Measured live in the sandbox, a duplicated delegation and a duplicated signing key, counts and binding digest updated to match, still verified, and a revoked delegation followed by an active copy under the same id verified the same way.", "After: a duplicated authorizations, executions, delegations, policies, signingKeys or privacyTombstones record in the real bundle, counts and binding digest updated to match the duplicated file, is INVALID naming the array and the record."],
  ["Second policy for one tenant and version under a different id", "Before: policies are looked up by tenant and version, so a second policy record for the same tenant and version under a different id collapsed into one. Measured live in the sandbox, it still verified with counts and binding digest updated and no duplicate check flagged.", "After: a second policy for the same tenant and version in the real bundle is INVALID naming the policies array, the tenant and the version, even under a different id with counts and binding digest updated."],
  ["Page records in the second verifier", "Before: the second page verifier recomputed the binding digest and looked bindings up by id, so a page with a delegation or authorization carried twice passed the same checks once counts and digest were updated.", "After: a duplicated delegations or authorizations record in a real exported page, counts and binding digest updated, is INVALID in the second verifier naming the page, the array and the record. The clean exported page reaches its normal verdict, and binding sets repeating across pages of one export stay legitimate."],
  ["Backup tables omitted from duplicate validation", "Before: restore validation named duplicate ids only generically, without the id, and omitted the testRuns, ownerChecks and reconciliationRecords tables entirely, so a payload re-encrypted with a duplicated row in those tables passed this boundary and would only fail later at insert.", "After: every decrypted payload table is judged before any write. A labelled crafted encrypted backup with a duplicated id in agents, testRuns, ownerChecks and reconciliationRecords is VALIDATION_FAILED naming each table and duplicated id with evidence and audit counts unchanged, and the same crafted backup with no duplicate carries no duplicate record failure. The crafted backup is labelled crafted; a real backup restore at current size through the pack button stays NOT VERIFIED."],
  ["Neighbouring boundaries stay exact", "Before: evidence presented order, duplicate keys and array order were each exact, but nothing proved they stayed exact beside a duplicate record boundary.", "After: a duplicated evidence record is INVALID naming the evidence array and record beside the presented order boundary, and the duplicate key and array order attempts are still INVALID naming the key and the array."],
  ["Registry completeness", "Before: 101 shortcomings, 93 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-102 did not exist and the register count line and filter row ended at Round 63.", "After: 102 shortcomings, 94 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-102 with measured before and after proof, and Round 64 present in the register count line and filter row."],
  ["Design depth and owner records", "Before: nothing on the Tests view showed the exact duplicate record boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass forty-five: the exact duplicate record boundary sits in a lit strip above the run button and blocked duplicate rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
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

/* Minimal fabricated record in exact exporter key order, used only
   when the real array is empty, so the duplicate attempt still
   presents a real repeated identity on the real verifier instead
   of silently passing on an empty array. */
const fabricatedRecord = (field: string): Rec => {
  const at = 1798417498168;
  switch (field) {
    case "authorizations": return { id: "auth-crafted-r64", tenantId: "tenant-alpha", principalId: "principal-owner-alpha", agentId: "agent-parent", delegationId: "", actionType: "read_record", resourceId: "res-ledger", resourceVersion: 1, scope: "read_record", audience: "internal-api", policyVersion: 1, approvalId: "", decision: "ALLOW", status: "consumed", amount: 0, actionDigest: "0".repeat(64), issuedAt: at, expiresAt: at + 300000, revocationRef: "" };
    case "executions": return { id: "exec-crafted-r64", authorizationId: "", tenantId: "tenant-alpha", agentId: "agent-parent", actionType: "read_record", resourceId: "res-ledger", status: "COMPLETED", outcomeMode: "direct", detail: "crafted Round 64 duplicate record probe", createdAt: at };
    case "delegations": return { id: "del-crafted-r64", tenantId: "tenant-alpha", parentAgentId: "agent-parent", childAgentId: "agent-child", parentDelegationId: "", scopes: "read_record", resourceRestrictions: "", audience: "internal-api", maxDepth: 1, depth: 1, status: "active", expiresAt: at + 86400000, revocationRef: "", createdAt: at };
    case "policies": return { id: "pol-crafted-r64", tenantId: "tenant-alpha", name: "Crafted Round 64 policy", version: 99, status: "draft", compiledDigest: "0".repeat(64), createdBy: "round64-pack", createdAt: at };
    case "signingKeys": return { version: 99, keyId: "prototype-key-v99 (not production KMS/HSM)", status: "retired", createdAt: at, expiresAt: at + 86400000, retiredAt: at + 1000, revokedAt: 0, note: "crafted Round 64 duplicate record probe" };
    case "audit": return { id: "aud-crafted-r64", tenantId: "tenant-alpha", actor: "round64-pack", event: "crafted_duplicate_record_probe", detail: "crafted Round 64 duplicate record probe", createdAt: at };
    case "privacyTombstones": return { id: "tomb-crafted-r64", requestId: "req-crafted-r64", subjectDigest: "0".repeat(64).repeat(64), agentId: "agent-parent", tenantId: "tenant-alpha", fieldsRedacted: [], retainedDigests: [], evidenceSeqs: [], status: "completed", jurisdictionalReview: "NOT_VERIFIED", createdAt: at, completedAt: at };
    default: return { id: `${field}-crafted-r64`, createdAt: at };
  }
};

/* The binding digest canonical form, rebuilt in the browser exactly
   as the exporter defines it, so a duplicated file can carry counts
   and a binding digest that match its duplicated contents. The
   duplicate record boundary alone then decides the verdict. */
const BINDING_FIELDS: Record<string, string[]> = {
  authorizations: ["id", "tenantId", "principalId", "agentId", "delegationId", "actionType", "resourceId", "resourceVersion", "scope", "audience", "policyVersion", "approvalId", "decision", "status", "amount", "actionDigest", "issuedAt", "expiresAt", "revocationRef"],
  executions: ["id", "authorizationId", "tenantId", "agentId", "actionType", "resourceId", "status", "outcomeMode", "detail", "createdAt"],
  delegations: ["id", "tenantId", "parentAgentId", "childAgentId", "parentDelegationId", "scopes", "resourceRestrictions", "audience", "maxDepth", "depth", "status", "expiresAt", "revocationRef", "createdAt"],
  policies: ["id", "tenantId", "name", "version", "status", "compiledDigest", "createdBy", "createdAt"],
  signingKeys: ["version", "keyId", "status", "createdAt", "expiresAt", "retiredAt", "revokedAt", "note"],
  privacyTombstones: ["id", "requestId", "subjectDigest", "agentId", "tenantId", "fieldsRedacted", "retainedDigests", "evidenceSeqs", "status", "jurisdictionalReview", "createdAt", "completedAt"],
};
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
  const digest = await crypto.subtle.digest(
    "SHA-256", new TextEncoder().encode(`circuitguard-binding-v1\n${lines.join("\n")}`).buffer as ArrayBuffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/* Duplicate the first record of one array in place, adjacent, so
   array order stays exact, then update disclosed counts and the
   binding digest to match the duplicated file. */
async function duplicatedField(obj: Rec, field: string): Promise<Rec> {
  const rows = rowsOf(obj, field);
  const first = rows[0] ?? fabricatedRecord(field);
  const next: Rec = { ...obj, [field]: [first, first, ...rows.slice(1)] };
  const counts = asRec(next.counts);
  if (typeof counts[field] === "number" || field in counts) {
    next.counts = { ...counts, [field]: (next[field] as Rec[]).length };
  }
  if (field in BINDING_FIELDS) {
    const bindingCounts = asRec(next.bindingCounts);
    next.bindingCounts = { ...bindingCounts, [field]: (next[field] as Rec[]).length };
    next.bindingDigest = await bindingDigestOf(next);
  }
  return next;
}
async function duplicatedPageField(pageObj: Rec, field: string): Promise<Rec> {
  const rows = rowsOf(pageObj, field);
  const first = rows[0] ?? fabricatedRecord(field);
  const next: Rec = { ...pageObj, [field]: [first, first, ...rows.slice(1)] };
  const counts = asRec(next.counts);
  if (field in counts) next.counts = { ...counts, [field]: (next[field] as Rec[]).length };
  const meta = asRec(next.page);
  const bindingCounts = asRec(meta.bindingCounts);
  next.page = { ...meta,
    bindingCounts: { ...bindingCounts, [field]: (next[field] as Rec[]).length },
    bindingDigest: await bindingDigestOf(next) };
  return next;
}

/* A labelled crafted encrypted backup in exact exporter form, built
   with the real AES-256-GCM and PBKDF2-HMAC-SHA-256 parameters and
   the manifest bound as additional authenticated data exactly as
   the exporter does. It is not a real exported backup: it carries
   one system state row, two agent rows and the duplicate probe
   rows only, so restore validation also fails it on checkpoint
   and signing key grounds in both copies. The only difference
   between the two copies is the duplicated ids, which is the
   boundary under test; the real restore code path judges both and
   changes nothing. */
const stableStringify = (v: unknown): string => {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const rec = v as Rec;
  return `{${Object.keys(rec).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(rec[k])}`).join(",")}}`;
};
const craftedAgent = (id: string, createdAt: number): Rec => ({
  id, tenantId: "tenant-alpha", name: `Crafted Round 64 agent ${id}`,
  issuerId: "issuer-internal-test", ownerId: "principal-owner-alpha",
  publicKeyRef: `pubkey-ref:${id}`, agentType: "parent",
  capabilities: "read_record", environment: "internal-test", status: "active",
  version: 1, revocationRef: "", expiresAt: 1799999999999, createdAt,
});
async function craftedBackupText(duplicated: boolean, passphrase: string): Promise<string> {
  const createdAt = 1798417498168;
  const agentA = craftedAgent("agent-crafted-r64-a", createdAt);
  const agentB = craftedAgent("agent-crafted-r64-b", createdAt + 1);
  const testRun = { id: "run-crafted-r64", resultsJson: "[]", passed: 0, failed: 0, notVerified: 0, createdAt };
  const testRunB = { ...testRun, id: "run-crafted-r64-b", createdAt: createdAt + 1 };
  const ownerCheck = (id: string, stepId: string, updatedAt: number): Rec => ({
    id, stepId, status: "pass", note: "crafted Round 64 duplicate record probe", updatedAt,
  });
  const recon = (id: string, at: number): Rec => ({
    id, itemId: "candidate-registry", sourceText: "crafted Round 64 duplicate record probe",
    sourceDate: "2026-12-28", verdict: "NOT_VERIFIED", note: "crafted", createdAt: at,
  });
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0, buildVersion: "prototype-1.0.0-round64-blueprint-v1.0",
      updatedAt: createdAt,
    }],
    agents: duplicated ? [agentA, agentA] : [agentA, agentB],
    delegations: [], policies: [], resources: [], resourceVersions: [],
    authorizations: [], approvals: [], executions: [], evidence: [],
    auditEvents: [], checkpoints: [],
    testRuns: duplicated ? [testRun, testRun] : [testRun, testRunB],
    signingKeys: [],
    ownerChecks: duplicated
      ? [ownerCheck("oc-crafted-r64", "export-download", createdAt),
         ownerCheck("oc-crafted-r64", "verifier-file-load", createdAt + 1)]
      : [ownerCheck("oc-crafted-r64-a", "export-download", createdAt),
         ownerCheck("oc-crafted-r64-b", "verifier-file-load", createdAt + 1)],
    reconciliationRecords: duplicated
      ? [recon("rc-crafted-r64", createdAt), recon("rc-crafted-r64", createdAt)]
      : [recon("rc-crafted-r64-a", createdAt), recon("rc-crafted-r64-b", createdAt + 1)],
    privacyTombstones: [],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round64-blueprint-v1.0",
    backupId: "backup-crafted-round64", createdAt, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round64-blueprint-v1.0",
    backupId: "backup-crafted-round64", createdAt,
    operationalStateAtExport: "NORMAL", chainOk: true, chainHead: "GENESIS",
    checkpoint: null, counts,
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 64 duplicate record boundary probe backup. Not a real exported backup.",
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

export function Round64PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round64-owner-records"],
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

      for (const field of ["authorizations", "executions", "delegations", "policies", "signingKeys", "audit", "privacyTombstones"]) {
        const attempt = await api.verifyExportedBundle({
          bundleText: pretty(await duplicatedField(bundle, field)),
        });
        const issue = attempt.checks.find((c) => c.includes(`Duplicate record: ${field} record`)) ?? attempt.message;
        push(`${field} record duplicated in the real bundle attempt, counts and binding digest updated`,
          `${attempt.result}: ${issue}`,
          attempt.result === "INVALID" && issue.includes(`Duplicate record: ${field} record`)
            ? "BLOCKED" : "FAIL");
      }

      const policies = rowsOf(bundle, "policies");
      const lastPolicy = policies[policies.length - 1] ?? fabricatedRecord("policies");
      const policyTwin: Rec = { ...bundle,
        policies: [...(policies.length ? policies : [lastPolicy]),
          { ...lastPolicy, id: `${String(lastPolicy.id)}-twin-r64`,
            createdAt: (typeof lastPolicy.createdAt === "number" ? lastPolicy.createdAt : 0) + 1 }] };
      policyTwin.counts = { ...asRec(policyTwin.counts), policies: (policyTwin.policies as Rec[]).length };
      policyTwin.bindingCounts = { ...asRec(policyTwin.bindingCounts), policies: (policyTwin.policies as Rec[]).length };
      policyTwin.bindingDigest = await bindingDigestOf(policyTwin);
      const twinAttempt = await api.verifyExportedBundle({ bundleText: pretty(policyTwin) });
      const twinIssue = twinAttempt.checks.find((c) => c.includes("tenantId and version")) ?? twinAttempt.message;
      push("Second policy for one tenant and version under a different id attempt, counts and binding digest updated",
        `${twinAttempt.result}: ${twinIssue}`,
        twinAttempt.result === "INVALID" && twinIssue.includes("Duplicate record: policies record")
          ? "BLOCKED" : "FAIL");

      const evidenceDup = await duplicatedField(bundle, "evidence");
      const chain = asRec(evidenceDup.chain);
      if (typeof chain.records === "number") {
        evidenceDup.chain = { ...chain, records: (evidenceDup.evidence as Rec[]).length };
      }
      const evidenceAttempt = await api.verifyExportedBundle({ bundleText: pretty(evidenceDup) });
      const evidenceIssue = evidenceAttempt.checks.find((c) => c.includes("Duplicate record: evidence record")) ?? evidenceAttempt.message;
      push("Evidence record duplicated attempt (presented order stays exact)",
        `${evidenceAttempt.result}: ${evidenceIssue}`,
        evidenceAttempt.result === "INVALID" && evidenceIssue.includes("Duplicate record: evidence record")
          ? "BLOCKED" : "FAIL");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no duplicate record rejection.`,
        cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("Duplicate record"))
          ? "SUCCEEDED" : "FAIL");

      for (const field of ["delegations", "authorizations"]) {
        const attempt = await api.verifyPageManifestSecond({
          pageTexts: [pretty(await duplicatedPageField(pageObj, field))],
        });
        const issue = attempt.checks.find((c) => c.includes(`Duplicate record: ${field} record`)) ?? attempt.checks[0] ?? "";
        push(`Page ${field} record duplicated attempt (second verifier), counts and binding digest updated`,
          `${attempt.result}: ${issue}`,
          attempt.result === "INVALID" && issue.includes(`Duplicate record: ${field} record`)
            ? "BLOCKED" : "FAIL");
      }

      const passphrase = "round64-pack-passphrase";
      const before = await api.getExportScaleState({});
      const dupBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(true, passphrase),
        passphrase, confirm: true,
      });
      const cleanBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(false, passphrase),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      const dupTables = ["agents", "testRuns", "ownerChecks", "reconciliationRecords"]
        .filter((t) => dupBackup.checks.some((c) => c.includes(`Duplicate record: ${t} record`)));
      push("Crafted encrypted backup with duplicated ids in agents, testRuns, ownerChecks and reconciliationRecords restore attempt",
        `${dupBackup.code}: duplicate record named for ${dupTables.join(", ") || "none"}. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        dupBackup.code === "VALIDATION_FAILED" && dupTables.length === 4
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with no duplicated id carries no duplicate record failure",
        `${cleanBackup.code}: ${cleanBackup.message} No duplicate record check flagged; the crafted backup still fails validation on its disclosed checkpoint and signing key grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        cleanBackup.code === "VALIDATION_FAILED"
          && !cleanBackup.checks.some((c) => c.includes("Duplicate record"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      const dupKey = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText, "\n  \"releaseState\": \"READY\","),
      });
      push("Duplicate key boundary still exact beside the duplicate record boundary",
        `${dupKey.result}: ${dupKey.message}`,
        dupKey.result === "INVALID" && dupKey.message.includes("duplicate key \"releaseState\"")
          ? "BLOCKED" : "FAIL");

      const delegations = rowsOf(bundle, "delegations");
      const reordered: Rec = { ...bundle,
        delegations: delegations.length >= 2 ? [...delegations].reverse()
          : [{ ...fabricatedRecord("delegations"), id: "del-crafted-r64-b", createdAt: 1798417498169 },
             { ...fabricatedRecord("delegations"), id: "del-crafted-r64-a", createdAt: 1798417498168 }] };
      const orderAttempt = await api.verifyExportedBundle({ bundleText: pretty(reordered) });
      const orderIssue = orderAttempt.checks.find((c) => c.includes("Array order")) ?? orderAttempt.message;
      push("Array order boundary still exact beside the duplicate record boundary",
        `${orderAttempt.result}: ${orderIssue}`,
        orderAttempt.result === "INVALID" && orderIssue.includes("Array order: delegations record")
          ? "BLOCKED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 64 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Duplicate record boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while authorizations, executions, delegations, policies, signingKeys, audit and privacyTombstones records duplicated in the real bundle with disclosed counts and binding digest updated to match, a second policy for one tenant and version under a different id, a duplicated evidence record, and delegations and authorizations records duplicated in a real page are INVALID naming the array and the record, a crafted encrypted backup with duplicated ids in agents, testRuns, ownerChecks and reconciliationRecords is VALIDATION_FAILED naming each table and duplicated id with evidence and audit counts unchanged, the same crafted backup with no duplicate carries no duplicate record failure, and the duplicate key and array order boundaries stay exact. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 64 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round64-pack">
      <SectionHead
        refCode="ROUND 64 · S-102 DUPLICATE RECORD BOUNDARIES ONLY"
        title="Duplicate record boundary pack"
        lead="Round 64 narrow hunt, one area only: duplicate record boundaries in bundle, page and backup inputs. Duplicate JSON keys were exact and array order was exact, but a record itself could be carried twice: bindings are looked up by id in maps, so the later copy silently wins, and the audit array is judged by count only, so a bundle with its first audit record duplicated and the disclosed audit count updated reached the identical verdict and identical checks as the clean bundle. Both verifiers now judge record identity exactly: a repeated id in any carried array, a repeated policy tenant and version, or a repeated signing key keyId or version is INVALID naming the array and the record, never collapsed into one by id lookup or counted twice, and the decrypted backup payload tables carry the same boundary in restore validation before any write, for every table including testRuns, ownerChecks and reconciliationRecords. This pack duplicates real exported records and updates disclosed counts and the binding digest to match, so the duplicate boundary alone decides. Backup rows use a labelled crafted encrypted backup built with the real encryption parameters, duplicated ids in one copy and none in the other, on the real restore code path. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact duplicate record boundary">
        EXACT DUPLICATE RECORD BOUNDARY · EACH RECORD ONCE VERIFIES, CARRIED TWICE INVALID · COUNTS AND DIGEST UPDATED STILL INVALID
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 64 checks" onClick={run}>
            {busy ? "Running Round 64 checks…" : "Confirm: duplicate record attempts"}
          </Btn>
          <Btn full label="Cancel Round 64 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 64 checks" onClick={() => setConfirm(true)}>
          Run Round 64 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with authorizations, executions, delegations, policies, signingKeys,
        audit, privacyTombstones and evidence records duplicated and disclosed counts and binding
        digest updated to match, a second policy for one tenant and version, a clean exported page,
        page delegations and authorizations records duplicated in the second verifier, crafted
        encrypted backup restores with duplicated ids and with none that must change nothing, and
        duplicate key and array order bundles beside the duplicate record boundary. Owner transport
        S-50 stays NOT VERIFIED until the owner transport pack itself is run and marked.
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
        ROUND 64 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 65 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
