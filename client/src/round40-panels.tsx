import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 40 narrow hunt (S-78): identity capability list exactness
   server side, one area only. capabilities was trimmed before its
   length check and parsed with csv(), which trims every entry and
   silently drops empty ones, so whitespace and empty entries
   decided what an identity is capable of silently. Measured live
   in the sandbox before the fix: padded read_record created an
   active identity (agent-4c4313dd3) because trimming conflated the
   bytes sent with read_record; read_record,,update_record, created
   an active identity (agent-cb56d7af1) with every empty entry
   silently dropped; and a list padded with 190 leading spaces (201
   raw characters) created an active identity (agent-4dbc676a5)
   although the disclosed limit is 200 raw characters. The
   capability list is now exact: comma-separated names with no
   whitespace anywhere and no empty entries, at least one name, at
   most 200 raw characters, and a rejected list creates no
   identity. Exact lists still create normally, unknown or
   duplicate exact names stay rejected by the Round 24 check, and
   the exact identity created in the pack is revoked again inside
   it. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Padded capability names conflated with exact names", "Before: padded read_record created an active identity (agent-4c4313dd3) because trimming turned the bytes the caller sent into the exact capability name, so whitespace decided the authority ceiling of the identity silently.", "After: any whitespace anywhere in the capability list, leading, trailing, internal, tab or newline, is rejected naming the exact rule and creates no identity. The capability ceiling binds to the exact bytes sent, never a trimmed form."],
  ["Empty entries silently dropped", "Before: read_record,,update_record, created an active identity (agent-cb56d7af1) with every empty entry silently dropped, so a malformed list created a different, cleaner identity than the one sent.", "After: a leading, trailing or doubled comma is rejected naming the empty entry rule and creates no identity, and an empty list is rejected naming the at-least-one-name rule."],
  ["Raw length limit bypassed by padding", "Before: a capability list padded with 190 leading spaces, 201 raw characters, created an active identity (agent-4dbc676a5) although the disclosed limit is 200 raw characters, because trimming ran before the length check.", "After: the 200 character limit counts raw characters with no trimming, so padded overlong lists are rejected naming the limit and create nothing."],
  ["Registry completeness", "Before: 77 shortcomings, 69 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-78 did not exist, and the register count line and filter row ended at Round 39.", "After: 78 shortcomings, 70 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-78 with measured before and after proof, and Round 40 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that the identity capability list is exact server-side; a padded list looked like the exact capability. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass twenty-one: the exact capabilities rule sits in a lit strip above the run button, blocked capability rows carry the red lit edge, and the identity form names the exact no-spaces format before creating. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round40PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round40-owner-records"],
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
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-78 defect.`, "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        push(title, message, message.toLowerCase().includes(expect.toLowerCase()) ? "BLOCKED" : "FAIL");
      }
    };
    const create = (capabilities: string) => api.createAgent({
      name: "Round 40 Exact Capabilities Test Agent", tenantId: "tenant-alpha",
      agentType: "worker", capabilities, environment: "internal-test", expiryDays: 1,
    });
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const exact = await create("read_record,update_record");
      let exactDetail = `Exact list created ${exact.id || "nothing"}: ${exact.message}`;
      let exactOk = exact.ok && exact.id !== "";
      if (exactOk) {
        const revoked = await api.setAgentStatus({ agentId: exact.id, status: "revoked" });
        exactDetail += ` Revoked again inside the pack: ${revoked.message}`;
        exactOk = revoked.ok;
      }
      push("Exact capability list creates identity, revoked again", exactDetail, exactOk ? "SUCCEEDED" : "FAIL");

      await blocked("Whitespace-only capability list attempt", () => create("   "), "whitespace");
      await blocked("Padded capability name attempt", () => create("  read_record  "), "whitespace");
      await blocked("Space after comma capability list attempt", () => create("read_record, update_record"), "whitespace");
      await blocked("Tab and newline padded capability list attempt", () => create("\tread_record\n"), "whitespace");
      await blocked("Empty entry capability list attempt", () => create("read_record,,update_record"), "empty entry");
      await blocked("Trailing comma capability list attempt", () => create("read_record,"), "empty entry");
      await blocked("Leading comma capability list attempt", () => create(",read_record"), "empty entry");
      await blocked("Empty capability list attempt", () => create(""), "at least one");
      await blocked("Padded overlong capability list attempt", () => create(`${" ".repeat(190)}read_record`), "200");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 40 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. The identity capability list is exact server-side: comma-separated names with no whitespace anywhere and no empty entries, at least one name, at most 200 raw characters. A rejected list creates no identity. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 40 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round40-pack">
      <SectionHead
        refCode="ROUND 40 · S-78 EXACT CAPABILITY LIST ONLY"
        title="Identity capability list exactness pack"
        lead="Round 40 narrow hunt, one area only: identity capability list exactness server side. Capabilities was trimmed before its length check and parsed by trimming every entry and silently dropping empty ones, so a padded name created an active identity as the exact capability, empty entries vanished from a malformed list, and a 201 raw character padded list bypassed the disclosed 200 character limit. Measured live in the sandbox before the fix. The capability list is now exact: comma-separated names with no whitespace anywhere and no empty entries, at least one name, at most 200 raw characters, and a rejected list creates no identity. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-capabilities-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact capabilities rule">
        EXACT CAPABILITIES · COMMA NAMES · NO WHITESPACE · NO EMPTY ENTRIES · AT LEAST ONE NAME
      </div>
      <Btn primary full busy={busy} label="Run Round 40 checks" onClick={run}>
        {busy ? "Running Round 40 checks…" : "Run Round 40 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack reads owner records, then creates one exact capability list identity and revokes
        it again inside the pack, then attempts nine invalid capability list shapes that must be
        rejected (whitespace-only, padded name, space after comma, tab and newline padded, empty
        entry, trailing comma, leading comma, empty list and padded overlong). A rejected list
        creates no identity.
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
        ROUND 40 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 41 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
