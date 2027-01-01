import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, Field, SectionHead, scrollToId, short } from "./ui";

/* Round 11: load, soak and measured latency pack. Sustained parallel mixed
   load through the real actions only: authorization requests, executions
   (including expected replay blocks), approval decisions, evidence appends
   through those writes, evidence and audit search with paging, selector
   search and checkpoint creation, fired concurrently in labelled internal
   load records. Latency is client-observed per operation in this internal
   prototype environment; no speed claim is made beyond the measurement.
   Integrity is reconciled exactly against table counts before and after,
   the evidence chain, duplicate execution checks, sampled Proof results
   and the checkpoint record. The backup phase exports an encrypted backup
   while the load records exist, proves a wrong passphrase is rejected with
   state unchanged, then clean-restores the snapshot taken seconds earlier
   in this same pack and verifies manifest counts and chain. Anything done
   elsewhere in parallel during the pack would roll back to that snapshot,
   which is why the run needs an explicit confirm tap. */

type OpType =
  | "resource_setup" | "authorization" | "execution" | "approval"
  | "evidence_search" | "audit_search" | "selector_search" | "checkpoint"
  | "backup_export" | "backup_restore";
type Outcome = "succeeded" | "blocked" | "failed";
type Op = { cycle: number; type: OpType; outcome: Outcome; ms: number; detail: string };
type CycleSummary = {
  cycle: number; attempted: number; succeeded: number; blocked: number; failed: number;
  durationMs: number; throughput: number; p50: number; p95: number; p99: number;
  evidenceDelta: number; checkpointsCreated: number;
};

const TYPE_LABEL: Record<OpType, string> = {
  resource_setup: "Resource creation (setup)",
  authorization: "Authorization request",
  execution: "Execution (incl. replay blocks)",
  approval: "Approval decision",
  evidence_search: "Evidence search with paging",
  audit_search: "Audit search with paging",
  selector_search: "Selector search",
  checkpoint: "Checkpoint creation",
  backup_export: "Encrypted backup export",
  backup_restore: "Encrypted backup restore",
};
const TYPE_ORDER: OpType[] = [
  "resource_setup", "authorization", "execution", "approval",
  "evidence_search", "audit_search", "selector_search", "checkpoint",
  "backup_export", "backup_restore",
];

function percentile(sortedMs: number[], p: number): number {
  if (!sortedMs.length) return 0;
  const rank = Math.max(1, Math.ceil((p / 100) * sortedMs.length));
  return sortedMs[Math.min(rank, sortedMs.length) - 1] ?? 0;
}
function stats(ops: Op[]) {
  const ms = ops.map((o) => o.ms).sort((a, b) => a - b);
  return {
    attempted: ops.length,
    succeeded: ops.filter((o) => o.outcome === "succeeded").length,
    blocked: ops.filter((o) => o.outcome === "blocked").length,
    failed: ops.filter((o) => o.outcome === "failed").length,
    p50: percentile(ms, 50), p95: percentile(ms, 95), p99: percentile(ms, 99),
    max: ms[ms.length - 1] ?? 0,
  };
}
const fmtMs = (ms: number) => `${ms.toFixed(1)} ms`;
/* Round 16 regression fix (S-51): a virtualized browser clock can
   report 0 ms for a whole cycle, which made throughput Infinity and
   the soak change NaN in the verdict. Non-finite or zero-clock timing
   is now disclosed as not measurable in this browser, never shown as
   a number and never claimed stable. */
const fmtThroughput = (t: number) =>
  Number.isFinite(t) && t > 0 ? `${t.toFixed(2)} ops/s` : "not measurable in this browser clock";

export function LoadSoakPackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [cyclesWanted, setCyclesWanted] = useState(3);
  const [armed, setArmed] = useState(false);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState("");
  const [preflight, setPreflight] = useState("");
  const [ops, setOps] = useState<Op[]>([]);
  const [cycles, setCycles] = useState<CycleSummary[]>([]);
  const [integrity, setIntegrity] = useState<string[]>([]);
  const [backupLines, setBackupLines] = useState<string[]>([]);
  const [verdict, setVerdict] = useState("");
  const [verdictOk, setVerdictOk] = useState(false);

  const run = async () => {
    setRunning(true);
    setArmed(false);
    setPreflight("");
    setOps([]);
    setCycles([]);
    setIntegrity([]);
    setBackupLines([]);
    setVerdict("");
    const allOps: Op[] = [];
    const cycleSummaries: CycleSummary[] = [];
    const integrityLines: string[] = [];
    const backupPhaseLines: string[] = [];
    const loadAuthIds: string[] = [];
    const stamp = String(Date.now()).slice(-6);
    let integrityOk = true;
    let backupOk = true;

    const record = (cycle: number, type: OpType, outcome: Outcome, ms: number, detail: string) => {
      allOps.push({ cycle, type, outcome, ms, detail });
      setOps([...allOps]);
    };
    /* One measured operation. The classifier decides succeeded, blocked
       with reason, or failed from the real reply; an exception is a
       failure, never silently skipped. */
    const measure = async <T,>(
      cycle: number, type: OpType,
      fn: () => Promise<T>,
      classify: (r: T) => { outcome: Outcome; detail: string },
    ): Promise<T | null> => {
      const t0 = Date.now();
      try {
        const r = await fn();
        const c = classify(r);
        record(cycle, type, c.outcome, Date.now() - t0, c.detail);
        return r;
      } catch (e) {
        record(cycle, type, "failed", Date.now() - t0,
          e instanceof Error ? e.message : String(e));
        return null;
      }
    };
    const request = (resourceId: string, actionType: "update_record" | "transfer_value", amount: number, key: string) =>
      api.requestAuthorization({
        agentId: "agent-parent", delegationId: "", actionType, resourceId, amount,
        audience: "internal-api", contextVerified: true, idempotencyKey: key,
        claimedPrincipalId: "", contextClaim: "", authExpirySeconds: 300, approvalExpirySeconds: 180,
      });

    try {
      /* Preflight: no operation is attempted unless the pipeline is in a
         state where the load lanes mean what they claim. */
      setPhase("Preflight: operational state, services, chain and active policy…");
      const st = (await api.getState({})).state;
      const problems: string[] = [];
      if (st.system.operationalState !== "NORMAL") problems.push(`operational state is ${st.system.operationalState}, not NORMAL`);
      if (!st.health.identity) problems.push("identity service is down");
      if (!st.health.policy) problems.push("policy service is down");
      if (!st.health.enforcement) problems.push("enforcement is down");
      if (!st.health.approval) problems.push("approval service is down");
      if (!st.health.verifier) problems.push("verifier is down");
      if (!st.chain.ok) problems.push(`evidence chain is broken: ${st.chain.reason}`);
      const activePolicy = (await api.searchPolicies({
        query: "", tenantId: "tenant-alpha", status: "active", page: 1, pageSize: 8,
      })).items[0];
      if (!activePolicy) problems.push("no active tenant-alpha policy");
      else {
        if (activePolicy.rules.approvalAmountThreshold >= 600)
          problems.push(`active policy approval threshold is ${activePolicy.rules.approvalAmountThreshold}, so transfer 600 would not require approval`);
        if (activePolicy.rules.maxAmount < 600)
          problems.push(`active policy max amount is ${activePolicy.rules.maxAmount}, below the transfer lane amount 600`);
        if (!activePolicy.rules.allowedActions.includes("update_record") || !activePolicy.rules.allowedActions.includes("transfer_value"))
          problems.push("active policy does not allow update_record and transfer_value");
        if (activePolicy.rules.approvalActions.includes("update_record"))
          problems.push("active policy requires approval for update_record, so the update lanes would not be ALLOW");
      }
      if (problems.length) {
        setPreflight(`Preflight failed, no load operation was attempted: ${problems.join("; ")}. Restore NORMAL with healthy services, an intact chain and the baseline policy shape, then run the pack. No operation is silently skipped.`);
        notify("Load pack preflight failed. No operation was attempted.", false);
        return;
      }

      const before = await api.getBackupState({});
      const runStarted = Date.now();
      let expectedEvidence = 0;
      let expectedAudit = 0;
      let checkpointsCreatedTotal = 0;

      for (let cycle = 1; cycle <= cyclesWanted; cycle++) {
        const cycleStart = Date.now();
        const opsBeforeCycle = allOps.length;
        const evidenceBeforeCycle = (await api.getBackupState({})).counts.evidence;
        let checkpointsCreated = 0;
        setPhase(`Cycle ${cycle} of ${cyclesWanted}: setup lanes…`);
        scrollToId("load-summary");

        const laneResources = await Promise.all([0, 1, 2, 3, 4, 5].map((i) =>
          measure(cycle, "resource_setup",
            () => api.createResource({
              name: `Internal Test Scenario Load ${stamp} C${cycle} Lane ${i + 1}`,
              tenantId: "tenant-alpha", kind: "ledger", value: 10000,
            }),
            (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }))));
        const resourceIds = laneResources.map((r) => r?.id ?? "");
        if (resourceIds.some((id) => !id)) throw new Error(`Cycle ${cycle} setup failed: a load lane resource was not created. See failed operations.`);

        /* Wave A: authorization requests and reads concurrently. */
        setPhase(`Cycle ${cycle} of ${cyclesWanted}: wave A, parallel authorizations, searches and checkpoint…`);
        const waveAAuth = [
          ...[0, 1, 2, 3].map((i) => measure(cycle, "authorization",
            () => request(resourceIds[i] ?? "", "update_record", 10, `load-${stamp}-c${cycle}-u${i}`),
            (r) => ({
              outcome: r.decision === "ALLOW" ? "succeeded" : "failed",
              detail: `${r.decision} ${r.id}`,
            }))),
          ...[4, 5].map((i) => measure(cycle, "authorization",
            () => request(resourceIds[i] ?? "", "transfer_value", 600, `load-${stamp}-c${cycle}-t${i}`),
            (r) => ({
              outcome: r.decision === "REQUIRE_APPROVAL" ? "succeeded" : "failed",
              detail: `${r.decision} ${r.id}`,
            }))),
        ];
        const waveAReads = [
          ...[1, 2, 3].map((page) => measure(cycle, "evidence_search",
            () => api.searchEvidence({ query: "ALLOW", agentId: "", decision: "", executionStatus: "", tenantId: "", page, pageSize: 10 }),
            (r) => ({ outcome: "succeeded", detail: `page ${r.page} of ${r.totalPages}, total ${r.total}` }))),
          ...[1, 2].map((page) => measure(cycle, "audit_search",
            () => api.searchAudit({ query: "", actor: "", event: "", tenantId: "", page, pageSize: 15 }),
            (r) => ({ outcome: "succeeded", detail: `page ${r.page} of ${r.totalPages}, total ${r.total}` }))),
          measure(cycle, "selector_search",
            () => api.searchSelectorOptions({ kind: "resource", query: "Load", tenantId: "tenant-alpha", includeArchived: false, page: 1, pageSize: 8 }),
            (r) => ({ outcome: "succeeded", detail: `resource selector total ${r.total}` })),
          measure(cycle, "checkpoint",
            () => api.createCheckpoint({}),
            (r) => {
              if (r.ok && r.message.includes("created at")) checkpointsCreated += 1;
              return { outcome: r.ok ? "succeeded" : "failed", detail: r.message };
            }),
        ];
        const [waveA] = await Promise.all([Promise.all(waveAAuth), Promise.all(waveAReads)]);
        const updateAuths = waveA.slice(0, 4).map((r) => r?.id ?? "");
        const transferAuths = waveA.slice(4, 6).map((r) => r?.id ?? "");
        loadAuthIds.push(...updateAuths, ...transferAuths);
        if ([...updateAuths, ...transferAuths].some((id) => !id))
          throw new Error(`Cycle ${cycle} wave A failed: an authorization lane returned no record. See failed operations.`);

        const stateNow = (await api.getState({})).state;
        const approvalIds = transferAuths.map((authId) =>
          stateNow.approvals.find((a) => a.authorizationId === authId && a.status === "pending")?.id ?? "");
        if (approvalIds.some((id) => !id))
          throw new Error(`Cycle ${cycle}: a pending approval for a transfer lane was not found. That itself is a defect.`);

        /* Wave B: executions and approval decisions concurrently with reads. */
        setPhase(`Cycle ${cycle} of ${cyclesWanted}: wave B, parallel executions, approvals, searches and checkpoint…`);
        await Promise.all([
          ...updateAuths.map((authId) => measure(cycle, "execution",
            () => api.executeAuthorization({ authorizationId: authId, outcomeMode: "normal" }),
            (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }))),
          ...approvalIds.map((approvalId) => measure(cycle, "approval",
            () => api.decideApproval({ approvalId, approve: true }),
            (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }))),
          ...[1, 2, 3].map((page) => measure(cycle, "evidence_search",
            () => api.searchEvidence({ query: "", agentId: "agent-parent", decision: "", executionStatus: "", tenantId: "", page, pageSize: 10 }),
            (r) => ({ outcome: "succeeded", detail: `page ${r.page} of ${r.totalPages}, total ${r.total}` }))),
          measure(cycle, "audit_search",
            () => api.searchAudit({ query: "authorization", actor: "", event: "", tenantId: "", page: 1, pageSize: 15 }),
            (r) => ({ outcome: "succeeded", detail: `page ${r.page} of ${r.totalPages}, total ${r.total}` })),
          measure(cycle, "selector_search",
            () => api.searchSelectorOptions({ kind: "agent", query: "Internal", tenantId: "", includeArchived: false, page: 1, pageSize: 8 }),
            (r) => ({ outcome: "succeeded", detail: `agent selector total ${r.total}` })),
          measure(cycle, "checkpoint",
            () => api.createCheckpoint({}),
            (r) => {
              if (r.ok && r.message.includes("created at")) checkpointsCreated += 1;
              return { outcome: r.ok ? "succeeded" : "failed", detail: r.message };
            }),
        ]);

        /* Wave C: approved executions, expected replay blocks, reads. */
        setPhase(`Cycle ${cycle} of ${cyclesWanted}: wave C, approved executions, replay blocks, searches and checkpoint…`);
        await Promise.all([
          ...transferAuths.map((authId) => measure(cycle, "execution",
            () => api.executeAuthorization({ authorizationId: authId, outcomeMode: "normal" }),
            (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }))),
          ...updateAuths.slice(0, 2).map((authId) => measure(cycle, "execution",
            () => api.executeAuthorization({ authorizationId: authId, outcomeMode: "normal" }),
            (r) => ({
              outcome: !r.ok && r.message.includes("Replay rejected") ? "blocked" : "failed",
              detail: r.message,
            }))),
          ...[1, 2].map((page) => measure(cycle, "evidence_search",
            () => api.searchEvidence({ query: "", agentId: "", decision: "", executionStatus: "COMPLETED", tenantId: "", page, pageSize: 10 }),
            (r) => ({ outcome: "succeeded", detail: `page ${r.page} of ${r.totalPages}, total ${r.total}` }))),
          measure(cycle, "audit_search",
            () => api.searchAudit({ query: "", actor: "", event: "execution_completed", tenantId: "", page: 1, pageSize: 15 }),
            (r) => ({ outcome: "succeeded", detail: `page ${r.page} of ${r.totalPages}, total ${r.total}` })),
          measure(cycle, "selector_search",
            () => api.searchSelectorOptions({ kind: "policy", query: "", tenantId: "tenant-alpha", includeArchived: false, page: 1, pageSize: 8 }),
            (r) => ({ outcome: "succeeded", detail: `policy selector total ${r.total}` })),
          measure(cycle, "checkpoint",
            () => api.createCheckpoint({}),
            (r) => {
              if (r.ok && r.message.includes("created at")) checkpointsCreated += 1;
              return { outcome: r.ok ? "succeeded" : "failed", detail: r.message };
            }),
        ]);

        const evidenceAfterCycle = (await api.getBackupState({})).counts.evidence;
        const cycleOps = allOps.slice(opsBeforeCycle);
        const s = stats(cycleOps);
        const durationMs = Date.now() - cycleStart;
        const summary: CycleSummary = {
          cycle, attempted: s.attempted, succeeded: s.succeeded, blocked: s.blocked, failed: s.failed,
          durationMs, throughput: s.attempted / (durationMs / 1000),
          p50: s.p50, p95: s.p95, p99: s.p99,
          evidenceDelta: evidenceAfterCycle - evidenceBeforeCycle,
          checkpointsCreated,
        };
        cycleSummaries.push(summary);
        setCycles([...cycleSummaries]);
        /* Exact expected writes per cycle: 6 authorizations, 2 approvals,
           8 executions (6 completed, 2 replay blocked), 16 evidence
           records, audit 6 setup + 6 authorization + 2 approval + 8
           execution + one per checkpoint actually created. */
        expectedEvidence += 16;
        expectedAudit += 22 + checkpointsCreated;
        checkpointsCreatedTotal += checkpointsCreated;
        if (summary.evidenceDelta !== 16) {
          integrityOk = false;
          integrityLines.push(`FAIL cycle ${cycle}: evidence grew by ${summary.evidenceDelta}, expected exactly 16. A record was lost or duplicated under load.`);
        }
        qc.invalidateQueries();
      }

      const loadDurationMs = Date.now() - runStarted;

      /* Integrity under load, reconciled exactly. */
      setPhase("Integrity: chain, exact count reconciliation, duplicate execution and Proof sampling…");
      const after = await api.getBackupState({});
      const delta = (key: keyof typeof before.counts) => (after.counts[key] ?? 0) - (before.counts[key] ?? 0);
      const expectDelta = (label: string, key: keyof typeof before.counts, expected: number) => {
        const actual = delta(key);
        if (actual === expected) integrityLines.push(`${label}: +${actual}, exactly as expected.`);
        else { integrityOk = false; integrityLines.push(`FAIL ${label}: +${actual}, expected +${expected}. Counts do not reconcile.`); }
      };
      expectDelta("Evidence records", "evidence", expectedEvidence);
      expectDelta("Authorizations", "authorizations", 6 * cyclesWanted);
      expectDelta("Approvals", "approvals", 2 * cyclesWanted);
      expectDelta("Executions", "executions", 8 * cyclesWanted);
      expectDelta("Load resources", "resources", 6 * cyclesWanted);
      expectDelta("Resource version records", "resourceVersions", 12 * cyclesWanted);
      expectDelta("Audit records", "auditEvents", expectedAudit);
      expectDelta("Checkpoints", "checkpoints", checkpointsCreatedTotal);
      expectDelta("Agents (unchanged)", "agents", 0);
      expectDelta("Delegations (unchanged)", "delegations", 0);
      expectDelta("Policies (unchanged)", "policies", 0);
      if (after.chainOk) integrityLines.push(`Evidence chain intact after load over ${after.counts.evidence} records, head ${short(after.chainHead, 18)}.`);
      else { integrityOk = false; integrityLines.push(`FAIL evidence chain after load: ${after.chainReason}`); }

      const exported = await api.exportEvidenceBundle({});
      const bundle = JSON.parse(exported.bundleText) as {
        evidence: Array<{ seq: number; id: string; authorizationId: string; executionStatus: string }>;
        executions: Array<{ id: string; authorizationId: string; status: string }>;
        checkpoint: { id: string; evidenceSeq: number } | null;
      };
      const seqs = bundle.evidence.map((e) => e.seq);
      const contiguous = seqs.every((seq, i) => seq === i + 1);
      if (contiguous && new Set(seqs).size === seqs.length)
        integrityLines.push(`Evidence sequences contiguous from genesis to ${seqs.length}, no fork, no gap, no lost record.`);
      else { integrityOk = false; integrityLines.push("FAIL evidence sequences forked or gapped under load."); }
      let duplicateFree = true;
      for (const authId of loadAuthIds) {
        const completed = bundle.executions.filter((e) => e.authorizationId === authId && e.status === "COMPLETED");
        if (completed.length !== 1) duplicateFree = false;
      }
      const replayBlocked = bundle.executions.filter((e) =>
        loadAuthIds.includes(e.authorizationId) && e.status === "REPLAY_REJECTED").length;
      if (duplicateFree && replayBlocked === 2 * cyclesWanted)
        integrityLines.push(`No duplicate execution: each of ${loadAuthIds.length} load authorizations completed exactly once; ${replayBlocked} replay attempts blocked and recorded.`);
      else {
        integrityOk = false;
        integrityLines.push(`FAIL duplicate execution check: exactly-once ${duplicateFree ? "held" : "BROKEN"}, replay blocked ${replayBlocked}, expected ${2 * cyclesWanted}.`);
      }
      const loadEvidence = bundle.evidence.filter((e) => loadAuthIds.includes(e.authorizationId));
      const sampleIdx = [0, Math.floor(loadEvidence.length / 2), loadEvidence.length - 1];
      const sampled = [...new Set(sampleIdx)].map((i) => loadEvidence[i]).filter(Boolean);
      for (const ev of sampled) {
        if (!ev) continue;
        const proof = await api.verifyEvidence({ evidenceId: ev.id });
        if (proof.result === "VERIFIED")
          integrityLines.push(`Sampled Proof on load evidence seq ${ev.seq} (${ev.id}): VERIFIED.`);
        else { integrityOk = false; integrityLines.push(`FAIL sampled Proof on load evidence seq ${ev.seq}: ${proof.result}, expected VERIFIED.`); }
      }
      const checkpointRecord = bundle.checkpoint
        ? bundle.evidence.find((e) => e.seq === bundle.checkpoint?.evidenceSeq)
        : undefined;
      if (bundle.checkpoint && checkpointRecord) {
        const proof = await api.verifyEvidence({ evidenceId: checkpointRecord.id });
        if (proof.result === "VERIFIED")
          integrityLines.push(`Checkpoint ${bundle.checkpoint.id} anchors seq ${bundle.checkpoint.evidenceSeq}; Proof on the checkpoint record: VERIFIED.`);
        else { integrityOk = false; integrityLines.push(`FAIL Proof on checkpoint record seq ${checkpointRecord.seq}: ${proof.result}.`); }
      } else { integrityOk = false; integrityLines.push("FAIL no checkpoint record found after load."); }
      const bundleVerdict = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      if (bundleVerdict.result === "VERIFIED" || bundleVerdict.result === "EXPIRED" || bundleVerdict.result === "VERIFIED_WITH_REDACTION")
        integrityLines.push(`Independent bundle verifier after load: ${bundleVerdict.result} over ${bundleVerdict.evidenceRecords} records. EXPIRED is honest when an earlier expired authorization is in the bundle, and VERIFIED_WITH_REDACTION when a privacy tombstone is present; INVALID or INCOMPLETE would mean load tore the chain.`);
      else { integrityOk = false; integrityLines.push(`FAIL independent bundle verifier after load: ${bundleVerdict.result}.`); }
      setIntegrity([...integrityLines]);

      /* Backup and restore while the load records exist. The passphrase
         is generated in memory for this drill only, never shown, stored
         or sent anywhere except the backup actions themselves. */
      setPhase("Backup phase: encrypted export with load records present, wrong passphrase, clean restore…");
      const passphraseBytes = new Uint8Array(24);
      crypto.getRandomValues(passphraseBytes);
      const passphrase = `load-drill-${[...passphraseBytes].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
      const backupCycle = cyclesWanted + 1;
      const exportedBackup = await measure(backupCycle, "backup_export",
        () => api.exportEncryptedBackup({ passphrase }),
        (r) => ({ outcome: r.ok && r.chainOk ? "succeeded" : "failed", detail: r.message }));
      if (!exportedBackup || !exportedBackup.ok) throw new Error("Encrypted backup export during load records failed. See failed operations.");
      backupPhaseLines.push(`Encrypted backup ${exportedBackup.backupId} exported with load records present: ${exportedBackup.bytes.toLocaleString()} bytes, ${exportedBackup.counts.evidence} evidence, ${exportedBackup.counts.authorizations} authorizations, ${exportedBackup.counts.executions} executions, checkpoint ${exportedBackup.checkpointRef} at seq ${exportedBackup.checkpointSeq}, chain head ${short(exportedBackup.chainHead, 18)}, labelled NOT READY.`);
      const fingerprint = async () => {
        const s = await api.getBackupState({});
        return `${s.counts.evidence}|${s.counts.auditEvents}|${s.counts.authorizations}|${s.chainHead}`;
      };
      const fpBefore = await fingerprint();
      const wrong = await measure(backupCycle, "backup_restore",
        () => api.restoreEncryptedBackup({ backupText: exportedBackup.backupText, passphrase: `${passphrase}-wrong`, confirm: true }),
        (r) => ({
          outcome: !r.ok ? "blocked" : "failed",
          detail: !r.ok ? `Wrong passphrase rejected: ${r.code}` : "FAIL wrong passphrase restore succeeded",
        }));
      const fpAfterWrong = await fingerprint();
      if (wrong && !wrong.ok && fpAfterWrong === fpBefore)
        backupPhaseLines.push(`Wrong passphrase rejected with ${wrong.code} before any state change; counts and chain head unchanged.`);
      else { backupOk = false; backupPhaseLines.push("FAIL wrong passphrase was not cleanly rejected with state unchanged."); }
      const restored = await measure(backupCycle, "backup_restore",
        () => api.restoreEncryptedBackup({ backupText: exportedBackup.backupText, passphrase, confirm: true }),
        (r) => ({ outcome: r.ok && r.proofResult === "VERIFIED" ? "succeeded" : "failed", detail: r.message }));
      if (restored?.ok) {
        for (const check of restored.checks) backupPhaseLines.push(`Restore verification: ${check}`);
        const finalState = await api.getBackupState({});
        const manifest = exportedBackup.counts;
        const countsExact =
          finalState.counts.evidence === manifest.evidence + 1
          && finalState.counts.auditEvents === manifest.auditEvents + 1
          && finalState.counts.authorizations === manifest.authorizations
          && finalState.counts.executions === manifest.executions
          && finalState.counts.resources === manifest.resources
          && finalState.counts.checkpoints === manifest.checkpoints;
        if (countsExact && finalState.chainOk && finalState.operationalState === "NORMAL")
          backupPhaseLines.push(`Post-restore counts reconcile exactly: manifest counts plus exactly one restore evidence and one restore audit record; chain intact; operational state NORMAL; checkpoint ${finalState.checkpointRef}.`);
        else {
          backupOk = false;
          backupPhaseLines.push(`FAIL post-restore reconciliation: evidence ${finalState.counts.evidence} vs manifest ${manifest.evidence}, audit ${finalState.counts.auditEvents} vs ${manifest.auditEvents}, chain ok ${finalState.chainOk}, state ${finalState.operationalState}.`);
        }
      } else {
        backupOk = false;
        backupPhaseLines.push("FAIL clean restore of the load backup did not verify. Exact validation checks follow; nothing was partially restored.");
        for (const check of restored?.checks ?? []) backupPhaseLines.push(`Restore validation: ${check}`);
      }
      setBackupLines([...backupPhaseLines]);

      const total = stats(allOps);
      const first = cycleSummaries[0];
      const last = cycleSummaries[cycleSummaries.length - 1];
      let soakLine = "Single cycle run: no soak comparison. Run 3 or 5 cycles for the soak check.";
      if (first && last && cycleSummaries.length > 1) {
        const clockMeasurable = first.durationMs > 0 && last.durationMs > 0
          && Number.isFinite(first.throughput) && Number.isFinite(last.throughput)
          && first.throughput > 0 && last.throughput > 0;
        if (!clockMeasurable) {
          soakLine = `Soak comparison NOT VERIFIED in this browser: its clock reported ${first.durationMs} ms for cycle 1 and ${last.durationMs} ms for cycle ${last.cycle}, so latency percentiles and throughput cannot be measured here and no stability claim is made. Operation counts and integrity below are still exact. On the owner phone clock the same pack measures real client-observed latency.`;
        } else {
          const p95Change = first.p95 > 0 ? ((last.p95 - first.p95) / first.p95) * 100 : 0;
          const tputChange = ((last.throughput - first.throughput) / first.throughput) * 100;
          const degrading = p95Change > 50 || tputChange < -33;
          soakLine = `Soak over ${cycleSummaries.length} cycles: p95 ${fmtMs(first.p95)} in cycle 1 to ${fmtMs(last.p95)} in cycle ${last.cycle} (${p95Change >= 0 ? "+" : ""}${p95Change.toFixed(1)} percent), throughput ${first.throughput.toFixed(2)} to ${last.throughput.toFixed(2)} operations per second (${tputChange >= 0 ? "+" : ""}${tputChange.toFixed(1)} percent). ${degrading ? "DEGRADING by the stated thresholds (p95 up over 50 percent or throughput down over 33 percent), reported with numbers, not hidden." : "Stable within the stated thresholds (p95 up at most 50 percent and throughput down at most 33 percent)."}`;
        }
      }
      const ok = total.failed === 0 && integrityOk && backupOk;
      setVerdictOk(ok);
      setVerdict(
        `${ok ? "Load and soak pack complete" : "Load and soak pack finished with FAILURES shown above"}: `
        + `${total.attempted} operations attempted, ${total.succeeded} succeeded, ${total.blocked} blocked with reason, ${total.failed} failed, `
        + (loadDurationMs > 0
          ? `load wall time ${(loadDurationMs / 1000).toFixed(2)} seconds for ${cyclesWanted} cycle${cyclesWanted === 1 ? "" : "s"} before the backup phase. `
          : `load wall time not measurable in this browser clock (reported 0 ms) for ${cyclesWanted} cycle${cyclesWanted === 1 ? "" : "s"} before the backup phase. `)
        + `${soakLine} Integrity ${integrityOk ? "reconciled exactly" : "FAILED"}, backup and restore ${backupOk ? "verified" : "FAILED"}. `
        + "Latency is client-observed in this public prototype demo environment only; no production speed claim is made. Release state remains NOT READY.");
      setPhase("");
      scrollToId("load-summary");
      notify(ok ? "Load and soak pack complete. See measured counts." : "Load pack finished with failures. See exact counts.", ok);
      qc.invalidateQueries();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setVerdictOk(false);
      setVerdict(`FAIL: load pack stopped: ${message} Operations attempted before the stop are shown with exact counts; nothing was silently skipped. Release state remains NOT READY.`);
      setPhase("");
      notify("Load pack stopped with a failure. See exact counts.", false);
      qc.invalidateQueries();
    } finally {
      setRunning(false);
    }
  };

  const total = stats(ops);
  const blockedDetails = ops.filter((o) => o.outcome === "blocked");
  const failedDetails = ops.filter((o) => o.outcome === "failed");

  return (
    <Card id="load-soak-pack">
      <SectionHead refCode="ROUND 11 · LOAD, SOAK AND MEASURED LATENCY PACK" title="Load, soak and measured latency pack"
        lead="Sustained parallel mixed load through the real actions: authorization requests, executions including expected replay blocks, approval decisions, evidence appends through those writes, evidence and audit search with paging, selector search and checkpoint creation, in labelled internal load records. Each cycle fires 40 operations in three concurrent waves. Exact attempted, succeeded, blocked with reason and failed counts, duration, throughput and client-observed latency percentiles per operation type are measured, never claimed beyond this public prototype demo environment. Integrity reconciles exactly against table counts, the chain, duplicate execution checks and sampled Proof results, then an encrypted backup is exported with the load records present, a wrong passphrase is rejected, and the snapshot taken seconds earlier in this pack is clean-restored and verified. Anything done elsewhere in parallel during the run would roll back to that snapshot. Release state remains NOT READY." />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <Field label="Soak cycles">
          <select aria-label="Soak cycles" value={cyclesWanted} disabled={running}
            onChange={(e) => { setCyclesWanted(Number(e.target.value)); setArmed(false); }}>
            <option value={1}>1 cycle, 40 operations</option>
            <option value={3}>3 cycles, 120 operations, soak check</option>
            <option value={5}>5 cycles, 200 operations, longer soak</option>
          </select>
        </Field>
        <div className="flex items-end pb-4">
          {armed ? (
            <Btn primary full busy={running} label="Confirm run load and soak pack"
              onClick={run}>
              {running ? "Running load pack…" : `Confirm: run ${cyclesWanted} cycle${cyclesWanted === 1 ? "" : "s"} and restore the in-pack snapshot`}
            </Btn>
          ) : (
            <Btn primary full busy={running} label="Run load and soak pack"
              onClick={() => setArmed(true)}>
              {`Run load and soak pack (${cyclesWanted} cycle${cyclesWanted === 1 ? "" : "s"})`}
            </Btn>
          )}
        </div>
      </div>
      {armed && !running && (
        <p className="text-base font-bold leading-relaxed mb-4" role="alert" style={{ color: "var(--amber)" }}>
          Confirm first: the backup phase clean-restores the encrypted snapshot taken seconds earlier in this
          same pack. Load records stay, because they are inside the snapshot. Anything done elsewhere in
          parallel during the run would roll back. Tap Confirm to run, or change cycles to cancel.
        </p>
      )}
      <div className="cg-inset px-4 py-3 mb-4" id="load-summary" role="status">
        <p className="mono text-sm font-bold">
          {total.attempted} attempted · {total.succeeded} succeeded · {total.blocked} blocked · {total.failed} failed
          {ops.length > 0 ? ` · overall p50 ${fmtMs(total.p50)} · p95 ${fmtMs(total.p95)} · p99 ${fmtMs(total.p99)} · max ${fmtMs(total.max)}` : ""}
        </p>
        {phase && <p className="text-sm font-semibold mt-1.5" style={{ color: "var(--accent)" }}>{phase}</p>}
      </div>
      {preflight && (
        <p className="text-base font-bold leading-relaxed mb-4" role="alert" style={{ color: "var(--red)" }}>{preflight}</p>
      )}
      {verdict && (
        <p className="text-base font-bold leading-relaxed mb-4" role="status"
          style={{ color: verdictOk ? "var(--green)" : "var(--red)" }}>{verdict}</p>
      )}

      {cycles.length > 0 && (
        <div className="mb-4">
          <h3 className="font-extrabold text-lg mb-2">Soak cycles, measured</h3>
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            {cycles.map((c, i) => (
              <div key={c.cycle} className="px-4 py-3"
                style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="mono font-extrabold" style={{ color: "var(--accent)" }}>CYCLE {c.cycle}</span>
                  <Badge value={c.failed ? "FAIL" : "PASS"} />
                  <span className="mono text-xs font-bold" style={{ color: "var(--faint)" }}>
                    {c.attempted} attempted · {c.succeeded} succeeded · {c.blocked} blocked · {c.failed} failed
                  </span>
                </p>
                <p className="mono text-xs font-bold leading-relaxed mt-1.5 break-words" style={{ color: "var(--dim)" }}>
                  duration {(c.durationMs / 1000).toFixed(2)} s · throughput {fmtThroughput(c.throughput)} ·
                  p50 {fmtMs(c.p50)} · p95 {fmtMs(c.p95)} · p99 {fmtMs(c.p99)} ·
                  evidence +{c.evidenceDelta} · checkpoints created {c.checkpointsCreated}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {ops.length > 0 && (
        <div className="mb-4">
          <h3 className="font-extrabold text-lg mb-2">Latency by operation type, client-observed</h3>
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            {TYPE_ORDER.filter((t) => ops.some((o) => o.type === t)).map((t, i) => {
              const s = stats(ops.filter((o) => o.type === t));
              return (
                <div key={t} className="px-4 py-3"
                  style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-bold flex-1 min-w-44">{TYPE_LABEL[t]}</span>
                    <span className="mono text-xs font-bold" style={{ color: s.failed ? "var(--red)" : "var(--dim)" }}>
                      {s.attempted} attempted · {s.succeeded} succeeded · {s.blocked} blocked · {s.failed} failed
                    </span>
                  </p>
                  <p className="mono text-xs font-bold mt-1" style={{ color: "var(--accent)" }}>
                    p50 {fmtMs(s.p50)} · p95 {fmtMs(s.p95)} · p99 {fmtMs(s.p99)} · max {fmtMs(s.max)}
                  </p>
                </div>
              );
            })}
          </div>
          <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
            Percentiles are nearest-rank over every measured operation of that type in this run, including
            blocked and failed operations. Environment: public prototype demo, client-observed round trip.
            No production latency or throughput claim follows from these numbers.
          </p>
        </div>
      )}

      {blockedDetails.length > 0 && (
        <div className="mb-4">
          <h3 className="font-extrabold text-lg mb-2">Blocked with reason ({blockedDetails.length})</h3>
          <ul className="space-y-2">
            {blockedDetails.map((o, i) => (
              <li key={`${i}-${o.detail.slice(0, 24)}`} className="text-sm leading-relaxed break-words" style={{ color: "var(--dim)" }}>
                <span className="mono font-bold" style={{ color: "var(--amber)" }}>BLOCKED</span>{" "}
                cycle {o.cycle} {TYPE_LABEL[o.type]}: {o.detail}
              </li>
            ))}
          </ul>
        </div>
      )}
      {failedDetails.length > 0 && (
        <div className="mb-4">
          <h3 className="font-extrabold text-lg mb-2" style={{ color: "var(--red)" }}>Failed ({failedDetails.length})</h3>
          <ul className="space-y-2">
            {failedDetails.map((o, i) => (
              <li key={`${i}-${o.detail.slice(0, 24)}`} className="text-sm leading-relaxed break-words" style={{ color: "var(--red)" }}>
                <span className="mono font-bold">FAIL</span>{" "}
                cycle {o.cycle} {TYPE_LABEL[o.type]}: {o.detail}
              </li>
            ))}
          </ul>
        </div>
      )}

      {integrity.length > 0 && (
        <div className="mb-4" id="load-integrity">
          <h3 className="font-extrabold text-lg mb-2">Integrity under load</h3>
          <ul className="space-y-2">
            {integrity.map((line, i) => (
              <li key={`${i}-${line.slice(0, 24)}`} className="text-sm leading-relaxed break-words"
                style={{ color: line.startsWith("FAIL") ? "var(--red)" : "var(--dim)" }}>{line}</li>
            ))}
          </ul>
        </div>
      )}
      {backupLines.length > 0 && (
        <div className="mb-2" id="load-backup">
          <h3 className="font-extrabold text-lg mb-2">Backup and restore with load records present</h3>
          <ul className="space-y-2">
            {backupLines.map((line, i) => (
              <li key={`${i}-${line.slice(0, 24)}`} className="text-sm leading-relaxed break-words"
                style={{ color: line.startsWith("FAIL") ? "var(--red)" : "var(--dim)" }}>{line}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
