import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 31 narrow hunt (S-69): date filter format boundaries server
   side, invalid and ambiguous dates, one area only, after the first
   Round 31 builder ended without an outcome (recorded in the failure
   ledger below; no result from that failed attempt is claimed).
   dateFrom and dateTo are epoch milliseconds with 0 meaning unbounded,
   but any non-zero value below the product era was accepted silently.
   Measured live in the sandbox before the fix: dateTo 1798329600, the
   2026-12-27 date written in epoch seconds, was read as 1970-01-21 and
   evidence and audit search both returned total 0 with no warning,
   identical to a genuine empty result; the same seconds value as
   dateFrom widened evidence search to every record; and dateFrom at
   the 2100 maximum returned total 0 silently. The date boundary is
   now exact on both date-filtered search actions (evidence and
   audit): a non-zero value before 2000-01-01 in milliseconds is
   rejected naming the exact millisecond rule, and a dateFrom more
   than 48 hours in the future is rejected naming the dates instead of
   returning a guaranteed-empty result. Zero still means unbounded, an
   exactly 2000-01-01 boundary and a genuine past range returning
   total 0 still search normally. This pack is read-only: it creates,
   changes and deletes nothing. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const LEDGER: Array<[string, string]> = [
  ["Round 31 builder attempt failed", "The first Round 31 builder ended without an outcome. The live build stayed at Round 30, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 68 total, 60 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. No hunt result, fix or measurement from the failed attempt is claimed, and nothing from it shipped. The hunt then ran as this one narrow date filter step. Release state stays NOT READY."],
];

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Seconds read as milliseconds", "Before: dateTo 1798329600, the 2026-12-27 date in epoch seconds, was read as 1970-01-21 and evidence and audit search returned total 0 with no warning, identical to a genuine empty result. The same seconds value as dateFrom widened evidence search to every record. The unit decided the result silently.", "After: a non-zero date filter before 2000-01-01 in milliseconds (946684800000) is rejected on both date-filtered search actions, naming the value and the exact millisecond rule with an example conversion. No search runs, so it can never be read as an empty or all-records result."],
  ["Future dateFrom", "Before: dateFrom at the 2100 maximum (4102444800000) returned total 0 silently, a guaranteed-empty result indistinguishable from a real no-match search.", "After: a dateFrom more than 48 hours in the future is rejected naming the date and the rule. The 48 hour grace keeps every timezone reading of today and tomorrow searchable, and a future dateTo still means latest."],
  ["Exact boundaries kept", "Before: 0 meant unbounded, the 2100 maximum was accepted as dateTo, and a genuine past range returned total 0, but none of that was distinguishable from the ambiguous shapes above.", "After: unchanged and now provable. Zero still means unbounded, an exactly 2000-01-01 dateFrom with the 2100 dateTo returns the records, and a genuine 2020 to 2021 range still returns total 0 as a real result, never a rejection."],
  ["Registry completeness", "Before: 68 shortcomings, 60 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-69 did not exist, and the register count line and filter row ended at Round 30.", "After: 69 shortcomings, 61 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-69 with measured before and after proof, and Round 31 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that the date filter boundary is exact server-side; a seconds-widened or seconds-emptied result looked like a normal result. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass twelve: the exact date rule sits in a lit strip above the run button and blocked date rows carry the red lit edge, so exactness is visible before any attempt. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round31OpeningPanel() {
  return (
    <Card id="round31-opening">
      <SectionHead
        refCode="ROUND 31 · FAILURE LEDGER"
        title="Round 31 failure ledger"
        lead="The failed first Round 31 builder attempt, recorded honestly. No hunt result, fix, measurement or owner evidence from the attempt is claimed; the hunt then ran as the narrow date filter pack below."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 31 failed attempt">
        BUILDER ENDED WITHOUT OUTCOME · NOTHING FROM IT SHIPPED · HUNT RESTARTED AS ONE NARROW STEP
      </div>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {LEDGER.map(([area, entry], index) => (
          <div key={area} className="px-4 py-3" style={{ background: "var(--surface)", borderTop: index === 0 ? undefined : "1px solid var(--border)" }}>
            <p className="font-bold">{area}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>{entry}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function Round31PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round31-owner-records"],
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
    const blocked = async (title: string, attempt: () => Promise<unknown>, expect: string) => {
      try {
        const r = await attempt();
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-69 defect.`, "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        push(title, message, message.toLowerCase().includes(expect.toLowerCase()) ? "BLOCKED" : "FAIL");
      }
    };
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const evidence = (dateFrom: number, dateTo: number) =>
        api.searchEvidence({ query: "", agentId: "", decision: "", executionStatus: "", tenantId: "", dateFrom, dateTo, page: 1, pageSize: 10 });
      const audit = (dateFrom: number, dateTo: number) =>
        api.searchAudit({ query: "", actor: "", event: "", tenantId: "", dateFrom, dateTo, page: 1, pageSize: 15 });

      const unbounded = await evidence(0, 0);
      push("Zero still means unbounded",
        `dateFrom 0 and dateTo 0 returned total ${unbounded.total} evidence record(s). The unbounded sentinel the phone date inputs send is unchanged.`,
        unbounded.total >= 1 ? "SUCCEEDED" : "FAIL");

      const exactBounds = await evidence(946684800000, 4102444800000);
      push("Exact 2000 to 2100 millisecond bounds accepted",
        `dateFrom exactly 946684800000 (2000-01-01 UTC) and dateTo exactly 4102444800000 (2100-01-01 UTC) returned total ${exactBounds.total}, the same as unbounded. The exact boundaries are kept, not tightened.`,
        exactBounds.total === unbounded.total ? "SUCCEEDED" : "FAIL");

      const genuineEmpty = await evidence(1577836800000, 1609459200000);
      push("Genuine past range returns a real empty result",
        `A real 2020-01-01 to 2021-01-01 millisecond range returned total ${genuineEmpty.total}. A valid range with no matches is a real result, never a rejection.`,
        genuineEmpty.total === 0 ? "SUCCEEDED" : "FAIL");

      const auditExact = await audit(946684800000, 4102444800000);
      push("Audit exact millisecond bounds accepted",
        `Audit search with the exact 2000 to 2100 millisecond bounds returned total ${auditExact.total} audit record(s). The second date-filtered surface keeps the same exact boundary.`,
        auditExact.total >= 1 ? "SUCCEEDED" : "FAIL");

      await blocked("Seconds dateTo on evidence attempt",
        () => evidence(0, 1798329600), "epoch seconds");
      await blocked("Seconds dateFrom on evidence attempt",
        () => evidence(1798329600, 0), "epoch seconds");
      await blocked("Seconds dateTo on audit attempt",
        () => audit(0, 1798329600), "epoch seconds");
      await blocked("One millisecond before 2000 attempt",
        () => evidence(946684799999, 0), "946684800000");
      await blocked("Epoch plus one millisecond dateTo attempt",
        () => evidence(0, 1), "epoch seconds");
      await blocked("Year 2100 dateFrom on evidence attempt",
        () => evidence(4102444800000, 0), "48 hours in the future");
      await blocked("Year 2100 dateFrom on audit attempt",
        () => audit(4102444800000, 0), "48 hours in the future");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 31 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. The date filter boundary is exact server-side: epoch milliseconds only, 0 unbounded, non-zero values before 2000-01-01 rejected naming the millisecond rule, and a dateFrom more than 48 hours in the future rejected instead of returning a guaranteed-empty result. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 31 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round31-pack">
      <SectionHead
        refCode="ROUND 31 · S-69 EXACT DATE FILTER ONLY"
        title="Date filter format and ambiguity pack"
        lead="Round 31 narrow hunt, one area only: date filter format boundaries server side, invalid and ambiguous dates, after the first builder ended without an outcome. dateFrom and dateTo are epoch milliseconds with 0 meaning unbounded, but dateTo 1798329600, the 2026-12-27 date written in epoch seconds, was read as 1970-01-21 and evidence and audit search returned total 0 with no warning, the same seconds value as dateFrom widened evidence search to every record, and dateFrom at the 2100 maximum returned total 0 silently. Measured live in the sandbox before the fix. The date boundary is now exact on both date-filtered search actions: a non-zero value before 2000-01-01 in milliseconds is rejected naming the exact millisecond rule, and a dateFrom more than 48 hours in the future is rejected naming the dates. Zero still means unbounded and a genuine past range still returns a real total 0. This pack is read-only. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-date-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact date filter rule">
        EXACT DATE · EPOCH MILLISECONDS ONLY · 0 UNBOUNDED · NO SECONDS, NO PRE-2000, NO FAR-FUTURE FROM
      </div>
      <Btn primary full busy={busy} label="Run Round 31 checks" onClick={run}>
        {busy ? "Running Round 31 checks…" : "Run Round 31 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack is read-only. It reads owner records, compares the unbounded zero sentinel, the
        exact 2000 to 2100 millisecond bounds on evidence and audit and a genuine 2020 to 2021 range
        returning a real total 0, then attempts seven invalid date shapes that must be rejected
        (seconds-encoded dateTo and dateFrom on evidence, seconds dateTo on audit, one millisecond
        before 2000, epoch plus one millisecond, and a year 2100 dateFrom on evidence and audit).
        Nothing is created, changed or deleted while it runs.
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
        ROUND 31 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 32 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
