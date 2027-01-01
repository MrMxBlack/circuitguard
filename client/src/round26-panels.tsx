import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 26 ledger entries. The opening entries record the opening
   state and the failed first hunt attempt only. The pack below is the
   narrow Round 26 hunt in one area: search and filter input
   boundaries server side (shortcoming S-65). Release state stays
   NOT READY. */

const OPENING_LEDGER: Array<[string, string]> = [
  ["Round 26 opened", "Shortcomings register at opening: 64 total, 56 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance at opening: 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records at opening: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Next step: a fresh shortcomings hunt, worst first, in one new area. Nothing in this entry claims that hunt has run, and release state stays NOT READY."],
  ["Round 26 hunt attempt failed", "The first real Round 26 hunt builder ended without an outcome. The live build stayed at Round 25 with the Round 26 opening entry above, and acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED. No hunt result, fix or measurement from that attempt is claimed, and nothing from it shipped. Release state stays NOT READY."],
  ["Round 26 hunt attempt failed again", "A second medium Round 26 hunt builder also ended without an outcome. Acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED and shortcomings stayed at 64 total, 56 fixed. This round therefore continues as one narrow low step in a single area, search and filter input boundaries server side, with the defect proven live in the sandbox before any fix. Release state stays NOT READY."],
];

export function Round26OpeningPanel() {
  return (
    <Card id="round26-opening">
      <SectionHead
        refCode="ROUND 26 · OPENING LEDGER"
        title="Round 26 opened"
        lead="Opening record and failed hunt attempts only. No Round 26 hunt result, fix or measurement is claimed in these entries; the narrow hunt pack below carries its own measured proof."
        badge={<Badge value="NOT READY" />}
      />
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {OPENING_LEDGER.map(([area, entry], index) => (
          <div key={area} className="px-4 py-3" style={{ background: "var(--surface)", borderTop: index === 0 ? undefined : "1px solid var(--border)" }}>
            <p className="font-bold">{area}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>{entry}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* Round 26 narrow hunt (S-65): the phone dropdowns offer only exact
   filter values, but every server search action accepted any filter
   string and matched it exactly in SQL, so a typo or wrong-case
   filter silently returned total 0, identical to a genuine no-match
   result, while free text search is case-insensitive. Measured live
   in the sandbox before the fix: decision GENESIS returned total 1
   while genesis and GENESI returned total 0 with no warning, status
   Active returned 0 while 3 active agents existed, tenant-gamma
   returned 0, event acceptance-runn returned 0, incident status open
   returned 0, and an inverted date range returned 0. Closed filter
   vocabularies are now exact server-side and inverted date ranges
   are rejected, with the invalid value and exact valid values named
   and no search run. Free text query, agent id and actor stay open
   search text, and search stays read-only. Release state NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Search and filter boundary", "Before: decision GENESIS returned total 1, but genesis and GENESI returned total 0 with no warning; status Active returned 0 while 3 active agents existed; tenant-gamma, event acceptance-runn, incident status open and an inverted date range each returned total 0, identical to a genuine no-match result.", "After: unknown, typo or wrong-case tenant, status, decision, execution status, audit event and incident status filters, and inverted date ranges, are rejected server-side with the invalid value and exact valid values named and no search run, so a rejected filter can never be read as an empty result. Exact filters and free text search are unchanged."],
  ["Evidence and verification", "Before: an operator filtering evidence by a wrong-case decision could read total 0 as proof that no such records exist, while the records were present under the exact value.", "After: that filter is rejected before any query, the rejection names every exact decision value, and a genuine exact filter with no matches still returns total 0 honestly. Search remains read-only; a rejected filter writes no audit record."],
  ["Registry completeness", "Before: 64 shortcomings, 56 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-65 did not exist, and the register count line and filter row omitted Round 25.", "After: 65 shortcomings, 57 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-65 with measured before and after proof, and Round 25 and Round 26 both present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that filter values are an exact vocabulary; a rejected search looked like any other error. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass eight: the exact filter rule sits in a lit mono strip above the run button and blocked filter rows carry the red lit edge, so exactness is visible before any attempt. Motion stays transform and opacity only. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round26PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round26-owner-records"],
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
    const blocked = async (title: string, invalid: string, attempt: () => Promise<unknown>) => {
      try {
        const r = await attempt() as { total?: number };
        push(title, `Filter "${invalid}" was accepted and returned total ${r.total ?? "unknown"} instead of being rejected. This is the S-65 defect.`, "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        push(title, message,
          message.includes(`"${invalid}"`) || message.includes("Invalid date range") ? "BLOCKED" : "FAIL");
      }
    };
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      await blocked("Wrong-case decision filter attempt", "deny", () =>
        api.searchEvidence({ query: "", agentId: "", decision: "deny", executionStatus: "", tenantId: "", dateFrom: 0, dateTo: 0, page: 1, pageSize: 10 }));
      await blocked("Typo decision filter attempt", "DENYY", () =>
        api.searchEvidence({ query: "", agentId: "", decision: "DENYY", executionStatus: "", tenantId: "", dateFrom: 0, dateTo: 0, page: 1, pageSize: 10 }));
      await blocked("Wrong-case execution status filter attempt", "completed", () =>
        api.searchEvidence({ query: "", agentId: "", decision: "", executionStatus: "completed", tenantId: "", dateFrom: 0, dateTo: 0, page: 1, pageSize: 10 }));
      await blocked("Invented tenant filter attempt", "tenant-gamma", () =>
        api.searchAgents({ query: "", tenantId: "tenant-gamma", status: "", page: 1, pageSize: 8 }));
      await blocked("Wrong-case agent status filter attempt", "Active", () =>
        api.searchAgents({ query: "", tenantId: "", status: "Active", page: 1, pageSize: 8 }));
      await blocked("Typo audit event filter attempt", "acceptance-runn", () =>
        api.searchAudit({ query: "", actor: "", event: "acceptance-runn", tenantId: "", dateFrom: 0, dateTo: 0, page: 1, pageSize: 15 }));
      await blocked("Wrong-case incident status filter attempt", "open", () =>
        api.searchIncidents({ query: "", status: "open", page: 1, pageSize: 5 }));
      await blocked("Inverted date range attempt", "date range", () =>
        api.searchEvidence({ query: "", agentId: "", decision: "", executionStatus: "", tenantId: "", dateFrom: 4102444800000, dateTo: 1, page: 1, pageSize: 10 }));

      const exactDecision = await api.searchEvidence({ query: "", agentId: "", decision: "GENESIS", executionStatus: "", tenantId: "", dateFrom: 0, dateTo: 0, page: 1, pageSize: 10 });
      push("Exact GENESIS decision filter succeeds",
        `Exact decision GENESIS returned total ${exactDecision.total}. A genuine exact filter still searches normally.`,
        exactDecision.total >= 1 ? "SUCCEEDED" : "FAIL");

      const exactTenant = await api.searchAgents({ query: "", tenantId: "tenant-alpha", status: "", page: 1, pageSize: 8 });
      push("Exact tenant-alpha filter succeeds",
        `Exact tenant tenant-alpha returned total ${exactTenant.total} agent(s). Provisioned tenant filtering is unchanged.`,
        exactTenant.total >= 1 ? "SUCCEEDED" : "FAIL");

      const exactEvent = await api.searchAudit({ query: "", actor: "", event: "acceptance_run", tenantId: "", dateFrom: 0, dateTo: 0, page: 1, pageSize: 15 });
      push("Exact acceptance_run event filter succeeds",
        `Exact event acceptance_run returned total ${exactEvent.total}. A valid event with matches or none is a real result, never a rejection.`,
        "SUCCEEDED");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 26 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Typo and wrong-case filters and inverted date ranges are rejected with exact valid values named and no search run, while exact filters still search normally. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 26 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round26-pack">
      <SectionHead
        refCode="ROUND 26 · S-65 EXACT SEARCH FILTERS"
        title="Exact search filter boundary pack"
        lead="Round 26 narrow hunt, one area only: search and filter input boundaries server side. The phone dropdowns offer only exact filter values, but every server search action accepted any filter string and matched it exactly, so a typo or wrong-case filter silently returned total 0, identical to a genuine no-match result, while free text search is case-insensitive. Measured live in the sandbox before the fix: decision GENESIS returned total 1 while genesis and GENESI returned total 0 with no warning, status Active returned 0 while 3 active agents existed, tenant-gamma returned 0, event acceptance-runn returned 0, incident status open returned 0, and an inverted date range returned 0. Closed filter vocabularies are now exact server-side across evidence, audit, agents, delegations, policies, resources, selectors and incidents, inverted date ranges are rejected, and every rejection names the invalid value and the exact valid values with no search run. Free text query, agent id and actor stay open search text. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-exact-names mono text-xs font-bold mb-3" role="status" aria-label="Exact filter rule">
        EXACT FILTERS ONLY · TENANT · STATUS · DECISION · EXECUTION STATUS · EVENT · INCIDENT STATUS · DATE ORDER
      </div>
      <Btn primary full busy={busy} label="Run Round 26 checks" onClick={run}>
        {busy ? "Running Round 26 checks…" : "Run Round 26 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack attempts eight searches that must be rejected before any query runs (wrong-case and
        typo decision, wrong-case execution status, invented tenant, wrong-case agent status, typo
        audit event, wrong-case incident status, inverted date range), then runs three exact filters
        that must succeed. Search is read-only: nothing is created, changed or audited by this pack.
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
        ROUND 26 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 27 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
