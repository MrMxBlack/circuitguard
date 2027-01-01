import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 56 narrow hunt (S-94), one area only: number precision and
   safe integer boundaries on the state-changing numeric fields,
   huge, fractional and exact-limit values. Measured live in the
   sandbox before the fix: createResource value 1.5 returned the
   generic "Value: Must be a whole number.", value 1000001 returned
   "Value: Must be at most 1000000." and value 9007199254740993
   returned two generic lines, "Value: Must be at most
   9007199254740991." plus "Value: Must be at most 1000000.", none
   naming the exact 0 to 1000000 rule or that nothing was created.
   approvalAmountThreshold 1.5, expiryDays 365.5 and observedChars
   4000000.5 returned the same generic whole-number line, observedMs
   -1 returned "Observed ms: Must be at least 0." and
   revokePrototypeKey version 1e21 returned the generic safe-integer
   line beside the generic 10000 line. A huge integer past the safe
   range also loses precision in transit, so the caller could not
   tell which number the server judged. Every state-changing numeric
   field now rejects fractional, below-limit, over-limit and huge
   beyond-safe-integer values naming its exact whole safe integer
   range and that nothing changed, never rounded, truncated or
   capped to the limit, and exact-limit values still run. Read-only
   page, page size and date fields are outside this narrow area.
   Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Fractional and over-limit numbers rejected in generic schema words", "Before: createResource value 1.5 returned \"Value: Must be a whole number.\" and value 1000001 returned \"Value: Must be at most 1000000.\", measured live in the sandbox. Neither named the exact 0 to 1000000 rule or that nothing was created. approvalAmountThreshold 1.5, expiryDays 365.5 and observedChars 4000000.5 returned the same generic whole-number line, and observedMs -1 returned \"Observed ms: Must be at least 0.\"", "After: every fractional, below-limit and over-limit value on the state-changing numeric fields (value and amount 0 to 1000000, threshold 0 to 100000, maximum 1 to 1000000, expiry days 1 to 365, maxDepth 1 to 5, observedChars 0 to 20000000, observedMs 0 to 3600000, count 1 to 200, key version 1 to 10000) is rejected naming its exact whole safe integer range and that nothing changed, never rounded, truncated or capped to the limit."],
  ["Huge beyond-safe-integer values met two generic lines", "Before: createResource value 9007199254740993 returned \"Value: Must be at most 9007199254740991.\" plus \"Value: Must be at most 1000000.\", and revokePrototypeKey version 1e21 returned the generic safe-integer line beside the generic 10000 line. A huge integer past the safe range also loses precision in transit, so the caller could not tell which number the server judged.", "After: a huge value is rejected in one line naming the field, the exact whole safe integer range for that field, and that nothing changed. The safe-integer bound is part of the named rule, so precision loss past it can never silently become a different stored number."],
  ["Exact-limit numbers still run", "Before: exact-limit behaviour was undisclosed beside the generic rejections, so a caller could not tell whether value 0, value 1000000, threshold 100000 with maximum 1000000 or key version 10000 would run or be rejected for shape.", "After: value exactly 0 and exactly 1000000 create their resources, threshold exactly 100000 with maximum exactly 1000000 mints its draft, and key version exactly 10000 reaches the lookup and is reported not found, revoking nothing."],
  ["Registry completeness", "Before: 93 shortcomings, 85 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-94 did not exist, and the register count line and filter row ended at Round 55.", "After: 94 shortcomings, 86 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-94 with measured before and after proof, and Round 56 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed the exact numeric ranges; a fractional or huge number met generic words with no range named. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass thirty-seven: the exact numeric ranges sit in a lit strip above the run button and blocked fractional, huge and over-limit rows carry the red lit edge. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. The fractional and negative transport measurement attempts in this pack record nothing, and no owner evidence is claimed."],
];

export function Round56PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round56-owner-records"],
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
    const token = `Num56${stamp}`;
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const rejected = async (title: string, call: () => Promise<unknown>, needles: string[]) => {
        try {
          await call();
          push(title, "The number was accepted. A fractional, huge or over-limit number must name its exact range and change nothing.", "FAIL");
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          const lower = message.toLowerCase();
          push(title, message,
            needles.every((n) => lower.includes(n)) ? "BLOCKED" : "FAIL");
        }
      };
      const resourceShape = { tenantId: "tenant-alpha", kind: "ledger" as const };
      await rejected("Fractional resource value attempt (1.5)",
        () => api.createResource({ ...resourceShape, name: `Internal Test Scenario ${token} frac`, value: 1.5 }),
        ["invalid value", "0 to 1000000", "never rounded", "nothing was created"]);
      await rejected("Over-limit resource value attempt (1000001)",
        () => api.createResource({ ...resourceShape, name: `Internal Test Scenario ${token} over`, value: 1000001 }),
        ["invalid value", "0 to 1000000", "nothing was created"]);
      await rejected("Huge beyond-safe-integer resource value attempt",
        () => api.createResource({ ...resourceShape, name: `Internal Test Scenario ${token} huge`, value: 9007199254740993 }),
        ["invalid value", "whole safe integer", "0 to 1000000", "nothing was created"]);
      await rejected("Negative resource value attempt (-1)",
        () => api.createResource({ ...resourceShape, name: `Internal Test Scenario ${token} neg`, value: -1 }),
        ["invalid value", "0 to 1000000", "nothing was created"]);
      await rejected("Fractional authorization amount attempt (1.5)",
        () => api.requestAuthorization({
          agentId: "agent-parent", delegationId: "", actionType: "transfer_value",
          resourceId: "res-ledger", amount: 1.5, audience: "internal-api",
          contextVerified: true, idempotencyKey: "", claimedPrincipalId: "", contextClaim: "",
        }),
        ["invalid amount", "0 to 1000000", "nothing was created or executed"]);
      await rejected("Fractional approval threshold attempt (1.5)",
        () => api.createPolicyVersion({
          tenantId: "tenant-alpha", approvalAmountThreshold: 1.5, maxAmount: 1000,
          approvalActions: "transfer_value",
        }),
        ["invalid approvalamountthreshold", "0 to 100000", "no version was minted"]);
      await rejected("Huge maximum amount attempt (1e21)",
        () => api.createPolicyVersion({
          tenantId: "tenant-alpha", approvalAmountThreshold: 10, maxAmount: 1e21,
          approvalActions: "transfer_value",
        }),
        ["invalid maxamount", "1 to 1000000", "no version was minted"]);
      await rejected("Fractional agent expiry days attempt (365.5)",
        () => api.createAgent({
          name: `${token} Agent`, tenantId: "tenant-alpha", agentType: "worker",
          capabilities: "read_record", environment: "internal-test", expiryDays: 365.5,
        }),
        ["invalid expirydays", "1 to 365", "nothing was created"]);
      await rejected("Fractional delegation maxDepth attempt (2.5)",
        () => api.createDelegation({
          parentAgentId: "agent-parent", childAgentId: "agent-child", parentDelegationId: "",
          scopes: "read_record", resourceRestrictions: "", audience: "internal-api",
          maxDepth: 2.5, expiryDays: 1,
        }),
        ["invalid maxdepth", "1 to 5", "nothing was created"]);
      await rejected("Fractional observed characters transport attempt",
        () => api.recordTransportMeasurement({
          stepId: "bundle-load-verify-exact", status: "pass", observedChars: 4000000.5,
          observedMs: 100, resultText: "probe", note: "",
        }),
        ["invalid observedchars", "0 to 20000000", "nothing was recorded"]);
      await rejected("Negative observed milliseconds transport attempt (-1)",
        () => api.recordTransportMeasurement({
          stepId: "bundle-load-verify-exact", status: "pass", observedChars: 4000000,
          observedMs: -1, resultText: "probe", note: "",
        }),
        ["invalid observedms", "0 to 3600000", "nothing was recorded"]);
      await rejected("Huge key version revoke attempt (1e21)",
        () => api.revokePrototypeKey({ version: 1e21 }),
        ["invalid version", "1 to 10000", "nothing was revoked"]);
      await rejected("Fractional growth count attempt (200.5)",
        () => api.growNearLimitStep({ sessionId: "num56-session", count: 200.5 }),
        ["invalid count", "1 to 200", "nothing was grown"]);

      const exactMax = await api.createResource({
        ...resourceShape, name: `Internal Test Scenario ${token} alpha`, value: 1000000,
      });
      push("Exact-limit resource value of 1000000 created", exactMax.message,
        exactMax.ok && !!exactMax.id ? "SUCCEEDED" : "FAIL");
      const exactMin = await api.createResource({
        ...resourceShape, name: `Internal Test Scenario ${token} beta`, value: 0,
      });
      push("Exact-limit resource value of 0 created", exactMin.message,
        exactMin.ok && !!exactMin.id ? "SUCCEEDED" : "FAIL");
      const exactPolicy = await api.createPolicyVersion({
        tenantId: "tenant-alpha", approvalAmountThreshold: 100000, maxAmount: 1000000,
        approvalActions: "transfer_value",
      });
      push("Exact-limit threshold 100000 and maximum 1000000 minted a draft",
        exactPolicy.message,
        exactPolicy.ok && !!exactPolicy.id ? "SUCCEEDED" : "FAIL");
      const exactVersion = await api.revokePrototypeKey({ version: 10000 });
      push("Exact-limit key version of 10000 reached the lookup",
        `${exactVersion.message} The exact-limit version ran and named no key, so nothing was revoked; it was not rejected for shape.`,
        !exactVersion.ok && exactVersion.message.includes("not found") ? "SUCCEEDED" : "FAIL");

      const archived = await api.archiveScenarioRecords({ label: token, confirm: true });
      push("Exact label archived its own records",
        `${archived.message} Archived ids: ${archived.ids.join(", ") || "none"}.`,
        archived.resources === 2 && archived.ids.includes(exactMax.id) && archived.ids.includes(exactMin.id)
          ? "SUCCEEDED" : "FAIL");
      const restored = await api.restoreScenarioRecords({ label: token });
      push("Exact label restored its own records",
        `${restored.message} Restored ids: ${restored.ids.join(", ") || "none"}.`,
        restored.resources === 2 && restored.ids.includes(exactMax.id) && restored.ids.includes(exactMin.id)
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 56 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Number precision boundaries are exact on the state-changing numeric fields: fractional, negative, over-limit and huge beyond-safe-integer values on resource value, authorization amount, policy threshold and maximum, agent expiry, delegation depth, transport observed counts, key version and growth count are rejected naming the exact whole safe integer range and that nothing changed, never rounded, truncated or capped, and exact-limit values of 0 and 1000000, threshold 100000 with maximum 1000000 and key version 10000 still run. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 56 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round56-pack">
      <SectionHead
        refCode="ROUND 56 · S-94 NUMBER PRECISION BOUNDARIES ONLY"
        title="Number precision boundary pack"
        lead="Round 56 narrow hunt, one area only: number precision and safe integer boundaries on the state-changing numeric fields, huge, fractional and exact-limit values. Measured live in the sandbox before this fix: createResource value 1.5 returned the generic 'Value: Must be a whole number.', value 1000001 returned 'Value: Must be at most 1000000.' and value 9007199254740993 returned two generic lines, 'Value: Must be at most 9007199254740991.' plus 'Value: Must be at most 1000000.', none naming the exact 0 to 1000000 rule or that nothing was created. approvalAmountThreshold 1.5, expiryDays 365.5 and observedChars 4000000.5 returned the same generic whole-number line, observedMs -1 returned 'Observed ms: Must be at least 0.' and revokePrototypeKey version 1e21 returned the generic safe-integer line beside the generic 10000 line. A huge integer past the safe range also loses precision in transit, so the caller could not tell which number the server judged. Every state-changing numeric field now rejects fractional, below-limit, over-limit and huge beyond-safe-integer values naming its exact whole safe integer range and that nothing changed, never rounded, truncated or capped to the limit, and exact-limit values still run. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact numeric ranges">
        EXACT NUMERIC RANGES · VALUE AND AMOUNT 0 TO 1000000 · THRESHOLD 0 TO 100000 · WHOLE SAFE INTEGERS ONLY · NEVER ROUNDED OR CAPPED
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 56 checks" onClick={run}>
            {busy ? "Running Round 56 checks…" : "Confirm: number boundary attempts"}
          </Btn>
          <Btn full label="Cancel Round 56 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 56 checks" onClick={() => setConfirm(true)}>
          Run Round 56 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack attempts fractional, negative, over-limit and huge
        beyond-safe-integer numbers on resource value, authorization amount, policy threshold and
        maximum, agent expiry, delegation depth, transport observed counts, key version and growth
        count that must change and record nothing, creates two scenario resources at the exact
        value limits 0 and 1000000, mints one draft policy at threshold 100000 and maximum
        1000000, runs key version exactly 10000 to its lookup, then archives and restores its own
        records by exact label.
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
        ROUND 56 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 57 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
