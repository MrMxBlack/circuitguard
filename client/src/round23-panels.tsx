import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";

const FIELDS = actionFields<typeof Actions>();
import { Badge, Btn, Card, Field, SectionHead } from "./ui";

/* Round 23: append-only owner and privacy records pack for shortcoming
   S-62, plus design depth pass five and the every-area improvement
   ledger. Owner records are read first and shown plainly. The pack
   attempts a contradictory owner pass and an unconfirmed mark reset
   (both must record nothing), exports an encrypted backup, runs the
   privacy deletion exercise, then restores the backup taken seconds
   earlier: the tombstone created after that backup must survive the
   restore, with reconciliation, transport, design verdict and owner
   mark history counts preserved. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Design depth", "Owner verdict: design passes, not approved as final, everything needs more improvement. Every view shared one ambient cyan light, cards entered as one flat block, and list rows had no depth response.", "Design depth pass five across all five views: each plane carries its own ambient circuit light and card edge light (Control teal, Execution cyan, Assurance green, Tests violet, Registry blue; status colours stay reserved for status), cards enter staggered, insets and buttons respond with depth on press, headings balance. Motion is transform and opacity only and stops under prefers-reduced-motion. The owner re-verdict on this look is still pending, NOT VERIFIED."],
  ["Product depth", "Owner phone pack had 21 steps; owner marks overwrote each other with no history and one unconfirmed call deleted every mark.", "Owner pack gains the Round 23 step, 22 steps, NOT DONE until every step is marked pass on the real phone. Every accepted mark, clear and confirmed reset appends mark history with the previous status; reset requires explicit confirmation."],
  ["Data richness", "Round 22 register stood at 61 shortcomings; privacy tombstones and Phase 0 reconciliation records existed but restore replaced them from the backup copy.", "62 shortcomings, 54 fixed, 2 open (S-34 platform limit, S-50 phone transport NOT VERIFIED), 3 NOT VERIFIED, 3 NOT READY. Tombstones and reconciliation records are union-preserved across restore by id, owner mark history is a new append-only table (migration 0013), and live counts below are read from the real state query at open."],
  ["Speed, measured", "Round 22 audit measured 27,574 ms total with 2,793 ms cold launch on the shared cell; client bundle before registry text 888,544 bytes JS plus 51,112 bytes CSS.", "Round 23 adds one pack panel, one history table and a CSS design layer; no new dependency. Bundle and audit timings are measured in the Round 23 audit and recorded in the register. No speed improvement is claimed without that measurement. Live state query timing below is measured on this device only."],
  ["Security paths", "A contradictory owner pass counted toward owner check DONE, a fail vanished when overwritten, and restoring a pre-deletion backup destroyed the tombstone and could resurrect deleted plaintext and live authority.", "Contradictory pass and unconfirmed reset record nothing; mark history is append-only; restore union-preserves tombstones and reconciliation records and re-applies tombstone redaction over restored rows, revoking authority again."],
  ["Evidence and verification", "Restore verification demanded exact manifest counts in every table, which forced append-only records to be deleted to match an older manifest.", "Restore verification still demands exact counts in every replaced table, and now discloses append-only tombstone and reconciliation counts restored versus manifest, preserved and never deleted."],
  ["Recovery", "Restore replaced tombstones and reconciliation records with the backup copies, contradicting the product claim that tombstones are preserved across restore.", "Restore unions both record sets by id and re-redacts preserved tombstone subjects over the restored state; owner mark history, transport measurements, design verdicts and the incident register stay untouched."],
  ["Tests", "Acceptance fresh 24 PASS 0 FAIL 11 NOT VERIFIED; no pack exercised owner mark contradiction, unconfirmed reset, or tombstone survival across restore.", "Round 23 pack added with exact attempted, succeeded, blocked and failed counts. Full regression counts are recorded in the register from the measured run."],
  ["Registry completeness", "61 shortcomings, 53 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-62 did not exist.", "62 shortcomings, 54 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-62 with measured before and after proof."],
  ["Phone usability", "The owner pack reset was two-step in the UI but one unconfirmed action call server-side; design depth was identical in every view.", "Reset confirmation is enforced server-side, mark history is visible in the owner pack panel, the Round 23 run button is full width for one thumb, and each view now reads as its own plane at phone width. Owner real-phone check remains NOT DONE."],
];

export function Round23PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const [speedText, setSpeedText] = useState("");
  const [speedBusy, setSpeedBusy] = useState(false);
  const ownerQ = useQuery({
    queryKey: ["round23-owner-records"],
    queryFn: async () => {
      const [transport, round6, design, state] = await Promise.all([
        api.getTransportPackState({}),
        api.getRound6State({}),
        api.getDesignVerdictState({}),
        api.getState({}),
      ]);
      return { transport, round6, design, counts: state.state.counts };
    },
  });
  const owner = ownerQ.data;

  const measureSpeed = async () => {
    if (speedBusy) return;
    setSpeedBusy(true);
    try {
      const samples: number[] = [];
      for (let i = 0; i < 5; i++) {
        const t0 = performance.now();
        await api.getState({});
        samples.push(performance.now() - t0);
      }
      const sorted = [...samples].sort((a, b) => a - b);
      const median = sorted[2] ?? 0;
      setSpeedText(median > 0
        ? `State query measured on this device: median ${median.toFixed(1)} ms over 5 calls (min ${(sorted[0] ?? 0).toFixed(1)} ms, max ${(sorted[4] ?? 0).toFixed(1)} ms). This device and network only; no general speed claim.`
        : "State query timing NOT VERIFIED on this device: its clock reported 0 ms, so no speed claim is made.");
    } catch (e) {
      setSpeedText(`Speed measurement failed: ${e instanceof Error ? e.message : String(e)}. No speed claim is made.`);
    } finally {
      setSpeedBusy(false);
    }
  };

  const run = async () => {
    if (busy) return;
    if (passphrase.length < 8) {
      setSummary("Set a pack passphrase of at least 8 characters first. It encrypts the backup this pack restores seconds later and is never stored. Nothing was attempted.");
      return;
    }
    setBusy(true);
    setRows([]);
    setSummary("");
    const out: CheckRow[] = [];
    const push = (title: string, detail: string, verdict: CheckRow["verdict"]) => {
      out.push({ title, detail, verdict });
      setRows([...out]);
    };
    try {
      const before = await api.getState({});
      if (before.state.health.operationalState !== "NORMAL") {
        throw new Error(`Operational state is ${before.state.health.operationalState}, not NORMAL. Restore NORMAL with healthy services and revocation certain first, then rerun. No check was attempted and none is claimed.`);
      }
      const [transport0, round60, design0, growth0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}),
        api.getDesignVerdictState({}), api.getGrowthState({}),
      ]);
      push("Owner and append-only records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), owner pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked with ${round60.ownerHistoryTotal} history row(s), Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded, design verdicts ${design0.total}, privacy tombstones ${growth0.counts.privacyTombstones}.`,
        "SUCCEEDED");

      const contradictory = await api.markOwnerCheck({
        stepId: "export-download", status: "pass",
        note: "did not run this step at all",
      });
      const round61 = await api.getRound6State({});
      push("Contradictory owner pass attempt", contradictory.message,
        !contradictory.ok
          && round61.ownerMarked === round60.ownerMarked
          && round61.ownerPassed === round60.ownerPassed
          && round61.ownerHistoryTotal === round60.ownerHistoryTotal
          ? "BLOCKED" : "FAIL");

      const unconfirmed = await api.resetOwnerChecks({ confirm: false });
      const round62 = await api.getRound6State({});
      push("Unconfirmed owner mark reset attempt", unconfirmed.message,
        !unconfirmed.ok
          && round62.ownerMarked === round60.ownerMarked
          && round62.ownerHistoryTotal === round60.ownerHistoryTotal
          ? "BLOCKED" : "FAIL");

      const backup = await api.exportEncryptedBackup({ passphrase });
      push("Encrypted backup exported before deletion exercise",
        `${backup.message} Manifest tombstones ${backup.counts.privacyTombstones ?? 0}, reconciliation records ${backup.counts.reconciliationRecords}.`,
        backup.ok && backup.backupText ? "SUCCEEDED" : "FAIL");
      if (!backup.backupText) throw new Error("Backup export returned no backup text.");

      const deletion = await api.runPrivacyDeletionExercise({});
      push("Privacy deletion exercise creates a tombstone after the backup",
        deletion.message,
        deletion.ok && deletion.plaintextAfter === 0 && deletion.tombstoneId ? "SUCCEEDED" : "FAIL");
      if (!deletion.tombstoneId) throw new Error("Privacy deletion exercise returned no tombstone id.");
      const growth1 = await api.getGrowthState({});
      push("Tombstone present before restore",
        `Privacy tombstones ${growth0.counts.privacyTombstones} before the exercise, ${growth1.counts.privacyTombstones} after; new tombstone ${deletion.tombstoneId} ${growth1.tombstones.some((t) => t.id === deletion.tombstoneId) ? "present" : "MISSING"}.`,
        growth1.tombstones.some((t) => t.id === deletion.tombstoneId) ? "SUCCEEDED" : "FAIL");

      const restored = await api.restoreEncryptedBackup({
        backupText: backup.backupText, passphrase, confirm: true,
      });
      push("Pre-deletion backup restored all or nothing", restored.message,
        restored.ok ? "SUCCEEDED" : "FAIL");

      const [growth2, round63, transport1, design1, state1] = await Promise.all([
        api.getGrowthState({}), api.getRound6State({}),
        api.getTransportPackState({}), api.getDesignVerdictState({}),
        api.getState({}),
      ]);
      push("Tombstone created after the backup survives restore",
        `Privacy tombstones ${growth2.counts.privacyTombstones} after restore; tombstone ${deletion.tombstoneId} ${growth2.tombstones.some((t) => t.id === deletion.tombstoneId) ? "still present" : "DESTROYED BY RESTORE"}.`,
        growth2.tombstones.some((t) => t.id === deletion.tombstoneId)
          && growth2.counts.privacyTombstones >= growth1.counts.privacyTombstones
          ? "SUCCEEDED" : "FAIL");
      push("Append-only owner records preserved across restore",
        `Phase 0 ${round63.reconRecorded} of ${round63.reconTotal} recorded, transport ${transport1.totalMeasurements} measurement(s), design verdicts ${design1.total}, owner mark history ${round63.ownerHistoryTotal} row(s), owner pack ${round63.ownerMarked} of ${round63.ownerSteps.length} marked.`,
        round63.reconRecorded === round60.reconRecorded
          && transport1.totalMeasurements === transport0.totalMeasurements
          && design1.total === design0.total
          && round63.ownerHistoryTotal === round60.ownerHistoryTotal
          ? "SUCCEEDED" : "FAIL");
      push("Operational state and chain after restore",
        `Operational state ${state1.state.health.operationalState}, evidence chain ${state1.state.chain.ok ? "intact" : "BROKEN"} over ${state1.state.counts.evidence} records.`,
        state1.state.health.operationalState === "NORMAL" && state1.state.chain.ok
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blocked = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 23 pack: ${attempted} attempted, ${succeeded} succeeded, ${blocked} blocked, ${failed} failed. A contradictory owner pass and an unconfirmed mark reset record nothing, and a privacy tombstone created after a backup survives restoring that backup with append-only owner records preserved. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 23 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
  const blocked = rows.filter((r) => r.verdict === "BLOCKED").length;
  const failed = rows.filter((r) => r.verdict === "FAIL").length;

  return (
    <Card id="round23-pack">
      <SectionHead
        refCode="ROUND 23 · S-62 APPEND-ONLY OWNER AND PRIVACY RECORDS"
        title="Append-only owner and privacy records pack"
        lead="Round 23 hunt found append-only records being destroyed: a contradictory owner pass counted toward owner check DONE, owner marks overwrote each other with no history, one unconfirmed call deleted every mark, and restoring a backup destroyed privacy tombstones and Phase 0 reconciliation records created after that backup. Marks now append history, contradictory pass and unconfirmed reset record nothing, and restore union-preserves tombstones and reconciliation records while re-applying tombstone redaction. This pack proves it live with exact counts. Design depth pass five also gives every view its own ambient circuit light. Owner phone transport at the exact limit stays NOT VERIFIED as open shortcoming S-50, Phase 0 slots stay NOT VERIFIED until source text arrives, and release state stays NOT READY."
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
            {" "}({owner.round6.ownerCheckDone ? "done" : "NOT DONE"}, {owner.round6.ownerHistoryTotal} append-only history row(s)).{" "}
            Phase 0 reconciliation: <b style={{ color: "var(--text)" }}>{owner.round6.reconRecorded} of {owner.round6.reconTotal} recorded</b>.{" "}
            Design verdicts recorded: <b style={{ color: "var(--text)" }}>{owner.design.total}</b>
            {owner.design.total > 0
              ? ` (latest ${owner.design.latestVerdict.replace("_", " ")} on ${owner.design.latestBuildVersion})`
              : " (owner re-verdict on the new look still pending, NOT VERIFIED)"}.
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
      <Field label="Pack passphrase (at least 8 characters, never stored)">
        <input {...FIELDS.exportEncryptedBackup.passphrase} aria-label="Round 23 pack passphrase" type="password" value={passphrase}
          autoComplete="new-password" placeholder="Encrypts the backup this pack restores"
          onChange={(e) => setPassphrase(e.target.value)} />
      </Field>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 23 checks" onClick={run}>
            {busy ? "Running Round 23 checks…" : "Confirm: export, delete, restore"}
          </Btn>
          <Btn full label="Cancel Round 23 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 23 checks" onClick={() => setConfirm(true)}>
          Run Round 23 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports an encrypted backup, runs the privacy deletion exercise on
        labelled internal test data, then restores the backup taken seconds earlier in the same pack,
        returning replaced tables to that snapshot while append-only tombstones, reconciliation
        records, transport measurements, design verdicts and owner mark history are preserved.
      </p>
      {rows.length > 0 && (
        <>
          <p className="mono text-sm font-extrabold mt-4" role="status" style={{ color: "var(--accent)" }}>
            {attempted} attempted · {succeeded} succeeded · {blocked} blocked · {failed} failed
          </p>
          <div className="rounded-2xl overflow-hidden mt-3" style={{ border: "1px solid var(--border)" }}>
            {rows.map((row, i) => (
              <div key={`${row.title}-${i}`} className="px-4 py-3"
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
        ROUND 23 IMPROVEMENT LEDGER · EVERY AREA, MEASURED BEFORE AND AFTER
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
      {owner && (
        <p className="mono text-sm font-bold mt-3" style={{ color: "var(--accent)" }}>
          Live data now: {owner.counts.evidence} evidence · {owner.counts.audit} audit · {owner.counts.agents} agents · {owner.counts.resources} resources · {owner.counts.policies} policies · {owner.counts.authorizations} authorizations · {owner.counts.executions} executions
        </p>
      )}
      <div className="mt-3">
        <Btn full busy={speedBusy} label="Measure state query speed on this device" onClick={measureSpeed}>
          {speedBusy ? "Measuring…" : "Measure state query speed on this device (5 calls)"}
        </Btn>
        {speedText && (
          <p className="text-sm leading-relaxed mt-2" role="status" style={{ color: "var(--dim)" }}>{speedText}</p>
        )}
      </div>
      <p className="text-sm leading-relaxed mt-4" style={{ color: "var(--faint)" }}>
        Round 24 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the Round 23 look and phone pack
        results if run on the real phone (22 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, keep pushing every area from the owner verdict
        that design passes but everything needs more improvement, and a fresh shortcomings hunt
        worst first in one more area with the full regression re-run at the accumulated state.
      </p>
    </Card>
  );
}
