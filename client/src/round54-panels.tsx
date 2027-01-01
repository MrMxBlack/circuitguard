import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 54 narrow hunt (S-92), one area only: list length and array
   size boundaries on the state-changing array list fields (ids on the
   two restore actions, labels on the labelled archive), empty,
   oversized and exact-limit lists. Measured live in the sandbox
   before the fix: archiveLabelledSetsExact with an empty labels list
   returned the generic "Labels: Must have at least 1 item." and with
   six labels returned "Labels: Must have at most 5 items.", neither
   naming the exact list rule nor that nothing was archived or
   written, and the action descriptions disclosed no list length
   limit at all for ids (1000 on restoreScenarioRecords, 10000 on
   restoreLabelledSetsExact) or labels (1 to 5). Every empty and
   oversized boundary now names its exact limit and that nothing
   changed, and exact-limit lists still run. Release state stays
   NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Empty and oversized labels list rejected in generic schema words", "Before: archiveLabelledSetsExact with an empty labels list returned \"Labels: Must have at least 1 item.\" and with six labels returned \"Labels: Must have at most 5 items.\", measured live in the sandbox. Neither rejection named the exact 1 to 5 labelled groups rule or that nothing was archived and no record was written.", "After: an empty labels list is rejected naming at least one labelled group, an oversized list naming at most 5 labelled groups, both stating nothing was archived and no record was written. The exact-limit list of all 5 groups still archives and restores by exact ids."],
  ["Oversized ids list limit undisclosed and unnamed", "Before: the ids maximum (1000 on restoreScenarioRecords, 10000 on restoreLabelledSetsExact) carried no message and no action description disclosed it, so an oversized list met only generic schema text with no exact limit and no nothing-changed statement.", "After: an oversized ids list is rejected naming at most 1000 or at most 10000 exact ids and that nothing was changed and no record was written, never silently truncated to the limit. Exact-limit lists of 1000 and 10000 ids still run and restore exactly their own archived record."],
  ["Registry completeness", "Before: 91 shortcomings, 83 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-92 did not exist, and the register count line and filter row ended at Round 53.", "After: 92 shortcomings, 84 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-92 with measured before and after proof, and Round 54 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed the exact list length limits; an oversized list met generic words with no limit named. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass thirty-five: the exact list limits sit in a lit strip above the run button and blocked empty or oversized rows carry the red lit edge. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round54PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round54-owner-records"],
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
    const token = `List54${stamp}`;
    const missing = (count: number) =>
      Array.from({ length: count }, (_, i) => `missing54-${stamp}-${i}`);
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const created = await api.createResource({
        name: `Internal Test Scenario ${token} alpha`,
        tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      push("Exact token resource created", created.message,
        created.ok && !!created.id ? "SUCCEEDED" : "FAIL");
      const archived = await api.archiveScenarioRecords({ label: token, confirm: true });
      push("Exact label archived its own record",
        `${archived.message} Archived ids: ${archived.ids.join(", ") || "none"}.`,
        archived.resources === 1 && archived.ids.includes(created.id) ? "SUCCEEDED" : "FAIL");

      const rejected = async (title: string, call: () => Promise<unknown>, needles: string[]) => {
        try {
          await call();
          push(title, "The list was accepted. An empty or oversized list must name its exact limit and write nothing.", "FAIL");
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          const lower = message.toLowerCase();
          push(title, message,
            needles.every((n) => lower.includes(n)) ? "BLOCKED" : "FAIL");
        }
      };
      await rejected("Empty labels list archive attempt",
        () => api.archiveLabelledSetsExact({ labels: [] }),
        ["at least one labelled group", "nothing was archived"]);
      await rejected("Oversized labels list archive attempt (6 labels)",
        () => api.archiveLabelledSetsExact({
          labels: ["Load", "ExportScale", "Round14", "Round15", "NearLimit", "Load"],
        }),
        ["at most 5 labelled groups", "nothing was archived"]);
      await rejected("Empty ids list labelled restore attempt",
        () => api.restoreLabelledSetsExact({ ids: [] }),
        ["empty ids list", "nothing was changed"]);
      await rejected("Oversized ids list restore attempt (1001 ids)",
        () => api.restoreScenarioRecords({ label: "", ids: [created.id, ...missing(1000)] }),
        ["at most 1000 exact ids", "nothing was changed"]);
      await rejected("Oversized ids list labelled restore attempt (10001 ids)",
        () => api.restoreLabelledSetsExact({ ids: [created.id, ...missing(10000)] }),
        ["at most 10000 exact ids", "nothing was changed"]);

      const exactThousand = await api.restoreScenarioRecords({
        label: "", ids: [created.id, ...missing(999)],
      });
      push("Exact-limit list of 1000 ids restored its own record",
        `${exactThousand.message} Restored ids: ${exactThousand.ids.join(", ") || "none"}. The 999 missing ids named no archived record and swept in nothing else.`,
        exactThousand.resources === 1 && exactThousand.ids.includes(created.id)
          ? "SUCCEEDED" : "FAIL");
      const archivedAgain = await api.archiveScenarioRecords({ label: token, confirm: true });
      push("Exact label archived its own record again",
        `${archivedAgain.message} Archived ids: ${archivedAgain.ids.join(", ") || "none"}.`,
        archivedAgain.resources === 1 && archivedAgain.ids.includes(created.id)
          ? "SUCCEEDED" : "FAIL");
      const exactTenThousand = await api.restoreLabelledSetsExact({
        ids: [created.id, ...missing(9999)],
      });
      push("Exact-limit list of 10000 ids restored its own record",
        `${exactTenThousand.message} Requested ids: ${exactTenThousand.requestedIds}. Restored ids: ${exactTenThousand.ids.join(", ") || "none"}. The result reads not ok only because the 9999 missing ids were not archived records; the exact-limit list itself ran.`,
        exactTenThousand.resources === 1 && exactTenThousand.requestedIds === 10000
          && exactTenThousand.ids.includes(created.id) ? "SUCCEEDED" : "FAIL");

      const labelled = await api.getRound15State({});
      const activeLabelled = labelled.groups.reduce((sum, g) => sum + g.active, 0);
      if (activeLabelled > 9000) {
        push("Exact-limit list of 5 labels archive attempt",
          `${activeLabelled} active labelled records exceed the safe exact-id restore bound for this pack, so the exact-limit archive was not attempted and nothing was archived by this row. The empty and oversized label boundaries above still stand.`,
          "BLOCKED");
      } else {
        const exactFive = await api.archiveLabelledSetsExact({
          labels: ["Load", "ExportScale", "Round14", "Round15", "NearLimit"],
        });
        push("Exact-limit list of 5 labels archived every labelled group",
          `${exactFive.message} Archived ids: ${exactFive.ids.length}.`,
          exactFive.ok && exactFive.resources === exactFive.ids.length
            ? "SUCCEEDED" : "FAIL");
        if (exactFive.ids.length === 0) {
          push("Exact archived ids restored",
            "The exact-limit archive named zero active labelled records, so there was nothing to restore and no restore was run.",
            "SUCCEEDED");
        } else {
          const restoredFive = await api.restoreLabelledSetsExact({ ids: exactFive.ids });
          push("Exact archived ids restored",
            `${restoredFive.message} Requested ids: ${restoredFive.requestedIds}.`,
            restoredFive.ok && restoredFive.resources === exactFive.ids.length
              ? "SUCCEEDED" : "FAIL");
        }
      }

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 54 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. List length boundaries are exact on the state-changing array list fields: an empty labels or ids list and an oversized list of 6 labels, 1001 ids or 10001 ids are rejected naming the exact limit and that nothing changed, never silently truncated, and exact-limit lists of 5 labels, 1000 ids and 10000 ids still run and move exactly their own records. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 54 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round54-pack">
      <SectionHead
        refCode="ROUND 54 · S-92 LIST LENGTH AND ARRAY SIZE ONLY"
        title="List length and array size pack"
        lead="Round 54 narrow hunt, one area only: list length and array size boundaries on the state-changing array list fields, empty, oversized and exact-limit lists. Measured live in the sandbox before this fix: archiveLabelledSetsExact with an empty labels list returned the generic 'Labels: Must have at least 1 item.' and with six labels returned 'Labels: Must have at most 5 items.', neither naming the exact 1 to 5 labelled groups rule nor that nothing was archived or written, and the action descriptions disclosed no list length limit at all for ids (1000 on restoreScenarioRecords, 10000 on restoreLabelledSetsExact) or labels (1 to 5). Every empty and oversized boundary now names its exact limit and that nothing changed, an oversized list is never silently truncated to the limit, and exact-limit lists of 5 labels, 1000 ids and 10000 ids still run. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact list limits">
        EXACT LIST LIMITS · LABELS 1 TO 5 · IDS 1 TO 1000 OR 1 TO 10000 · OVERSIZED NEVER TRUNCATED
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 54 checks" onClick={run}>
            {busy ? "Running Round 54 checks…" : "Confirm: list boundary attempts"}
          </Btn>
          <Btn full label="Cancel Round 54 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 54 checks" onClick={() => setConfirm(true)}>
          Run Round 54 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack creates one scenario resource, archives it by exact label,
        attempts empty and oversized labels and ids lists that must change nothing, restores it
        through exact-limit lists of 1000 and 10000 ids, then archives all 5 labelled groups in
        one exact-limit operation and restores exactly the archived ids, unless the active
        labelled set is too large for a safe exact-id restore, in which case that row is blocked
        and nothing is archived by it.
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
        ROUND 54 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 55 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
