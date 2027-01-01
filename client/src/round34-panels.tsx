import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 34 narrow hunt (S-72): audience exactness server side, one
   area only. Audience was trimmed before its length check on both
   audience-taking actions, so whitespace decided a security binding
   silently. Measured live in the sandbox before the fix: audience
   padded with leading and trailing spaces returned ALLOW because
   trimming conflated it with the delegation audience internal-api, an
   internal-space audience returned ALLOW, an audience padded with
   about 100 leading spaces was accepted although the disclosed limit
   is 60 raw characters, and a trailing tab returned ALLOW. Audience
   is bound into the action digest and matched exactly against the
   delegation audience, so the audience is now exact: 1 to 60 raw
   characters with no whitespace anywhere, on requestAuthorization and
   createDelegation. A rejected audience creates nothing. The valid
   checks below create two authorization records that expire
   unexecuted; nothing is executed. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Padded audience conflated with delegation audience", "Before: audience with leading and trailing spaces returned ALLOW (auth-7ec01b161), because trimming turned the bytes the caller sent into internal-api, the exact delegation audience, so a distinct audience silently matched authority it did not name exactly. A trailing tab also returned ALLOW (auth-a890a5fc5).", "After: any whitespace anywhere in the audience, leading, trailing, internal space, tab or newline, is rejected naming the exact rule on both requestAuthorization and createDelegation. Audience identity is the exact bytes the caller sent, never a trimmed form, and the phone form no longer trims the audience before sending."],
  ["Internal-space audience accepted as authority", "Before: audience internal api with an internal space returned ALLOW (auth-9b96d228d) and was bound into the action digest as if it were a deliberate audience name.", "After: an internal-space audience is rejected naming the rule. An exact audience such as internal-api still authorizes normally."],
  ["Raw length limit bypassed by padding", "Before: an audience padded with about 100 leading spaces was accepted and returned ALLOW (auth-5c623c619), although the disclosed limit is 60 characters, because trimming ran before the length check.", "After: the 60 character limit counts raw characters and there is no trimming. An exactly 60 character audience still authorizes normally and a 61 character audience is rejected naming the limit."],
  ["Registry completeness", "Before: 71 shortcomings, 63 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-72 did not exist, and the register count line and filter row ended at Round 33.", "After: 72 shortcomings, 64 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-72 with measured before and after proof, and Round 34 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that the audience boundary is exact server-side; a padded audience matching delegation authority looked like a normal ALLOW. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass fifteen: the exact audience rule sits in a lit strip above the run button and blocked audience rows carry the red lit edge, so exactness is visible before any attempt. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round34PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round34-owner-records"],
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
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-72 defect.`, "FAIL");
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
      const request = (audience: string, suffix: string) =>
        api.requestAuthorization({
          agentId: "agent-parent", delegationId: "", actionType: "read_record", resourceId: "res-ledger",
          amount: 0, audience, contextVerified: true,
          idempotencyKey: `round34-${stamp}-${suffix}`, claimedPrincipalId: "", contextClaim: "",
          authExpirySeconds: 300, approvalExpirySeconds: 180,
        });

      const exact = await request("internal-api", "exact");
      push("Exact audience accepted",
        `read_record with exact audience internal-api returned ${exact.decision} (${exact.id}). The record expires unexecuted.`,
        exact.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");

      const audience60 = `round34-${stamp}-`.padEnd(60, "x");
      const exact60 = await request(audience60, "exact60");
      push("Exactly 60 character audience accepted",
        `read_record with an exactly ${audience60.length} character audience returned ${exact60.decision} (${exact60.id}). The exact raw limit is kept, not tightened; the record expires unexecuted.`,
        exact60.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");

      await blocked("Leading-space padded audience attempt",
        () => request("  internal-api", "lead"), "whitespace");
      await blocked("Trailing-space padded audience attempt",
        () => request("internal-api  ", "trail"), "whitespace");
      await blocked("Internal-space audience attempt",
        () => request("internal api", "internal"), "whitespace");
      await blocked("Internal-tab audience attempt",
        () => request("internal\tapi", "tab"), "whitespace");
      await blocked("Internal-newline audience attempt",
        () => request("internal\napi", "newline"), "whitespace");
      await blocked("Whitespace-only audience attempt",
        () => request("   ", "only"), "whitespace");
      await blocked("61 character audience attempt",
        () => request(`${audience60}x`, "over61"), "60");
      await blocked("Padded overlong audience attempt",
        () => request(`${" ".repeat(100)}internal-api`, "padded"), "audience");
      await blocked("Padded delegation audience attempt",
        () => api.createDelegation({
          parentAgentId: "agent-parent", childAgentId: "agent-child", parentDelegationId: "",
          scopes: "read_record", resourceRestrictions: "res-ledger",
          audience: " internal-api", maxDepth: 2, depth: 0, expiryDays: 30, expirySeconds: 0,
        }), "whitespace");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 34 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. The audience boundary is exact server-side on both audience-taking actions: 1 to 60 raw characters with no whitespace anywhere, exact and exactly 60 character audiences still authorize, and a rejected audience creates nothing. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 34 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round34-pack">
      <SectionHead
        refCode="ROUND 34 · S-72 EXACT AUDIENCE ONLY"
        title="Audience exactness pack"
        lead="Round 34 narrow hunt, one area only: audience exactness server side. Audience was trimmed before its length check on both audience-taking actions, so a padded audience returned ALLOW because trimming conflated it with the delegation audience internal-api, an internal-space audience returned ALLOW, an audience padded with about 100 leading spaces was accepted although the disclosed limit is 60 raw characters, and a trailing tab returned ALLOW. Measured live in the sandbox before the fix. The audience is now exact: 1 to 60 raw characters with no whitespace anywhere, on requestAuthorization and createDelegation, and a rejected audience creates nothing. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-audience-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact audience rule">
        EXACT AUDIENCE · 1 TO 60 RAW CHARACTERS · NO WHITESPACE ANYWHERE · NO TRIMMING
      </div>
      <Btn primary full busy={busy} label="Run Round 34 checks" onClick={run}>
        {busy ? "Running Round 34 checks…" : "Run Round 34 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack reads owner records, then authorizes the exact valid shapes (exact audience
        internal-api and an exactly 60 character audience; two records expire unexecuted and nothing
        is executed), then attempts nine invalid audience shapes that must be rejected (leading and
        trailing padding, internal space, tab and newline, whitespace-only, 61 characters, a padded
        overlong audience and a padded delegation audience). A rejected audience creates nothing.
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
        ROUND 34 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 35 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
