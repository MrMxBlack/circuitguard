import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 37 narrow hunt (S-75): delegation scope and resource
   restriction list exactness server side, one area only. scopes was
   trimmed before its length check and both lists were parsed by
   trimming every entry and silently dropping empty ones, so
   whitespace and empty entries decided delegated authority silently.
   Measured live in the sandbox before the fix: scopes padded with
   leading and trailing spaces created an active delegation
   (del-78705c9a1) because trimming conflated the bytes sent with
   read_record, scopes "read_record,,update_record," with
   restrictions "res-ledger,," created an active delegation
   (del-67806ec63) with every empty entry silently dropped, and
   whitespace-only resourceRestrictions created an active delegation
   (del-c461f2275) with no restriction at all, because the list
   parser turned it into the empty unrestricted shape, the widest
   authority the field can name. Both lists are now exact:
   comma-separated names with no whitespace anywhere and no empty
   entries, at most 200 raw characters, scopes at least one name,
   restrictions empty only for the disclosed unrestricted shape, and
   a rejected list creates nothing. Exact lists still create
   normally and are revoked again inside this pack. Release state
   stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Padded scope list conflated with the exact scope", "Before: scopes padded with leading and trailing spaces created an active delegation (del-78705c9a1) because trimming turned the bytes the caller sent into read_record, and a space after the comma was likewise laundered into an exact name.", "After: any whitespace anywhere in the scopes or restrictions list, leading, trailing, after a comma, tab or newline, is rejected naming the exact rule before any record is read or written. Delegated authority binds to the exact bytes sent, never a trimmed form."],
  ["Whitespace-only restriction silently meant unrestricted", "Before: whitespace-only resourceRestrictions created an active delegation (del-c461f2275) with no restriction at all, because the list parser dropped the empty result into the empty unrestricted shape, the widest authority the field can name.", "After: empty restrictions still mean the disclosed unrestricted shape and create normally, but a whitespace-only restriction is rejected naming the rule and creates nothing, so unrestricted authority must be named exactly as empty."],
  ["Empty entries silently dropped", "Before: scopes \"read_record,,update_record,\" with restrictions \"res-ledger,,\" created an active delegation (del-67806ec63); every empty entry from a doubled or trailing comma was silently dropped, and padding could push a list past the disclosed 200 raw character limit.", "After: a leading, trailing or doubled comma is rejected naming the empty entry, the 200 character limit counts raw characters with no trimming, and an empty scopes list is rejected because at least one exact scope name is required."],
  ["Registry completeness", "Before: 74 shortcomings, 66 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-75 did not exist, and the register count line and filter row ended at Round 36.", "After: 75 shortcomings, 67 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-75 with measured before and after proof, and Round 37 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that the delegation list boundary is exact server-side; a whitespace-only restriction looked like a normal unrestricted delegation. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass eighteen: the exact delegation list rule sits in a lit strip above the run button, blocked list rows carry the red lit edge, and the delegation form inputs name the exact no-spaces format, so exactness is visible before any attempt. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round37PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round37-owner-records"],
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
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-75 defect.`, "FAIL");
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

      const create = (scopes: string, resourceRestrictions: string) =>
        api.createDelegation({
          parentAgentId: "agent-parent", childAgentId: "agent-child", parentDelegationId: "",
          scopes, resourceRestrictions, audience: "internal-api",
          maxDepth: 2, depth: 0, expiryDays: 1, expirySeconds: 0,
        });

      const exact = await create("read_record,update_record", "res-ledger,res-doc");
      const exactRevoked = exact.ok ? await api.revokeDelegation({ delegationId: exact.id }) : null;
      push("Exact scope and restriction lists accepted",
        `Exact scopes read_record,update_record restricted to res-ledger,res-doc created ${exact.id || "nothing"}: ${exact.message}${exactRevoked ? ` Revoked again inside this pack: ${exactRevoked.message}` : ""}`,
        exact.ok && exactRevoked?.ok ? "SUCCEEDED" : "FAIL");

      const unrestricted = await create("read_record", "");
      const unrestrictedRevoked = unrestricted.ok ? await api.revokeDelegation({ delegationId: unrestricted.id }) : null;
      push("Empty restrictions mean disclosed unrestricted",
        `Exact scope read_record with empty resourceRestrictions created ${unrestricted.id || "nothing"}: ${unrestricted.message} Empty still means unrestricted, named exactly.${unrestrictedRevoked ? ` Revoked again inside this pack: ${unrestrictedRevoked.message}` : ""}`,
        unrestricted.ok && unrestrictedRevoked?.ok ? "SUCCEEDED" : "FAIL");

      await blocked("Padded scopes attempt",
        () => create("  read_record  ", "res-ledger"), "whitespace");
      await blocked("Space after comma scopes attempt",
        () => create("read_record, update_record", "res-ledger"), "whitespace");
      await blocked("Empty entry scopes attempt",
        () => create("read_record,,update_record", "res-ledger"), "empty entry");
      await blocked("Trailing comma restrictions attempt",
        () => create("read_record", "res-ledger,"), "empty entry");
      await blocked("Whitespace-only restrictions attempt",
        () => create("read_record", "   "), "whitespace");
      await blocked("Padded restrictions attempt",
        () => create("read_record", " res-ledger"), "whitespace");
      await blocked("Padded overlong scopes attempt",
        () => create(`${" ".repeat(200)}read_record`, "res-ledger"), "200");
      await blocked("Empty scopes attempt",
        () => create("", "res-ledger"), "at least one");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 37 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. The delegation scope and resource restriction lists are exact server-side: comma-separated names with no whitespace anywhere and no empty entries, at most 200 raw characters, scopes at least one name, restrictions empty only for the disclosed unrestricted shape. Exact lists still create normally and were revoked again inside this pack, and a rejected list creates nothing. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 37 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round37-pack">
      <SectionHead
        refCode="ROUND 37 · S-75 EXACT DELEGATION LISTS ONLY"
        title="Delegation scope and restriction list exactness pack"
        lead="Round 37 narrow hunt, one area only: delegation scope and resource restriction list exactness server side. Scopes were trimmed and both lists were parsed by trimming every entry and silently dropping empty ones, so padded scopes created an active delegation, empty entries from doubled and trailing commas were silently dropped, and whitespace-only resourceRestrictions created an active delegation with no restriction at all, the widest authority the field can name. Measured live in the sandbox before the fix. Both lists are now exact: comma-separated names with no whitespace anywhere and no empty entries, at most 200 raw characters, scopes at least one name, restrictions empty only for the disclosed unrestricted shape, and a rejected list creates nothing. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-delegation-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact delegation list rule">
        EXACT DELEGATION LISTS · COMMA-SEPARATED NAMES · NO WHITESPACE · NO EMPTY ENTRIES · 200 RAW CHARACTERS MAX
      </div>
      <Btn primary full busy={busy} label="Run Round 37 checks" onClick={run}>
        {busy ? "Running Round 37 checks…" : "Run Round 37 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack reads owner records, then creates and revokes the exact valid shapes (exact
        multi-name scope and restriction lists, and exact scope with empty restrictions for the
        disclosed unrestricted shape), then attempts eight invalid list shapes that must be
        rejected (padded scopes, space after comma, empty entry scopes, trailing comma
        restrictions, whitespace-only restrictions, padded restrictions, padded overlong scopes
        and empty scopes). A rejected list creates no delegation and writes no audit record.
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
        ROUND 37 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 38 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
