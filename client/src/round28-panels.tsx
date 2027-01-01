import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 28 narrow hunt (S-66): destructive reset confirmation server
   boundary, one area only. The phone footer already required a
   two-step confirm before resetting the prototype, but the server
   reset action accepted an empty request and wiped every internal
   test record in one direct call. Measured live in the sandbox
   before the fix: a labelled marker agent existed with search
   total 1, one unconfirmed reset call returned ok, and the marker
   search total was 0 afterwards. The owner mark reset already
   required explicit confirm server-side since Round 23; the far
   more destructive prototype reset did not. An unconfirmed reset
   now changes nothing and writes nothing, and the footer confirm
   sends the explicit confirmation. This pack never confirmed-resets,
   so running it cannot clear accumulated records. Release state
   stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Destructive reset boundary", "Before: the phone footer asked for a two-step confirm, but the server reset action accepted an empty request. Measured live in the sandbox: a labelled marker agent search total was 1, one unconfirmed reset call returned ok, and the marker total was 0 afterwards, with every internal test record cleared and reseeded.", "After: reset requires explicit confirm true server-side, exactly as the owner mark reset already did. An unconfirmed call returns not-ok naming the explicit confirmation required, changes nothing and writes nothing. The footer two-step confirm sends confirm true, so the deliberate reset path is unchanged."],
  ["Evidence and history", "Before: one unconfirmed call could erase the evidence chain, audit history, authorizations, executions and acceptance runs back to the seeded baseline, with no confirmation anywhere in the request.", "After: that call is refused before any delete runs. Evidence and audit totals are unchanged across the blocked attempts in this pack, and only a deliberate confirmed reset reseeds the baseline, still preserving owner marks and history, Phase 0 records, incidents, tombstones, transport measurements and design verdicts."],
  ["Registry completeness", "Before: 65 shortcomings, 57 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-66 did not exist, and the register count line and filter row ended at Round 26.", "After: 66 shortcomings, 58 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-66 with measured before and after proof, and Round 28 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that destructive reset is confirmation-gated server-side; the footer confirm looked like a phone-only courtesy. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass nine: the explicit-confirm rule sits in a lit destructive strip above the run button and blocked reset rows carry the red lit edge, so the gate is visible before any attempt. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round28PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round28-owner-records"],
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

      const stamp = Date.now().toString(36);
      const markerName = `Round28 Reset Guard Marker ${stamp}`;
      const marker = await api.createAgent({
        name: markerName, tenantId: "tenant-alpha", agentType: "worker",
        capabilities: "read_record", environment: "internal-test", expiryDays: 30,
      });
      push("Labelled reset marker created",
        marker.ok
          ? `${markerName} created as ${marker.id}. If an unconfirmed reset clears internal records, this marker disappears.`
          : `Marker creation failed: ${marker.message}`,
        marker.ok ? "SUCCEEDED" : "FAIL");
      if (!marker.ok || !marker.id) throw new Error("Marker identity was not created; reset attempts were not run.");

      const [evidenceBefore, auditBefore] = await Promise.all([
        api.searchEvidence({ query: "", agentId: "", decision: "", executionStatus: "", tenantId: "", dateFrom: 0, dateTo: 0, page: 1, pageSize: 10 }),
        api.searchAudit({ query: "", actor: "", event: "", tenantId: "", dateFrom: 0, dateTo: 0, page: 1, pageSize: 15 }),
      ]);

      const unconfirmed = await api.resetPrototype({});
      push("Unconfirmed reset attempt",
        unconfirmed.ok
          ? `Empty reset request returned ok: ${unconfirmed.message} This is the S-66 defect.`
          : unconfirmed.message,
        !unconfirmed.ok && unconfirmed.message.includes("explicit confirmation") ? "BLOCKED" : "FAIL");

      const confirmFalse = await api.resetPrototype({ confirm: false });
      push("Confirm false reset attempt",
        confirmFalse.ok
          ? `Reset with confirm false returned ok: ${confirmFalse.message} This is the S-66 defect.`
          : confirmFalse.message,
        !confirmFalse.ok && confirmFalse.message.includes("explicit confirmation") ? "BLOCKED" : "FAIL");

      const markerAfter = await api.searchAgents({ query: markerName, tenantId: "", status: "", page: 1, pageSize: 8 });
      push("Marker survives blocked resets",
        `Marker search total after both blocked attempts: ${markerAfter.total}. Before the fix the same unconfirmed call took a marker total from 1 to 0.`,
        markerAfter.total === 1 ? "SUCCEEDED" : "FAIL");

      const [evidenceAfter, auditAfter] = await Promise.all([
        api.searchEvidence({ query: "", agentId: "", decision: "", executionStatus: "", tenantId: "", dateFrom: 0, dateTo: 0, page: 1, pageSize: 10 }),
        api.searchAudit({ query: "", actor: "", event: "", tenantId: "", dateFrom: 0, dateTo: 0, page: 1, pageSize: 15 }),
      ]);
      push("Evidence and audit totals unchanged",
        `Evidence total ${evidenceBefore.total} before and ${evidenceAfter.total} after; audit total ${auditBefore.total} before and ${auditAfter.total} after. A blocked reset writes no record.`,
        evidenceAfter.total === evidenceBefore.total && auditAfter.total === auditBefore.total ? "SUCCEEDED" : "FAIL");

      const revoked = await api.setAgentStatus({ agentId: marker.id, status: "revoked" });
      push("Marker revoked after the pack",
        revoked.ok
          ? `Marker ${marker.id} revoked; the labelled record and its audit history stay visible, never deleted.`
          : `Marker revocation failed: ${revoked.message}`,
        revoked.ok ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 28 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. An unconfirmed prototype reset changes nothing and writes nothing; only the deliberate footer confirm resets, preserving owner records. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 28 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
      setSummary(text);
      notify(text, false);
    } finally {
      setBusy(false);
    }
  };

  const attempted = rows.length;
  const succeeded = rows.filter((r) => r.verdict === "SUCCEEDED").length;
  const blockedCount = rows.filter((r) => r.verdict === "BLOCKED").length;
  const failed = rows.filter((r) => r.verdict === "FAIL").length;

  return (
    <Card id="round28-pack">
      <SectionHead
        refCode="ROUND 28 · S-66 CONFIRMED RESET ONLY"
        title="Destructive reset confirmation pack"
        lead="Round 28 narrow hunt, one area only: destructive reset confirmation at the server boundary. The phone footer already required a two-step confirm, but the server reset action accepted an empty request and wiped every internal test record in one direct call. Measured live in the sandbox before the fix: a labelled marker agent search total was 1, one unconfirmed reset call returned ok, and the marker total was 0 afterwards. The owner mark reset already required explicit confirm server-side since Round 23; the far more destructive prototype reset did not. Reset now requires explicit confirm true, an unconfirmed call changes nothing and writes nothing, and the footer confirm sends the explicit confirmation. This pack never confirmed-resets, so running it cannot clear accumulated records. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Explicit confirm reset rule">
        EXPLICIT CONFIRM ONLY · UNCONFIRMED RESET CHANGES NOTHING · WRITES NOTHING
      </div>
      <Btn primary full busy={busy} label="Run Round 28 checks" onClick={run}>
        {busy ? "Running Round 28 checks…" : "Run Round 28 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack creates one labelled marker identity, attempts two resets that must be refused
        (empty request and confirm false), proves the marker, evidence total and audit total are
        unchanged, then revokes the marker. It never confirmed-resets, so accumulated records,
        evidence and owner records are safe while it runs.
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
        ROUND 28 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 29 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
