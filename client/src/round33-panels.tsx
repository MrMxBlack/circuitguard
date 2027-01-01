import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 33 narrow hunt (S-71): idempotency key exactness server side,
   one area only. The key was trimmed before its length check, so
   whitespace decided key identity silently. Measured live in the
   sandbox before the fix: the same whitespace-only key sent twice
   returned ALLOW as two different authorizations, because trimming
   turned the caller-supplied key into the empty no-key sentinel and a
   fresh generated key replaced it each time; a padded key and its
   trimmed form returned the same authorization, conflating two
   distinct caller keys into one; and a key padded with about 100
   leading spaces was accepted although the disclosed limit is 80 raw
   characters. The key is now exact: empty still means no caller key,
   otherwise 1 to 80 raw characters with no whitespace anywhere. A
   rejected key creates nothing. The valid checks below create three
   authorization records that expire unexecuted; nothing is executed.
   Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Whitespace-only key defeated replay protection", "Before: the same whitespace-only idempotency key sent twice returned ALLOW as two different authorizations (auth-0e3408a84, then auth-36720a1b9). Trimming turned the caller-supplied key into the empty no-key sentinel, so a fresh generated key replaced it on every retry and the duplicate was never detected.", "After: a whitespace-only key is rejected naming the exact rule. Empty still means no caller key, and an exact key still replays to the same authorization with no duplicate created."],
  ["Padded and trimmed keys conflated", "Before: a key padded with leading and trailing spaces and the same key without padding returned the same authorization (auth-e30d3631d), so two distinct caller keys were silently treated as one identity.", "After: any whitespace anywhere in the key, leading, trailing, internal space, tab or newline, is rejected naming the rule. Key identity is the exact bytes the caller sent, never a trimmed form."],
  ["Raw length limit bypassed by padding", "Before: a short key padded with about 100 leading spaces was accepted and returned ALLOW (auth-98d4004111), although the disclosed limit is 80 characters, because trimming ran before the length check.", "After: the 80 character limit counts raw characters before any trimming, and there is no trimming. An exactly 80 character key still authorizes normally and an 81 character key is rejected naming the limit."],
  ["Registry completeness", "Before: 70 shortcomings, 62 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-71 did not exist, and the register count line and filter row ended at Round 32.", "After: 71 shortcomings, 63 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-71 with measured before and after proof, and Round 33 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that the idempotency key boundary is exact server-side; a whitespace-only key minting a second authorization looked like a normal ALLOW. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass fourteen: the exact idempotency key rule sits in a lit strip above the run button and blocked key rows carry the red lit edge, so exactness is visible before any attempt. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round33PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round33-owner-records"],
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
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-71 defect.`, "FAIL");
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
      const exactKey = `round33-${stamp}-exact`;
      const request = (idempotencyKey: string) =>
        api.requestAuthorization({
          agentId: "agent-parent", delegationId: "", actionType: "read_record", resourceId: "res-ledger",
          amount: 0, audience: "internal-api", contextVerified: true,
          idempotencyKey, claimedPrincipalId: "", contextClaim: "",
          authExpirySeconds: 300, approvalExpirySeconds: 180,
        });

      const first = await request(exactKey);
      push("Exact key accepted",
        `read_record with exact key ${exactKey} returned ${first.decision} (${first.id}). The record expires unexecuted.`,
        first.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");

      const replay = await request(exactKey);
      push("Exact replay returns the same authorization",
        `The same exact key and request returned ${replay.decision} (${replay.id}). ${replay.message}`,
        replay.id === first.id && replay.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");

      const empty = await request("");
      push("Empty key still means no caller key",
        `read_record with an empty key returned ${empty.decision} (${empty.id}). The empty sentinel the phone sends is unchanged and a generated key binds the record; it expires unexecuted.`,
        empty.decision === "ALLOW" && empty.id !== first.id ? "SUCCEEDED" : "FAIL");

      const key80 = `round33-${stamp}-`.padEnd(80, "x");
      const exact80 = await request(key80);
      push("Exactly 80 character key accepted",
        `read_record with an exactly ${key80.length} character key returned ${exact80.decision} (${exact80.id}). The exact raw limit is kept, not tightened; the record expires unexecuted.`,
        exact80.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");

      await blocked("Whitespace-only key attempt",
        () => request("   "), "whitespace");
      await blocked("Leading-space padded key attempt",
        () => request(`  ${exactKey}`), "whitespace");
      await blocked("Trailing-space padded key attempt",
        () => request(`${exactKey}  `), "whitespace");
      await blocked("Internal-space key attempt",
        () => request(`round33 ${stamp}`), "whitespace");
      await blocked("Internal-tab key attempt",
        () => request(`round33\t${stamp}`), "whitespace");
      await blocked("Internal-newline key attempt",
        () => request(`round33\n${stamp}`), "whitespace");
      await blocked("81 character key attempt",
        () => request(`${key80}x`), "80");
      await blocked("Padded overlong key attempt",
        () => request(`${" ".repeat(100)}round33-${stamp}`), "idempotency");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 33 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. The idempotency key boundary is exact server-side: empty means no caller key, otherwise 1 to 80 raw characters with no whitespace anywhere, exact replay returns the same authorization, and a rejected key creates nothing. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 33 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round33-pack">
      <SectionHead
        refCode="ROUND 33 · S-71 EXACT IDEMPOTENCY KEY ONLY"
        title="Idempotency key exactness pack"
        lead="Round 33 narrow hunt, one area only: idempotency key exactness server side. The key was trimmed before its length check, so the same whitespace-only key sent twice returned ALLOW as two different authorizations because trimming turned it into the empty no-key sentinel and a fresh generated key replaced it each time, a padded key and its trimmed form returned the same authorization conflating two distinct caller keys, and a key padded with about 100 leading spaces was accepted although the disclosed limit is 80 raw characters. Measured live in the sandbox before the fix. The key is now exact: empty still means no caller key, otherwise 1 to 80 raw characters with no whitespace anywhere, and a rejected key creates nothing. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-idempotency-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact idempotency key rule">
        EXACT IDEMPOTENCY KEY · EMPTY MEANS NO CALLER KEY · OTHERWISE 1 TO 80 RAW CHARACTERS · NO WHITESPACE ANYWHERE
      </div>
      <Btn primary full busy={busy} label="Run Round 33 checks" onClick={run}>
        {busy ? "Running Round 33 checks…" : "Run Round 33 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack reads owner records, then authorizes the exact valid shapes (an exact key, its
        exact replay returning the same authorization, an empty key and an exactly 80 character
        key; three records expire unexecuted and nothing is executed), then attempts eight invalid
        key shapes that must be rejected (whitespace-only, leading and trailing padding, internal
        space, tab and newline, 81 characters and a padded overlong key). A rejected key creates
        nothing.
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
        ROUND 33 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 34 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
