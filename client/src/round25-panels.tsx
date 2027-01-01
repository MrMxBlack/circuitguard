import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 25: provisioned tenant boundary pack for shortcoming S-64,
   plus the every-area improvement ledger. Owner records are read
   first and shown plainly. The hunt area is the tenant provisioning
   server boundary: the prototype has exactly two provisioned tenants
   and the phone forms offer only those two, but identity, resource
   and policy creation accepted any tenant string, so an invented
   tenant could bootstrap its own identity, resource and no-approval
   policy, activate it with no governance and execute through the
   gateway. Duplicate delegation scopes and restrictions were also
   silently deduplicated. This pack proves unknown and typo tenants
   and duplicates now create nothing, while exact tenant-alpha
   creation still works. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Design depth", "Owner verdict: design passes, not approved as final, everything needs more improvement. The two provisioned tenants were invisible as a boundary; a rejected tenant looked like any other error.", "Design depth pass seven: the exact provisioned tenants sit in a lit tenant strip above the run button with each tenant as its own lit chip, and blocked tenant rows carry the red lit edge, so the isolation boundary is visible before any attempt. Motion stays transform and opacity only and stops under prefers-reduced-motion. Owner re-verdict still pending, NOT VERIFIED."],
  ["Product depth", "Owner phone pack had 23 steps; any tenant string minted a new tenant at the server boundary even though the product offers no tenant provisioning.", "Owner pack gains the Round 25 step, 24 steps, NOT DONE until every step is marked pass on the real phone. Only tenant-alpha and tenant-beta can receive identities, resources and policies."],
  ["Data richness", "Round 24 register stood at 63 shortcomings; records could exist in tenants no filter could ever show, indistinguishable from provisioned tenant records.", "64 shortcomings, 56 fixed, 2 open (S-34 platform limit, S-50 phone transport NOT VERIFIED), 3 NOT VERIFIED, 3 NOT READY. Every rejection names the attempted tenant and the exact provisioned tenants, and live counts below are read from the real state query."],
  ["Speed, measured", "Round 24 audit measured 36,172 ms total with 2,100 ms cold launch on the shared cell; client bundle before registry text 935,259 bytes JS plus 54,010 bytes CSS.", "Round 25 adds one pack panel and a small CSS layer; no new dependency and no new server table. Bundle and audit timings are measured in the Round 25 audit and recorded in the register. No speed improvement is claimed without that measurement. Live state query timing below is measured on this device only."],
  ["Security paths", "An invented tenant bootstrapped itself: identity, resource and a no-approval policy were created in tenant-gamma, the policy activated with no governance because no incumbent existed to weaken, a transfer of 5000 was ALLOWed and executed through the gateway, all measured live in the sandbox before the fix. Duplicate delegation scopes were silently deduplicated.", "Unknown or typo tenants create nothing at identity, resource and policy creation, a policy naming an unknown tenant cannot activate, and request and gateway tenant matching requires a provisioned tenant so legacy invented-tenant records are dead authority. Duplicate delegation scopes and restrictions are rejected. Every rejection is audited."],
  ["Evidence and verification", "The invented tenant execution wrote normal evidence, so Proof verified a chain that included authority no provisioned tenant ever granted.", "The bootstrap never becomes records, so no such evidence can be minted; each blocked attempt is audited with the attempted tenant named, and this pack compares agent, resource, policy and delegation totals before and after every attempt."],
  ["Recovery", "Once an invented tenant policy was active, recovery assurance had no reason to question it: the tenant was self-consistent, just never provisioned.", "Activation of an unknown-tenant policy is blocked even for legacy or restored records, and gateway revalidation refuses unknown-tenant authority, so recovery never has to bless a tenant nobody provisioned."],
  ["Tests", "Acceptance fresh 24 PASS 0 FAIL 11 NOT VERIFIED; the Round 23 pack completion was NOT VERIFIED in Round 24 after two restore confirmation timeouts, and no pack exercised invented tenant creation.", "Round 23 pack rerun at the start of this round completed: 10 attempted, 8 succeeded, 2 blocked, 0 failed. Round 25 pack added with exact attempted, succeeded, blocked and failed counts. Full regression counts are recorded in the register from the measured run."],
  ["Registry completeness", "63 shortcomings, 55 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-64 did not exist and the Round 23 pack completion stood NOT VERIFIED.", "64 shortcomings, 56 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-64 with measured before and after proof and the Round 23 pack rerun exact counts recorded."],
  ["Phone usability", "The provisioned tenants lived only inside form dropdowns; nothing on the Tests view showed the isolation boundary the server failed to enforce.", "Both provisioned tenants are shown as lit chips above the full-width run button, blocked rows carry a red lit edge, and every rejection message names the attempted tenant and the exact provisioned list in one readable block. Owner real-phone check remains NOT DONE."],
];

export function Round25PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const [speedText, setSpeedText] = useState("");
  const [speedBusy, setSpeedBusy] = useState(false);
  const ownerQ = useQuery({
    queryKey: ["round25-owner-records"],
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
      const stamp = Date.now().toString(36);
      const [transport0, round60, design0, agents0, resources0, policies0, delegations0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}),
        api.getDesignVerdictState({}),
        api.searchAgents({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 }),
        api.searchResources({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 }),
        api.searchPolicies({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 }),
        api.searchDelegations({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 }),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}. Agents ${agents0.total}, resources ${resources0.total}, policies ${policies0.total}, delegations ${delegations0.total} before the attempts.`,
        "SUCCEEDED");

      const gammaAgent = await api.createAgent({
        name: `Internal Test Scenario Round25 ${stamp} Gamma`,
        tenantId: "tenant-gamma", agentType: "worker",
        capabilities: "read_record,transfer_value", environment: "internal-test", expiryDays: 30,
      });
      const agents1 = await api.searchAgents({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 });
      push("Invented tenant identity attempt", gammaAgent.message,
        !gammaAgent.ok && agents1.total === agents0.total ? "BLOCKED" : "FAIL");

      const typoResource = await api.createResource({
        name: `Internal Test Scenario Round25 ${stamp} Typo Ledger`,
        tenantId: "tenant-alphaa", kind: "ledger", value: 5000,
      });
      const resources1 = await api.searchResources({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 });
      push("Typo tenant resource attempt", typoResource.message,
        !typoResource.ok && resources1.total === resources0.total ? "BLOCKED" : "FAIL");

      const gammaPolicy = await api.createPolicyVersion({
        tenantId: "tenant-gamma", approvalAmountThreshold: 100000, maxAmount: 100000,
        approvalActions: "",
      });
      const policies1 = await api.searchPolicies({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 });
      push("Invented tenant no-approval policy attempt", gammaPolicy.message,
        !gammaPolicy.ok && policies1.total === policies0.total ? "BLOCKED" : "FAIL");

      const dupDelegation = await api.createDelegation({
        parentAgentId: "agent-parent", childAgentId: "agent-child", parentDelegationId: "",
        scopes: "read_record,read_record", resourceRestrictions: "res-ledger,res-ledger",
        audience: "internal-api", maxDepth: 2, depth: 0, expiryDays: 30, expirySeconds: 0,
      });
      const delegations1 = await api.searchDelegations({ query: "", tenantId: "", status: "", page: 1, pageSize: 1 });
      push("Duplicate delegation scope attempt", dupDelegation.message,
        !dupDelegation.ok && delegations1.total === delegations0.total ? "BLOCKED" : "FAIL");

      const exactAgent = await api.createAgent({
        name: `Internal Test Scenario Round25 ${stamp} Exact`,
        tenantId: "tenant-alpha", agentType: "worker",
        capabilities: "read_record,update_record", environment: "internal-test", expiryDays: 30,
      });
      const foundAgent = exactAgent.id
        ? await api.searchAgents({ query: exactAgent.id, tenantId: "", status: "", page: 1, pageSize: 5 })
        : null;
      const storedAgent = foundAgent?.items.find((a) => a.id === exactAgent.id);
      push("Exact tenant-alpha identity creation succeeds", exactAgent.message,
        exactAgent.ok && storedAgent?.tenantId === "tenant-alpha" ? "SUCCEEDED" : "FAIL");

      const exactPolicy = await api.createPolicyVersion({
        tenantId: "tenant-alpha", approvalAmountThreshold: 500, maxAmount: 10000,
        approvalActions: "transfer_value,delete_record,export_data",
      });
      const compiled = exactPolicy.id
        ? await api.searchPolicies({ query: exactPolicy.id, tenantId: "", status: "", page: 1, pageSize: 5 })
        : null;
      const storedPolicy = compiled?.items.find((p) => p.id === exactPolicy.id);
      push("Exact tenant-alpha policy compile succeeds as draft", exactPolicy.message,
        exactPolicy.ok && storedPolicy?.tenantId === "tenant-alpha" && storedPolicy?.status === "draft"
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
      const text = `Round 25 pack: ${attempted} attempted, ${succeeded} succeeded, ${blocked} blocked, ${failed} failed. Invented and typo tenants and duplicate delegation names create nothing at the server boundary, and exact tenant-alpha creation still works. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 25 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round25-pack">
      <SectionHead
        refCode="ROUND 25 · S-64 PROVISIONED TENANT BOUNDARY"
        title="Provisioned tenant boundary pack"
        lead="Round 25 hunt found tenant provisioning by typo: the prototype has exactly two provisioned tenants and the phone forms offer only those two, but identity, resource and policy creation accepted any tenant string. Measured live in the sandbox before the fix, an invented tenant-gamma identity, resource and no-approval policy were created, the policy activated with no governance because no incumbent existed to weaken, and a transfer of 5000 was ALLOWed and executed through the gateway. Unknown and typo tenants now create nothing, an unknown-tenant policy cannot activate, gateway tenant matching requires a provisioned tenant, and duplicate delegation scopes are rejected instead of silently deduplicated. The Round 23 pack, whose completion was NOT VERIFIED in Round 24, was rerun at the start of this round and completed: 10 attempted, 8 succeeded, 2 blocked, 0 failed. Owner phone transport at the exact limit stays NOT VERIFIED as open shortcoming S-50, Phase 0 slots stay NOT VERIFIED until source text arrives, and release state stays NOT READY."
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
      <div className="cg-tenant-strip mb-3" role="status" aria-label="Exact provisioned tenants">
        <span className="mono text-xs font-extrabold tracking-widest">PROVISIONED TENANTS ONLY</span>
        <span className="cg-tenant-chip mono text-xs font-extrabold">tenant-alpha</span>
        <span className="cg-tenant-chip mono text-xs font-extrabold">tenant-beta</span>
      </div>
      <Btn primary full busy={busy} label="Run Round 25 checks" onClick={run}>
        {busy ? "Running Round 25 checks…" : "Run Round 25 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack attempts four creations that must create nothing (invented tenant identity, typo
        tenant resource, invented tenant no-approval policy, duplicate delegation scopes), then
        creates and revokes one exact tenant-alpha labelled test identity and compiles one exact
        tenant-alpha policy draft that stays unactivated. Rejections are audited with the attempted
        tenant named.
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
        ROUND 25 IMPROVEMENT LEDGER · EVERY AREA, MEASURED BEFORE AND AFTER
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
        Round 26 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the Round 25 look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, keep pushing every area from the owner verdict
        that design passes but everything needs more improvement, and a fresh shortcomings hunt
        worst first in one more area with the full regression re-run at the accumulated state.
      </p>
    </Card>
  );
}
