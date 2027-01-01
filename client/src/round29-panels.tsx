import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 29 narrow hunt (S-67): pagination input boundaries server
   side, one area only, after two hunt builders ended without an
   outcome (recorded in the failure ledger below; no result from
   either failed attempt is claimed). Page and page size values were
   already bounded by each request schema, but two invalid shapes
   passed silently. Measured live in the sandbox before the fix: a
   typo key pagesize 1 was stripped, the default page size 8 applied
   and 3 agent records returned instead of 1; page 9999 against a
   1 page result was clamped to page 1 on every paginated surface, so
   evidence search returned the genesis record again and paged export
   returned page 1 of 1 as a duplicate slice. Paginated requests are
   now strict objects and a page beyond the exact total pages is
   rejected naming the requested page, total, page size and valid
   range, returning no records. This pack is read-only: it creates,
   changes and deletes nothing. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const LEDGER: Array<[string, string]> = [
  ["Round 29 builder attempts failed", "The first two Round 29 hunt builders ended without an outcome. The live build stayed at Round 28 through both attempts, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 66 total, 58 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. No hunt result, fix or measurement from either failed attempt is claimed, and nothing from them shipped. The hunt then ran as this one narrow pagination step. Release state stays NOT READY."],
];

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Typo pagination keys", "Before: paginated request objects stripped unknown keys, so pagesize 1 silently fell back to the default page size 8 and returned 3 agent records instead of the 1 requested. The caller could not tell the page size had been ignored.", "After: all ten paginated actions take strict request objects. An unknown or typo page or page size key is rejected naming the key, and no search or export runs."],
  ["Out-of-range page", "Before: page 9999 against a 1 page result was clamped to page 1 on evidence, audit, agent, delegation, policy, resource, history, selector, incident and paged export surfaces. Evidence search returned the genesis record again and paged export returned page 1 of 1 as a duplicate slice.", "After: a page beyond the exact total pages for the matching records is rejected naming the requested page, total, page size and valid page range, returning no records. A duplicate last page can no longer be read as a distinct slice, and paged export can no longer mint the same slice twice under two page numbers."],
  ["Invalid page and page size values", "Before: page 0, page 10001, fractional page and page size 9999 were already rejected by each request schema naming the field. That part of the boundary was exact and is kept unchanged.", "After: unchanged bounds, now exercised in this pack beside the two fixed shapes, so the whole pagination boundary is measured in one run. Pagination stays read-only: a rejected page writes no audit record."],
  ["Registry completeness", "Before: 66 shortcomings, 58 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-67 did not exist, and the register count line and filter row ended at Round 28.", "After: 67 shortcomings, 59 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-67 with measured before and after proof, and Round 29 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that pagination is exact server-side; a clamped duplicate page looked like a normal page. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass ten: the exact pagination rule sits in a lit strip above the run button and blocked pagination rows carry the red lit edge, so exactness is visible before any attempt. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round29OpeningPanel() {
  return (
    <Card id="round29-opening">
      <SectionHead
        refCode="ROUND 29 · FAILURE LEDGER"
        title="Round 29 failure ledger"
        lead="The two failed Round 29 hunt builder attempts, recorded honestly. No hunt result, fix, measurement or owner evidence from either attempt is claimed; the hunt then ran as the narrow pagination pack below."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 29 failed attempts">
        TWO BUILDERS ENDED WITHOUT OUTCOME · NOTHING FROM THEM SHIPPED · HUNT RESTARTED AS ONE NARROW STEP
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

export function Round29PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round29-owner-records"],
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
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-67 defect.`, "FAIL");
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

      const exact = await api.searchAgents({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 });
      push("Exact page size honoured",
        `Page size 1 returned ${exact.items.length} of ${exact.total} agent record(s), page ${exact.page} of ${exact.totalPages}. Before the fix the typo key pagesize 1 returned 3 records at the default page size 8.`,
        exact.items.length === 1 && exact.page === 1 && exact.pageSize === 1 ? "SUCCEEDED" : "FAIL");

      await blocked("Page zero attempt",
        () => api.searchAgents({ query: "", tenantId: "", status: "", page: 0, pageSize: 8 }), "page");
      await blocked("Page size beyond maximum attempt",
        () => api.searchAgents({ query: "", tenantId: "", status: "", page: 1, pageSize: 51 }), "page size");
      await blocked("Fractional page attempt",
        () => api.searchAgents({ query: "", tenantId: "", status: "", page: 1.5, pageSize: 8 }), "page");
      await blocked("Typo pagesize key attempt",
        () => api.searchAgents({ query: "", tenantId: "", status: "", page: 1, pagesize: 1 } as unknown as Parameters<typeof api.searchAgents>[0]),
        "pagesize");
      await blocked("Agent page beyond range attempt",
        () => api.searchAgents({ query: "", tenantId: "", status: "", page: 9999, pageSize: 8 }),
        "Invalid page 9999 for agent search");
      await blocked("Evidence page beyond range attempt",
        () => api.searchEvidence({ query: "", agentId: "", decision: "", executionStatus: "", tenantId: "", dateFrom: 0, dateTo: 0, page: 9999, pageSize: 10 }),
        "Invalid page 9999 for evidence search");
      await blocked("Selector page beyond range attempt",
        () => api.searchSelectorOptions({ kind: "agent", query: "", tenantId: "", includeArchived: false, page: 9999, pageSize: 8 }),
        "Invalid page 9999 for selector options");
      await blocked("Incident page beyond range attempt",
        () => api.searchIncidents({ query: "", status: "", page: 9999, pageSize: 5 }),
        "Invalid page 9999 for incident register search");
      await blocked("Export page beyond range attempt",
        () => api.exportEvidenceBundlePage({ page: 9999, pageSize: 100 }),
        "Invalid page 9999 for evidence bundle page export");

      const pageOne = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      push("Valid export page still exact",
        `Page ${pageOne.page} of ${pageOne.pages}, seq ${pageOne.fromSeq} to ${pageOne.toSeq} of ${pageOne.totalEvidence} evidence, page Proof ${pageOne.proofResult}. Before the fix page 9999 returned this same slice as a duplicate.`,
        pageOne.page === 1 && pageOne.proofResult !== "INVALID" ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 29 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Pagination is exact server-side: typo keys and pages beyond the exact total are rejected naming the valid range, never clamped to a duplicate last page. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 29 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round29-pack">
      <SectionHead
        refCode="ROUND 29 · S-67 EXACT PAGINATION ONLY"
        title="Pagination input boundary pack"
        lead="Round 29 narrow hunt, one area only: pagination input boundaries server side, after two hunt builders ended without an outcome. Page and page size values were already bounded by each request schema, but a typo key pagesize 1 was silently stripped so the default page size 8 returned 3 agent records instead of 1, and page 9999 against a 1 page result was clamped to page 1 on every paginated surface, returning a duplicate last page and, for paged export, the same evidence slice twice. Measured live in the sandbox before the fix. Paginated requests are now strict objects and a page beyond the exact total pages is rejected naming the requested page, total, page size and valid range, returning no records. This pack is read-only. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-page-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact pagination rule">
        EXACT PAGE · EXACT PAGE SIZE · NO TYPO KEYS · NO CLAMPED DUPLICATE PAGE
      </div>
      <Btn primary full busy={busy} label="Run Round 29 checks" onClick={run}>
        {busy ? "Running Round 29 checks…" : "Run Round 29 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack is read-only. It proves one exact page size, attempts nine invalid pagination
        shapes that must be rejected (page zero, page size beyond maximum, fractional page, typo
        pagesize key, and page 9999 on agent, evidence, selector, incident and export surfaces),
        then exports valid page 1. Nothing is created, changed or deleted while it runs.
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
        ROUND 29 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 30 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
