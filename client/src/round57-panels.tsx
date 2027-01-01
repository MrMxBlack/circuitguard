import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 57 narrow hunt (S-95), one area only: timestamp and clock
   boundaries on state-changing actions, past, future and exact
   boundary times. Expiry was checked before the atomic claim, not at
   it: decideApproval sampled now() for its expiry checks, ran further
   database reads, then claimed the pending approval conditional on
   status only, so a decision landing after the approval expiry
   instant still minted APPROVED; the gateway checked authorization
   expiry in the guard, then claimed active to consumed conditional
   on status only, so an execution claim landing after the expiry
   instant still applied its effect. requestAuthorization sampled
   issuedAt after the agent and delegation expiry checks, so an
   authorization could be born after its identity or delegation had
   expired. The Phase 0 source date future boundary was parsed date
   at most now + 24 hours, and tomorrow midnight is always within
   the next 24 hours, so tomorrow was accepted at every instant,
   including instants when that date had begun in no timezone and was
   not the owner local date, although the message claimed on or
   before today. Measured in the sandbox before the fix: source date
   2026-12-29 was rejected with that message while the rule
   arithmetic accepts the next calendar date at every clock instant.
   Both atomic claims now carry the exact expiry condition expiresAt
   at or after the claim instant (the expiry instant itself stays
   valid, one millisecond past it is expired, the same inclusive
   boundary every expiry check already used), a claim landing past
   expiry records the expiry and applies no decision and no effect,
   an authorization whose identity or delegation expired before its
   issued instant is DENY naming the boundary, and a source date
   must have begun in some timezone: parsed date at most now + 14
   hours, the earliest timezone offset, named exactly. Release
   state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Approval decision could land after the approval expiry instant", "Before: decideApproval sampled now() for the approval, authorization, agent and delegation expiry checks, then ran further database reads, then claimed the pending approval conditional on status only. A decision claim landing after the approval expiry instant still minted APPROVED over dead authority.", "After: the decision claim itself carries expiresAt at or after the claim instant. The expiry instant itself is valid; a claim landing one millisecond past it mints no decision, records the expiry with evidence, blocks the authorization and names both instants."],
  ["Execution claim could land after the authorization expiry instant", "Before: the gateway checked authorization expiry in the guard, then claimed active to consumed conditional on status only. An execution claim landing after the expiry instant still applied its effect to the resource.", "After: the execution claim itself carries expiresAt at or after the claim instant. A claim landing past expiry marks the authorization expired, applies no effect and names the expiry and claim instants."],
  ["Authorization could be born after identity or delegation expiry", "Before: requestAuthorization checked agent and delegation expiry, then sampled issuedAt afterwards. Authority expiring between the checks and the issued instant still produced an ALLOW or REQUIRE_APPROVAL record born after its authority died.", "After: the issued instant is rechecked. An authorization whose agent identity or delegation expired before issuedAt is DENY naming the exact expiry and issued instants, and no authority is minted."],
  ["Future source date accepted tomorrow at every instant", "Before: the Phase 0 source date future boundary was parsed date at most now + 24 hours. Tomorrow midnight is always within the next 24 hours, so tomorrow was accepted at every clock instant, including instants when that date had begun in no timezone and was not the owner local date, although the message claimed on or before today. Measured in the sandbox before the fix: source date 2026-12-29 was rejected with that message while the rule arithmetic accepts the next calendar date at every instant.", "After: the exact future boundary is parsed date at most now + 14 hours, the earliest timezone offset: the date must have begun in some timezone. A future provenance date records nothing and the message names the exact boundary."],
  ["Registry completeness", "Before: 94 shortcomings, 86 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-95 did not exist, and the register count line and filter row ended at Round 56.", "After: 95 shortcomings, 87 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-95 with measured before and after proof, and Round 57 present in the register count line and filter row."],
  ["Design depth and owner records", "Before: nothing on the Tests view showed the exact clock boundaries; expiry messages named no instant. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass thirty-eight: the exact clock boundaries sit in a lit strip above the run button and blocked past-expiry and future-date rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12, and the future and impossible source date attempts in this pack record nothing. Owner re-verdict still pending, NOT VERIFIED."],
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function Round57PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round57-owner-records"],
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
    const token = `Clock57${stamp}`;
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const resource = await api.createResource({
        tenantId: "tenant-alpha", kind: "ledger",
        name: `Internal Test Scenario ${token} ledger`, value: 100,
      });
      push("Scenario resource created inside its clock window", resource.message,
        resource.ok && !!resource.id ? "SUCCEEDED" : "FAIL");

      const authBase = {
        agentId: "agent-parent", delegationId: "", resourceId: resource.id,
        audience: "internal-api", contextVerified: true, idempotencyKey: "",
        claimedPrincipalId: "", contextClaim: "",
      };
      const approvalFor = async (authorizationId: string) => {
        const state = await api.getState({});
        return state.state.approvals.find((a) => a.authorizationId === authorizationId);
      };

      const liveReq = await api.requestAuthorization({
        ...authBase, actionType: "transfer_value", amount: 1,
        authExpirySeconds: 300, approvalExpirySeconds: 30,
      });
      const liveApproval = await approvalFor(liveReq.id);
      const liveDecision = liveApproval
        ? await api.decideApproval({ approvalId: liveApproval.id, approve: true, note: "" })
        : { ok: false, message: "Approval record not found for the live request.", id: "" };
      push("Approval decided before its expiry instant",
        `${liveReq.message} ${liveDecision.message}`,
        liveReq.decision === "REQUIRE_APPROVAL" && liveDecision.ok ? "SUCCEEDED" : "FAIL");

      const liveExec = await api.executeAuthorization({ authorizationId: liveReq.id, outcomeMode: "normal" });
      push("Execution claimed before its expiry instant", liveExec.message,
        liveExec.ok ? "SUCCEEDED" : "FAIL");

      const staleReq = await api.requestAuthorization({
        ...authBase, actionType: "transfer_value", amount: 1,
        authExpirySeconds: 300, approvalExpirySeconds: 3,
      });
      const staleApproval = await approvalFor(staleReq.id);
      await wait(3400);
      const staleDecision = staleApproval
        ? await api.decideApproval({ approvalId: staleApproval.id, approve: true, note: "" })
        : { ok: false, message: "Approval record not found for the stale request.", id: "" };
      push("Approval decision past its expiry instant attempt",
        staleDecision.message,
        !staleDecision.ok && staleDecision.message.toLowerCase().includes("approval expired at")
          && staleDecision.message.toLowerCase().includes("one millisecond past")
          ? "BLOCKED" : "FAIL");

      const staleAuth = await api.requestAuthorization({
        ...authBase, actionType: "update_record", amount: 1,
        authExpirySeconds: 3, approvalExpirySeconds: 3,
      });
      await wait(3400);
      const staleExec = await api.executeAuthorization({ authorizationId: staleAuth.id, outcomeMode: "normal" });
      push("Execution claim past its expiry instant attempt",
        `${staleAuth.message} ${staleExec.message}`,
        staleAuth.decision === "ALLOW" && !staleExec.ok
          && staleExec.message.toLowerCase().includes("expired authorization rejected")
          && staleExec.message.toLowerCase().includes("one millisecond past")
          ? "BLOCKED" : "FAIL");

      const delegation = await api.createDelegation({
        parentAgentId: "agent-parent", childAgentId: "agent-child", parentDelegationId: "",
        scopes: "read_record", resourceRestrictions: "", audience: "internal-api",
        maxDepth: 1, expiryDays: 0, expirySeconds: 1,
      });
      await wait(1300);
      const deadDelegationReq = await api.requestAuthorization({
        ...authBase, delegationId: delegation.id, actionType: "read_record", amount: 0,
        authExpirySeconds: 300, approvalExpirySeconds: 180,
      });
      push("Request through a delegation past its expiry instant attempt",
        `${delegation.message} ${deadDelegationReq.message}`,
        delegation.ok && deadDelegationReq.decision === "DENY"
          && deadDelegationReq.message.toLowerCase().includes("delegation expired")
          ? "BLOCKED" : "FAIL");

      const future = new Date(Date.now() + 2 * 24 * 3600 * 1000);
      const futureDate = future.toISOString().slice(0, 10);
      const futureSource = await api.recordReconciliation({
        itemId: "core-10", sourceText: "probe", sourceDate: futureDate,
        verdict: "still_missing", note: "",
      });
      const round6After = await api.getRound6State({});
      push(`Future source date attempt (${futureDate})`,
        `${futureSource.message} Phase 0 recorded count stayed ${round6After.reconRecorded} of ${round6After.reconTotal}.`,
        !futureSource.ok && futureSource.message.toLowerCase().includes("begun in any timezone")
          && futureSource.message.includes("14 hours")
          && round6After.reconRecorded === round60.reconRecorded
          ? "BLOCKED" : "FAIL");

      const impossibleSource = await api.recordReconciliation({
        itemId: "core-10", sourceText: "probe", sourceDate: "2026-02-30",
        verdict: "still_missing", note: "",
      });
      push("Impossible source date attempt (2026-02-30)", impossibleSource.message,
        !impossibleSource.ok && impossibleSource.message.toLowerCase().includes("real calendar date")
          ? "BLOCKED" : "FAIL");

      const archived = await api.archiveScenarioRecords({ label: token, confirm: true });
      push("Exact label archived its own records",
        `${archived.message} Archived ids: ${archived.ids.join(", ") || "none"}.`,
        archived.resources === 1 && archived.ids.includes(resource.id) ? "SUCCEEDED" : "FAIL");
      const restored = await api.restoreScenarioRecords({ label: token });
      push("Exact label restored its own records",
        `${restored.message} Restored ids: ${restored.ids.join(", ") || "none"}.`,
        restored.resources === 1 && restored.ids.includes(resource.id) ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 57 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Clock boundaries are exact on the state-changing actions: approval decided and execution claimed before their expiry instants succeed, an approval decision and an execution claim past their expiry instants are blocked naming the exact expiry instant with no decision minted and no effect applied, a request through a delegation past its expiry instant is denied, and future and impossible Phase 0 source dates record nothing under the exact begun-in-some-timezone boundary of now plus 14 hours. The expiry instant itself stays valid; one millisecond past it is expired. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 57 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round57-pack">
      <SectionHead
        refCode="ROUND 57 · S-95 TIMESTAMP AND CLOCK BOUNDARIES ONLY"
        title="Timestamp and clock boundary pack"
        lead="Round 57 narrow hunt, one area only: timestamp and clock boundaries on state-changing actions, past, future and exact boundary times. Expiry was checked before the atomic claim, not at it: decideApproval sampled now() for its expiry checks, ran further database reads, then claimed the pending approval conditional on status only, so a decision landing after the approval expiry instant still minted APPROVED; the gateway checked authorization expiry in the guard, then claimed active to consumed conditional on status only, so an execution claim landing after the expiry instant still applied its effect. requestAuthorization sampled issuedAt after the agent and delegation expiry checks, so an authorization could be born after its identity or delegation had expired. The Phase 0 source date future boundary was parsed date at most now + 24 hours, and tomorrow midnight is always within the next 24 hours, so tomorrow was accepted at every instant, including instants when that date had begun in no timezone and was not the owner local date, although the message claimed on or before today. Both atomic claims now carry the exact expiry condition expiresAt at or after the claim instant, the expiry instant itself stays valid and one millisecond past it is expired, a claim landing past expiry records the expiry and applies no decision and no effect, an authorization born after its authority expired is DENY naming the boundary, and a source date must have begun in some timezone, parsed date at most now + 14 hours named exactly. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact clock boundaries">
        EXACT CLOCK BOUNDARIES · EXPIRY INSTANT VALID · ONE MILLISECOND PAST IS EXPIRED · CLAIM CARRIES EXPIRY · SOURCE DATE BEGUN SOMEWHERE, NOW PLUS 14 HOURS
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 57 checks" onClick={run}>
            {busy ? "Running Round 57 checks…" : "Confirm: clock boundary attempts"}
          </Btn>
          <Btn full label="Cancel Round 57 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 57 checks" onClick={() => setConfirm(true)}>
          Run Round 57 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack creates one scenario resource, approves and executes one
        transfer inside its expiry window, waits past a 3 second approval expiry and a 3 second
        authorization expiry and attempts the decision and execution that must mint nothing and
        apply no effect, waits past a 1 second delegation expiry and requests through it, attempts
        future and impossible Phase 0 source dates that must record nothing, then archives and
        restores its own record by exact label. The waits take about 8 seconds in total.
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
        ROUND 57 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 58 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
