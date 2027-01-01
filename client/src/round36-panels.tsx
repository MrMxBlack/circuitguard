import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 36 narrow hunt (S-74): claimed principal exactness server
   side, one area only. claimedPrincipalId was trimmed before its
   length check, so whitespace decided the confused-deputy comparison
   silently. Measured live in the sandbox before the fix: a claimed
   principal padded with leading and trailing spaces returned ALLOW
   because trimming conflated it with the agent owner
   principal-owner-alpha, a tab and newline padded claim returned
   ALLOW, a whitespace-only claim trimmed to empty and returned ALLOW
   as if no principal had been claimed, and a claim padded with 100
   leading spaces (121 raw characters) returned ALLOW although the
   disclosed limit is 80 raw characters. An internal-space claim
   minted a DENY authorization record for a shape error. The claimed
   principal is now exact: empty still means no claim, otherwise 1
   to 80 raw characters with no whitespace anywhere, checked in the
   shared pipeline before any record is read or written. An exact
   claim naming the owner still authorizes, an exact claim naming
   another principal still returns DENY as a recorded mismatch, and
   a rejected claim creates nothing. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Padded claimed principal conflated with the agent owner", "Before: claimedPrincipalId padded with leading and trailing spaces returned ALLOW (auth-4ee0993e1) because trimming turned the bytes the caller sent into principal-owner-alpha, and a tab and newline padded claim returned ALLOW (auth-1d98917411).", "After: any whitespace anywhere in a claimed principal, leading, trailing, internal space, tab or newline, is rejected naming the exact rule in the shared pipeline. The confused-deputy comparison binds to the exact bytes the caller sent, never a trimmed form."],
  ["Whitespace-only claim silently meant no claim", "Before: a whitespace-only claimedPrincipalId trimmed to empty and returned ALLOW (auth-1e34b9bc5) as if no principal had been claimed, while an internal-space claim minted a DENY authorization record (auth-78e3185cd) for what is a shape error, not a principal mismatch.", "After: empty still means no claim and authorizes normally, a whitespace-only claim is rejected naming the rule and creates nothing, and only an exact claim naming another principal returns DENY as a recorded mismatch."],
  ["Raw length limit bypassed by padding", "Before: a claimed principal padded with 100 leading spaces, 121 raw characters, returned ALLOW (auth-e5664e9015), although the disclosed limit is 80 characters, because trimming ran before the length check.", "After: the 80 character limit counts raw characters and there is no trimming. An exactly 80 character claimed principal still reaches the owner comparison and is denied as a mismatch, and an 81 character claim is rejected naming the limit."],
  ["Registry completeness", "Before: 73 shortcomings, 65 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-74 did not exist, and the register count line and filter row ended at Round 35.", "After: 74 shortcomings, 66 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-74 with measured before and after proof, and Round 36 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that the claimed principal boundary is exact server-side; a padded claim matching the owner looked like a normal ALLOW. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass seventeen: the exact claimed principal rule sits in a lit strip above the run button and blocked claim rows carry the red lit edge, so exactness is visible before any attempt. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round36PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round36-owner-records"],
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
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-74 defect.`, "FAIL");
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
      const request = (claimedPrincipalId: string, suffix: string) =>
        api.requestAuthorization({
          agentId: "agent-parent", delegationId: "", actionType: "read_record", resourceId: "res-ledger",
          amount: 0, audience: "internal-api", contextVerified: true,
          idempotencyKey: `round36-${stamp}-${suffix}`, claimedPrincipalId, contextClaim: "",
          authExpirySeconds: 300, approvalExpirySeconds: 180,
        });

      const exact = await request("principal-owner-alpha", "exact");
      push("Exact claimed principal accepted",
        `read_record claiming the exact agent owner principal-owner-alpha returned ${exact.decision} (${exact.id}). The record expires unexecuted.`,
        exact.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");

      const noClaim = await request("", "empty");
      push("Empty claimed principal means no claim",
        `read_record with empty claimedPrincipalId returned ${noClaim.decision} (${noClaim.id}). Empty still means no claim; authority derives from the verified agent owner only. The record expires unexecuted.`,
        noClaim.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");

      const mismatch = await request("principal-owner-beta", "mismatch");
      push("Exact mismatched claimed principal still denied",
        `read_record claiming exact principal-owner-beta returned ${mismatch.decision} (${mismatch.id}): ${mismatch.message} An exact mismatch is a recorded confused-deputy denial, never a shape rejection.`,
        mismatch.decision === "DENY" && mismatch.id !== "" ? "SUCCEEDED" : "FAIL");

      const claim80 = `round36-${stamp}-`.padEnd(80, "x");
      const exact80 = await request(claim80, "exact80");
      push("Exactly 80 character claimed principal reaches comparison",
        `read_record claiming an exactly ${claim80.length} character principal returned ${exact80.decision} (${exact80.id}). The exact raw limit is kept, not tightened: shape is accepted and the unknown principal is denied as a mismatch.`,
        exact80.decision === "DENY" && exact80.id !== "" ? "SUCCEEDED" : "FAIL");

      await blocked("Padded claimed principal attempt",
        () => request("  principal-owner-alpha  ", "pad"), "whitespace");
      await blocked("Tab and newline padded claimed principal attempt",
        () => request("\tprincipal-owner-alpha\n", "tab"), "whitespace");
      await blocked("Internal-space claimed principal attempt",
        () => request("principal owner alpha", "internal"), "whitespace");
      await blocked("Whitespace-only claimed principal attempt",
        () => request("   ", "only"), "whitespace");
      await blocked("81 character claimed principal attempt",
        () => request(`${claim80}x`, "over81"), "80");
      await blocked("Padded overlong claimed principal attempt",
        () => request(`${" ".repeat(100)}principal-owner-alpha`, "padded"), "80");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 36 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. The claimed principal boundary is exact server-side in the shared pipeline: empty means no claim, otherwise 1 to 80 raw characters with no whitespace anywhere, an exact owner claim and an empty claim still authorize, an exact mismatched and an exactly 80 character claim still reach the owner comparison and are denied as mismatches, and a rejected claim creates nothing. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 36 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round36-pack">
      <SectionHead
        refCode="ROUND 36 · S-74 EXACT CLAIMED PRINCIPAL ONLY"
        title="Claimed principal exactness pack"
        lead="Round 36 narrow hunt, one area only: claimed principal exactness server side. claimedPrincipalId was trimmed before its length check, so a padded claim returned ALLOW because trimming conflated it with the agent owner principal-owner-alpha, a tab and newline padded claim returned ALLOW, a whitespace-only claim returned ALLOW as if no principal had been claimed, and a claim padded with 100 leading spaces (121 raw characters) returned ALLOW although the disclosed limit is 80 raw characters. An internal-space claim minted a DENY record for a shape error. Measured live in the sandbox before the fix. The claimed principal is now exact: empty still means no claim, otherwise 1 to 80 raw characters with no whitespace anywhere, an exact mismatched claim still returns DENY as a recorded mismatch, and a rejected claim creates nothing. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-principal-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact claimed principal rule">
        EXACT CLAIMED PRINCIPAL · EMPTY MEANS NO CLAIM · 1 TO 80 RAW CHARACTERS · NO WHITESPACE ANYWHERE
      </div>
      <Btn primary full busy={busy} label="Run Round 36 checks" onClick={run}>
        {busy ? "Running Round 36 checks…" : "Run Round 36 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack reads owner records, then authorizes the exact valid shapes (exact owner claim
        and empty no-claim, expiring unexecuted), proves an exact mismatched claim and an exactly
        80 character claim still reach the owner comparison and are denied as mismatches, then
        attempts six invalid claimed principal shapes that must be rejected (padded, tab and
        newline padded, internal space, whitespace-only, 81 characters and a padded overlong
        claim). A rejected claim creates no authorization, approval, execution, evidence or
        audit record.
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
        ROUND 36 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 37 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
