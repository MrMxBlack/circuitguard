import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 32 narrow hunt (S-70): amount and numeric input boundaries
   server side, negative, zero, fractional and huge values, one area
   only, after the first Round 32 builder ended without an outcome
   (recorded in the failure ledger below; no result from that failed
   attempt is claimed). The amount schema already rejected negative,
   fractional and over 1000000 values naming the field, but the amount
   boundary was not exact per action. Measured live in the sandbox
   before the fix: update_record with amount 0 returned ALLOW and
   executed through the gateway, bumping the resource version while
   changing no value; transfer_value with amount 0 minted an
   approval-pending authorization to deduct nothing; and read_record
   with amount 9999 returned REQUIRE_APPROVAL while amount 10001
   returned DENY for exceeding the policy maximum, so a meaningless
   amount on an action that moves no value drove the approval and
   maximum checks. Amount is now exact server-side on both
   amount-taking actions: update_record and transfer_value require a
   whole amount from 1 to 1000000, and read_record, delete_record and
   export_data require exactly 0. A rejected amount creates no
   authorization, approval, execution, evidence or audit record. The
   valid checks below create three authorization records that expire
   unexecuted; nothing is executed. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const LEDGER: Array<[string, string]> = [
  ["Round 32 builder attempt failed", "The first Round 32 builder ended without an outcome. The live build stayed at Round 31, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 69 total, 61 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. No hunt result, fix, measurement or owner evidence from the failed attempt is claimed, and nothing from it shipped. The hunt then ran as this one narrow amount boundary step. Release state stays NOT READY."],
];

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Zero amount executed as a no-op", "Before: update_record with amount 0 returned ALLOW and executed through the gateway, bumping the resource version while changing no value, so a no-op could invalidate every other authorization bound to that version. transfer_value with amount 0 minted an approval-pending authorization to deduct nothing.", "After: amount 0 on update_record and transfer_value is rejected naming the exact rule, a whole amount of at least 1 and at most 1000000. Nothing is created or executed, and amount exactly 1 still authorizes normally."],
  ["Meaningless amount drove approval and maximum", "Before: read_record with amount 9999 returned REQUIRE_APPROVAL and amount 10001 returned DENY for exceeding the policy maximum, although a read moves no value. The meaningless amount was also bound into the action digest.", "After: read_record, delete_record and export_data require amount exactly 0, rejected otherwise naming the rule. Approval and policy maximum checks now only ever see an amount on an action that moves value, and amount exactly 0 still authorizes normally."],
  ["Negative, fractional and huge kept exact", "Before: amount -1, amount 1.5 and amount 1000001 were already rejected by the request schema naming the amount field, but that was never measured beside the zero and meaningless shapes in one pack.", "After: unchanged and now provable in the same pack. Negative, fractional and over 1000000 amounts stay rejected naming the field, on the same boundary as the new exact per-action rule."],
  ["Registry completeness", "Before: 69 shortcomings, 61 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-70 did not exist, and the register count line and filter row ended at Round 31.", "After: 70 shortcomings, 62 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-70 with measured before and after proof, and Round 32 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that the amount boundary is exact per action server-side; a zero update executing as a no-op looked like a normal execution. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass thirteen: the exact amount rule sits in a lit strip above the run button and blocked amount rows carry the red lit edge, so exactness is visible before any attempt. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round32OpeningPanel() {
  return (
    <Card id="round32-opening">
      <SectionHead
        refCode="ROUND 32 · FAILURE LEDGER"
        title="Round 32 failure ledger"
        lead="The failed first Round 32 builder attempt, recorded honestly. No hunt result, fix, measurement or owner evidence from the attempt is claimed; the hunt then ran as the narrow amount boundary pack below."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 32 failed attempt">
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

export function Round32PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round32-owner-records"],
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
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-70 defect.`, "FAIL");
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

      const request = (actionType: "read_record" | "update_record" | "transfer_value" | "delete_record" | "export_data", amount: number) =>
        api.requestAuthorization({
          agentId: "agent-parent", delegationId: "", actionType, resourceId: "res-ledger",
          amount, audience: "internal-api", contextVerified: true,
          idempotencyKey: "", claimedPrincipalId: "", contextClaim: "",
          authExpirySeconds: 300, approvalExpirySeconds: 180,
        });

      const readZero = await request("read_record", 0);
      push("Read with amount exactly 0 accepted",
        `read_record amount 0 returned ${readZero.decision} (${readZero.id}). The exact zero a non-amount action must carry still authorizes normally; the record expires unexecuted.`,
        readZero.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");

      const updateOne = await request("update_record", 1);
      push("Update with amount exactly 1 accepted",
        `update_record amount 1 returned ${updateOne.decision} (${updateOne.id}). The exact minimum an amount action may carry still authorizes normally; the record expires unexecuted.`,
        updateOne.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");

      const transferOne = await request("transfer_value", 1);
      push("Transfer with amount exactly 1 held for approval",
        `transfer_value amount 1 returned ${transferOne.decision} (${transferOne.id}). The exact minimum transfer still follows the approval policy; the record expires unexecuted.`,
        transferOne.decision === "REQUIRE_APPROVAL" ? "SUCCEEDED" : "FAIL");

      await blocked("Zero update attempt",
        () => request("update_record", 0), "at least 1");
      await blocked("Zero transfer attempt",
        () => request("transfer_value", 0), "at least 1");
      await blocked("Read amount 1 attempt",
        () => request("read_record", 1), "exactly 0");
      await blocked("Read amount 9999 attempt",
        () => request("read_record", 9999), "exactly 0");
      await blocked("Delete amount 1 attempt",
        () => request("delete_record", 1), "exactly 0");
      await blocked("Export amount 500 attempt",
        () => request("export_data", 500), "exactly 0");
      await blocked("Negative amount attempt",
        () => request("transfer_value", -1), "amount");
      await blocked("Fractional amount attempt",
        () => request("transfer_value", 1.5), "amount");
      await blocked("Huge amount attempt",
        () => request("transfer_value", 1000001), "amount");
      await blocked("Zero transfer direct execution attempt",
        () => api.attemptDirectExecution({ agentId: "agent-parent", actionType: "transfer_value", resourceId: "res-ledger", amount: 0 }),
        "at least 1");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 32 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. The amount boundary is exact server-side: update_record and transfer_value require a whole amount from 1 to 1000000, read_record, delete_record and export_data require exactly 0, and negative, fractional and huge amounts stay rejected naming the field. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 32 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round32-pack">
      <SectionHead
        refCode="ROUND 32 · S-70 EXACT AMOUNT ONLY"
        title="Amount and numeric input boundary pack"
        lead="Round 32 narrow hunt, one area only: amount and numeric input boundaries server side, negative, zero, fractional and huge values, after the first builder ended without an outcome. Negative, fractional and over 1000000 amounts were already rejected naming the field, but update_record with amount 0 returned ALLOW and executed through the gateway bumping the resource version while changing no value, transfer_value with amount 0 minted an approval-pending authorization to deduct nothing, and read_record with amount 9999 returned REQUIRE_APPROVAL while amount 10001 returned DENY for exceeding the policy maximum. Measured live in the sandbox before the fix. Amount is now exact on both amount-taking actions: update_record and transfer_value require a whole amount from 1 to 1000000, and read_record, delete_record and export_data require exactly 0. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-amount-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact amount rule">
        EXACT AMOUNT · UPDATE AND TRANSFER 1 TO 1000000 WHOLE · READ, DELETE AND EXPORT EXACTLY 0
      </div>
      <Btn primary full busy={busy} label="Run Round 32 checks" onClick={run}>
        {busy ? "Running Round 32 checks…" : "Run Round 32 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack reads owner records, then authorizes the exact valid shapes (read amount 0,
        update amount 1, transfer amount 1 held for approval; the three records expire unexecuted
        and nothing is executed), then attempts ten invalid amount shapes that must be rejected
        (zero update, zero transfer, read amount 1, read amount 9999, delete amount 1, export
        amount 500, negative, fractional and huge amounts, and a zero transfer direct execution
        attempt). A rejected amount creates nothing.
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
        ROUND 32 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 33 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
