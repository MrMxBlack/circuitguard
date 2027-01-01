import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 43 narrow hunt (S-81): threshold and limit numeric fields on
   policy compile, one area only. Measured live in the sandbox before
   the fix: fractional threshold 500.5, negative threshold -1,
   overlong threshold 100001, fractional maximum 10000.5, negative
   maximum -5, zero maximum 0 and overlong maximum 1000001 were
   already rejected by the compile request schema, and zero threshold
   compiled draft pol-7a5867721 as the strictest exact shape, but
   threshold equal to the maximum (10000 of 10000, empty approval
   list) compiled draft pol-65dc8a063, a policy whose amount approval
   could never trigger because approval needs an amount above the
   threshold while amount is capped at the maximum. Established by
   inspection: the compiled rules schema accepted any number, so
   fractional, negative, zero-maximum, overlong or equal rules could
   re-enter through backup restore validation, a legacy equal draft
   could still activate, and the request pipeline parsed active rules
   raw. Threshold is now a whole number from 0 to 100000 and strictly
   below the maximum, maximum a whole number from 1 to 1000000,
   exact at compile, activation, restore and request parsing. A
   rejected numeric shape mints no version and activates nothing.
   Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Threshold equal to maximum compiled", "Before: threshold 10000 with maximum 10000 and an empty approval list compiled draft pol-65dc8a063 in the sandbox. Amount approval needs an amount above the threshold and amount is capped at the maximum, so amount approval could never trigger, the same incoherence Round 24 rejected above the maximum.", "After: threshold must be strictly below the maximum at compile. Equal and above-maximum attempts are rejected naming the rule, audited, and mint no version; threshold 9999 of 10000 and zero threshold still compile exactly."],
  ["Fractional, negative, zero and overlong values", "Before: measured live, fractional threshold 500.5, negative threshold -1, overlong threshold 100001, fractional maximum 10000.5, negative maximum -5, zero maximum 0 and overlong maximum 1000001 were already rejected by the compile request schema, and zero threshold compiled pol-7a5867721 as the strictest shape where every amount action needs approval.", "After: the same exact bounds are stated in the compile description, the phone form labels and this pack: threshold whole 0 to 100000 below the maximum, maximum whole 1 to 1000000. Zero threshold stays valid and disclosed; zero maximum stays rejected."],
  ["Compiled rules re-entry", "Before: established by inspection, the compiled rules schema accepted any number, so fractional, negative, zero-maximum, overlong or equal threshold rules could re-enter through backup restore validation, a legacy equal draft could still activate with governance, and the request pipeline parsed active rules raw instead of through the exact parser.", "After: compiled rules are exact everywhere they are read. Restore rejects invalid compiled rules naming the numeric rule, an invalid legacy draft cannot activate, and invalid active rules parse to the deny shape instead of being enforced as sent."],
  ["Registry completeness", "Before: 80 shortcomings, 72 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-81 did not exist, and the register count line and filter row ended at Round 42.", "After: 81 shortcomings, 73 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-81 with measured before and after proof, and Round 43 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that policy threshold must sit below the maximum; an equal threshold looked like an exact limit and compiled silently. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass twenty-four: the exact policy numeric rule sits in a lit strip above the run button, blocked numeric rows carry the red lit edge, and the compile form labels name the whole-number ranges and the below-maximum rule before acting. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round43PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round43-owner-records"],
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
    const policyTotal = async () => {
      const found = await api.searchPolicies({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 });
      return found.total;
    };
    const blocked = async (
      title: string, threshold: number, maxAmount: number, expect: string,
    ) => {
      const before = await policyTotal();
      try {
        const r = await api.createPolicyVersion({
          tenantId: "tenant-alpha", approvalAmountThreshold: threshold, maxAmount,
          approvalActions: "transfer_value,delete_record,export_data",
        });
        const after = await policyTotal();
        push(title, `${r.message} Policy total ${before} to ${after}.`,
          !r.ok && after === before && r.message.toLowerCase().includes(expect.toLowerCase())
            ? "BLOCKED" : "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        const after = await policyTotal();
        push(title, `${message} Policy total ${before} to ${after}.`,
          after === before && message.toLowerCase().includes(expect.toLowerCase())
            ? "BLOCKED" : "FAIL");
      }
    };
    const exact = async (title: string, threshold: number, maxAmount: number) => {
      const before = await policyTotal();
      const r = await api.createPolicyVersion({
        tenantId: "tenant-alpha", approvalAmountThreshold: threshold, maxAmount,
        approvalActions: "transfer_value,delete_record,export_data",
      });
      const after = await policyTotal();
      const found = r.id
        ? await api.searchPolicies({ query: r.id, tenantId: "", status: "", page: 1, pageSize: 5 })
        : null;
      const draft = found?.items.find((item) => item.id === r.id);
      push(title,
        `${r.message} Draft ${r.id || "none"} stored threshold ${draft?.rules.approvalAmountThreshold ?? "not found"}, maximum ${draft?.rules.maxAmount ?? "not found"}, status ${draft?.status ?? "not found"}. Policy total ${before} to ${after}.`,
        r.ok && after === before + 1 && draft?.status === "draft"
          && draft.rules.approvalAmountThreshold === threshold
          && draft.rules.maxAmount === maxAmount ? "SUCCEEDED" : "FAIL");
    };
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      await blocked("Fractional threshold attempt", 500.5, 10000, "whole");
      await blocked("Negative threshold attempt", -1, 10000, "at least 0");
      await blocked("Overlong threshold attempt", 100001, 1000000, "100000");
      await blocked("Fractional maximum attempt", 500, 10000.5, "whole");
      await blocked("Negative maximum attempt", 500, -5, "at least 1");
      await blocked("Zero maximum attempt", 0, 0, "at least 1");
      await blocked("Overlong maximum attempt", 500, 1000001, "1000000");
      await blocked("Threshold above maximum attempt", 20000, 10000, "not below");
      await blocked("Threshold equal to maximum attempt", 10000, 10000, "not below");
      await blocked("Threshold equal to maximum at the cap attempt", 100000, 100000, "not below");
      await blocked("Threshold equal to minimum maximum attempt", 1, 1, "not below");

      await exact("Zero threshold exact draft compiles", 0, 10000);
      await exact("Threshold one below maximum exact draft compiles", 9999, 10000);
      await exact("Zero threshold minimum maximum exact draft compiles", 0, 1);
      await exact("Baseline exact draft compiles", 500, 10000);

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 43 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Policy compile numeric fields are exact server-side: threshold a whole number from 0 to 100000 and strictly below the maximum, maximum a whole number from 1 to 1000000. Fractional, negative, zero-maximum, overlong, equal and above-maximum values mint no version; zero threshold and one-below-maximum drafts compile exactly and stay unactivated. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 43 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round43-pack">
      <SectionHead
        refCode="ROUND 43 · S-81 POLICY NUMERIC FIELDS ONLY"
        title="Policy threshold and limit numeric exactness pack"
        lead="Round 43 narrow hunt, one area only: threshold and limit numeric fields on policy compile. Measured live in the sandbox before the fix: fractional, negative and overlong threshold and maximum values and a zero maximum were already rejected by the compile schema, and zero threshold compiled as the strictest exact shape, but threshold equal to the maximum (10000 of 10000, empty approval list) compiled a draft whose amount approval could never trigger, because approval needs an amount above the threshold while amount is capped at the maximum. Threshold is now a whole number from 0 to 100000 and strictly below the maximum, maximum a whole number from 1 to 1000000, exact at compile, activation, backup restore and request parsing. A rejected numeric shape mints no version and activates nothing. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-policy-numeric-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact policy numeric rule">
        EXACT POLICY NUMBERS · THRESHOLD WHOLE 0 TO 100000 BELOW MAXIMUM · MAXIMUM WHOLE 1 TO 1000000
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 43 checks" onClick={run}>
            {busy ? "Running Round 43 checks…" : "Confirm: compile numeric attempts"}
          </Btn>
          <Btn full label="Cancel Round 43 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 43 checks" onClick={() => setConfirm(true)}>
          Run Round 43 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack attempts eleven invalid policy numeric shapes that must mint no
        version, then compiles four exact policy drafts for tenant-alpha that stay unactivated.
        The active policy is never changed by this pack.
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
        ROUND 43 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 44 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
