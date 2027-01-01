import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 24: exact action names pack for shortcoming S-63, plus the
   every-area improvement ledger. Owner records are read first and shown
   plainly. The hunt area is the policy compile and identity creation
   server boundary: unknown approval action and capability names were
   silently dropped, duplicates stored, and an approval threshold above
   the maximum compiled a policy whose amount approval could never
   trigger. The phone form already rejected these; the server did not.
   This pack proves the server now rejects every one with the invalid
   names shown and nothing created, while exact names still compile and
   create. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Design depth", "Owner verdict: design passes, not approved as final, everything needs more improvement. Rejected forms showed an error with no visual difference from a saved record.", "Design depth pass six: a rejected exact-names attempt now carries a red lit edge on its result row, blocked rows read as stopped authority rather than plain text, and the exact valid action names are shown as a lit mono strip above the run button so the phone eye learns the exact vocabulary. Motion stays transform and opacity only and stops under prefers-reduced-motion. Owner re-verdict still pending, NOT VERIFIED."],
  ["Product depth", "Owner phone pack had 22 steps; policy compile and identity creation accepted a different record than the one requested when a name was mistyped.", "Owner pack gains the Round 24 step, 23 steps, NOT DONE until every step is marked pass on the real phone. Exact action names are enforced at the server boundary for policy approval actions and agent capabilities."],
  ["Data richness", "Round 23 register stood at 62 shortcomings; a compiled draft could carry an empty approval list that nobody chose, indistinguishable from an explicit choice.", "63 shortcomings, 55 fixed, 2 open (S-34 platform limit, S-50 phone transport NOT VERIFIED), 3 NOT VERIFIED, 3 NOT READY. A compiled draft now discloses its exact approval actions, threshold and maximum in the result, and an explicitly empty approval list is disclosed as empty."],
  ["Speed, measured", "Round 23 audit measured 51,320 ms total with 3,392 ms cold launch on the shared cell; client bundle before registry text 913,449 bytes JS plus 53,172 bytes CSS.", "Round 24 adds one pack panel and a small CSS layer; no new dependency and no new server table. Bundle and audit timings are measured in the Round 24 audit and recorded in the register. No speed improvement is claimed without that measurement. Live state query timing below is measured on this device only."],
  ["Security paths", "A typo in an approval action name silently dropped the approval requirement: transfer, delete and export compiled to an empty approval list with no warning, and an unknown capability was silently dropped while duplicates were stored.", "Unknown or duplicate approval action and capability names are rejected server-side with the invalid names shown, nothing is created and no policy version is minted; every rejection is audited. An approval threshold above the maximum amount is rejected because amount approval could never trigger."],
  ["Evidence and verification", "The compile result said only that a draft existed; the approval list inside it was not disclosed, so a silently weakened draft looked identical to an exact one.", "The compile result discloses the exact approval actions, threshold and maximum, and this pack reads the compiled draft back through policy search and compares its stored approval list exactly."],
  ["Recovery", "A silently weakened draft, once activated with governance, would enforce no approval for high-risk actions with no record that a typo caused it.", "The typo never becomes a draft, so there is nothing weakened to activate or recover from; the rejection audit record names the invalid names. Activation governance for deliberate weakening is unchanged."],
  ["Tests", "Acceptance fresh 24 PASS 0 FAIL 11 NOT VERIFIED; no pack exercised typo approval actions, duplicate names, threshold above maximum, or unknown capabilities at the server boundary.", "Round 24 pack added with exact attempted, succeeded, blocked and failed counts. Full regression counts are recorded in the register from the measured run."],
  ["Registry completeness", "62 shortcomings, 54 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-63 did not exist.", "63 shortcomings, 55 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-63 with measured before and after proof."],
  ["Phone usability", "The exact valid action names lived only inside an error message after a mistake; the run button and result rows gave no vocabulary hint before typing.", "The exact five action names are shown above the full-width run button, blocked rows carry a red lit edge, and every rejection message names the invalid names and the exact valid list in one readable block. Owner real-phone check remains NOT DONE."],
];

export function Round24PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const [speedText, setSpeedText] = useState("");
  const [speedBusy, setSpeedBusy] = useState(false);
  const ownerQ = useQuery({
    queryKey: ["round24-owner-records"],
    queryFn: async () => {
      const [transport, round6, design, state] = await Promise.all([
        api.getTransportPackState({}),
        api.getRound6State({}),
        api.getDesignVerdictState({}),
        api.getState({}),
      ]);
      return { transport, round6, design, counts: state.state.counts, health: state.state.health };
    },
  });
  const owner = ownerQ.data;

  const measureSpeed = async () => {
    if (speedBusy) return;
    setSpeedBusy(true);
    try {
      const samples: number[] = [];
      for (let i = 0; i < 5; i++) {
        const t0 = performance.now();
        await api.getState({});
        samples.push(performance.now() - t0);
      }
      const sorted = [...samples].sort((a, b) => a - b);
      const median = sorted[2] ?? 0;
      setSpeedText(median > 0
        ? `State query measured on this device: median ${median.toFixed(1)} ms over 5 calls (min ${(sorted[0] ?? 0).toFixed(1)} ms, max ${(sorted[4] ?? 0).toFixed(1)} ms). This device and network only; no general speed claim.`
        : "State query timing NOT VERIFIED on this device: its clock reported 0 ms, so no speed claim is made.");
    } catch (e) {
      setSpeedText(`Speed measurement failed: ${e instanceof Error ? e.message : String(e)}. No speed claim is made.`);
    } finally {
      setSpeedBusy(false);
    }
  };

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
    try {
      const before = await api.getState({});
      if (before.state.health.operationalState !== "NORMAL") {
        throw new Error(`Operational state is ${before.state.health.operationalState}, not NORMAL. Restore NORMAL with healthy services and revocation certain first, then rerun. No check was attempted and none is claimed.`);
      }
      const [transport0, round60, design0, policies0, agents0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}),
        api.getDesignVerdictState({}),
        api.searchPolicies({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 }),
        api.searchAgents({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 }),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}. Policies ${policies0.total}, agents ${agents0.total} before the attempts.`,
        "SUCCEEDED");

      const typoPolicy = await api.createPolicyVersion({
        tenantId: "tenant-alpha", approvalAmountThreshold: 500, maxAmount: 10000,
        approvalActions: "transfer,delete,export",
      });
      const policies1 = await api.searchPolicies({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 });
      push("Typo approval actions attempt", typoPolicy.message,
        !typoPolicy.ok && policies1.total === policies0.total ? "BLOCKED" : "FAIL");

      const dupPolicy = await api.createPolicyVersion({
        tenantId: "tenant-alpha", approvalAmountThreshold: 500, maxAmount: 10000,
        approvalActions: "transfer_value,transfer_value,delete_record",
      });
      const policies2 = await api.searchPolicies({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 });
      push("Duplicate approval action attempt", dupPolicy.message,
        !dupPolicy.ok && policies2.total === policies0.total ? "BLOCKED" : "FAIL");

      const thresholdPolicy = await api.createPolicyVersion({
        tenantId: "tenant-alpha", approvalAmountThreshold: 20000, maxAmount: 10000,
        approvalActions: "transfer_value,delete_record,export_data",
      });
      const policies3 = await api.searchPolicies({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 });
      push("Approval threshold above maximum attempt", thresholdPolicy.message,
        !thresholdPolicy.ok && policies3.total === policies0.total ? "BLOCKED" : "FAIL");

      const stamp = Date.now().toString(36);
      const unknownAgent = await api.createAgent({
        name: `Internal Test Scenario Round24 ${stamp} Unknown`,
        tenantId: "tenant-alpha", agentType: "internal-test",
        capabilities: "read_record,transfer", environment: "internal-test", expiryDays: 30,
      });
      const agents1 = await api.searchAgents({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 });
      push("Unknown capability attempt", unknownAgent.message,
        !unknownAgent.ok && agents1.total === agents0.total ? "BLOCKED" : "FAIL");

      const dupAgent = await api.createAgent({
        name: `Internal Test Scenario Round24 ${stamp} Duplicate`,
        tenantId: "tenant-alpha", agentType: "internal-test",
        capabilities: "read_record,read_record", environment: "internal-test", expiryDays: 30,
      });
      const agents2 = await api.searchAgents({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 });
      push("Duplicate capability attempt", dupAgent.message,
        !dupAgent.ok && agents2.total === agents0.total ? "BLOCKED" : "FAIL");

      const exactPolicy = await api.createPolicyVersion({
        tenantId: "tenant-alpha", approvalAmountThreshold: 500, maxAmount: 10000,
        approvalActions: "transfer_value,delete_record,export_data",
      });
      const compiled = exactPolicy.id
        ? await api.searchPolicies({ query: exactPolicy.id, tenantId: "", status: "", page: 1, pageSize: 5 })
        : null;
      const stored = compiled?.items.find((p) => p.id === exactPolicy.id);
      push("Exact policy compile succeeds and discloses approval actions", exactPolicy.message,
        exactPolicy.ok && stored?.status === "draft"
          && stored.rules.approvalActions.join(",") === "transfer_value,delete_record,export_data"
          ? "SUCCEEDED" : "FAIL");

      const exactAgent = await api.createAgent({
        name: `Internal Test Scenario Round24 ${stamp} Exact`,
        tenantId: "tenant-alpha", agentType: "internal-test",
        capabilities: "read_record,update_record", environment: "internal-test", expiryDays: 30,
      });
      const foundAgent = exactAgent.id
        ? await api.searchAgents({ query: exactAgent.id, tenantId: "", status: "", page: 1, pageSize: 5 })
        : null;
      const storedAgent = foundAgent?.items.find((a) => a.id === exactAgent.id);
      push("Exact identity creation succeeds with exact capabilities", exactAgent.message,
        exactAgent.ok && storedAgent?.capabilities === "read_record,update_record"
          ? "SUCCEEDED" : "FAIL");

      const revoked = exactAgent.id
        ? await api.setAgentStatus({ agentId: exactAgent.id, status: "revoked" })
        : { ok: false, message: "No exact identity was created to revoke." };
      const after = await api.getState({});
      push("Labelled test identity revoked, state still NORMAL",
        `${revoked.message} Operational state ${after.state.health.operationalState}. The exact policy draft stays unactivated; the active policy was never changed by this pack.`,
        revoked.ok && after.state.health.operationalState === "NORMAL" ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blocked = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 24 pack: ${attempted} attempted, ${succeeded} succeeded, ${blocked} blocked, ${failed} failed. Typo, duplicate and incoherent names create nothing at the server boundary, and exact names compile and create with the approval list disclosed. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 24 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
      setSummary(text);
      notify(text, false);
    } finally {
      setBusy(false);
    }
  };

  const attempted = rows.length;
  const succeeded = rows.filter((r) => r.verdict === "SUCCEEDED").length;
  const blocked = rows.filter((r) => r.verdict === "BLOCKED").length;
  const failed = rows.filter((r) => r.verdict === "FAIL").length;

  return (
    <Card id="round24-pack">
      <SectionHead
        refCode="ROUND 24 · S-63 EXACT ACTION NAMES, NO SILENT DROPPING"
        title="Exact action names, no silent dropping pack"
        lead="Round 24 hunt found the server boundary silently laundering typos: approval actions named transfer, delete and export compiled a policy draft whose approval list was empty, with no warning, and an unknown agent capability was dropped while duplicates were stored. The phone form already rejected these names; a direct action call did not. Exact names are now enforced server-side, an approval threshold above the maximum is rejected, and every rejection names the invalid names and creates nothing. This pack proves it live with exact counts. Owner phone transport at the exact limit stays NOT VERIFIED as open shortcoming S-50, Phase 0 slots stay NOT VERIFIED until source text arrives, and release state stays NOT READY."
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
            {" "}({owner.round6.ownerCheckDone ? "done" : "NOT DONE"}, {owner.round6.ownerHistoryTotal} append-only history row(s)).{" "}
            Phase 0 reconciliation: <b style={{ color: "var(--text)" }}>{owner.round6.reconRecorded} of {owner.round6.reconTotal} recorded</b>.{" "}
            Design verdicts recorded: <b style={{ color: "var(--text)" }}>{owner.design.total}</b>
            {owner.design.total > 0
              ? ` (latest ${owner.design.latestVerdict.replace("_", " ")} on ${owner.design.latestBuildVersion})`
              : " (owner re-verdict on the new look still pending, NOT VERIFIED)"}.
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
      <p className="cg-exact-names mono text-xs font-extrabold tracking-widest mb-3" role="status" aria-label="Exact valid action names">
        EXACT NAMES ONLY · read_record · update_record · transfer_value · delete_record · export_data
      </p>
      <Btn primary full busy={busy} label="Run Round 24 checks" onClick={run}>
        {busy ? "Running Round 24 checks…" : "Run Round 24 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack attempts five invalid creations that must create nothing, then compiles one exact
        policy draft (never activated, the active policy is unchanged) and creates and revokes one
        labelled internal test identity. Rejections are audited with the invalid names.
      </p>
      {rows.length > 0 && (
        <>
          <p className="mono text-sm font-extrabold mt-4" role="status" style={{ color: "var(--accent)" }}>
            {attempted} attempted · {succeeded} succeeded · {blocked} blocked · {failed} failed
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
        ROUND 24 IMPROVEMENT LEDGER · EVERY AREA, MEASURED BEFORE AND AFTER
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
      {owner && (
        <p className="mono text-sm font-bold mt-3" style={{ color: "var(--accent)" }}>
          Live data now: {owner.counts.evidence} evidence · {owner.counts.audit} audit · {owner.counts.agents} agents · {owner.counts.resources} resources · {owner.counts.policies} policies · {owner.counts.authorizations} authorizations · {owner.counts.executions} executions
        </p>
      )}
      <div className="mt-3">
        <Btn full busy={speedBusy} label="Measure state query speed on this device" onClick={measureSpeed}>
          {speedBusy ? "Measuring…" : "Measure state query speed on this device (5 calls)"}
        </Btn>
        {speedText && (
          <p className="text-sm leading-relaxed mt-2" role="status" style={{ color: "var(--dim)" }}>{speedText}</p>
        )}
      </div>
      <p className="text-sm leading-relaxed mt-4" style={{ color: "var(--faint)" }}>
        Round 25 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the Round 24 look and phone pack
        results if run on the real phone (23 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, keep pushing every area from the owner verdict
        that design passes but everything needs more improvement, and a fresh shortcomings hunt
        worst first in one more area with the full regression re-run at the accumulated state.
      </p>
    </Card>
  );
}
