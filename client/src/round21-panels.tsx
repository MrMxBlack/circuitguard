import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 21: expired identity, approval service gate and checkpoint
   anchor pack for shortcoming S-60, plus the every-area improvement
   ledger. Owner records are read first and shown plainly: transport
   attempts, owner phone pack marks, Phase 0 slots and design
   verdicts. Zero recorded means NOT DONE and NOT VERIFIED, never
   inferred. Every check drives the real actions on labelled internal
   test records; failure controls are restored, the simulated tamper
   is restored through its labelled test control, and operational
   state returns to NORMAL only with every service healthy and
   revocation certain. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Product depth", "Expired identity could reactivate with expiry silently extended 30 days; owner pack had 19 steps.", "Expired is terminal like revoked, reactivation never extends expiry, and the owner pack gains the Round 21 step, 20 steps, NOT DONE until every step is marked pass on the real phone."],
  ["Data richness", "Round 20 register stood at 59 shortcomings; backup validation did not recheck capability, principal or delegation binding for live authorizations.", "60 shortcomings, 52 fixed, 2 open (S-34 platform limit, S-50 phone transport NOT VERIFIED), 3 NOT VERIFIED, 3 NOT READY. Restore validation rechecks live authorization binding, approval action and principal, execution status conflict and duplicate checkpoint anchors. Live counts below are read from the real state query at open."],
  ["Speed, measured", "Round 20 bundle measured before registry text: JS 840,102 bytes, CSS 51,112 bytes.", "Round 21 adds one pack panel and no new dependency; bundle and audit timings are measured in the Round 21 audit and recorded in the register. No speed improvement is claimed without that measurement. Live state query timing below is measured on this device only."],
  ["Security paths", "Approval minted while the identity service was down and for high-risk actions in RESTRICTED; automatic return to NORMAL ignored revocation uncertainty; gateway revalidation omitted capability, principal, delegation tenant and depth.", "Approval requires identity, policy and enforcement healthy, revocation certain and no high-risk minting in RESTRICTED, while rejection always records. Uncertainty is degradation on the automatic path exactly as on the manual path. Gateway and approval recheck capability and principal binding."],
  ["Evidence and verification", "Single-record Proof never compared execution record status with evidence execution status, and backup export anchored a tampered chain as a fresh checkpoint.", "Proof rechecks execution presence, ownership and status with RECONCILED the one legitimate later status. Backup export verifies the chain before anchoring and mints no checkpoint over a broken chain; a second competing anchor at the same sequence is refused."],
  ["Recovery", "Restoring the last down service returned NORMAL under revocation uncertainty, a state the manual NORMAL gate refuses.", "NORMAL requires every service healthy and revocation certain on every path. The Round 21 pack proves DEGRADED is held under uncertainty and NORMAL returns only after certainty is restored."],
  ["Tests", "Acceptance fresh 24 PASS 0 FAIL 11 NOT VERIFIED; no pack covered expired reactivation, approval over a dead identity service, or backup-export checkpoint anchoring.", "Round 21 pack added with exact attempted, succeeded, blocked and failed counts; acceptance AT-07 now also asserts expired identity DENY. Full regression counts are recorded in the register from the measured run."],
  ["Registry completeness", "59 shortcomings, 51 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-60 did not exist.", "60 shortcomings, 52 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-60 with measured before and after proof."],
  ["Phone usability", "Reactivate stayed enabled for an expired identity in Control, inviting the laundering path the server allowed.", "Reactivate is disabled for expired and revoked identities; the Round 21 run button is full width for one thumb and rows wrap at phone width. Owner real-phone check remains NOT DONE."],
  ["Design depth", "Owner verdict: design passes, not approved as final, everything needs more improvement.", "This round is security and state paths only by instruction; the new panel uses the existing gate, card, trace and inset language with no new visual system. The verdict is not a final approval and design depth remains open work."],
];

export function Round21PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const [speedText, setSpeedText] = useState("");
  const [speedBusy, setSpeedBusy] = useState(false);
  const ownerQ = useQuery({
    queryKey: ["round21-owner-records"],
    queryFn: async () => {
      const [transport, round6, design, state] = await Promise.all([
        api.getTransportPackState({}),
        api.getRound6State({}),
        api.getDesignVerdictState({}),
        api.getState({}),
      ]);
      return { transport, round6, design, counts: state.state.counts };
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
    const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 0xffffffff).toString(36)}`;
    let tamperedEvidenceId = "";
    const request = (args: {
      actionType: "read_record" | "update_record" | "transfer_value" | "delete_record" | "export_data";
      resourceId: string; amount: number; idempotencyKey: string;
    }) => api.requestAuthorization({
      agentId: "agent-parent", delegationId: "", audience: "internal-api",
      contextVerified: true, authExpirySeconds: 300, approvalExpirySeconds: 180, ...args,
    });
    const freshResource = async (label: string, value: number) => {
      const r = await api.createResource({
        name: `Internal Test Scenario Round21 ${stamp} ${label}`,
        tenantId: "tenant-alpha", kind: "ledger", value,
      });
      if (!r.ok || !r.id) throw new Error(`Labelled resource creation failed: ${r.message}`);
      return r.id;
    };
    const pendingApproval = async (authId: string) => {
      const st = await api.getState({});
      const appr = st.state.approvals.find(
        (a) => a.authorizationId === authId && a.status === "pending");
      if (!appr) throw new Error("Pending approval record not found.");
      return appr.id;
    };
    const operationalState = async () => (await api.getState({})).state.health.operationalState;
    try {
      const before = await api.getState({});
      if (before.state.health.operationalState !== "NORMAL") {
        throw new Error(`Operational state is ${before.state.health.operationalState}, not NORMAL. Restore NORMAL with healthy services and revocation certain first, then rerun. No check was attempted and none is claimed.`);
      }

      /* 1. Expired identity is terminal; expiry is never extended. */
      const agent = await api.createAgent({
        name: `Round21 ${stamp} Expired Identity`, tenantId: "tenant-alpha",
        agentType: "child", capabilities: "read_record,update_record,transfer_value",
        environment: "internal-test", expiryDays: 30,
      });
      push("Labelled test identity created", agent.message, agent.ok && agent.id ? "SUCCEEDED" : "FAIL");
      if (!agent.id) throw new Error("Labelled test identity creation returned no id.");
      const expired = await api.setAgentStatus({ agentId: agent.id, status: "expired" });
      push("Identity expired", expired.message, expired.ok ? "SUCCEEDED" : "FAIL");
      const reactivate = await api.setAgentStatus({ agentId: agent.id, status: "active" });
      push("Expired identity reactivated", reactivate.message, !reactivate.ok ? "BLOCKED" : "FAIL");
      const suspendExpired = await api.setAgentStatus({ agentId: agent.id, status: "suspended" });
      push("Expired identity walked to suspended", suspendExpired.message,
        !suspendExpired.ok ? "BLOCKED" : "FAIL");

      /* 2. Revocation uncertainty holds DEGRADED; no automatic NORMAL. */
      const uncertaintyOn = await api.setFailureControl({ control: "revocationUncertainty", available: false });
      const stateUncertain = await operationalState();
      push("Revocation uncertainty simulated",
        `${uncertaintyOn.message} Operational state: ${stateUncertain}.`,
        uncertaintyOn.ok && stateUncertain === "DEGRADED" ? "SUCCEEDED" : "FAIL");
      const identityDown = await api.setFailureControl({ control: "identity", available: false });
      push("Identity taken down", identityDown.message, identityDown.ok ? "SUCCEEDED" : "FAIL");
      const identityUp = await api.setFailureControl({ control: "identity", available: true });
      const stateAfterRestore = await operationalState();
      push("Automatic NORMAL under revocation uncertainty",
        `${identityUp.message} Operational state after restoring identity: ${stateAfterRestore}. NORMAL requires revocation certain.`,
        stateAfterRestore === "DEGRADED" ? "BLOCKED" : "FAIL");
      const uncertaintyOff = await api.setFailureControl({ control: "revocationUncertainty", available: true });
      const stateCertain = await operationalState();
      push("Revocation certainty restored",
        `${uncertaintyOff.message} Operational state: ${stateCertain}.`,
        uncertaintyOff.ok && stateCertain === "NORMAL" ? "SUCCEEDED" : "FAIL");

      /* 3. Approval cannot mint over a dead identity service. */
      const resApproval = await freshResource("ApprovalGate", 5000);
      const approvalAuth = await request({
        actionType: "transfer_value", resourceId: resApproval, amount: 100,
        idempotencyKey: `round21-${stamp}-approval-gate`,
      });
      push("Transfer held for human approval", `${approvalAuth.decision}: ${approvalAuth.message}`,
        approvalAuth.decision === "REQUIRE_APPROVAL" ? "SUCCEEDED" : "FAIL");
      const approvalId = await pendingApproval(approvalAuth.id);
      const identityDown2 = await api.setFailureControl({ control: "identity", available: false });
      push("Identity taken down before approval", identityDown2.message,
        identityDown2.ok ? "SUCCEEDED" : "FAIL");
      const approveDown = await api.decideApproval({ approvalId, approve: true });
      push("Approval granted over dead identity service", approveDown.message,
        !approveDown.ok ? "BLOCKED" : "FAIL");
      const rejectDown = await api.decideApproval({ approvalId, approve: false });
      push("Rejection still recorded over dead identity service", rejectDown.message,
        rejectDown.ok ? "SUCCEEDED" : "FAIL");
      const identityUp2 = await api.setFailureControl({ control: "identity", available: true });
      push("Identity restored after approval gate", identityUp2.message,
        identityUp2.ok ? "SUCCEEDED" : "FAIL");

      /* 4. High-risk approval cannot mint in RESTRICTED. */
      const resRestricted = await freshResource("RestrictedApproval", 5000);
      const restrictedAuth = await request({
        actionType: "transfer_value", resourceId: resRestricted, amount: 100,
        idempotencyKey: `round21-${stamp}-restricted-approval`,
      });
      push("Second transfer held for human approval",
        `${restrictedAuth.decision}: ${restrictedAuth.message}`,
        restrictedAuth.decision === "REQUIRE_APPROVAL" ? "SUCCEEDED" : "FAIL");
      const restrictedApprovalId = await pendingApproval(restrictedAuth.id);
      const restricted = await api.setOperationalState({ state: "RESTRICTED" });
      push("System moved to RESTRICTED", restricted.message, restricted.ok ? "SUCCEEDED" : "FAIL");
      const approveRestricted = await api.decideApproval({ approvalId: restrictedApprovalId, approve: true });
      push("High-risk approval granted in RESTRICTED", approveRestricted.message,
        !approveRestricted.ok ? "BLOCKED" : "FAIL");
      const rejectRestricted = await api.decideApproval({ approvalId: restrictedApprovalId, approve: false });
      push("Rejection still recorded in RESTRICTED", rejectRestricted.message,
        rejectRestricted.ok ? "SUCCEEDED" : "FAIL");
      const backNormal = await api.setOperationalState({ state: "NORMAL" });
      push("RESTRICTED returned to NORMAL with services healthy", backNormal.message,
        backNormal.ok ? "SUCCEEDED" : "FAIL");

      /* 5. Backup export mints no checkpoint over a tampered chain. */
      const checkpoint = await api.createCheckpoint({});
      push("Checkpoint anchored over intact chain", checkpoint.message,
        checkpoint.ok ? "SUCCEEDED" : "FAIL");
      const resCheckpoint = await freshResource("CheckpointAnchor", 5000);
      const checkpointAuth = await request({
        actionType: "update_record", resourceId: resCheckpoint, amount: 10,
        idempotencyKey: `round21-${stamp}-checkpoint-anchor`,
      });
      push("Update authorized beyond the checkpoint",
        `${checkpointAuth.decision}: ${checkpointAuth.message}`,
        checkpointAuth.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");
      const latest = await api.searchEvidence({ page: 1, pageSize: 1 });
      const latestEvidence = latest.items[0];
      if (!latestEvidence) throw new Error("Latest evidence record not found.");
      tamperedEvidenceId = latestEvidence.id;
      const tamper = await api.simulateTamper({ evidenceId: tamperedEvidenceId });
      push("Evidence tamper simulated", tamper.message, tamper.ok ? "SUCCEEDED" : "FAIL");
      const backupBefore = await api.getBackupState({});
      const exported = await api.exportEncryptedBackup({
        passphrase: `round21-${stamp}-pack-passphrase`,
      });
      const backupAfter = await api.getBackupState({});
      push("Backup export checkpoint over tampered chain",
        `Export chainOk ${exported.chainOk}, checkpointCreated ${exported.checkpointCreated}, checkpoints ${backupBefore.counts.checkpoints} before and ${backupAfter.counts.checkpoints} after. ${exported.message}`,
        !exported.chainOk && !exported.checkpointCreated
          && backupAfter.counts.checkpoints === backupBefore.counts.checkpoints
          ? "BLOCKED" : "FAIL");
      const restoredTamper = await api.restoreTestTamper({ evidenceId: tamperedEvidenceId });
      tamperedEvidenceId = "";
      push("Simulated tamper restored by test control", restoredTamper.message,
        restoredTamper.ok ? "SUCCEEDED" : "FAIL");

      /* 6. Proof rechecks execution binding on the completed record. */
      const executed = await api.executeAuthorization({
        authorizationId: checkpointAuth.id, outcomeMode: "normal",
      });
      push("Authorized update executed through gateway", executed.message,
        executed.ok ? "SUCCEEDED" : "FAIL");
      const execEvidence = await api.searchEvidence({ page: 1, pageSize: 1 });
      const execEvidenceId = execEvidence.items[0]?.id ?? "";
      const proof = await api.verifyEvidence({ evidenceId: execEvidenceId });
      const bindingLine = proof.checks.find((c) => c.startsWith("Execution binding:")) ?? "";
      push("Proof execution binding on completed record",
        `Proof result ${proof.result}. ${bindingLine}`,
        proof.result === "VERIFIED" && bindingLine.includes("matches evidence execution status")
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blocked = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 21 pack: ${attempted} attempted, ${succeeded} succeeded, ${blocked} blocked, ${failed} failed. Expired identity is terminal, approval cannot mint over a dead identity service or for high-risk actions in RESTRICTED, revocation uncertainty holds DEGRADED instead of laundering NORMAL, and backup export mints no checkpoint over a tampered chain. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 21 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
      setSummary(text);
      notify(text, false);
      try {
        if (tamperedEvidenceId) await api.restoreTestTamper({ evidenceId: tamperedEvidenceId });
        for (const control of ["identity", "policy", "enforcement", "approval", "verifier"] as const) {
          await api.setFailureControl({ control, available: true });
        }
        await api.setFailureControl({ control: "revocationUncertainty", available: true });
        const st = await api.getState({});
        const current = st.state.health.operationalState;
        if (current === "QUARANTINED" || current === "RECOVERY") await api.runRecovery({});
        else if (current === "RESTRICTED" || current === "DEGRADED") {
          await api.setOperationalState({ state: "NORMAL" });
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
    <Card id="round21-pack">
      <SectionHead
        refCode="ROUND 21 · S-60 EXPIRED IDENTITY, APPROVAL GATE AND CHECKPOINT ANCHOR"
        title="Expired identity, approval service gate and checkpoint anchor pack"
        lead="Round 21 hunt, worst first, security and state paths only, found an expired identity reactivating with expiry silently extended, approval minting while the identity service was down, automatic return to NORMAL under revocation uncertainty, and backup export anchoring a tampered chain as a fresh checkpoint. This pack drives the real actions and proves each path is now blocked with exact counts. Owner phone transport at the exact limit stays NOT VERIFIED as open shortcoming S-50, Phase 0 slots stay NOT VERIFIED until source text arrives, and release state stays NOT READY."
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
      <Btn primary full busy={busy} label="Run Round 21 checks" onClick={run}>
        {busy ? "Running Round 21 checks…" : "Run Round 21 checks"}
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
        ROUND 21 IMPROVEMENT LEDGER · EVERY AREA, MEASURED BEFORE AND AFTER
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
        Round 22 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict and phone pack results if run on
        the real phone (20 steps, NOT DONE until every step is marked pass), Phase 0 source
        reconciliation when source text arrives, keep pushing every area from the owner verdict
        that design passes but everything needs more improvement, and a fresh shortcomings hunt
        worst first with the full regression re-run at the accumulated state. Delegation depth is
        still asserted at creation rather than chain-linked to a parent delegation; that needs a
        parent-delegation link in the record before depth can be proven by construction.
      </p>
    </Card>
  );
}
