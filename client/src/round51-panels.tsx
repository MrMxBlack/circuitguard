import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 51 narrow hunt (S-89), one area only: case folding exactness
   in identifier fields, upper and lower case variants treated as
   the same or different inconsistently. Every caller-supplied
   identifier was already exact: a wrong-case tenant is rejected as
   not provisioned, and wrong-case ids, audience, claimed principal,
   scopes, capabilities and approval actions name different records
   or are rejected. But the bulk archive and restore label, the
   labelled group prefixes and the internal identifier prefixes
   matched with SQL LIKE, which folds ASCII case, so case variants
   were the same identifier there and only there. Measured live in
   the sandbox before the fix: archiveScenarioRecords with label
   "casefold51" archived res-e326f9ed1 named "Internal Test Scenario
   CaseFold51 probeA" together with res-df72ebb23 named "internal
   test scenario casefold51 probeB", and a resource named "Internal
   Test Scenario load casefold51" (res-e15f040d8) counted as one
   active Load group record and was archived by
   archiveLabelledSetsExact ["Load"] while the per-group row
   reported "Load 0". Identifier and label matching that decides a
   state change or a count is now exact case-sensitive matching
   with the label escaped, so a wrong-case label archives and
   restores nothing it did not name exactly, a lowercase load
   record is not a Load group record, and wildcard characters in a
   label name only themselves. Free-text search stays
   case-insensitive by the disclosed Round 26 design; it changes
   nothing and names no record for a state change. Release state
   stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Wrong-case archive label archived records it did not name", "Before: archiveScenarioRecords with label \"casefold51\" archived res-e326f9ed1 named \"Internal Test Scenario CaseFold51 probeA\" together with res-df72ebb23 named \"internal test scenario casefold51 probeB\", measured live in the sandbox. SQL LIKE folds ASCII case, so the label and the scenario prefix both matched across case while every other identifier in the product is exact.", "After: archive and restore label matching is exact and case-sensitive with the label escaped. A lower-case or upper-case variant label archives and restores zero records, a record whose scenario prefix differs only in case is never swept in, and the exact label still archives and restores exactly its own record. The bulk operation audit record is still written for the attempt; no scenario record changes."],
  ["Lowercase group label counted and archived as the exact group", "Before: a resource named \"Internal Test Scenario load casefold51\" (res-e15f040d8) counted as one active Load group record, and archiveLabelledSetsExact [\"Load\"] archived it while reporting per-group \"Load 0\", measured live in the sandbox. The group counter folded case while the per-group classifier compared exactly, so the operation archived a record its own counts said was not in the group.", "After: labelled group prefix matching and group counts are exact and case-sensitive, so a lowercase load record is not counted as Load, is not archived by the Load group operation, and per-group counts reconcile exactly with the archived ids. The same exact matching covers scenario counts, paging prefixes, privacy subject matching, digest and redacted prefixes and near-limit lane and idempotency prefixes."],
  ["Wildcard characters in a label could widen matching", "Before: the archive label was escaped for LIKE wildcards, but any move to case-sensitive pattern matching without escaping would let a star or question mark in a label match records the caller did not name.", "After: the label is escaped for the exact matcher, so a question-mark label archives zero records and a star label archives only the record carrying that exact star label, proven in this pack."],
  ["Registry completeness", "Before: 88 shortcomings, 80 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-89 did not exist, and the register count line and filter row ended at Round 50.", "After: 89 shortcomings, 81 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-89 with measured before and after proof, and Round 51 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that identifier case is exact; a wrong-case label archived records reading as a different label. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass thirty-two: the exact case rule sits in a lit strip above the run button and blocked wrong-case rows carry the red lit edge. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round51PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round51-owner-records"],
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
    const token = `CaseFold51${stamp}`;
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const exact = await api.createResource({
        name: `Internal Test Scenario ${token} exact`,
        tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      push("Exact scenario resource created", exact.message,
        exact.ok && !!exact.id ? "SUCCEEDED" : "FAIL");
      const lower = await api.createResource({
        name: `internal test scenario ${token.toLowerCase()} lower`,
        tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      push("Lowercase prefix resource created", lower.message,
        lower.ok && !!lower.id ? "SUCCEEDED" : "FAIL");

      const loadBefore = (await api.getRound15State({})).groups.find((g) => g.id === "load");
      const lowerGroup = await api.createResource({
        name: `Internal Test Scenario load round51${stamp}`,
        tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      const loadAfter = (await api.getRound15State({})).groups.find((g) => g.id === "load");
      push("Lowercase load not counted as Load",
        `${lowerGroup.message} Load group active before ${loadBefore?.active ?? "unknown"}, after creating the lowercase load record ${loadAfter?.active ?? "unknown"}. A case variant group label is a different identifier, so the exact Load count does not move.`,
        lowerGroup.ok && !!lowerGroup.id && loadBefore !== undefined && loadAfter !== undefined
          && loadAfter.active === loadBefore.active ? "BLOCKED" : "FAIL");

      const wrongLower = await api.archiveScenarioRecords({ label: token.toLowerCase(), confirm: true });
      push("Wrong-case lower label archive attempt",
        `${wrongLower.message} Archived ids: ${wrongLower.ids.join(", ") || "none"}. The exact record ${exact.id} and the lowercase prefix record ${lower.id} stay active; only the bulk operation audit record is written.`,
        wrongLower.resources === 0 && !wrongLower.ids.includes(exact.id)
          && !wrongLower.ids.includes(lower.id) ? "BLOCKED" : "FAIL");
      const wrongUpper = await api.archiveScenarioRecords({ label: token.toUpperCase(), confirm: true });
      push("Wrong-case upper label archive attempt",
        `${wrongUpper.message} Archived ids: ${wrongUpper.ids.join(", ") || "none"}. Upper and lower case variants are different identifiers everywhere a record changes state.`,
        wrongUpper.resources === 0 && !wrongUpper.ids.includes(exact.id) ? "BLOCKED" : "FAIL");

      const archivedExact = await api.archiveScenarioRecords({ label: token, confirm: true });
      push("Exact label archived its own record only",
        `${archivedExact.message} Archived ids: ${archivedExact.ids.join(", ") || "none"}. The lowercase prefix record ${lower.id} is not swept in.`,
        archivedExact.resources === 1 && archivedExact.ids.includes(exact.id)
          && !archivedExact.ids.includes(lower.id) ? "SUCCEEDED" : "FAIL");

      const wrongRestore = await api.restoreScenarioRecords({ label: token.toLowerCase() });
      push("Wrong-case label restore attempt",
        `${wrongRestore.message} Restored ids: ${wrongRestore.ids.join(", ") || "none"}. The exact record ${exact.id} stays archived until its exact label names it.`,
        wrongRestore.resources === 0 && !wrongRestore.ids.includes(exact.id) ? "BLOCKED" : "FAIL");
      const restoredExact = await api.restoreScenarioRecords({ label: token });
      push("Exact label restored its own record",
        `${restoredExact.message} Restored ids: ${restoredExact.ids.join(", ") || "none"}.`,
        restoredExact.resources === 1 && restoredExact.ids.includes(exact.id) ? "SUCCEEDED" : "FAIL");

      const labelled = await api.archiveLabelledSetsExact({ labels: ["Load"] });
      const loadRow = labelled.perGroup.find((g) => g.id === "load");
      push("Load group archive does not sweep lowercase load",
        `${labelled.message} The lowercase load record ${lowerGroup.id} is ${labelled.ids.includes(lowerGroup.id) ? "inside" : "outside"} the archived ids, and the per-group Load count ${loadRow?.resources ?? "unknown"} reconciles with the ${labelled.ids.length} archived ids.`,
        !labelled.ids.includes(lowerGroup.id) && loadRow !== undefined
          && loadRow.resources === labelled.ids.length ? "BLOCKED" : "FAIL");
      const labelledRestored = await api.restoreLabelledSetsExact({ ids: labelled.ids });
      push("Labelled exact ids restored again",
        labelledRestored.message,
        labelledRestored.ok && labelledRestored.resources === labelled.ids.length ? "SUCCEEDED" : "FAIL");

      const wild = await api.createResource({
        name: `Internal Test Scenario Case*Fold51${stamp} wild`,
        tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      push("Star label resource created", wild.message,
        wild.ok && !!wild.id ? "SUCCEEDED" : "FAIL");
      const question = await api.archiveScenarioRecords({ label: `Case?Fold51${stamp}`, confirm: true });
      push("Question-mark label archive attempt",
        `${question.message} Archived ids: ${question.ids.join(", ") || "none"}. A wildcard character in a label names only itself, never a pattern over other records.`,
        question.resources === 0 && !question.ids.includes(wild.id)
          && !question.ids.includes(exact.id) ? "BLOCKED" : "FAIL");
      const starArchived = await api.archiveScenarioRecords({ label: `Case*Fold51${stamp}`, confirm: true });
      push("Exact star label archived its own record only",
        `${starArchived.message} Archived ids: ${starArchived.ids.join(", ") || "none"}.`,
        starArchived.resources === 1 && starArchived.ids.includes(wild.id)
          && !starArchived.ids.includes(exact.id) ? "SUCCEEDED" : "FAIL");
      const starRestored = await api.restoreScenarioRecords({ label: `Case*Fold51${stamp}` });
      push("Exact star label restored its own record",
        `${starRestored.message} Restored ids: ${starRestored.ids.join(", ") || "none"}.`,
        starRestored.resources === 1 && starRestored.ids.includes(wild.id) ? "SUCCEEDED" : "FAIL");

      const wrongTenant = await api.createResource({
        name: `Round51 Tenant Probe ${stamp}`, tenantId: "TENANT-ALPHA", kind: "ledger", value: 10,
      });
      push("Wrong-case tenant create attempt", wrongTenant.message,
        !wrongTenant.ok ? "BLOCKED" : "FAIL");

      try {
        const wrongStatus = await api.searchResources({
          query: "", tenantId: "", status: "Active", page: 1, pageSize: 8,
        });
        push("Wrong-case status filter attempt",
          `Search returned total ${wrongStatus.total} instead of rejecting the wrong-case filter.`,
          "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        push("Wrong-case status filter attempt", message,
          message.includes("Active") ? "BLOCKED" : "FAIL");
      }

      const search = await api.searchResources({
        query: token.toLowerCase(), tenantId: "", status: "", page: 1, pageSize: 8,
      });
      const foundIds = search.items.map((r) => r.id);
      push("Free-text search still folds by design",
        `Lowercase free-text query "${token.toLowerCase()}" found ${search.total} record(s) including the exact and lowercase prefix records. Search is read-only and case-insensitive by the disclosed Round 26 design; it names no record for a state change, unlike the archive label above.`,
        foundIds.includes(exact.id) && foundIds.includes(lower.id) ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 51 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Identifier and label case is exact server-side wherever a record changes state or is counted: wrong-case archive and restore labels change no scenario record, a lowercase load record is neither counted nor archived as Load, wildcard label characters name only themselves, and wrong-case tenant and status values stay rejected, while exact labels archive and restore exactly their own records and free-text search keeps its disclosed case-insensitive reading. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 51 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round51-pack">
      <SectionHead
        refCode="ROUND 51 · S-89 CASE FOLDING IN IDENTIFIERS ONLY"
        title="Case folding exactness pack"
        lead="Round 51 narrow hunt, one area only: case folding exactness in identifier fields, upper and lower case variants treated as the same or different inconsistently. Measured live in the sandbox before this fix: archiveScenarioRecords with label 'casefold51' archived res-e326f9ed1 named 'Internal Test Scenario CaseFold51 probeA' together with res-df72ebb23 named 'internal test scenario casefold51 probeB', and a resource named 'Internal Test Scenario load casefold51' (res-e15f040d8) counted as one active Load group record and was archived by the Load group operation while the per-group row reported 'Load 0'. Every other identifier was already exact, so a wrong-case tenant is rejected and wrong-case ids name different records. Identifier and label matching that decides a state change or a count is now exact and case-sensitive: wrong-case labels archive and restore nothing they did not name exactly, lowercase group labels are not counted or archived as the exact group, and wildcard label characters name only themselves, while free-text search keeps its disclosed case-insensitive reading. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-case-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact case rule">
        EXACT CASE ONLY · A WRONG-CASE LABEL NAMES A DIFFERENT RECORD AND CHANGES NOTHING
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 51 checks" onClick={run}>
            {busy ? "Running Round 51 checks…" : "Confirm: wrong-case label attempts"}
          </Btn>
          <Btn full label="Cancel Round 51 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 51 checks" onClick={() => setConfirm(true)}>
          Run Round 51 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack creates exact, lowercase prefix, lowercase group and star label
        scenario resources, attempts wrong-case and wildcard archive and restore labels that must
        change no scenario record, archives and restores the exact labels and the Load group by its
        exact ids, and tries a wrong-case tenant and status filter.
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
        ROUND 51 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 52 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
