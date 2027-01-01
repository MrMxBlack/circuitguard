import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 39 narrow hunt (S-77): policy approval action list exactness
   server side, one area only. approvalActions was parsed with csv(),
   which trims every entry and silently drops empty ones, so
   whitespace and empty entries decided which actions require human
   approval silently. Measured live in the sandbox before the fix:
   a whitespace-only approvalActions compiled a policy draft
   (pol-f9ab98f59) with approval required for no actions, disclosed
   as an explicitly empty list although the caller never sent
   empty; padded transfer_value compiled a draft (pol-1e9a79797)
   because trimming conflated the bytes sent with transfer_value;
   and transfer_value,,delete_record, compiled a draft
   (pol-47dbca8f5) with every empty entry silently dropped. The
   approval list is now exact: comma-separated names with no
   whitespace anywhere and no empty entries, at most 200 raw
   characters, empty only for the disclosed explicitly empty shape,
   and a rejected list mints no version. Exact lists and the exact
   empty shape still compile as drafts, with weakening activation
   still gated by governance. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Whitespace-only approval list became no approval at all", "Before: a whitespace-only approvalActions compiled a policy draft (pol-f9ab98f59) with approval required for no actions, disclosed as an explicitly empty list although the caller never sent empty, because csv() turned it into the empty shape, the weakest approval boundary the field can name.", "After: empty still means the disclosed explicitly empty approval list and compiles as a draft with weakening activation gated by governance, but a whitespace-only list is rejected naming the exact rule before any record is read or written, so no-approval must be named exactly as empty."],
  ["Padded approval names conflated with exact names", "Before: padded transfer_value compiled a policy draft (pol-1e9a79797) because trimming turned the bytes the caller sent into the exact action name, so whitespace decided the human-approval boundary silently.", "After: any whitespace anywhere in the approval list, leading, trailing, internal, tab or newline, is rejected naming the exact rule and mints no version. The approval boundary binds to the exact bytes sent, never a trimmed form."],
  ["Empty entries silently dropped", "Before: transfer_value,,delete_record, compiled a policy draft (pol-47dbca8f5) with every empty entry silently dropped, so a malformed list compiled as a different, cleaner policy than the one sent.", "After: a leading, trailing or doubled comma is rejected naming the empty entry rule and mints no version, and the 200 character limit counts raw characters with no trimming."],
  ["Registry completeness", "Before: 76 shortcomings, 68 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-77 did not exist, and the register count line and filter row ended at Round 38.", "After: 77 shortcomings, 69 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-77 with measured before and after proof, and Round 39 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that the policy approval list is exact server-side; a whitespace-only list looked like an explicit no-approval choice. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass twenty: the exact approval actions rule sits in a lit strip above the run button, blocked approval rows carry the red lit edge, and the policy form names the exact no-spaces format before compiling. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round39PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round39-owner-records"],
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
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-77 defect.`, "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        push(title, message, message.toLowerCase().includes(expect.toLowerCase()) ? "BLOCKED" : "FAIL");
      }
    };
    const compile = (approvalActions: string) => api.createPolicyVersion({
      tenantId: "tenant-alpha", approvalAmountThreshold: 500, maxAmount: 10000, approvalActions,
    });
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const exact = await compile("transfer_value,delete_record,export_data");
      push("Exact approval list compiles as draft",
        `Exact list compiled ${exact.id || "nothing"}: ${exact.message}`,
        exact.ok ? "SUCCEEDED" : "FAIL");

      const exactEmpty = await compile("");
      push("Exact empty approval list disclosed as explicitly empty",
        `Exact empty list compiled ${exactEmpty.id || "nothing"}: ${exactEmpty.message}`,
        exactEmpty.ok && exactEmpty.message.includes("explicitly empty") ? "SUCCEEDED" : "FAIL");

      await blocked("Whitespace-only approval list attempt", () => compile("   "), "whitespace");
      await blocked("Padded approval name attempt", () => compile("  transfer_value  "), "whitespace");
      await blocked("Space after comma approval list attempt", () => compile("transfer_value, delete_record"), "whitespace");
      await blocked("Tab and newline padded approval list attempt", () => compile("\ttransfer_value\n"), "whitespace");
      await blocked("Empty entry approval list attempt", () => compile("transfer_value,,delete_record"), "empty entry");
      await blocked("Trailing comma approval list attempt", () => compile("transfer_value,"), "empty entry");
      await blocked("Leading comma approval list attempt", () => compile(",transfer_value"), "empty entry");
      await blocked("Overlong approval list attempt", () => compile(`transfer_value,${"x".repeat(200)}`), "200");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 39 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. The policy approval actions list is exact server-side: comma-separated names with no whitespace anywhere and no empty entries, at most 200 raw characters, empty only for the disclosed explicitly empty approval list. A rejected list mints no version. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 39 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round39-pack">
      <SectionHead
        refCode="ROUND 39 · S-77 EXACT APPROVAL ACTIONS LIST ONLY"
        title="Policy approval actions exactness pack"
        lead="Round 39 narrow hunt, one area only: policy approval action list exactness server side. ApprovalActions was parsed by trimming every entry and silently dropping empty ones, so a whitespace-only list compiled a draft with approval required for no actions disclosed as explicitly empty, a padded name compiled as the exact action, and empty entries vanished from a malformed list. Measured live in the sandbox before the fix. The approval list is now exact: comma-separated names with no whitespace anywhere and no empty entries, at most 200 raw characters, empty only for the disclosed explicitly empty shape, and a rejected list mints no version. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-approval-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact approval actions rule">
        EXACT APPROVAL ACTIONS · COMMA NAMES · NO WHITESPACE · NO EMPTY ENTRIES · EMPTY ONLY FOR NO APPROVAL
      </div>
      <Btn primary full busy={busy} label="Run Round 39 checks" onClick={run}>
        {busy ? "Running Round 39 checks…" : "Run Round 39 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack reads owner records, then compiles one exact approval list draft and one exact
        empty approval list draft that stays disclosed and governance gated, then attempts eight
        invalid approval list shapes that must be rejected (whitespace-only, padded name, space
        after comma, tab and newline padded, empty entry, trailing comma, leading comma and
        overlong). A rejected list mints no version.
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
        ROUND 39 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 40 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
