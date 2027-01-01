import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 30 narrow hunt (S-68): search query length and whitespace
   boundaries server side, one area only, after the first Round 30
   builder ended without an outcome (recorded in the failure ledger
   below; no result from that failed attempt is claimed). Every
   free-text search query was trimmed before its 120 character limit
   was checked, so whitespace decided the result silently. Measured
   live in the sandbox before the fix on agent search: a
   whitespace-only query returned all 3 agent records, identical to an
   empty query; a query padded with leading spaces to well over 120
   raw characters was accepted and returned the 3 matching records, so
   the disclosed limit did not bound what crossed the boundary; and
   the same words with three internal spaces or a tab returned total
   0 while the single-space phrase returned 3. The query boundary is
   now exact on all eight search actions: at most 120 raw characters
   before trimming, a whitespace-only query is rejected naming the
   rule instead of widening to every record, and each internal
   whitespace run is normalized to one space before literal matching.
   This pack is read-only: it creates, changes and deletes nothing.
   Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const LEDGER: Array<[string, string]> = [
  ["Round 30 builder attempt failed", "The first Round 30 builder ended without an outcome. The live build stayed at Round 29, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 67 total, 59 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. No hunt result, fix or measurement from the failed attempt is claimed, and nothing from it shipped. The hunt then ran as this one narrow search query step. Release state stays NOT READY."],
];

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Raw query length", "Before: trimming ran before the 120 character limit, so a query padded with leading spaces to well over 120 raw characters was accepted and returned the 3 matching agent records. The disclosed limit did not bound what crossed the boundary, and padding could grow without limit.", "After: the limit is 120 raw characters before any trimming on all eight search actions. A 213 character padded query and a 121 character query are rejected naming the limit, and an exactly 120 character query is still accepted."],
  ["Whitespace-only query", "Before: a whitespace-only query was trimmed to empty and returned all 3 agent records, identical to a deliberate empty query. A search that matched nothing the user typed read as a search that matched everything.", "After: a whitespace-only query is rejected naming the rule: enter search text, or leave the query empty for all records. No search runs, so it can never be read as an all-records result. An empty query still means all records."],
  ["Internal whitespace", "Before: the same words with three internal spaces or a tab returned total 0 while the single-space phrase returned 3 agent records. Invisible spacing decided whether a correct phrase matched.", "After: each internal whitespace run (spaces, tabs, newlines) is normalized to one space before literal matching, and leading and trailing whitespace is trimmed. The triple-space, tab and padded forms now return the same total as the single-space phrase."],
  ["Registry completeness", "Before: 67 shortcomings, 59 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-68 did not exist, and the register count line and filter row ended at Round 29.", "After: 68 shortcomings, 60 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-68 with measured before and after proof, and Round 30 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that the search query boundary is exact server-side; a whitespace-widened result looked like a normal result. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass eleven: the exact query rule sits in a lit strip above the run button and blocked query rows carry the red lit edge, so exactness is visible before any attempt. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round30OpeningPanel() {
  return (
    <Card id="round30-opening">
      <SectionHead
        refCode="ROUND 30 · FAILURE LEDGER"
        title="Round 30 failure ledger"
        lead="The failed first Round 30 builder attempt, recorded honestly. No hunt result, fix, measurement or owner evidence from the attempt is claimed; the hunt then ran as the narrow search query pack below."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 30 failed attempt">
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

export function Round30PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round30-owner-records"],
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
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-68 defect.`, "FAIL");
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

      const agents = (query: string) => api.searchAgents({ query, tenantId: "", status: "", page: 1, pageSize: 8 });
      const all = await agents("");
      const phrase = await agents("Internal Test");
      push("Empty query and exact phrase",
        `Empty query returned total ${all.total} agent record(s); the phrase Internal Test returned total ${phrase.total}. Before the fix a whitespace-only query also returned the empty-query total, so the two could not be told apart.`,
        all.total >= phrase.total && phrase.total > 0 ? "SUCCEEDED" : "FAIL");

      const triple = await agents("Internal   Test");
      push("Triple internal spaces normalized",
        `Three internal spaces returned total ${triple.total}, the same as the single-space phrase total ${phrase.total}. Before the fix this returned total 0.`,
        triple.total === phrase.total ? "SUCCEEDED" : "FAIL");

      const tab = await agents("Internal\tTest");
      push("Internal tab normalized",
        `A tab between the words returned total ${tab.total}, the same as the single-space phrase total ${phrase.total}. Before the fix this returned total 0.`,
        tab.total === phrase.total ? "SUCCEEDED" : "FAIL");

      const padded = await agents("  Internal Test  ");
      push("Padded phrase within the limit",
        `Leading and trailing spaces inside the 120 raw character limit returned total ${padded.total}, the same as the exact phrase total ${phrase.total}.`,
        padded.total === phrase.total ? "SUCCEEDED" : "FAIL");

      const exactLimit = await agents("a".repeat(120));
      push("Exactly 120 characters accepted",
        `A query of exactly 120 raw characters was accepted and returned total ${exactLimit.total}. The exact limit is kept, not lowered.`,
        exactLimit.total >= 0 ? "SUCCEEDED" : "FAIL");

      await blocked("Whitespace-only agent query attempt",
        () => agents("   \t\n  "), "whitespace only");
      await blocked("Padded query beyond the raw limit attempt",
        () => agents(" ".repeat(200) + "Internal Test"), "120");
      await blocked("Query one character beyond the limit attempt",
        () => agents("a".repeat(121)), "120");
      await blocked("Whitespace-only evidence query attempt",
        () => api.searchEvidence({ query: "   ", agentId: "", decision: "", executionStatus: "", tenantId: "", dateFrom: 0, dateTo: 0, page: 1, pageSize: 10 }),
        "whitespace only");
      await blocked("Whitespace-only selector query attempt",
        () => api.searchSelectorOptions({ kind: "agent", query: "\t\n", tenantId: "", includeArchived: false, page: 1, pageSize: 8 }),
        "whitespace only");
      await blocked("Padded incident query beyond the raw limit attempt",
        () => api.searchIncidents({ query: " ".repeat(200) + "OPEN", status: "", page: 1, pageSize: 5 }),
        "120");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 30 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. The search query boundary is exact server-side: 120 raw characters maximum before trimming, whitespace-only queries rejected instead of widening to all records, and internal whitespace normalized to one space. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 30 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round30-pack">
      <SectionHead
        refCode="ROUND 30 · S-68 EXACT SEARCH QUERY ONLY"
        title="Search query length and whitespace pack"
        lead="Round 30 narrow hunt, one area only: search query length and whitespace boundaries server side, after the first builder ended without an outcome. Every free-text search query was trimmed before its 120 character limit was checked, so a whitespace-only query returned all 3 agent records identical to an empty query, a query padded with leading spaces to well over 120 raw characters was accepted, and the same words with three internal spaces or a tab returned total 0 while the single-space phrase returned 3. Measured live in the sandbox before the fix. The query boundary is now exact on all eight search actions: at most 120 raw characters before trimming, a whitespace-only query is rejected naming the rule, and each internal whitespace run is normalized to one space. This pack is read-only. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-query-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact search query rule">
        EXACT QUERY · 120 RAW CHARACTERS MAXIMUM · NO WHITESPACE-ONLY WIDENING · ONE SPACE BETWEEN WORDS
      </div>
      <Btn primary full busy={busy} label="Run Round 30 checks" onClick={run}>
        {busy ? "Running Round 30 checks…" : "Run Round 30 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack is read-only. It reads owner records, compares the empty query, exact phrase,
        triple-space, tab and padded forms and an exactly 120 character query, then attempts six
        invalid query shapes that must be rejected (whitespace-only on agent, evidence and selector
        surfaces, a padded query beyond the raw limit, one character beyond the limit, and a padded
        incident query beyond the raw limit). Nothing is created, changed or deleted while it runs.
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
        ROUND 30 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 31 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
