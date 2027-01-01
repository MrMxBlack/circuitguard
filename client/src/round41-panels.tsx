import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 41 failure ledger. The first two builder attempts ended
   without an outcome, so this entry records those failures honestly
   and claims no hunt result, fix, measurement or owner evidence
   from them. The third attempt below is the narrow hunt that
   shipped. Release state stays NOT READY. */

const LEDGER: Array<[string, string]> = [
  ["Round 41 builder attempt failed", "The Round 41 builder ended without an outcome. The live build stayed at Round 40, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 78 total, 70 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. No hunt result, fix, measurement or owner evidence from the failed attempt is claimed, and nothing from it shipped. Release state stays NOT READY."],
  ["Round 41 retry builder attempt failed", "The Round 41 retry builder also ended without an outcome. The live build stayed at Round 40, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 78 total, 70 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. No hunt result, fix, measurement or owner evidence from the retry attempt is claimed, and nothing from it shipped. Release state stays NOT READY."],
];

export function Round41OpeningPanel() {
  return (
    <Card id="round41-opening">
      <SectionHead
        refCode="ROUND 41 · FAILURE LEDGER"
        title="Round 41 failure ledger"
        lead="The failed Round 41 builder attempts, recorded honestly. No hunt result, fix, measurement or owner evidence from those attempts is claimed. The third attempt, the exact label name pack below, is the Round 41 work that shipped."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 41 failed attempts">
        TWO BUILDERS ENDED WITHOUT OUTCOME · NOTHING FROM THEM SHIPPED · THIRD ATTEMPT BELOW
      </div>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {LEDGER.map(([area, entry], index) => (
          <div key={area} className="px-4 py-3" style={{ background: "var(--surface)", borderTop: index === 0 ? undefined : "1px solid var(--border)" }}>
            <p className="font-bold">{area}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>{entry}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* Round 41 narrow hunt (S-79): agent and resource label name
   exactness server side, one area only. name was trimmed before its
   length check on both createAgent and createResource, so
   whitespace decided which label a record carried silently.
   Measured live in the sandbox before the fix: a padded agent name
   created an active identity (agent-bbea3c0d1) stored under the
   trimmed label; a tab and newline padded resource name created a
   resource (res-1328ad6d3); a resource name of 82 raw characters
   (an 80 character label plus two leading spaces) created a
   resource (res-481fe7637) although the disclosed limit is 80 raw
   characters; and a double-space agent name created an identity
   (agent-b904945a9) whose label reads identically to the
   single-space label while naming different bytes. The label is
   now exact on both creation boundaries: 1 to 80 raw characters,
   single spaces between words only, no leading or trailing
   whitespace, no tab or newline, no consecutive spaces, and a
   rejected label creates nothing. Exact labels still create
   normally, and the exact identity created in the pack is revoked
   again inside it. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Padded agent label conflated with the exact label", "Before: a padded agent name created an active identity (agent-bbea3c0d1) stored under the trimmed label, because trimming turned the bytes the caller sent into a different label silently.", "After: leading or trailing whitespace in the agent name is rejected naming the exact rule and creates no identity. The label binds to the exact bytes sent, never a trimmed form."],
  ["Tab and newline padded resource label accepted", "Before: a tab and newline padded resource name created a resource (res-1328ad6d3), so control whitespace decided the label a human reads in every list and audit line.", "After: tab or newline anywhere in the resource name is rejected naming the exact rule and creates no resource."],
  ["Raw length limit bypassed by padding", "Before: a resource name of 82 raw characters, an 80 character label plus two leading spaces, created a resource (res-481fe7637) although the disclosed limit is 80 raw characters, because trimming ran before the length check.", "After: the 80 character limit counts raw characters with no trimming on both creation boundaries, so padded overlong labels are rejected naming the limit and create nothing."],
  ["Double-space label reads as the single-space label", "Before: a double-space agent name created an identity (agent-b904945a9) whose label reads identically to the single-space label while naming different bytes, so two records could carry labels no human can tell apart.", "After: consecutive spaces are rejected naming the exact rule on both boundaries. Single spaces between words stay allowed, so exact labels create normally."],
  ["Registry completeness", "Before: 78 shortcomings, 70 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-79 did not exist, and the register count line and filter row ended at Round 40.", "After: 79 shortcomings, 71 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-79 with measured before and after proof, and Round 41 present in the register count line and filter row. The two failed Round 41 builder attempts stay recorded in the failure ledger above."],
  ["Design depth", "Before: nothing on the Tests view showed that the agent and resource label is exact server-side; a padded label looked like the exact label. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass twenty-two: the exact label rule sits in a lit strip above the run button, blocked label rows carry the red lit edge, and the identity and resource forms name the exact label format before creating. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round41PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round41-owner-records"],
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
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-79 defect.`, "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        push(title, message, message.toLowerCase().includes(expect.toLowerCase()) ? "BLOCKED" : "FAIL");
      }
    };
    const createAgent = (name: string) => api.createAgent({
      name, tenantId: "tenant-alpha",
      agentType: "worker", capabilities: "read_record", environment: "internal-test", expiryDays: 1,
    });
    const createResource = (name: string) => api.createResource({
      name, tenantId: "tenant-alpha", kind: "ledger", value: 10,
    });
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const exactAgent = await createAgent("Round 41 Exact Label Test Agent");
      let agentDetail = `Exact label created ${exactAgent.id || "nothing"}: ${exactAgent.message}`;
      let agentOk = exactAgent.ok && exactAgent.id !== "";
      if (agentOk) {
        const revoked = await api.setAgentStatus({ agentId: exactAgent.id, status: "revoked" });
        agentDetail += ` Revoked again inside the pack: ${revoked.message}`;
        agentOk = revoked.ok;
      }
      push("Exact agent label creates identity, revoked again", agentDetail, agentOk ? "SUCCEEDED" : "FAIL");

      const exactResource = await createResource("Round 41 Exact Label Test Resource");
      push("Exact resource label creates resource",
        `Exact label created ${exactResource.id || "nothing"}: ${exactResource.message} It stays as a labelled internal test resource.`,
        exactResource.ok && exactResource.id !== "" ? "SUCCEEDED" : "FAIL");

      await blocked("Padded agent label attempt", () => createAgent("  Round 41 Padded Agent  "), "whitespace");
      await blocked("Tab and newline padded agent label attempt", () => createAgent("\tRound 41 Padded Agent\n"), "whitespace");
      await blocked("Double-space agent label attempt", () => createAgent("Round 41  Double Space Agent"), "whitespace");
      await blocked("Whitespace-only agent label attempt", () => createAgent("   "), "whitespace");
      await blocked("Empty agent label attempt", () => createAgent(""), "at least one");
      await blocked("Padded overlong agent label attempt", () => createAgent(`${" ".repeat(70)}Round 41 Agent`), "80");
      await blocked("Padded resource label attempt", () => createResource("  Round 41 Padded Resource  "), "whitespace");
      await blocked("Tab and newline padded resource label attempt", () => createResource("\tRound 41 Padded Resource\n"), "whitespace");
      await blocked("Double-space resource label attempt", () => createResource("Round 41  Double Space Resource"), "whitespace");
      await blocked("Padded overlong resource label attempt", () => createResource("  Round 41 Padded Resource Name That Is Deliberately Long Enough To Pass Eighty"), "80");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 41 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. The agent and resource label name is exact server-side: 1 to 80 raw characters, single spaces between words only, no leading, trailing, tab, newline or consecutive whitespace. A rejected label creates nothing. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 41 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round41-pack">
      <SectionHead
        refCode="ROUND 41 · S-79 EXACT LABEL NAME ONLY"
        title="Agent and resource label name exactness pack"
        lead="Round 41 narrow hunt, third attempt, one area only: agent and resource label name exactness server side. The name was trimmed before its length check on both creation boundaries, so a padded agent name created an active identity under the trimmed label, a tab and newline padded resource name created a resource, an 82 raw character padded resource name bypassed the disclosed 80 character limit, and a double-space label read identically to the single-space label. Measured live in the sandbox before the fix. The label is now exact: 1 to 80 raw characters, single spaces between words only, no leading, trailing, tab, newline or consecutive whitespace, and a rejected label creates nothing. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-label-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact label name rule">
        EXACT LABEL · 1 TO 80 RAW CHARACTERS · SINGLE SPACES ONLY · NO PADDING
      </div>
      <Btn primary full busy={busy} label="Run Round 41 checks" onClick={run}>
        {busy ? "Running Round 41 checks…" : "Run Round 41 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack reads owner records, then creates one exact label identity and revokes it again
        inside the pack, creates one exact label internal test resource, then attempts ten invalid
        label shapes that must be rejected (padded, tab and newline padded, double-space,
        whitespace-only, empty and padded overlong agent labels, and padded, tab and newline
        padded, double-space and padded overlong resource labels). A rejected label creates nothing.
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
        ROUND 41 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 42 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
