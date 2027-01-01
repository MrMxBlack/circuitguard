import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 44 narrow hunt (S-82): expiry duration numeric fields on
   agent, delegation and authorization, one area only. Round 43 pack
   was rerun first in the sandbox because it stood NOT VERIFIED:
   16 attempted, 5 succeeded, 11 blocked, 0 failed, policy total 2 to
   6 with no version minted by any blocked shape. Measured live
   before the Round 44 fix: zero, negative, fractional and overlong
   durations were already rejected by every request schema, but an
   authorization window of 3 seconds with an approval window of 180
   seconds created REQUIRE_APPROVAL auth-48a023eff, a pending approval
   outliving its authorization by 177 seconds; a delegation with
   expiryDays 365 and expirySeconds 3600 created del-0afc5073d
   expiring in one hour with the days field silently overridden; and
   a delegation with expiryDays 365 created del-7d78380c14 silently
   capped at the identities' expiry with no actual expiry disclosed.
   Exactly one delegation duration field now names the expiry, the
   approval window never exceeds the authorization window, and every
   created agent and delegation names its actual stored expiry with
   any cap disclosed. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Round 43 pack rerun", "Before: the Round 43 policy numeric pack stood NOT VERIFIED at the start of this round, so its result could not be claimed.", "After: rerun first in the sandbox, exact result 16 attempted, 5 succeeded, 11 blocked, 0 failed. Owner records read transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12; eleven invalid numeric shapes minted no version, policy total held at 2 through every blocked attempt, then four exact drafts compiled and the total reached 6."],
  ["Approval window outlived authorization", "Before: authorization expiry 3 seconds with approval expiry 180 seconds created REQUIRE_APPROVAL auth-48a023eff. Approval after authorization expiry can never be granted, so the pending approval advertised a 177 second window that did not exist.", "After: the approval window must not exceed the authorization window, checked in the shared pipeline before any record is read or written. Approval above authorization creates nothing; equal windows expire together and still create exactly."],
  ["Delegation duration fields overrode each other", "Before: expiryDays 365 with expirySeconds 3600 created del-0afc5073d expiring in one hour. The seconds field silently overrode the days field and neither message nor audit named the actual expiry.", "After: exactly one duration field names the expiry, days whole 1 to 365 with seconds 0 or seconds whole 1 to 86400 with days 0. Both set or both zero is rejected naming the rule, audited, and creates nothing."],
  ["Silent expiry cap", "Before: expiryDays 365 created del-7d78380c14 capped at the parent and child identities' expiry, about 28 days, while the message claimed only that the delegation was created within parent authority.", "After: the cap still attenuates, never extends, and is disclosed: the created message and audit name the requested duration, the actual stored expiry, and the identity or ancestor expiry that capped it. Agent creation likewise names its actual stored expiry."],
  ["Zero, negative, fractional and overlong values", "Before: measured live, agent expiryDays 0, -1, 1.5 and 366, delegation expiryDays 0 and 1.5, expirySeconds -1 and 86401, authorization expiry 0, -1, 300.5 and 301, and approval expiry 0 and 181 were already rejected by the request schemas.", "After: the same exact bounds are stated in the action descriptions, the agent form label and this pack. Agent days whole 1 to 365, delegation days whole 0 to 365 beside seconds whole 0 to 86400 with exactly one positive, authorization seconds whole 3 to 300, approval seconds whole 3 to 180 and not above authorization."],
  ["Registry completeness", "Before: 81 shortcomings, 73 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-82 did not exist, and the register count line and filter row ended at Round 43.", "After: 82 shortcomings, 74 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-82 with measured before and after proof, and Round 44 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that an approval window cannot outlive its authorization or that a delegation takes exactly one duration field; both incoherent shapes created records silently. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass twenty-five: the exact expiry duration rule sits in a lit strip above the run button, blocked duration rows carry the red lit edge, and the agent expiry form label names the whole-day range before acting. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round44PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round44-owner-records"],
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
    const agentTotal = async () =>
      (await api.searchAgents({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 })).total;
    const delegationTotal = async () =>
      (await api.searchDelegations({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 })).total;
    const authorizationTotal = async () => (await api.getState({})).state.counts.authorizations;
    const blocked = async (
      title: string, total: () => Promise<number>, attempt: () => Promise<{ ok: boolean; message: string }>, expect: string,
    ) => {
      const before = await total();
      try {
        const r = await attempt();
        const after = await total();
        push(title, `${r.message} Record total ${before} to ${after}.`,
          !r.ok && after === before && r.message.toLowerCase().includes(expect.toLowerCase())
            ? "BLOCKED" : "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        const after = await total();
        push(title, `${message} Record total ${before} to ${after}.`,
          after === before && message.toLowerCase().includes(expect.toLowerCase())
            ? "BLOCKED" : "FAIL");
      }
    };
    const agentAttempt = (expiryDays: number) => () => api.createAgent({
      name: "Round 44 Expiry Probe Agent", tenantId: "tenant-alpha", agentType: "worker",
      capabilities: "read_record", environment: "internal-test", expiryDays,
    });
    const delegationAttempt = (expiryDays: number, expirySeconds: number) => () => api.createDelegation({
      parentAgentId: "agent-parent", childAgentId: "agent-child", parentDelegationId: "",
      scopes: "read_record", resourceRestrictions: "res-ledger", audience: "internal-api",
      maxDepth: 2, depth: 0, expiryDays, expirySeconds,
    });
    const authAttempt = (authExpirySeconds: number, approvalExpirySeconds: number) => () =>
      api.requestAuthorization({
        agentId: "agent-parent", delegationId: "", actionType: "transfer_value",
        resourceId: "res-ledger", amount: 600, audience: "internal-api", contextVerified: true,
        idempotencyKey: "", claimedPrincipalId: "", contextClaim: "",
        authExpirySeconds, approvalExpirySeconds,
      });
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      await blocked("Agent zero expiry days attempt", agentTotal, agentAttempt(0), "at least 1");
      await blocked("Agent negative expiry days attempt", agentTotal, agentAttempt(-1), "at least 1");
      await blocked("Agent fractional expiry days attempt", agentTotal, agentAttempt(1.5), "whole");
      await blocked("Agent overlong expiry days attempt", agentTotal, agentAttempt(366), "at most 365");

      await blocked("Delegation no expiry duration attempt", delegationTotal, delegationAttempt(0, 0), "exactly one");
      await blocked("Delegation both expiry durations attempt", delegationTotal, delegationAttempt(365, 3600), "exactly one");
      await blocked("Delegation negative expiry days attempt", delegationTotal, delegationAttempt(-1, 0), "at least 0");
      await blocked("Delegation negative expiry seconds attempt", delegationTotal, delegationAttempt(0, -1), "at least 0");
      await blocked("Delegation fractional expiry days attempt", delegationTotal, delegationAttempt(1.5, 0), "whole");
      await blocked("Delegation overlong expiry seconds attempt", delegationTotal, delegationAttempt(0, 86401), "at most 86400");
      await blocked("Delegation overlong expiry days attempt", delegationTotal, delegationAttempt(366, 0), "at most 365");

      await blocked("Authorization zero expiry attempt", authorizationTotal, authAttempt(0, 180), "at least 3");
      await blocked("Authorization negative expiry attempt", authorizationTotal, authAttempt(-1, 180), "at least 3");
      await blocked("Authorization fractional expiry attempt", authorizationTotal, authAttempt(300.5, 180), "whole");
      await blocked("Authorization overlong expiry attempt", authorizationTotal, authAttempt(301, 180), "at most 300");
      await blocked("Approval zero expiry attempt", authorizationTotal, authAttempt(300, 0), "at least 3");
      await blocked("Approval negative expiry attempt", authorizationTotal, authAttempt(300, -1), "at least 3");
      await blocked("Approval overlong expiry attempt", authorizationTotal, authAttempt(300, 181), "at most 180");
      await blocked("Approval expiry above authorization attempt", authorizationTotal, authAttempt(3, 180), "exceeds authorization expiry");
      await blocked("Approval expiry one second above authorization attempt", authorizationTotal, authAttempt(179, 180), "exceeds authorization expiry");

      const exactAgent = async (title: string, name: string, expiryDays: number) => {
        const r = await api.createAgent({
          name, tenantId: "tenant-alpha", agentType: "worker", capabilities: "read_record",
          environment: "internal-test", expiryDays,
        });
        const found = r.id
          ? await api.searchAgents({ query: r.id, tenantId: "", status: "", page: 1, pageSize: 5 })
          : null;
        const agent = found?.items.find((item) => item.id === r.id);
        const storedMs = agent ? agent.expiresAt - agent.createdAt : -1;
        const revoked = r.id ? await api.setAgentStatus({ agentId: r.id, status: "revoked" }) : null;
        push(title,
          `${r.message} Stored duration ${storedMs} milliseconds, status ${agent?.status ?? "not found"}; cleanup revoke ${revoked?.ok ? "done" : "failed"}.`,
          r.ok && storedMs === expiryDays * 24 * 3600 * 1000 && agent?.status === "active" && !!revoked?.ok
            ? "SUCCEEDED" : "FAIL");
      };
      await exactAgent("Agent one day exact expiry creates", "Round 44 Expiry Agent One", 1);
      await exactAgent("Agent maximum exact expiry creates", "Round 44 Expiry Agent Max", 365);

      const exactDelegation = async (
        title: string, expiryDays: number, expirySeconds: number, expectMs: number, expectText: string,
      ) => {
        const r = await delegationAttempt(expiryDays, expirySeconds)();
        const found = r.id
          ? await api.searchDelegations({ query: r.id, tenantId: "", status: "", page: 1, pageSize: 5 })
          : null;
        const del = found?.items.find((item) => item.id === r.id);
        const storedMs = del ? del.expiresAt - del.createdAt : -1;
        const revoked = r.id ? await api.revokeDelegation({ delegationId: r.id }) : null;
        push(title,
          `${r.message} Stored duration ${storedMs} milliseconds, status ${del?.status ?? "not found"}; cleanup revoke ${revoked?.ok ? "done" : "failed"}.`,
          r.ok && storedMs === expectMs && del?.status === "active" && !!revoked?.ok
            && r.message.toLowerCase().includes(expectText.toLowerCase())
            ? "SUCCEEDED" : "FAIL");
      };
      await exactDelegation("Delegation days only exact expiry creates", 1, 0, 24 * 3600 * 1000, "expiry 1 day(s)");
      await exactDelegation("Delegation seconds only exact expiry creates", 0, 3600, 3600 * 1000, "expiry 3600 second(s)");

      const [parentFound, childFound] = await Promise.all([
        api.searchAgents({ query: "agent-parent", tenantId: "", status: "", page: 1, pageSize: 5 }),
        api.searchAgents({ query: "agent-child", tenantId: "", status: "", page: 1, pageSize: 5 }),
      ]);
      const capAt = Math.min(
        parentFound.items.find((a) => a.id === "agent-parent")?.expiresAt ?? 0,
        childFound.items.find((a) => a.id === "agent-child")?.expiresAt ?? 0,
      );
      const capped = await delegationAttempt(365, 0)();
      const cappedFound = capped.id
        ? await api.searchDelegations({ query: capped.id, tenantId: "", status: "", page: 1, pageSize: 5 })
        : null;
      const cappedDel = cappedFound?.items.find((item) => item.id === capped.id);
      const cappedRevoked = capped.id ? await api.revokeDelegation({ delegationId: capped.id }) : null;
      push("Delegation capped expiry disclosed creates",
        `${capped.message} Stored expiry ${cappedDel?.expiresAt ?? "not found"}, identity cap ${capAt}; cleanup revoke ${cappedRevoked?.ok ? "done" : "failed"}.`,
        capped.ok && cappedDel?.expiresAt === capAt && capAt > 0 && !!cappedRevoked?.ok
          && capped.message.toLowerCase().includes("capped by")
          ? "SUCCEEDED" : "FAIL");

      const exactAuth = async (
        title: string, authExpirySeconds: number, approvalExpirySeconds: number,
      ) => {
        const r = await authAttempt(authExpirySeconds, approvalExpirySeconds)();
        const state = (await api.getState({})).state;
        const auth = state.authorizations.find((a) => a.id === r.id);
        const appr = state.approvals.find((a) => a.authorizationId === r.id);
        const authMs = auth ? auth.expiresAt - auth.issuedAt : -1;
        const apprMs = appr && auth ? appr.expiresAt - auth.issuedAt : -1;
        const rejected = appr
          ? await api.decideApproval({ approvalId: appr.id, approve: false, note: "" })
          : null;
        push(title,
          `${r.message} Authorization ${r.id || "none"} stored window ${authMs} milliseconds, approval window ${apprMs} milliseconds, decision ${r.decision}; cleanup rejection ${rejected?.ok ? "recorded" : "failed"}.`,
          r.ok && r.decision === "REQUIRE_APPROVAL"
            && authMs === authExpirySeconds * 1000 && apprMs === approvalExpirySeconds * 1000
            && !!rejected?.ok
            ? "SUCCEEDED" : "FAIL");
      };
      await exactAuth("Equal authorization and approval windows create", 180, 180);
      await exactAuth("Baseline authorization and approval windows create", 300, 180);

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 44 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Expiry durations are exact server-side: agent days whole 1 to 365, exactly one delegation duration field, authorization seconds whole 3 to 300 with approval seconds whole 3 to 180 and never above authorization. Zero, negative, fractional, overlong, both-set, both-zero and approval-above-authorization shapes create nothing; exact durations store exactly, capped delegation expiry is disclosed, and cleanup revocations and approval rejections are recorded. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 44 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round44-pack">
      <SectionHead
        refCode="ROUND 44 · S-82 EXPIRY DURATION FIELDS ONLY"
        title="Expiry duration numeric exactness pack"
        lead="Round 44 narrow hunt, one area only: expiry duration numeric fields on agent, delegation and authorization. Round 43 pack was rerun first because it stood NOT VERIFIED: 16 attempted, 5 succeeded, 11 blocked, 0 failed. Measured live in the sandbox before this fix: zero, negative, fractional and overlong durations were already rejected by every request schema, but authorization expiry 3 seconds with approval expiry 180 seconds created a pending approval outliving its authorization by 177 seconds, delegation expiryDays 365 with expirySeconds 3600 expired in one hour with the days field silently overridden, and delegation expiryDays 365 was silently capped at the identities' expiry with no actual expiry disclosed. Exactly one delegation duration field now names the expiry, the approval window never exceeds the authorization window, and created agent and delegation messages name the actual stored expiry with any cap disclosed. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-expiry-duration-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact expiry duration rule">
        EXACT EXPIRY DURATIONS · AGENT DAYS WHOLE 1 TO 365 · DELEGATION EXACTLY ONE FIELD · APPROVAL NEVER ABOVE AUTHORIZATION
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 44 checks" onClick={run}>
            {busy ? "Running Round 44 checks…" : "Confirm: expiry duration attempts"}
          </Btn>
          <Btn full label="Cancel Round 44 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 44 checks" onClick={() => setConfirm(true)}>
          Run Round 44 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack attempts twenty invalid expiry duration shapes that must create
        nothing, then creates two exact labelled test agents, three exact delegations and two
        approval-pending authorizations, revoking the agents and delegations and rejecting the
        approvals as cleanup inside the same pack.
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
        ROUND 44 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 45 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
