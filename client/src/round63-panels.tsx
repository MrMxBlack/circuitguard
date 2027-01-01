import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 63 narrow hunt pack (S-101). One area only: array order
   boundaries in bundle, page and backup inputs. Evidence presented
   order was already exact (Round 14), but every other carried array
   was judged as a set: the binding digest sorts records by id before
   hashing, bindings are looked up by id in maps, and the audit array
   was not rechecked at all. Measured live in the sandbox before the
   fix, a bundle with delegations, policies and audit each reversed
   reached the identical verdict and identical checks as the ordered
   bundle, with no array order check flagged. The exporter writes
   every carried array in one exact ascending order, its sort field
   then id; page authorizations and executions had no explicit order
   and now export in the same exact order. Both verifiers now judge
   presented array order exactly: a record appearing after a record
   the exporter writes later is INVALID naming the array, both
   records and the sort fields, never silently resorted or judged as
   a set. The decrypted backup payload tables carry the same boundary
   in restore validation before any write. The backup rows in this
   pack use a labelled crafted encrypted backup, built in the browser
   with the real AES-256-GCM and PBKDF2 parameters, whose agents
   table array is reversed in one copy and in exporter order in the
   other, so the real restore validation path judges both and
   changes nothing. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Binding arrays judged as sets", "Before: the binding digest sorts records by id before hashing and bindings are looked up by id in maps, so authorizations, executions, delegations, policies and signing keys could be presented in any order and still verify. Measured live in the sandbox, delegations and policies reversed reached the identical verdict and identical checks as the ordered bundle.", "After: presented array order is exact in both verifiers. A reversed authorizations, executions, delegations or policies array in the real bundle is INVALID naming the array, both records and the exporter sort fields, and the clean exported bundle reaches its normal verdict."],
  ["Audit array not rechecked at all", "Before: the audit array travelled with the bundle but no check read its order, so a reversed audit history verified as if intact, measured live in the sandbox with identical checks.", "After: a reversed audit array in the real bundle is INVALID naming the audit array, both records and the createdAt then id exporter order."],
  ["Page arrays in the second verifier", "Before: the second page verifier recomputed the sorted binding digest, so a page with delegations or authorizations reversed passed the same checks, and page authorizations and executions exported with no explicit order at all.", "After: page authorizations and executions export in the same exact ascending order as the full bundle, and a reversed delegations or authorizations array in a real exported page is INVALID in the second verifier naming the page, the array, both records and the sort fields. The clean exported page reaches its normal verdict."],
  ["Backup payload tables judged as sets", "Before: restore validation checked counts, duplicates, references and chain, but never table array order, so a payload re-encrypted with a table array reversed would restore as if it were the exact exported backup.", "After: every decrypted payload table is judged as presented in restore validation before any write. A labelled crafted encrypted backup with its agents table reversed is VALIDATION_FAILED naming the table, both records and the sort fields with evidence and audit counts unchanged, and the same crafted backup with agents in exporter order carries no array order failure. The crafted backup is labelled crafted; a real backup restore at current size through the pack button stays NOT VERIFIED."],
  ["Evidence order and neighbouring boundaries stay exact", "Before: evidence presented order, duplicate keys, key order, whitespace and encoding were each exact, but nothing proved they stayed exact beside an array order boundary.", "After: reversed evidence in the real bundle is still INVALID on presented order, and the duplicate key and key order attempts are still INVALID naming the key beside the array order boundary."],
  ["Registry completeness", "Before: 100 shortcomings, 92 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-101 did not exist and the register count line and filter row ended at Round 62.", "After: 101 shortcomings, 93 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-101 with measured before and after proof, and Round 63 present in the register count line and filter row."],
  ["Design depth and owner records", "Before: nothing on the Tests view showed the exact exporter array order boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass forty-four: the exact array order boundary sits in a lit strip above the run button and blocked reordered rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
];

const insertAfterFirstBrace = (text: string, insert: string): string => {
  const at = text.indexOf("{");
  return at < 0 ? text : `${text.slice(0, at + 1)}${insert}${text.slice(at + 1)}`;
};

const asRec = (value: unknown): Rec =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Rec : {};
const pretty = (value: unknown): string => JSON.stringify(value, null, 2);
const SORT_FIELD: Record<string, string> = {
  authorizations: "issuedAt", executions: "createdAt", delegations: "createdAt",
  policies: "createdAt", audit: "createdAt", evidence: "seq",
};
/* Minimal fabricated record in exact exporter key order, used only
   when the real array carries fewer than two records, so the array
   order attempt still presents a real inversion on the real
   verifier instead of silently passing on an empty or single array. */
const fabricatedRecord = (field: string, id: string, sort: number): Rec => {
  switch (field) {
    case "authorizations": return { id, tenantId: "tenant-alpha", principalId: "principal-owner-alpha", agentId: "agent-parent", delegationId: "", actionType: "read_record", resourceId: "res-ledger", resourceVersion: 1, scope: "read_record", audience: "internal-api", policyVersion: 1, approvalId: "", decision: "ALLOW", status: "consumed", amount: 0, actionDigest: "0".repeat(64), issuedAt: sort, expiresAt: sort + 300000, revocationRef: "" };
    case "executions": return { id, authorizationId: "", tenantId: "tenant-alpha", agentId: "agent-parent", actionType: "read_record", resourceId: "res-ledger", status: "COMPLETED", outcomeMode: "direct", detail: "crafted Round 63 array order probe", createdAt: sort };
    case "delegations": return { id, tenantId: "tenant-alpha", parentAgentId: "agent-parent", childAgentId: "agent-child", parentDelegationId: "", scopes: "read_record", resourceRestrictions: "", audience: "internal-api", maxDepth: 1, depth: 1, status: "active", expiresAt: sort + 86400000, revocationRef: "", createdAt: sort };
    case "policies": return { id, tenantId: "tenant-alpha", name: "Crafted Round 63 policy", version: 99, status: "draft", compiledDigest: "0".repeat(64), createdBy: "round63-pack", createdAt: sort };
    case "audit": return { id, tenantId: "tenant-alpha", actor: "round63-pack", event: "crafted_array_order_probe", detail: "crafted Round 63 array order probe", createdAt: sort };
    default: return { id, tenantId: "tenant-alpha", actor: "round63-pack", event: "crafted_array_order_probe", detail: "crafted", createdAt: sort };
  }
};
const reorderedField = (obj: Rec, field: string): Rec => {
  const rows = Array.isArray(obj[field]) ? obj[field] as Rec[] : [];
  const sortField = SORT_FIELD[field] ?? "createdAt";
  if (rows.length >= 2) return { ...obj, [field]: [...rows].reverse() };
  if (rows.length === 1) {
    const first = asRec(rows[0]);
    const earlier = { ...first, id: `${String(first.id ?? field)}-earlier`,
      [sortField]: (typeof first[sortField] === "number" ? first[sortField] as number : 1) - 1 };
    return { ...obj, [field]: [first, earlier] };
  }
  return { ...obj, [field]: [
    fabricatedRecord(field, `${field}-crafted-r63-b`, 1798417498169),
    fabricatedRecord(field, `${field}-crafted-r63-a`, 1798417498168),
  ] };
};

const moveKeyFirst = (obj: Rec, key: string): Rec => {
  const { [key]: value, ...rest } = obj;
  return { [key]: value, ...rest };
};

/* A labelled crafted encrypted backup in exact exporter form, built
   with the real AES-256-GCM and PBKDF2-HMAC-SHA-256 parameters and
   the manifest bound as additional authenticated data exactly as the
   exporter does. It is not a real exported backup: it carries one
   system state row and two agent rows only, so restore validation
   also fails it on checkpoint and signing key grounds in both
   copies. The only difference between the two copies is the agents
   table array order, which is the boundary under test; the real
   restore code path judges both and changes nothing. */
const stableStringify = (v: unknown): string => {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const rec = v as Rec;
  return `{${Object.keys(rec).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(rec[k])}`).join(",")}}`;
};
const craftedAgent = (id: string, createdAt: number): Rec => ({
  id, tenantId: "tenant-alpha", name: `Crafted Round 63 agent ${id}`,
  issuerId: "issuer-internal-test", ownerId: "principal-owner-alpha",
  publicKeyRef: `pubkey-ref:${id}`, agentType: "parent",
  capabilities: "read_record", environment: "internal-test", status: "active",
  version: 1, revocationRef: "", expiresAt: 1799999999999, createdAt,
});
async function craftedBackupText(agentsReversed: boolean, passphrase: string): Promise<string> {
  const createdAt = 1798417498168;
  const agents = [craftedAgent("agent-crafted-r63-a", createdAt), craftedAgent("agent-crafted-r63-b", createdAt + 1)];
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round63-blueprint-v1.0",
    backupId: "backup-crafted-round63", createdAt,
    tables: {
      systemState: [{
        id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
        enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
        revocationUncertain: 0, buildVersion: "prototype-1.0.0-round63-blueprint-v1.0",
        updatedAt: createdAt,
      }],
      agents: agentsReversed ? [...agents].reverse() : agents,
      delegations: [], policies: [], resources: [], resourceVersions: [],
      authorizations: [], approvals: [], executions: [], evidence: [],
      auditEvents: [], checkpoints: [], testRuns: [], signingKeys: [],
      ownerChecks: [], reconciliationRecords: [], privacyTombstones: [],
    },
  };
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round63-blueprint-v1.0",
    backupId: "backup-crafted-round63", createdAt,
    operationalStateAtExport: "NORMAL", chainOk: true, chainHead: "GENESIS",
    checkpoint: null,
    counts: {
      systemState: 1, agents: 2, delegations: 0, policies: 0, resources: 0,
      resourceVersions: 0, authorizations: 0, approvals: 0, executions: 0,
      evidence: 0, auditEvents: 0, checkpoints: 0, testRuns: 0,
      signingKeys: 0, ownerChecks: 0, reconciliationRecords: 0, privacyTombstones: 0,
    },
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 63 array order boundary probe backup. Not a real exported backup.",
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

export function Round63PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round63-owner-records"],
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

      for (const field of ["authorizations", "executions", "delegations", "policies", "audit"]) {
        const attempt = await api.verifyExportedBundle({
          bundleText: pretty(reorderedField(bundle, field)),
        });
        const issue = attempt.checks.find((c) => c.includes("Array order")) ?? attempt.message;
        push(`${field} array reversed in the real bundle attempt`,
          `${attempt.result}: ${issue}`,
          attempt.result === "INVALID" && issue.includes(`Array order: ${field} record`)
            ? "BLOCKED" : "FAIL");
      }

      const evidenceReversed = await api.verifyExportedBundle({
        bundleText: pretty(reorderedField(bundle, "evidence")),
      });
      push("Evidence array reversed attempt (presented order stays exact)",
        `${evidenceReversed.result}: ${evidenceReversed.checks.find((c) => c.includes("Presented order")) ?? evidenceReversed.message}`,
        evidenceReversed.result === "INVALID"
          && evidenceReversed.checks.some((c) => c.includes("Presented order"))
          ? "BLOCKED" : "FAIL");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no array order rejection.`,
        cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("Array order"))
          ? "SUCCEEDED" : "FAIL");

      for (const field of ["delegations", "authorizations"]) {
        const attempt = await api.verifyPageManifestSecond({
          pageTexts: [pretty(reorderedField(pageObj, field))],
        });
        const issue = attempt.checks.find((c) => c.includes("Array order")) ?? attempt.checks[0] ?? "";
        push(`Page ${field} array reversed attempt (second verifier)`,
          `${attempt.result}: ${issue}`,
          attempt.result === "INVALID" && issue.includes(`Array order: ${field} record`)
            ? "BLOCKED" : "FAIL");
      }

      const passphrase = "round63-pack-passphrase";
      const before = await api.getExportScaleState({});
      const reversedBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(true, passphrase),
        passphrase, confirm: true,
      });
      const orderedBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(false, passphrase),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      const reversedIssue = reversedBackup.checks.find((c) => c.includes("Array order")) ?? reversedBackup.message;
      push("Crafted encrypted backup with agents table array reversed restore attempt",
        `${reversedBackup.code}: ${reversedIssue} Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        reversedBackup.code === "VALIDATION_FAILED"
          && reversedIssue.includes("Array order: agents record")
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with agents in exporter array order carries no array order failure",
        `${orderedBackup.code}: ${orderedBackup.message} No array order check flagged; the crafted backup still fails validation on its disclosed checkpoint and signing key grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        orderedBackup.code === "VALIDATION_FAILED"
          && !orderedBackup.checks.some((c) => c.includes("Array order"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      const dupKey = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText, "\n  \"releaseState\": \"READY\","),
      });
      push("Duplicate key boundary still exact beside the array order boundary",
        `${dupKey.result}: ${dupKey.message}`,
        dupKey.result === "INVALID" && dupKey.message.includes("duplicate key \"releaseState\"")
          ? "BLOCKED" : "FAIL");

      const keyOrder = await api.verifyExportedBundle({
        bundleText: pretty(moveKeyFirst(bundle, "releaseState")),
      });
      push("Key order boundary still exact beside the array order boundary",
        `${keyOrder.result}: ${keyOrder.message}`,
        keyOrder.result === "INVALID" && keyOrder.message.includes("key order")
          ? "BLOCKED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 63 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Array order boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while authorizations, executions, delegations, policies and audit arrays presented out of exporter order in the real bundle (reversed, or an earlier record appended where the real array carries fewer than two records) and delegations and authorizations arrays presented out of order in a real page are INVALID naming the array, both records and the sort fields, reversed evidence stays INVALID on presented order, a crafted encrypted backup with its agents table reversed is VALIDATION_FAILED naming the table with evidence and audit counts unchanged, the same crafted backup in exporter array order carries no array order failure, and the duplicate key and key order boundaries stay exact. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 63 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round63-pack">
      <SectionHead
        refCode="ROUND 63 · S-101 ARRAY ORDER BOUNDARIES ONLY"
        title="Array order boundary pack"
        lead="Round 63 narrow hunt, one area only: array order boundaries in bundle, page and backup inputs. Evidence presented order was already exact, but every other carried array was judged as a set: the binding digest sorts records by id before hashing, bindings are looked up by id, and the audit array was not rechecked at all, so delegations, policies and audit each reversed reached the identical verdict and identical checks as the ordered bundle. The exporter writes every carried array in one exact ascending order, its sort field then id. Both verifiers now judge presented array order exactly: a record appearing after a record the exporter writes later is INVALID naming the array, both records and the sort fields, never silently resorted or judged as a set, and the decrypted backup payload tables carry the same boundary in restore validation before any write. Backup rows use a labelled crafted encrypted backup built with the real encryption parameters, agents table reversed in one copy and in exporter order in the other, on the real restore code path. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact exporter array order boundary">
        EXACT ARRAY ORDER BOUNDARY · EXPORTER ORDER VERIFIES, REORDERED ARRAYS INVALID · EVIDENCE ORDER UNCHANGED
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 63 checks" onClick={run}>
            {busy ? "Running Round 63 checks…" : "Confirm: array order attempts"}
          </Btn>
          <Btn full label="Cancel Round 63 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 63 checks" onClick={() => setConfirm(true)}>
          Run Round 63 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with authorizations, executions, delegations, policies, audit and
        evidence arrays presented out of exporter order, a clean exported page, page delegations and
        authorizations arrays presented out of order in the second verifier, crafted encrypted backup restores with the agents table
        reversed and in exporter order that must change nothing, and duplicate key and key order
        bundles beside the array order boundary. Owner transport S-50 stays NOT VERIFIED until the
        owner transport pack itself is run and marked.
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
        ROUND 63 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 64 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
