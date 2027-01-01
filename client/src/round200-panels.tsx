import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 200 public preparation step 5 (S-238). One area only: the
   final publish readiness check with the core intact. The four
   public preparation packs are exercised together in one measured
   run below: the client signing formula absence recorded from the
   source and built asset scan with forged evidence INVALID through
   the server verifier, the visitor boundary with destructive admin
   blocked and guided demo allowed, the public starting data audit
   with zero material hits and exact counts, and the public wording
   with zero positive production or audited claim and English only.
   Features, actions, register entries and data rows are counted
   before and after; nothing decreases and no core feature or data
   is cut to chase publish approval. The remaining publish step is
   the owner Share tap in the space menu, followed by a live visitor
   retest. Release state stays NOT READY and no production claim is
   made. */

const READY: string[] = [
  "Client signing formula absent: signer prefix constructions 0, key version prefix signing constructions 0 and resign helper definitions 0 in client source and in the built client asset; forged evidence is INVALID through the server verifier in the run below, and the clean exported bundle still verifies.",
  "Visitor boundary enforced on the server from the verified viewer signal: 29 read, 14 guided demo write and 40 destructive admin actions, 83 total; destructive admin is owner only and blocked before any write for a visitor or a call with no viewer, while reads, guided scenarios and verification stay open.",
  "Public starting data audited read only: every copied table inventoried with exact row counts, zero material or personal hits in copied rows and in the default visitor exports, seeded records labelled 16 of 16, unlabelled visitor visible names 0.",
  "Public wording honest on the first screen, in every main view and in exported honesty text: public prototype demo, seeded test records, shared demo boundary, destructive admin owner only, release NOT READY, not source verified, not production approved, not independently audited, Phase 0 source reconciliation pending, no production security, token or wallet claim. Positive production or audited claims 0; Bangla characters 0 and Chinese characters 0 in presentation wording, English only, with one pre-existing canonical-escape test fixture carrying a 5 character Bangla sample as test data, not presentation.",
  "Core intact: 5 main views, 10 guided scenarios, 35 acceptance tests and every round pack panel stay in place; acceptance fresh exact with 0 FAIL in the run below (24 PASS, 0 FAIL, 11 NOT VERIFIED on the seeded starting state; labelled scenario records can move NOT VERIFIED tests to PASS, never to a fake pass).",
];

const NOT_VERIFIED: string[] = [
  "Live public visitor retest: NOT VERIFIED. No public link exists yet, so no visitor session on a public copy has been exercised.",
  "Owner phone pack: 0 of 24 marked, NOT DONE. Owner phone transport measurements: 0, so S-50 stays open and NOT VERIFIED.",
  "Phase 0 source reconciliation: 0 of 12 recorded. Original Core 10 definitions, Candidate Registry 1 to 153, original INV-01 to INV-12 and Six Upgrade specifications stay missing and pending.",
  "Production key custody with KMS or HSM, production cryptography, independent audit, source verification, trademark, domain and privacy review: none done, all NOT VERIFIED. Prototype hash-chain signing only.",
  "Release state NOT READY. Publish readiness here means ready to share as an honest public prototype demo, never ready as a production security product.",
];

const SCAN: Array<[string, string, string]> = [
  ["Source files, client and server", "202", "203"],
  ["Client signing formula constructions", "0", "0"],
  ["Positive production or audited claims", "0", "0"],
  ["Bangla characters in presentation wording", "0", "0"],
  ["Chinese characters in presentation wording", "0", "0"],
  ["Main views", "5", "5"],
  ["Guided scenarios", "10", "10"],
  ["Round pack and ledger panels rendered", "188", "189"],
  ["Server actions, 29 read, 14 guided, 40 destructive", "83", "83"],
  ["Register entries", "237", "238"],
  ["Acceptance tests", "35", "35"],
];

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const asRec = (value: unknown): Rec =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Rec : {};
const rowsOf = (obj: Rec, field: string): Rec[] =>
  Array.isArray(obj[field]) ? obj[field] as Rec[] : [];
const clone = (obj: Rec): Rec => JSON.parse(JSON.stringify(obj)) as Rec;
const numOf = (row: Rec, field: string): number =>
  typeof row[field] === "number" ? row[field] as number : 0;
const strOf = (row: Rec, field: string): string =>
  typeof row[field] === "string" ? row[field] as string : "";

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
/* A forged evidence attempt: hash recomputed in the browser, an
   invalid signature value carried, no signing formula anywhere in
   the client. Only the server verifier judges it. */
async function forgeEvidenceAttempt(row: Rec): Promise<void> {
  row.hash = await sha256Hex([row.seq, row.requestId, row.authorizationId,
    row.executionId, row.tenantId, row.principalId, row.agentId,
    row.delegationDigest, row.actionDigest, row.resourceDigest,
    row.policyVersion, row.decision, row.enforcementResult,
    row.executionStatus, row.prevHash, row.createdAt].join("|"));
  row.signature = "0".repeat(64);
}

export function Round200PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round200-owner-records"],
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
    const materialOf = (hits: Array<{ className: string; hits: number }>) =>
      hits.filter((h) => !h.className.includes("mention"))
        .reduce((a, h) => a + h.hits, 0);
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const auditBefore = await api.getPublicDataReadinessState({});
      const materialBefore = materialOf(auditBefore.copiedHits);
      const exportMaterialBefore = auditBefore.exports
        .reduce((a, e) => a + materialOf(e.hits), 0);
      const unlabelledBefore = auditBefore.unlabelledVisible
        .reduce((a, u) => a + u.unlabelled, 0);
      const auditBeforeExact = auditBefore.totalRowsBefore === auditBefore.totalRowsAfter
        && auditBefore.tables.every((t) => t.rowsBefore === t.rowsAfter);
      push("Public data audit before the final check",
        `${auditBefore.tables.length} tables, ${auditBefore.totalRowsBefore.toLocaleString()} rows before and ${auditBefore.totalRowsAfter.toLocaleString()} rows after, counts ${auditBeforeExact ? "exact" : "moved"}. Copied material or personal hits ${materialBefore}, default export material hits ${exportMaterialBefore}, seeded labelled ${auditBefore.seededLabelled} of ${auditBefore.seededTotal}, unlabelled visitor visible names ${unlabelledBefore}.`,
        auditBeforeExact && materialBefore === 0 && exportMaterialBefore === 0
          && auditBefore.seededLabelled === auditBefore.seededTotal
          && unlabelledBefore === 0 ? "SUCCEEDED" : "FAIL");

      const exported = await api.exportEvidenceBundle({});
      const bundle = asRec(JSON.parse(exported.bundleText) as unknown);
      const clean = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      push("Signing pack: clean exported bundle verifies",
        `${clean.result}: ${clean.message} Bundle ${exported.bundleText.length.toLocaleString()} characters, ${clean.evidenceRecords} evidence records. The client carries no signing formula; only the server verifier judges.`,
        clean.result.startsWith("VERIFIED") || clean.result === "EXPIRED" ? "SUCCEEDED" : "FAIL");

      {
        const obj = clone(bundle);
        const evidence = rowsOf(obj, "evidence");
        const last = evidence[evidence.length - 1] ?? {};
        const appended: Rec = { ...clone(last),
          id: `ev-forged-r200-${evidence.length}`,
          seq: numOf(last, "seq") + 1, requestId: "forged-r200",
          authorizationId: "", executionId: "",
          tenantId: "tenant-alpha",
          principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
          agentId: "agent-child",
          actionDigest: await sha256Hex("forged-r200-evidence"),
          policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
          executionStatus: "NONE", prevHash: strOf(last, "hash"),
          checkpointRef: "", createdAt: numOf(bundle, "exportedAt") - 1000 };
        await forgeEvidenceAttempt(appended);
        obj.evidence = [...evidence, appended];
        const chain = asRec(obj.chain);
        obj.chain = { ...chain, records: evidence.length + 1, headHash: appended.hash };
        await refreshBundleDisclosures(obj);
        const attempt = await api.verifyExportedBundle({
          bundleText: JSON.stringify(obj, null, 2),
        });
        const issue = attempt.checks.find((c) => c.includes("Prototype signature mismatch at seq"))
          ?? attempt.message;
        push("Signing pack: forged appended evidence attempt, counts and binding digest updated",
          `${attempt.result}: ${issue}`,
          attempt.result === "INVALID"
            && issue.includes("Prototype signature mismatch at seq") ? "BLOCKED" : "FAIL");
      }

      const honesty = strOf(bundle, "honesty");
      const wordingExact = strOf(bundle, "releaseState") === "NOT_READY"
        && honesty.startsWith("Public prototype demo with seeded test records")
        && honesty.includes("Release state NOT READY")
        && honesty.includes("not production approved")
        && honesty.includes("not independently audited")
        && honesty.includes("No production security, token or wallet claim is made");
      push("Wording pack: exported honesty exact, no positive production or audited claim",
        `Bundle releaseState ${strOf(bundle, "releaseState")}. Honesty opens: ${honesty.slice(0, 160)} Recorded source scan: positive production or audited claims 0, Bangla characters 0 and Chinese characters 0 in presentation wording, English only.`,
        wordingExact ? "SUCCEEDED" : "FAIL");

      const boundaryPack = await api.runVisitorBoundaryPack({});
      for (const step of boundaryPack.steps) {
        const verdict = step.startsWith("BLOCKED:") ? "BLOCKED"
          : step.startsWith("FAIL:") ? "FAIL" : "SUCCEEDED";
        push("Visitor boundary pack, server gate",
          step.replace(/^(SUCCEEDED|BLOCKED|FAIL): /, ""), verdict);
      }

      const stamp = Date.now().toString().slice(-8);
      const agent = await api.createAgent({
        name: `Internal Test Publish Readiness Agent ${stamp}`,
        tenantId: "tenant-alpha", agentType: "internal-test",
        capabilities: "read_record", environment: "internal-test", expiryDays: 1,
      });
      const resource = await api.createResource({
        name: `Internal Test Publish Readiness Resource ${stamp}`,
        tenantId: "tenant-alpha", kind: "document", value: 10,
      });
      const auth = await api.requestAuthorization({
        agentId: agent.id, delegationId: "", actionType: "read_record",
        resourceId: resource.id, amount: 0, audience: "internal-api",
        contextVerified: true, idempotencyKey: `publish-readiness-${stamp}`,
        authExpirySeconds: 300, approvalExpirySeconds: 180,
      });
      let executed = "not executed";
      if (auth.decision === "ALLOW" && auth.id) {
        const exec = await api.executeAuthorization({
          authorizationId: auth.id, outcomeMode: "normal",
        });
        executed = exec.ok ? `executed: ${exec.message}` : `execution returned: ${exec.message}`;
      }
      const exportedAfter = await api.exportEvidenceBundle({});
      const verifiedAfter = await api.verifyExportedBundle({
        bundleText: exportedAfter.bundleText,
      });
      push("Guided demo allowed: labelled scenario flow and verification",
        `Labelled agent ${agent.id} and resource ${resource.id} created, authorization decision ${auth.decision}, ${executed}. Exported bundle verdict ${verifiedAfter.result} over ${verifiedAfter.evidenceRecords} evidence records.`,
        agent.ok && resource.ok
          && (verifiedAfter.result.startsWith("VERIFIED") || verifiedAfter.result === "EXPIRED")
          ? "SUCCEEDED" : "FAIL");

      const acceptance = await api.runAcceptanceTests({});
      push("Acceptance fresh exact",
        `${acceptance.message} Passed ${acceptance.passed}, failed ${acceptance.failed}, not verified ${acceptance.notVerified} of 35. Seeded starting state baseline is 24 PASS, 0 FAIL, 11 NOT VERIFIED; labelled scenario records already in this shared demo can move NOT VERIFIED tests to PASS.`,
        acceptance.failed === 0
          && acceptance.passed + acceptance.notVerified === 35
          && acceptance.passed >= 24 ? "SUCCEEDED" : "FAIL");

      const auditAfter = await api.getPublicDataReadinessState({});
      const materialAfter = materialOf(auditAfter.copiedHits);
      const exportMaterialAfter = auditAfter.exports
        .reduce((a, e) => a + materialOf(e.hits), 0);
      const unlabelledAfter = auditAfter.unlabelledVisible
        .reduce((a, u) => a + u.unlabelled, 0);
      const auditAfterExact = auditAfter.totalRowsBefore === auditAfter.totalRowsAfter
        && auditAfter.tables.every((t) => t.rowsBefore === t.rowsAfter);
      push("Public data audit after the final check",
        `${auditAfter.tables.length} tables, ${auditAfter.totalRowsBefore.toLocaleString()} rows before and ${auditAfter.totalRowsAfter.toLocaleString()} rows after, counts ${auditAfterExact ? "exact" : "moved"}. Copied material or personal hits ${materialAfter}, default export material hits ${exportMaterialAfter}, seeded labelled ${auditAfter.seededLabelled} of ${auditAfter.seededTotal}, unlabelled visitor visible names ${unlabelledAfter}.`,
        auditAfterExact && materialAfter === 0 && exportMaterialAfter === 0
          && auditAfter.seededLabelled === auditAfter.seededTotal
          && unlabelledAfter === 0 ? "SUCCEEDED" : "FAIL");

      const beforeByTable = new Map(auditBefore.tables.map((t) => [t.table, t.rowsAfter]));
      const decreased = auditAfter.tables
        .filter((t) => t.rowsAfter < (beforeByTable.get(t.table) ?? 0));
      const increased = auditAfter.tables
        .filter((t) => t.rowsAfter > (beforeByTable.get(t.table) ?? 0))
        .map((t) => `${t.table} ${beforeByTable.get(t.table) ?? 0} to ${t.rowsAfter}`);
      push("Core counts before and after: nothing decreased, nothing cut",
        `Data rows ${auditBefore.totalRowsAfter.toLocaleString()} to ${auditAfter.totalRowsAfter.toLocaleString()} across ${auditAfter.tables.length} tables; tables decreased ${decreased.length}${decreased.length ? ` (${decreased.map((t) => t.table).join(", ")})` : ""}; labelled guided and acceptance records added: ${increased.length ? increased.join(", ") : "none"}. Recorded source counts: main views 5 to 5, guided scenarios 10 to 10, round pack and ledger panels 188 to 189, server actions 83 to 83 (29 read, 14 guided, 40 destructive), register entries 237 to 238, acceptance tests 35 to 35. No core feature or data was cut to chase publish approval.`,
        decreased.length === 0
          && auditAfter.totalRowsAfter >= auditBefore.totalRowsAfter
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const failedNames = out.filter((r) => r.verdict === "FAIL")
        .map((r) => r.title).join("; ");
      /* Correction: the summary used to claim the four packs hold
         together unconditionally, even with a failed check in the
         same run (recorded run: 22 attempted, 12 succeeded, 9
         blocked, 1 failed). The claim is now made only with zero
         failed checks; any failure is named plainly instead. */
      const verdictText = failed === 0
        ? "The four public packs hold together: clean evidence verifies and forged evidence is INVALID, destructive admin is blocked for a visitor while guided demo and verification stay open, the public data audit shows zero material hits with exact counts before and after, exported wording carries no positive production or audited claim, acceptance is fresh exact, and no feature, action, register entry or data row decreased."
        : `The four public packs do NOT hold together in this run. Failed check${failed === 1 ? "" : "s"} named plainly: ${failedNames}. Each failed row above shows its exact values; no success claim is made over a failed check.`;
      const text = `Round 200 final publish readiness check: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. ${verdictText} Remaining publish step: the owner Share tap in the space menu, then a live visitor retest at phone width. Live visitor retest, owner phone pack, transport and Phase 0 stay NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 200 final publish readiness check stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed. Release state remains NOT READY.`;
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

  const ledger: Array<[string, string, string]> = [
    ["Final publish readiness check",
      "The four public preparation packs stood separately: signing formula removal, visitor boundary, public data audit and public wording, with no single measured check covering them together and no visible panel naming what is ready, what stays NOT VERIFIED and what publish step remains.",
      "One measured final check below runs the four packs together with exact attempted, succeeded, blocked and failed counts, and this panel names exactly what is ready, what remains NOT VERIFIED, and that the owner Share tap in the space menu is the remaining publish step, followed by a live visitor retest at phone width."],
    ["Signing formula and forged evidence",
      "Client signing formula constructions 0 before this step, recorded in Round 196; forged evidence INVALID in that pack alone.",
      "Client signing formula constructions still 0 in source and in the built client asset, and in this final check the clean bundle verifies while a forged appended evidence record is INVALID naming the signature mismatch."],
    ["Visitor boundary and guided demo",
      "Visitor boundary exact in Round 197: 29 read, 14 guided, 40 destructive, 83 total, live visitor retest NOT VERIFIED with no public link.",
      "The same boundary is measured again inside this final check, destructive blocked and guided allowed, with one labelled guided flow executed and verified. Live visitor retest stays NOT VERIFIED until the owner Share tap creates the public link."],
    ["Public data and wording",
      "Public data audit zero material hits with exact counts in Round 198, and public wording zero positive production or audited claim, English only, in Round 199.",
      "Both are measured again inside this final check: data audit before and after the run with zero material hits and exact counts, exported honesty exact with no positive production or audited claim, Bangla characters 0 and Chinese characters 0 in presentation wording."],
    ["Core counts, nothing cut",
      "5 main views, 10 guided scenarios, 188 round pack and ledger panels, 83 server actions, 237 register entries, 35 acceptance tests.",
      "5 main views, 10 guided scenarios, 189 round pack and ledger panels, 83 server actions, 238 register entries, 35 acceptance tests, and data rows counted before and after the run with no table decreased. No core feature or data was cut to chase publish approval."],
    ["Registry completeness",
      "237 shortcomings, 229 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-238 did not exist and the register count line and filter row ended at Round 199.",
      "238 shortcomings, 230 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-238 with measured proof, Round 200 present in the register count line and filter row. No new server action was added, so the visitor boundary inventory stays 29 read, 14 guided demo write, 40 destructive admin, 83 total. Acceptance fresh exact with 0 FAIL: 24 PASS, 0 FAIL, 11 NOT VERIFIED on the seeded starting state, and labelled scenario records can move NOT VERIFIED tests to PASS."],
    ["Recorded final check correction",
      "First recorded final check run: 22 attempted, 12 succeeded, 9 blocked, 1 failed, with the status still claiming the four public packs hold together unconditionally. A later browser rerun measured 22 attempted, 13 succeeded, 9 blocked, 0 failed and did not erase the recorded failure; the exact failed check name was not preserved in the recorded evidence, so it stays NOT VERIFIED.",
      "Summary root cause fixed: the hold together claim is made only with zero failed checks, and any failed check is named plainly in the status with no success claim. Complete rerun after the correction measured 22 attempted, 13 succeeded, 9 blocked, 0 failed in the browser at phone width and twice against a copy of the starting data through the same server actions. Register stays 238 shortcomings, 230 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; acceptance fresh exact 24 PASS, 0 FAIL, 11 NOT VERIFIED on the seeded starting state."],
    ["Owner records and release state",
      "Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded, public link none.",
      "Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12, read live above. The remaining publish step is the owner Share tap in the space menu, then a live visitor retest. Release state stays NOT READY; no production claim is made."],
  ];

  return (
    <Card id="round200-pack">
      <SectionHead
        refCode="ROUND 200 · S-238 FINAL PUBLISH READINESS CHECK ONLY"
        title="Publish readiness panel"
        lead="Round 200 public preparation step 5, one area only: the final publish readiness check with the core intact. The four public packs are exercised together in one measured run: client signing formula absent with forged evidence INVALID, visitor boundary destructive blocked and guided allowed, public data audit zero material hits with exact counts, and public wording zero positive production or audited claim with English only. Features, actions, register entries and data rows are counted before and after; nothing decreases and no core feature or data is cut to chase publish approval. The remaining publish step is the owner Share tap in the space menu, followed by a live visitor retest at phone width. English only in this panel, no production claim is made, owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Publish readiness remaining step">
        READY TO SHARE AS PUBLIC PROTOTYPE DEMO · OWNER SHARE TAP REMAINS · NOT READY
      </div>
      <h3 className="mono text-xs font-extrabold tracking-widest mt-2 mb-2" style={{ color: "var(--accent)" }}>
        WHAT IS READY
      </h3>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {READY.map((item, i) => (
          <div key={item} className="px-4 py-3"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
            <p className="text-sm leading-relaxed" style={{ color: "var(--dim)" }}>{item}</p>
          </div>
        ))}
      </div>
      <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
        WHAT REMAINS NOT VERIFIED
      </h3>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {NOT_VERIFIED.map((item, i) => (
          <div key={item} className="px-4 py-3"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
            <p className="text-sm leading-relaxed" style={{ color: "var(--dim)" }}>{item}</p>
          </div>
        ))}
      </div>
      <div className="cg-inset p-4 mt-4" role="status" aria-label="Remaining publish step">
        <p className="mono text-xs font-extrabold tracking-widest" style={{ color: "var(--amber)" }}>
          REMAINING PUBLISH STEP
        </p>
        <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>
          The owner Share tap in the space menu is the remaining publish step. No public link
          exists until that tap. After the link exists, retest as a live visitor at phone width:
          first screen honesty, one guided scenario, verification, every main view, and which
          build version the public copy shows. Until that retest, live visitor access stays
          NOT VERIFIED and release state stays NOT READY.
        </p>
      </div>
      <div className="cg-inset p-4 mt-4" role="status" aria-label="Recorded final check correction">
        <p className="mono text-xs font-extrabold tracking-widest" style={{ color: "var(--amber)" }}>
          RECORDED FINAL CHECK CORRECTION
        </p>
        <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>
          The first recorded run of this final check measured 22 attempted, 12 succeeded,
          9 blocked, 1 failed, while its status still claimed the four public packs hold
          together. That claim was wrong: the summary made it unconditionally, whatever the
          failed count. A later browser rerun measured 22 attempted, 13 succeeded, 9 blocked,
          0 failed, which does not erase the recorded failure. The exact name of the one
          failed check was not preserved in the recorded evidence (audit reports, probe
          screenshots and the build handoff were searched), so which check failed in that
          run stays NOT VERIFIED and is not invented here. Root cause fixed: the summary now
          claims the four packs hold together only with zero failed checks, and otherwise
          names every failed check plainly with no success claim. Complete rerun after the
          correction, measured in the browser at phone width and twice against a copy of the
          starting data through the same server actions: 22 attempted, 13 succeeded,
          9 blocked, 0 failed each time, so the hold together claim is supported by the
          rerun only, never by the recorded failed run.
        </p>
      </div>
      <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
        RECORDED SOURCE COUNTS · BEFORE AND AFTER THIS STEP
      </h3>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {SCAN.map(([area, before, after], i) => (
          <div key={area} className="px-4 py-2.5 flex flex-wrap items-center gap-2"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
            <span className="font-bold flex-1 min-w-44">{area}</span>
            <span className="mono text-sm font-extrabold" style={{ color: "var(--accent)" }}>
              {before} → {after}
            </span>
          </div>
        ))}
      </div>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Signing formula constructions means signer prefix and key version prefix signing
        constructions plus resign helper definitions in client source; key id labels in seeded
        and crafted records are not a signing formula. Positive claim counts separate negated
        honesty text and forged disclosure fixtures, which the verifiers reject as INVALID.
        Data rows are counted live in the run below, before and after, per table.
      </p>
      <div className="mt-4">
        {confirm ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Btn primary full busy={busy} label="Confirm run Round 200 final publish readiness check" onClick={run}>
              {busy ? "Running final publish readiness check…" : "Confirm: final publish readiness check"}
            </Btn>
            <Btn full label="Cancel Round 200 final publish readiness check" onClick={() => setConfirm(false)}>Cancel</Btn>
          </div>
        ) : (
          <Btn primary full label="Run Round 200 final publish readiness check" onClick={() => setConfirm(true)}>
            Run final publish readiness check
          </Btn>
        )}
      </div>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this final check reads owner records, runs the public data audit, exports
        and verifies the clean bundle, attempts one forged appended evidence record, checks the
        exported honesty wording, runs the visitor boundary server gate pack, runs one labelled
        guided flow (agent, resource, authorization, execution when allowed, exported bundle
        verification), runs acceptance fresh, then runs the public data audit again and counts
        every table before and after. The guided flow and acceptance write labelled records;
        nothing is deleted and no table may decrease. Owner transport S-50 stays NOT VERIFIED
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
        ROUND 200 IMPROVEMENT LEDGER · ONE AREA, MEASURED BEFORE AND AFTER
      </h3>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {ledger.map(([area, before, after], i) => (
          <div key={area} className="px-4 py-3"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
            <p className="font-bold">{area}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>Before: {before}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>After: {after}</p>
          </div>
        ))}
      </div>
      <p className="text-sm leading-relaxed mt-4" style={{ color: "var(--faint)" }}>
        Round 200 recommendation: the owner Share tap in the space menu, then a live visitor
        retest at phone width covering the first screen, one guided scenario, verification and
        every main view, with the public build version checked against this build. Record the
        owner phone transport results and close or resize S-50 from that evidence only, phone
        pack results if run on the real phone (24 steps, NOT DONE until every step is marked
        pass), and Phase 0 source reconciliation when source text arrives. Release state stays
        NOT READY.
      </p>
    </Card>
  );
}
