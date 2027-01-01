import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 53 failure ledger. All three builder attempts ended without
   an outcome and nothing from any attempt is claimed. The live build
   stays at Round 52. Release state stays NOT READY. */

const LEDGER: Array<[string, string]> = [
  ["Round 53 builder attempt failed", "The Round 53 builder ended without an outcome. The live build stayed at Round 52, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 90 total, 82 fixed. No hunt result, fix, measurement or owner evidence from the failed attempt is claimed, and nothing from it shipped. Release state stays NOT READY."],
  ["Round 53 retry builder attempt failed", "The Round 53 retry builder also ended without an outcome. The live build stayed at Round 52, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 90 total, 82 fixed. No hunt result, fix, measurement or owner evidence from the retry attempt is claimed, and nothing from it shipped. Release state stays NOT READY."],
  ["Round 53 third builder attempt failed", "The Round 53 third builder also ended without an outcome. The live build stayed at Round 52, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 90 total, 82 fixed. No hunt result, fix, measurement or owner evidence from the third attempt is claimed, and nothing from it shipped. Release state stays NOT READY."],
];

export function Round53OpeningPanel() {
  return (
    <Card id="round53-opening">
      <SectionHead
        refCode="ROUND 53 · FAILURE LEDGER"
        title="Round 53 failure ledger"
        lead="The failed Round 53 builder attempts, recorded honestly. No hunt result, fix, measurement or owner evidence from any attempt is claimed."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 53 failed attempts">
        THREE BUILDERS ENDED WITHOUT OUTCOME · NOTHING FROM THEM SHIPPED · NO CLAIM MADE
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

/* Round 53 narrow hunt (S-91), fourth attempt, one area only: empty
   list and empty string exactness on the bulk archive and restore
   actions, where empty silently meant unrestricted. The three failed
   builder attempts above stay recorded; nothing from them is claimed.
   Measured live in the sandbox before the fix: a whitespace-only
   archive label archived res-3e59b7ce1 named "Internal Test Scenario
   Empty53probe alpha" together with res-9dec74933 named "Internal
   Test Scenario Other53probe beta", an omitted restore label
   restored both, and an empty ids list on both restore paths
   returned ok true restoring zero records while still writing its
   audit record. The scope is now explicit: exact label, exact ids,
   or all true for the whole set. This pack never runs all true, so
   it sweeps in no unrelated record; the explicit all path is the
   phone archive-all and restore-all control after its confirm step.
   Release state stays NOT READY. */


type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Whitespace-only archive label archived every scenario record", "Before: archiveScenarioRecords with a whitespace-only label archived res-3e59b7ce1 named \"Internal Test Scenario Empty53probe alpha\" together with res-9dec74933 named \"Internal Test Scenario Other53probe beta\", measured live in the sandbox. Trimming turned the label empty and empty meant the whole scenario set, the widest scope the field can name.", "After: an omitted, empty or whitespace-only label without explicit all archives nothing and writes nothing, naming the exact label or all true rule. A label combined with all is rejected as contradictory."],
  ["Omitted restore label restored every archived record", "Before: restoreScenarioRecords with no label at all restored both probe records, measured live in the sandbox. The caller named no set and the widest set moved.", "After: restore names an exact label, exact ids, or all true for the whole archived set. Empty beside exact ids stays exact, because the ids narrow the restore. The phone restore-all control passes all true after its confirm step."],
  ["Empty ids list ran as a successful restore of zero", "Before: restoreScenarioRecords with an empty ids list and restoreLabelledSetsExact with an empty ids list both returned ok true restoring zero records and still wrote their audit records, measured live in the sandbox. A no-op read in the same shape as a real restore.", "After: an empty ids list is rejected naming the at-least-one-exact-id rule before any handler runs. Nothing changes and no audit record is written. The labelled groups list already required at least one label and stays exact."],
  ["Registry completeness", "Before: 90 shortcomings, 82 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-91 did not exist, and the register count line and filter row ended at Round 52.", "After: 91 shortcomings, 83 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-91 with measured before and after proof, and Round 53 present in the register count line and filter row. The three failed Round 53 builder attempts stay recorded in the failure ledger above."],
  ["Design depth", "Before: nothing on the Tests view showed that an empty label must never mean every record; a whitespace label archived records under labels the caller never named. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass thirty-four: the explicit scope rule sits in a lit strip above the run button and blocked empty-scope rows carry the red lit edge. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round53PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round53-owner-records"],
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
    const stamp = Date.now().toString(36);
    const token = `Empty53${stamp}`;
    const other = `Other53${stamp}`;
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const alpha = await api.createResource({
        name: `Internal Test Scenario ${token} alpha`,
        tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      push("Exact token resource created", alpha.message, alpha.ok && !!alpha.id ? "SUCCEEDED" : "FAIL");
      const beta = await api.createResource({
        name: `Internal Test Scenario ${other} beta`,
        tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      push("Other label resource created", beta.message, beta.ok && !!beta.id ? "SUCCEEDED" : "FAIL");

      const archiveBlocked = async (
        args: { label?: string; confirm: boolean; all?: boolean }, title: string,
      ) => {
        const attempt = await api.archiveScenarioRecords(args);
        push(title,
          `${attempt.message} Archived ids: ${attempt.ids.join(", ") || "none"}. Neither ${alpha.id} nor ${beta.id} moves on an empty or contradictory scope.`,
          !attempt.ok && attempt.resources === 0
            && !attempt.ids.includes(alpha.id) && !attempt.ids.includes(beta.id)
            ? "BLOCKED" : "FAIL");
      };
      await archiveBlocked({ confirm: true }, "Omitted label archive attempt");
      await archiveBlocked({ label: "", confirm: true }, "Empty label archive attempt");
      await archiveBlocked({ label: "   ", confirm: true }, "Whitespace-only label archive attempt");
      await archiveBlocked({ label: token, confirm: true, all: true }, "Label plus all archive attempt");

      const restoreBlocked = async (
        args: { label?: string; all?: boolean }, title: string,
      ) => {
        const attempt = await api.restoreScenarioRecords(args);
        push(title,
          `${attempt.message} Restored ids: ${attempt.ids.join(", ") || "none"}.`,
          !attempt.ok && attempt.resources === 0 ? "BLOCKED" : "FAIL");
      };
      await restoreBlocked({}, "Omitted label restore attempt");
      await restoreBlocked({ label: "" }, "Empty label restore attempt");
      await restoreBlocked({ label: "   " }, "Whitespace-only label restore attempt");

      const rejected = async (title: string, call: () => Promise<unknown>, needle: string) => {
        try {
          await call();
          push(title, "The empty list was accepted. An empty list must name the at-least-one rule and write nothing.", "FAIL");
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          push(title, message, message.toLowerCase().includes(needle) ? "BLOCKED" : "FAIL");
        }
      };
      await rejected("Empty ids list restore attempt",
        () => api.restoreScenarioRecords({ label: "", ids: [] }), "empty ids list");
      await rejected("Empty ids list labelled restore attempt",
        () => api.restoreLabelledSetsExact({ ids: [] }), "empty ids list");
      await rejected("Empty labels list archive attempt",
        () => api.archiveLabelledSetsExact({ labels: [] }), "at least");

      const archived = await api.archiveScenarioRecords({ label: token, confirm: true });
      push("Exact label archived its own record only",
        `${archived.message} Archived ids: ${archived.ids.join(", ") || "none"}. The other label record ${beta.id} stays active.`,
        archived.resources === 1 && archived.ids.includes(alpha.id)
          && !archived.ids.includes(beta.id) ? "SUCCEEDED" : "FAIL");
      const restoredByIds = await api.restoreScenarioRecords({ label: "", ids: [alpha.id] });
      push("Exact ids restored beside an empty label",
        `${restoredByIds.message} Restored ids: ${restoredByIds.ids.join(", ") || "none"}. The exact ids narrow the restore, so the empty label beside them is exact.`,
        restoredByIds.resources === 1 && restoredByIds.ids.includes(alpha.id) ? "SUCCEEDED" : "FAIL");
      const archivedAgain = await api.archiveScenarioRecords({ label: token, confirm: true });
      push("Exact label archived its own record again",
        `${archivedAgain.message} Archived ids: ${archivedAgain.ids.join(", ") || "none"}.`,
        archivedAgain.resources === 1 && archivedAgain.ids.includes(alpha.id) ? "SUCCEEDED" : "FAIL");
      const restored = await api.restoreScenarioRecords({ label: token });
      push("Exact label restored its own record",
        `${restored.message} Restored ids: ${restored.ids.join(", ") || "none"}.`,
        restored.resources === 1 && restored.ids.includes(alpha.id) ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 53 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Empty scope is exact on bulk archive and restore: an omitted, empty or whitespace-only label without explicit all changes nothing and writes nothing, a label combined with all is contradictory, an empty ids or labels list is rejected naming the at-least-one rule, and exact label and exact id operations archive and restore exactly their own records. This pack never runs all true, so no unrelated record is swept in. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 53 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round53-pack">
      <SectionHead
        refCode="ROUND 53 · S-91 EMPTY LIST AND EMPTY STRING ONLY"
        title="Empty list and empty string pack"
        lead="Round 53 narrow hunt, fourth attempt, one area only: empty list and empty string exactness on the bulk archive and restore actions, where empty silently meant unrestricted. The three failed builder attempts in the ledger above stay recorded and nothing from them is claimed. Measured live in the sandbox before this fix: a whitespace-only archive label archived res-3e59b7ce1 named 'Internal Test Scenario Empty53probe alpha' together with res-9dec74933 named 'Internal Test Scenario Other53probe beta', an omitted restore label restored both, and an empty ids list on both restore paths returned ok true restoring zero records while still writing its audit record. The scope is now explicit: an exact label, exact ids, or all true for the whole set; an omitted, empty or whitespace-only label without all, a label combined with all, and an empty ids list change nothing and write nothing. This pack never runs all true, so it sweeps in no unrelated record. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Explicit scope rule">
        EXPLICIT SCOPE ONLY · EMPTY LABEL NEVER MEANS EVERY RECORD · EMPTY LIST NAMES NOTHING
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 53 checks" onClick={run}>
            {busy ? "Running Round 53 checks…" : "Confirm: empty scope attempts"}
          </Btn>
          <Btn full label="Cancel Round 53 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 53 checks" onClick={() => setConfirm(true)}>
          Run Round 53 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack creates two scenario resources under two different labels,
        attempts omitted, empty and whitespace-only archive and restore labels, a label combined
        with all, and empty ids and labels lists that must change nothing, then archives and
        restores the exact label and exact id paths. It never runs all true.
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
        ROUND 53 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 54 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
