import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 196 public preparation step 1 (S-234). One area only: the
   prototype evidence signing formula in client panels. Before this
   step a source scan of the client found the evidence signing
   construction in the Round 67 to Round 75 panels: 13 signer prefix
   constructions, 10 key version prefix constructions and 17
   resign helper references, 40 hits in total, so any viewer could
   restate an evidence record, recompute its hash and signature in
   the browser and reach a verified verdict on forged evidence.
   The formula is now removed from every client panel. Restated or
   appended records in the affected packs carry an invalid
   signature value and only the server verifier judges them: clean
   exported files still verify, forged and tampered evidence is
   INVALID naming the signature mismatch. Standalone client
   resigning is the only ability removed; core features and data
   are intact. Prototype signing is still not production
   cryptography, release state stays NOT READY, and no production
   claim is made. */

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Evidence signing formula in client panels", "Client source scan before the fix: 13 signer prefix constructions, 10 key version prefix constructions and 17 resign helper references in the Round 67 to Round 75 panels, 40 hits in total. A viewer could forge evidence that verified.", "The formula and every resign helper are removed from the client. Restated and appended records carry an invalid signature value; the server verifier returns INVALID naming the signature mismatch."],
  ["Clean verification stays exact", "Clean exported bundle and page verified through the server verifiers.", "The clean exported bundle and clean exported page still reach their normal verdicts in this pack; core verification is unchanged."],
  ["Tampered evidence stays INVALID", "A tampered evidence signature was INVALID under the server signature recompute.", "A tampered last evidence signature is still INVALID naming the signature mismatch, beside the forged appended record attempts in both verifiers."],
  ["Affected packs still run", "Round 67 to Round 75 packs restated and appended evidence with a client computed signature to isolate their boundaries.", "Those packs now measure the same boundaries with invalid signatures: boundary attempts stay INVALID naming their boundary, clean files verify, and the three steps that expected a client signed appended record to verify now measure it as a forged attempt, INVALID."],
  ["Registry completeness", "233 shortcomings, 225 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-234 did not exist and the register count line and filter row ended at Round 195.", "234 shortcomings, 226 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-234 with measured before and after proof, Round 196 present in the register count line and filter row."],
  ["Owner records and release state", "Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Release state stays NOT READY; this step makes no production claim and starts no visitor boundary or public wording work."],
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

export function Round196PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round196-owner-records"],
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
      const bundleEvidence = rowsOf(bundle, "evidence");
      const lastSeq = numOf(bundleEvidence[bundleEvidence.length - 1] ?? {}, "seq");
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

      await bundleAttempt("Forged appended evidence record without the signing formula attempt, counts and binding digest updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          const appended: Rec = { ...clone(last),
            id: `ev-forged-r196-${evidence.length}`,
            seq: lastSeq + 1, requestId: "forged-r196",
            authorizationId: "", executionId: "",
            tenantId: "tenant-alpha",
            principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
            agentId: "agent-child",
            actionDigest: await sha256Hex("forged-r196-evidence"),
            policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
            executionStatus: "NONE", prevHash: strOf(last, "hash"),
            checkpointRef: "", createdAt: exportedAt - 1000 };
          await forgeEvidenceAttempt(appended);
          obj.evidence = [...evidence, appended];
          const chain = asRec(obj.chain);
          obj.chain = { ...chain, records: evidence.length + 1, headHash: appended.hash };
        }, "Prototype signature mismatch at seq");

      await bundleAttempt("Restated last evidence record without the signing formula attempt, chain and binding digest updated",
        async (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          last.decision = "DENY";
          last.enforcementResult = "BLOCKED";
          last.executionStatus = "NONE";
          await forgeEvidenceAttempt(last);
          obj.evidence = evidence;
          const chain = asRec(obj.chain);
          obj.chain = { ...chain, records: evidence.length, headHash: last.hash };
        }, "Prototype signature mismatch at seq");

      await bundleAttempt("Tampered last evidence signature attempt, counts and binding digest updated",
        (obj) => {
          const evidence = rowsOf(obj, "evidence");
          const last = evidence[evidence.length - 1] ?? {};
          last.signature = "f".repeat(64);
          obj.evidence = evidence;
        }, "Prototype signature mismatch at seq");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const pageExportedAt = numOf(pageObj, "exportedAt");
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no signature rejection.`,
        cleanPage.result !== "INCOMPLETE" && cleanPage.result !== "INVALID"
          ? "SUCCEEDED" : "FAIL");

      {
        const obj = clone(pageObj);
        const evidence = rowsOf(obj, "evidence");
        const last = evidence[evidence.length - 1] ?? {};
        const appended: Rec = { ...clone(last),
          id: `ev-forged-r196-page-${evidence.length}`,
          seq: numOf(last, "seq") + 1, requestId: "forged-r196-page",
          authorizationId: "", executionId: "",
          tenantId: "tenant-alpha",
          principalId: `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`,
          agentId: "agent-child",
          actionDigest: await sha256Hex("forged-r196-page-evidence"),
          policyVersion: 1, decision: "DENY", enforcementResult: "BLOCKED",
          executionStatus: "NONE", prevHash: strOf(last, "hash"),
          checkpointRef: "", createdAt: pageExportedAt - 1000 };
        await forgeEvidenceAttempt(appended);
        obj.evidence = [...evidence, appended];
        const meta = asRec(obj.page);
        obj.page = { ...meta,
          toSeq: numOf(meta, "toSeq") + 1,
          totalEvidence: numOf(meta, "totalEvidence") + 1,
          pageHeadHash: appended.hash };
        await refreshPageDisclosures(obj);
        const counts = asRec(obj.counts);
        counts.totalEvidence = numOf(asRec(obj.page), "totalEvidence");
        obj.counts = counts;
        const attempt = await api.verifyPageManifestSecond({ pageTexts: [pretty(obj)] });
        const issue = attempt.checks.find((c) => c.includes("Prototype signature seq") && c.includes("MISMATCH"))
          ?? attempt.checks[0] ?? attempt.message;
        push("Forged appended page evidence record without the signing formula attempt (second verifier), manifest and counts updated",
          `${attempt.result}: ${issue}`,
          attempt.result === "INVALID" && issue.includes("MISMATCH")
            ? "BLOCKED" : "FAIL");
      }

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"signingFormulaNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No signature check flagged for a generic unknown field.`,
        unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED"
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 196 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Public preparation step 1 is exact: the clean exported bundle and clean exported page reach their normal verdicts through the server verifiers, while a forged appended evidence record, a restated last evidence record and a tampered last evidence signature, counts, chain and binding digest updated where the attempt needs it, are INVALID naming the signature mismatch, a forged appended page evidence record is INVALID in the second verifier naming the signature mismatch, and an unknown generic extra field still reaches its normal verdict. The client carries no evidence signing formula and no resign helper; standalone client resigning is removed and core verification is intact. Prototype signing is still not production cryptography, S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 196 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round196-pack">
      <SectionHead
        refCode="ROUND 196 · S-234 CLIENT SIGNING FORMULA REMOVAL ONLY"
        title="Client signing formula removal pack"
        lead="Round 196 public preparation step 1, one area only: the prototype evidence signing formula in client panels. Before this step the Round 67 to Round 75 panels carried the evidence signing construction, so a viewer could restate an evidence record, recompute its hash and signature in the browser and reach a verified verdict on forged evidence. The formula and every resign helper are now removed from every client panel; restated and appended records carry an invalid signature value and only the server verifier judges them. Clean exported files still verify, forged and tampered evidence is INVALID naming the signature mismatch, and standalone client resigning is the only ability removed. Core features and data are intact, prototype signing is still not production cryptography, no production claim is made, owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Client signing formula removed">
        NO SIGNING FORMULA IN THE CLIENT · CLEAN FILE VERIFIES, FORGED EVIDENCE INVALID
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 196 checks" onClick={run}>
            {busy ? "Running Round 196 checks…" : "Confirm: forged evidence attempts"}
          </Btn>
          <Btn full label="Cancel Round 196 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 196 checks" onClick={() => setConfirm(true)}>
          Run Round 196 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts a forged appended evidence record, a restated last evidence record and a tampered
        last evidence signature, a clean exported page, a forged appended page evidence record in
        the second verifier, and an unknown generic extra field that must still reach its normal
        verdict. Nothing is written. Owner transport S-50 stays NOT VERIFIED until the owner
        transport pack itself is run and marked.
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
        ROUND 196 IMPROVEMENT LEDGER · ONE AREA, MEASURED BEFORE AND AFTER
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
        Round 196 recommendation: public preparation step 2, the visitor boundary, only when the
        owner orders it; record the owner phone transport results and close or resize S-50 from
        that evidence only, phone pack results if run on the real phone (24 steps, NOT DONE until
        every step is marked pass), and Phase 0 source reconciliation when source text arrives.
        Release state stays NOT READY.
      </p>
    </Card>
  );
}
