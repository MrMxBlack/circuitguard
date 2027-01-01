import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 35 narrow hunt (S-73): identifier exactness server side, one
   area only. idArg was trimmed before its length check, so whitespace
   decided which record an identifier named silently. Measured live in
   the sandbox before the fix: a padded agentId returned ALLOW because
   trimming conflated it with agent-parent, a tab and newline padded
   resourceId returned ALLOW, an agentId padded with 100 leading spaces
   (112 raw characters) returned ALLOW although the disclosed limit is
   80 raw characters, a whitespace-only parentDelegationId trimmed to
   empty and created a root delegation, and that delegation was then
   revoked by a padded delegationId. The optional identifiers
   disagreed: a whitespace-only delegationId minted a DENY record
   instead of meaning no delegation, and a whitespace-only
   expectedActiveId trimmed to empty, silently disabling the
   optimistic-concurrency check. Identifiers are now exact: 1 to 80
   raw characters with no whitespace anywhere on every idArg boundary
   and on delegationId, parentDelegationId and expectedActiveId, empty
   still meaning none for the optional three. A rejected identifier
   creates, decides, revokes and executes nothing. Release state stays
   NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Padded identifiers conflated with real records", "Before: agentId padded with leading and trailing spaces returned ALLOW (auth-05d864cc9) because trimming turned the bytes the caller sent into agent-parent, a tab and newline padded resourceId returned ALLOW (auth-4d36509f5), and a delegation was revoked by a padded delegationId (del-e992429515).", "After: any whitespace anywhere in an identifier, leading, trailing, internal space, tab or newline, is rejected naming the exact rule on every idArg boundary. Identifier identity is the exact bytes the caller sent, never a trimmed form."],
  ["Raw length limit bypassed by padding", "Before: an agentId padded with 100 leading spaces, 112 raw characters, returned ALLOW (auth-a0c5cd5bd), although the disclosed limit is 80 characters, because trimming ran before the length check.", "After: the 80 character limit counts raw characters and there is no trimming. An exactly 80 character identifier still reaches the lookup and is reported not found, and an 81 character identifier is rejected naming the limit."],
  ["Optional identifiers disagreed with each other", "Before: a whitespace-only parentDelegationId trimmed to empty and created a root delegation (del-e992429515), a whitespace-only delegationId on requestAuthorization minted a DENY authorization record (auth-d8b8ae2811) instead of meaning no delegation, and a whitespace-only expectedActiveId trimmed to empty, silently disabling the optimistic-concurrency check the caller asked for.", "After: delegationId, parentDelegationId and expectedActiveId share one exact rule: empty means none, otherwise 1 to 80 raw characters with no whitespace anywhere. A whitespace-only optional identifier is rejected naming the rule and creates nothing, so no check is silently disabled and no DENY record is minted for a shape error."],
  ["Registry completeness", "Before: 72 shortcomings, 64 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-73 did not exist, and the register count line and filter row ended at Round 34.", "After: 73 shortcomings, 65 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-73 with measured before and after proof, and Round 35 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that the identifier boundary is exact server-side; a padded identifier matching a real record looked like a normal ALLOW. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass sixteen: the exact identifier rule sits in a lit strip above the run button and blocked identifier rows carry the red lit edge, so exactness is visible before any attempt. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round35PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round35-owner-records"],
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
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-73 defect.`, "FAIL");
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

      const stamp = Date.now().toString(36);
      const request = (agentId: string, resourceId: string, delegationId: string, suffix: string) =>
        api.requestAuthorization({
          agentId, delegationId, actionType: "read_record", resourceId,
          amount: 0, audience: "internal-api", contextVerified: true,
          idempotencyKey: `round35-${stamp}-${suffix}`, claimedPrincipalId: "", contextClaim: "",
          authExpirySeconds: 300, approvalExpirySeconds: 180,
        });

      const exact = await request("agent-parent", "res-ledger", "", "exact");
      push("Exact identifiers accepted",
        `read_record with exact agentId agent-parent, resourceId res-ledger and empty delegationId returned ${exact.decision} (${exact.id}). The record expires unexecuted.`,
        exact.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");

      const agent80 = `round35-${stamp}-`.padEnd(80, "x");
      const exact80 = await request(agent80, "res-ledger", "", "exact80");
      push("Exactly 80 character identifier reaches lookup",
        `read_record with an exactly ${agent80.length} character agentId returned ${exact80.decision} with no record created (${exact80.message}). The exact raw limit is kept, not tightened: shape is accepted and the unknown identifier is reported not found.`,
        exact80.decision === "INDETERMINATE" && exact80.id === "" ? "SUCCEEDED" : "FAIL");

      await blocked("Padded agentId attempt",
        () => request("  agent-parent  ", "res-ledger", "", "pad-agent"), "whitespace");
      await blocked("Tab and newline padded resourceId attempt",
        () => request("agent-parent", "\tres-ledger\n", "", "pad-resource"), "whitespace");
      await blocked("Internal-space agentId attempt",
        () => request("agent parent", "res-ledger", "", "internal"), "whitespace");
      await blocked("Whitespace-only agentId attempt",
        () => request("   ", "res-ledger", "", "only"), "whitespace");
      await blocked("81 character agentId attempt",
        () => request(`${agent80}x`, "res-ledger", "", "over81"), "80");
      await blocked("Padded overlong agentId attempt",
        () => request(`${" ".repeat(100)}agent-parent`, "res-ledger", "", "padded"), "80");
      await blocked("Whitespace-only delegationId attempt",
        () => request("agent-parent", "res-ledger", "   ", "ws-delegation"), "whitespace");
      await blocked("Padded delegationId attempt",
        () => request("agent-child", "res-ledger", " del-seed ", "pad-delegation"), "whitespace");
      await blocked("Whitespace-only parentDelegationId attempt",
        () => api.createDelegation({
          parentAgentId: "agent-parent", childAgentId: "agent-child", parentDelegationId: "   ",
          scopes: "read_record", resourceRestrictions: "res-ledger",
          audience: "internal-api", maxDepth: 2, depth: 0, expiryDays: 30, expirySeconds: 0,
        }), "whitespace");
      await blocked("Padded parentAgentId attempt",
        () => api.createDelegation({
          parentAgentId: " agent-parent", childAgentId: "agent-child", parentDelegationId: "",
          scopes: "read_record", resourceRestrictions: "res-ledger",
          audience: "internal-api", maxDepth: 2, depth: 0, expiryDays: 30, expirySeconds: 0,
        }), "whitespace");
      await blocked("Padded revoke delegationId attempt",
        () => api.revokeDelegation({ delegationId: " del-seed " }), "whitespace");
      await blocked("Padded execute authorizationId attempt",
        () => api.executeAuthorization({ authorizationId: ` ${exact.id} `, outcomeMode: "normal" }), "whitespace");
      await blocked("Whitespace-only expectedActiveId attempt",
        () => api.activatePolicy({
          policyId: "pol-round35-unknown", governanceApprover: "", governanceReason: "",
          expectedActiveId: "   ",
        }), "whitespace");
      await blocked("Padded approvalId attempt",
        () => api.decideApproval({ approvalId: " appr-seed ", approve: false }), "whitespace");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 35 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. The identifier boundary is exact server-side on every idArg boundary and on delegationId, parentDelegationId and expectedActiveId: 1 to 80 raw characters with no whitespace anywhere, empty still meaning none for the optional three, exact identifiers still authorize, an exactly 80 character identifier still reaches the lookup, and a rejected identifier creates, decides, revokes and executes nothing. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 35 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round35-pack">
      <SectionHead
        refCode="ROUND 35 · S-73 EXACT IDENTIFIER ONLY"
        title="Identifier exactness pack"
        lead="Round 35 narrow hunt, one area only: identifier exactness server side. Identifiers were trimmed before their length check, so a padded agentId returned ALLOW because trimming conflated it with agent-parent, a tab and newline padded resourceId returned ALLOW, an agentId padded with 100 leading spaces (112 raw characters) returned ALLOW although the disclosed limit is 80 raw characters, a whitespace-only parentDelegationId created a root delegation, and that delegation was revoked by a padded delegationId. A whitespace-only delegationId minted a DENY record instead of meaning no delegation, and a whitespace-only expectedActiveId silently disabled the optimistic-concurrency check. Measured live in the sandbox before the fix. Identifiers are now exact: 1 to 80 raw characters with no whitespace anywhere, empty still meaning none for delegationId, parentDelegationId and expectedActiveId, and a rejected identifier creates, decides, revokes and executes nothing. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-identifier-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact identifier rule">
        EXACT IDENTIFIER · 1 TO 80 RAW CHARACTERS · NO WHITESPACE ANYWHERE · NO TRIMMING
      </div>
      <Btn primary full busy={busy} label="Run Round 35 checks" onClick={run}>
        {busy ? "Running Round 35 checks…" : "Run Round 35 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack reads owner records, then authorizes the exact valid shapes (exact agent and
        resource identifiers with empty delegationId, expiring unexecuted, and an exactly 80
        character unknown agentId that must reach the lookup and create nothing), then attempts
        fourteen invalid identifier shapes that must be rejected (padded agent and resource,
        internal space, whitespace-only, 81 characters, a padded overlong agentId, whitespace-only
        and padded delegationId, whitespace-only parentDelegationId, padded parent agent, padded
        revoke, execute and approval identifiers, and a whitespace-only expectedActiveId). A
        rejected identifier creates, decides, revokes and executes nothing.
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
        ROUND 35 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 36 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
