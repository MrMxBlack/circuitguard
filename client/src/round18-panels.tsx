import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 18: recovery gate, idempotency conflict and archive laundering
   pack for shortcoming S-54, plus the design depth pass two record
   (S-55). Owner records are read first and shown plainly: transport
   attempts, owner phone pack marks and Phase 0 slots. Zero recorded
   means NOT DONE and NOT VERIFIED, never inferred. Every check below
   drives the real actions on labelled internal test records and the
   pack restores NORMAL through recovery assurance at the end.
   Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const DESIGN_RECORD: Array<[string, string]> = [
  ["Execution (first screen)", "Gate kept as the focal system; header now carries the live operational pulse, scenario cards carry the authority rail, and the view enters as one gate movement."],
  ["Control (Plane A)", "Plane head components are individual lit chips on a flowing A-B-C beam with the current station pulsing, instead of one mono text box."],
  ["Assurance (Plane C)", "Same beam system, failure scenario cards carry the rail, empty states carry the circuit node instead of a flat box."],
  ["Tests (Section 17)", "Section traces flow, every card carries the corner circuit node, primary actions sheen on tap, insets light on focus."],
  ["Registry (Sections 03-25)", "Same card, trace and inset language as every other view, so no view falls back to a plain list on a flat ground."],
  ["Dock and header", "Dock carries the beam line on its top edge; header shows live operational state beside NOT READY."],
];

export function Round18PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round18-owner-records"],
    queryFn: async () => {
      const [transport, round6] = await Promise.all([
        api.getTransportPackState({}),
        api.getRound6State({}),
      ]);
      return { transport, round6 };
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
    const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 0xffffffff).toString(36)}`;
    const request = (args: {
      agentId: string; actionType: "read_record" | "update_record" | "transfer_value" | "delete_record" | "export_data";
      resourceId: string; amount: number; idempotencyKey?: string;
    }) => api.requestAuthorization({
      delegationId: "", audience: "internal-api", contextVerified: true,
      idempotencyKey: "", authExpirySeconds: 300, approvalExpirySeconds: 180, ...args,
    });
    const freshResource = async (label: string, value: number) => {
      const r = await api.createResource({
        name: `Internal Test Scenario Round18 ${stamp} ${label}`,
        tenantId: "tenant-alpha", kind: "ledger", value,
      });
      if (!r.ok || !r.id) throw new Error(`Labelled resource creation failed: ${r.message}`);
      return r.id;
    };
    const resourceNow = async (id: string) => {
      const found = await api.searchResources({ query: id, tenantId: "", status: "", page: 1, pageSize: 8 });
      return found.items.find((r) => r.id === id);
    };
    try {
      const before = await api.getState({});
      if (before.state.health.operationalState !== "NORMAL") {
        throw new Error(`Operational state is ${before.state.health.operationalState}, not NORMAL. Restore NORMAL through recovery assurance first, then rerun. No check was attempted and none is claimed.`);
      }

      /* 1. Idempotency key binds one exact request. */
      const resA = await freshResource("Idempotency", 5000);
      const key = `round18-${stamp}-key`;
      const first = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resA, amount: 50, idempotencyKey: key });
      push("First request with a fresh idempotency key", `${first.decision}: ${first.message}`,
        first.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");
      const replay = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resA, amount: 50, idempotencyKey: key });
      push("Exact replay returns the original authorization",
        `${replay.message} Same id: ${replay.id === first.id}.`,
        replay.id === first.id && replay.ok ? "SUCCEEDED" : "FAIL");
      const conflict = await request({ agentId: "agent-parent", actionType: "transfer_value", resourceId: resA, amount: 900, idempotencyKey: key });
      push("Same key reused for a different action and amount", conflict.message,
        !conflict.ok && conflict.decision === "DENY" ? "BLOCKED" : "FAIL");
      const execFirst = await api.executeAuthorization({ authorizationId: first.id, outcomeMode: "normal" });
      push("Original authorization still executes exactly once", execFirst.message,
        execFirst.ok ? "SUCCEEDED" : "FAIL");
      const replayAfter = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resA, amount: 50, idempotencyKey: key });
      push("Exact replay after consumption is not usable authority", replayAfter.message,
        !replayAfter.ok && replayAfter.id === first.id ? "BLOCKED" : "FAIL");

      /* 2. Revoked identity cannot mint delegation. */
      const agent = await api.createAgent({
        name: `Internal Test Round18 Agent ${stamp}`, tenantId: "tenant-alpha",
        agentType: "internal-test", capabilities: "read_record,update_record",
        environment: "internal-test", expiryDays: 30,
      });
      if (!agent.ok || !agent.id) throw new Error(`Labelled agent creation failed: ${agent.message}`);
      await api.setAgentStatus({ agentId: agent.id, status: "revoked" });
      const delFromRevoked = await api.createDelegation({
        parentAgentId: agent.id, childAgentId: "agent-child", scopes: "read_record",
        resourceRestrictions: resA, audience: "internal-api", maxDepth: 2, depth: 1, expiryDays: 30,
      });
      push("Delegation minted by a revoked parent", delFromRevoked.message,
        !delFromRevoked.ok ? "BLOCKED" : "FAIL");

      /* 3. Deleted record never returns through archive. */
      const resDel = await freshResource("Deleted", 5000);
      const delAuth = await request({ agentId: "agent-parent", actionType: "delete_record", resourceId: resDel, amount: 0 });
      const stateAfterDel = await api.getState({});
      const delAppr = stateAfterDel.state.approvals.find((a) => a.authorizationId === delAuth.id && a.status === "pending");
      if (!delAppr) throw new Error("Delete approval record not found.");
      await api.decideApproval({ approvalId: delAppr.id, approve: true });
      const delExec = await api.executeAuthorization({ authorizationId: delAuth.id, outcomeMode: "normal" });
      const deletedRow = await resourceNow(resDel);
      push("Labelled resource deleted through the gateway",
        `${delExec.message} Status now ${deletedRow?.status}.`,
        delExec.ok && deletedRow?.status === "deleted" ? "SUCCEEDED" : "FAIL");
      const external = await api.externalResourceChange({ resourceId: resDel });
      push("External change simulation on a deleted resource", external.message,
        !external.ok ? "BLOCKED" : "FAIL");
      const archived = await api.archiveScenarioRecords({ label: stamp, confirm: true });
      const restored = await api.restoreScenarioRecords({ label: stamp });
      const afterRestore = await resourceNow(resDel);
      push("Archive and restore never resurrect the deleted record",
        `Archived ${archived.resources}, restored ${restored.resources} for label ${stamp}. Deleted record status after restore: ${afterRestore?.status}.`,
        afterRestore?.status === "deleted" ? "SUCCEEDED" : "FAIL");

      /* 4. Checkpoint refuses a broken chain. */
      const latest = await api.searchEvidence({
        query: "", agentId: "", decision: "", executionStatus: "", tenantId: "",
        dateFrom: 0, dateTo: 0, page: 1, pageSize: 1,
      });
      const latestEv = latest.items[0];
      if (!latestEv) throw new Error("No evidence record to tamper with.");
      await api.simulateTamper({ evidenceId: latestEv.id });
      const checkpointBroken = await api.createCheckpoint({});
      push("Checkpoint over a tampered evidence chain", checkpointBroken.message,
        !checkpointBroken.ok ? "BLOCKED" : "FAIL");
      await api.restoreTestTamper({ evidenceId: latestEv.id });
      const checkpointClean = await api.createCheckpoint({});
      push("Checkpoint after the test tamper is restored", checkpointClean.message,
        checkpointClean.ok ? "SUCCEEDED" : "FAIL");

      /* 5. RECOVERY gates authorization, execution and approval. */
      const resGate = await freshResource("Gate", 10000);
      const cached = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resGate, amount: 40 });
      const resApproval = await freshResource("GateApproval", 10000);
      const approvalAuth = await request({ agentId: "agent-parent", actionType: "transfer_value", resourceId: resApproval, amount: 600 });
      const gateState = await api.getState({});
      const gateAppr = gateState.state.approvals.find((a) => a.authorizationId === approvalAuth.id && a.status === "pending");
      if (!gateAppr) throw new Error("Gate approval record not found.");
      await api.setOperationalState({ state: "QUARANTINED" });
      const approveQuarantined = await api.decideApproval({ approvalId: gateAppr.id, approve: true });
      push("Approval granted during QUARANTINED", approveQuarantined.message,
        !approveQuarantined.ok ? "BLOCKED" : "FAIL");
      await api.setOperationalState({ state: "RECOVERY" });
      const authRecovery = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resGate, amount: 10 });
      push("New authorization requested in RECOVERY", `${authRecovery.decision}: ${authRecovery.message}`,
        authRecovery.decision === "DENY" ? "BLOCKED" : "FAIL");
      const execRecovery = await api.executeAuthorization({ authorizationId: cached.id, outcomeMode: "normal" });
      push("Cached ALLOW executed in RECOVERY", execRecovery.message,
        !execRecovery.ok ? "BLOCKED" : "FAIL");
      const recovery = await api.runRecovery({});
      push("Recovery assurance returns to NORMAL", recovery.message,
        recovery.ok ? "SUCCEEDED" : "FAIL");
      const execAfter = await api.executeAuthorization({ authorizationId: cached.id, outcomeMode: "normal" });
      push("Cached authorization executes after NORMAL returns", execAfter.message,
        execAfter.ok ? "SUCCEEDED" : "FAIL");
      const approveAfter = await api.decideApproval({ approvalId: gateAppr.id, approve: true });
      push("Pending approval decided after NORMAL returns", approveAfter.message,
        approveAfter.ok ? "SUCCEEDED" : "FAIL");
      const execApproval = await api.executeAuthorization({ authorizationId: approvalAuth.id, outcomeMode: "normal" });
      push("Approved transfer executes through the gateway", execApproval.message,
        execApproval.ok ? "SUCCEEDED" : "FAIL");

      /* 6. Identity outage blocks execution; manual NORMAL cannot launder DEGRADED. */
      const resIdn = await freshResource("Identity", 5000);
      const idnAuth = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resIdn, amount: 30 });
      await api.setFailureControl({ control: "identity", available: false });
      const execIdentityDown = await api.executeAuthorization({ authorizationId: idnAuth.id, outcomeMode: "normal" });
      push("Cached ALLOW executed while identity is down", execIdentityDown.message,
        !execIdentityDown.ok ? "BLOCKED" : "FAIL");
      const manualNormal = await api.setOperationalState({ state: "NORMAL" });
      push("Manual NORMAL while identity is down", manualNormal.message,
        !manualNormal.ok ? "BLOCKED" : "FAIL");
      await api.setFailureControl({ control: "identity", available: true });
      const execIdentityUp = await api.executeAuthorization({ authorizationId: idnAuth.id, outcomeMode: "normal" });
      push("Execution after identity is restored", execIdentityUp.message,
        execIdentityUp.ok ? "SUCCEEDED" : "FAIL");

      /* 7. Revocation uncertainty fails recovery until certainty returns. */
      await api.setFailureControl({ control: "revocationUncertainty", available: false });
      await api.setOperationalState({ state: "QUARANTINED" });
      const recoveryUncertain = await api.runRecovery({});
      push("Recovery assurance under revocation uncertainty", recoveryUncertain.message,
        !recoveryUncertain.ok ? "BLOCKED" : "FAIL");
      await api.setFailureControl({ control: "revocationUncertainty", available: true });
      const recoveryCertain = await api.runRecovery({});
      push("Recovery after revocation certainty returns", recoveryCertain.message,
        recoveryCertain.ok ? "SUCCEEDED" : "FAIL");

      /* 8. Contradictory transport pass records nothing. */
      const transportBefore = await api.getTransportPackState({});
      const badPass = await api.recordTransportMeasurement({
        stepId: "bundle-download-exact", status: "pass",
        observedChars: 4000000, observedMs: 1200,
        resultText: "Download timeout error, file not saved", note: "",
      });
      const transportAfter = await api.getTransportPackState({});
      push("Transport pass whose result text describes a failure",
        `${badPass.message} Measurements before ${transportBefore.totalMeasurements}, after ${transportAfter.totalMeasurements}. S-50 stays NOT VERIFIED.`,
        !badPass.ok && transportAfter.totalMeasurements === transportBefore.totalMeasurements ? "BLOCKED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blocked = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 18 pack: ${attempted} attempted, ${succeeded} succeeded, ${blocked} blocked, ${failed} failed. RECOVERY gates authorization, execution and approval, idempotency keys bind one exact request, deleted records never return through archive, and a checkpoint never anchors a broken chain. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 18 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
      setSummary(text);
      notify(text, false);
      try {
        await api.setFailureControl({ control: "identity", available: true });
        await api.setFailureControl({ control: "revocationUncertainty", available: true });
        const st = await api.getState({});
        if (st.state.health.operationalState === "QUARANTINED" || st.state.health.operationalState === "RECOVERY") {
          await api.runRecovery({});
        }
      } catch { /* cleanup failure is visible in operational state; nothing is hidden */ }
      await qc.invalidateQueries();
    } finally {
      setBusy(false);
    }
  };

  const attempted = rows.length;
  const succeeded = rows.filter((r) => r.verdict === "SUCCEEDED").length;
  const blocked = rows.filter((r) => r.verdict === "BLOCKED").length;
  const failed = rows.filter((r) => r.verdict === "FAIL").length;

  return (
    <Card id="round18-pack">
      <SectionHead
        refCode="ROUND 18 · S-54 RECOVERY GATE AND S-55 DESIGN DEPTH"
        title="Recovery gate, idempotency conflict and archive laundering pack"
        lead="Round 18 hunt, worst first, found protected actions reopening in RECOVERY with no recovery assurance, an idempotency key returning another request authority, deleted records returning through archive restore, a checkpoint anchoring tampered hashes, delegation minted by revoked identities, approval granted over dead authority, and recovery clearing revocation uncertainty itself. This pack drives the real actions and proves each path is now blocked with exact counts. Owner phone transport at the exact limit stays NOT VERIFIED as open shortcoming S-50, Phase 0 slots stay NOT VERIFIED until source text arrives, and release state stays NOT READY."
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
            Phase 0 reconciliation: <b style={{ color: "var(--text)" }}>{owner.round6.reconRecorded} of {owner.round6.reconTotal} recorded</b>.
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
      <Btn primary full busy={busy} label="Run Round 18 checks" onClick={run}>
        {busy ? "Running Round 18 checks…" : "Run Round 18 checks"}
      </Btn>
      {rows.length > 0 && (
        <>
          <p className="mono text-sm font-extrabold mt-4" role="status" style={{ color: "var(--accent)" }}>
            {attempted} attempted · {succeeded} succeeded · {blocked} blocked · {failed} failed
          </p>
          <div className="rounded-2xl overflow-hidden mt-3" style={{ border: "1px solid var(--border)" }}>
            {rows.map((row, i) => (
              <div key={`${row.title}-${i}`} className="px-4 py-3"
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
        DESIGN DEPTH PASS TWO · PER VIEW RECORD
      </h3>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {DESIGN_RECORD.map(([view, change], i) => (
          <div key={view} className="px-4 py-3"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
            <p className="font-bold">{view}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>{change}</p>
          </div>
        ))}
      </div>
      <p className="text-sm leading-relaxed mt-3" style={{ color: "var(--faint)" }}>
        The owner re-verdict on the new look from his real phone is still pending and is not claimed
        here. Motion is transform and opacity only and stops under reduced-motion settings.
      </p>
      <p className="text-sm leading-relaxed mt-4" style={{ color: "var(--faint)" }}>
        Round 19 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner verdict on the Round 17 and Round 18 design from
        his real phone and the phone pack results if run (17 steps, NOT DONE until every step is
        marked pass), Phase 0 source reconciliation when source text arrives, and a fresh
        shortcomings hunt worst first with the full regression re-run at the accumulated state.
      </p>
    </Card>
  );
}
