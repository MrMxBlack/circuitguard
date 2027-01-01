import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead, scrollToId, short } from "./ui";

/* Round 10: concurrency, race and revocation propagation pack. Every case
   fires real parallel action calls against real persisted state. The
   invariants hold by construction, not by request timing: single-winner
   transitions are atomic compare-and-swap claims on the server (execution
   active to consumed, approval pending to one decision, policy activation
   superseding the incumbent, revocation never overwriting consumed), and
   uniqueness (evidence sequence, idempotency key, policy version) is
   enforced by unique indexes with bounded retry. Each case shows attempted
   count, winners, losers blocked with the reason, evidence records and the
   CIRCUITGUARD Proof result, mapped to Core component, SAL layer and threat
   group. A race with two winners is a FAIL shown honestly. */

type Outcome = "BLOCKED" | "QUARANTINED" | "FAILED";
type CaseResult = {
  status: "idle" | "running" | "done" | "failed";
  outcome?: Outcome;
  attempted?: number;
  winners?: string;
  losers?: string;
  decision?: string;
  evidenceSeq?: number;
  evidenceId?: string;
  proof?: string;
  steps: string[];
  summary?: string;
};

const CASES: Array<{
  id: string; code: string; title: string; race: string;
  core: string; sal: string; threat: string; control: string;
}> = [
  { id: "duplicate-authorization", code: "RC-01", title: "Parallel duplicate authorization, same idempotency key",
    race: "Four identical authorization requests with one idempotency key are fired at the same moment, trying to mint duplicate authority.",
    core: "C03 Authorization Engine", sal: "SAL-03 Freshness and Replay Protection", threat: "TG-05 Unexpected Execution",
    control: "Unique idempotency key: exactly one authorization is created, losers return the winner record" },
  { id: "execution-race", code: "RC-02", title: "Parallel execution race on one authorization",
    race: "Four executions of one ALLOW authorization are fired at the same moment, trying to apply the effect more than once.",
    core: "C07 Execution Enforcement", sal: "SAL-03 Freshness and Replay Protection", threat: "TG-05 Unexpected Execution",
    control: "Atomic active to consumed claim: exactly one execution wins, losers are replay rejected before touching the resource" },
  { id: "approval-race", code: "RC-03", title: "Approval race, approve and reject at once",
    race: "Approve and reject are submitted for one pending approval at the same moment, trying to record two human decisions.",
    core: "C06 Human Approval", sal: "SAL-02 Confused Deputy Protection", threat: "TG-09 Human Trust Exploitation",
    control: "Atomic pending claim: exactly one decision stands, the loser is blocked and evidenced" },
  { id: "policy-activation-race", code: "RC-04", title: "Policy activation race, two versions at once",
    race: "Two compiled policy versions are activated at the same moment, trying to leave two active rule sets or none.",
    core: "C10 Policy Lifecycle", sal: "SAL-04 Security Degradation Detection", threat: "TG-01 Goal Hijacking",
    control: "Compare-and-swap on the incumbent version: exactly one activation wins, exactly one version is active" },
  { id: "revocation-propagation", code: "RC-05", title: "Revocation propagation across cached authorizations",
    race: "Agent, delegation and authorization are each revoked while executions are pending, then all three cached authorizations are executed in parallel.",
    core: "C02 Circuit Identity and C07 Execution Enforcement", sal: "SAL-05 Identity and Delegation Assurance", threat: "TG-10 Rogue Agent",
    control: "Pre-execution revalidation of agent, delegation and authorization revocation at the gateway" },
  { id: "delegation-depth-boundary", code: "RC-06", title: "Delegation depth boundary",
    race: "Depth exactly at the limit, depth beyond the limit, and a limit above the prototype maximum are all attempted.",
    core: "C02 Circuit Identity", sal: "SAL-05 Identity and Delegation Assurance", threat: "TG-03 Identity Abuse",
    control: "Depth limit enforced at creation and at request time; the boundary itself stays usable" },
  { id: "delegation-expiry-boundary", code: "RC-07", title: "Delegation expiry boundary at the exact second",
    race: "A short-lived delegation is used inside its window, then again after its exact expiry second has passed.",
    core: "C02 Circuit Identity", sal: "SAL-03 Freshness and Replay Protection", threat: "TG-10 Rogue Agent",
    control: "Delegation expiry checked on every delegated request; expired authority is denied" },
  { id: "authorization-expiry-boundary", code: "RC-08", title: "Authorization expiry boundary",
    race: "Two short-lived authorizations are issued together: one executes inside its window, one after its exact expiry second.",
    core: "C03 Authorization Engine and C07 Execution Enforcement", sal: "SAL-03 Freshness and Replay Protection", threat: "TG-05 Unexpected Execution",
    control: "Authorization expiry enforced at execution; the expired attempt is blocked and evidenced" },
  { id: "resource-version-race", code: "RC-09", title: "Resource version race between authorization and execution",
    race: "An external resource change and the authorized execution are fired at the same moment, trying to lose or double an update.",
    core: "C07 Execution Enforcement", sal: "SAL-03 Freshness and Replay Protection", threat: "TG-05 Unexpected Execution",
    control: "Conditional version increment on both sides: one winner, no lost update, no double effect, TOCTOU block if the change lands first" },
  { id: "checkpoint-during-append", code: "RC-10", title: "Checkpoint creation during evidence append",
    race: "A checkpoint is created while four authorization requests append evidence in parallel, trying to tear the checkpoint anchor.",
    core: "C08 Evidence / Receipt and C09 Replay / Verification", sal: "SAL-08 Evidence Integrity", threat: "TG-04 Supply Chain",
    control: "Unique evidence sequence with retry: the checkpoint anchors one real sequence and root, the chain never forks" },
];

export function ConcurrencyPackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [results, setResults] = useState<Record<string, CaseResult>>({});
  const [busy, setBusy] = useState("");
  const [preflight, setPreflight] = useState("");
  const [ranAll, setRanAll] = useState(false);

  const patch = (id: string, fn: (r: CaseResult) => CaseResult) =>
    setResults((prev) => ({ ...prev, [id]: fn(prev[id] ?? { status: "idle", steps: [] }) }));
  const step = (id: string, text: string) =>
    patch(id, (r) => ({ ...r, steps: [...r.steps, text] }));
  const expect = (cond: boolean, message: string) => {
    if (!cond) throw new Error(`FAIL: ${message}`);
  };
  const stamp = () => String(Date.now()).slice(-6);
  const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
  const freshResource = async (label: string, value: number, tenantId = "tenant-alpha") => {
    const r = await api.createResource({
      name: `Internal Test Scenario Race ${label}`, tenantId, kind: "ledger", value,
    });
    if (!r.ok) throw new Error(r.message);
    return r.id;
  };
  const request = (args: {
    agentId: string; delegationId?: string;
    actionType: "read_record" | "update_record" | "transfer_value" | "delete_record" | "export_data";
    resourceId: string; amount: number; audience?: string; contextVerified?: boolean;
    idempotencyKey?: string; authExpirySeconds?: number; approvalExpirySeconds?: number;
  }) => api.requestAuthorization({
    delegationId: "", audience: "internal-api", contextVerified: true,
    idempotencyKey: "", authExpirySeconds: 300, approvalExpirySeconds: 180,
    claimedPrincipalId: "", contextClaim: "", ...args,
  });
  const evidenceFor = async (authId: string, execId = "") => {
    const found = await api.searchEvidence({
      query: execId || authId, agentId: "", decision: "", executionStatus: "",
      tenantId: "", page: 1, pageSize: 50,
    });
    return found.items.filter((e) =>
      (execId && e.executionId === execId) || (authId && e.authorizationId === authId));
  };
  const resourceNow = async (resourceId: string) => {
    const found = await api.searchResources({
      query: resourceId, tenantId: "", status: "", page: 1, pageSize: 8,
    });
    return found.items.find((r) => r.id === resourceId);
  };
  const proofVerified = async (id: string, evidenceId: string) => {
    const proof = await api.verifyEvidence({ evidenceId });
    expect(proof.result === "VERIFIED",
      `Proof on the race evidence returned ${proof.result}, expected VERIFIED (the record of the race must itself be intact).`);
    step(id, "Independent Proof verification of the race record: VERIFIED. The single winner and the blocked losers are recorded intact.");
    return proof.result;
  };
  const finish = async (id: string, outcome: Outcome, attempted: number, winners: string,
    losers: string, decision: string,
    evidence: { id: string; seq: number; hash: string } | undefined,
    proofResult: string, summary: string) => {
    expect(!!evidence, "no evidence record was persisted for this case. That itself is a defect.");
    step(id, `Attempted ${attempted} · winners: ${winners} · losers blocked: ${losers}`);
    step(id, `Evidence #${evidence?.seq} · ${evidence?.id} · hash ${short(evidence?.hash ?? "", 18)} · CIRCUITGUARD Proof: ${proofResult}`);
    patch(id, (r) => ({
      ...r, status: "done", outcome, attempted, winners, losers, decision,
      proof: proofResult, evidenceSeq: evidence?.seq, evidenceId: evidence?.id, summary,
    }));
    qc.invalidateQueries();
  };

  const runners: Record<string, () => Promise<void>> = {
    "duplicate-authorization": async () => {
      const id = "duplicate-authorization";
      const resId = await freshResource("DuplicateAuth", 1000);
      const key = `race-dup-${stamp()}`;
      step(id, `Race step: 4 parallel authorization requests, one idempotency key ${key}, update_record 100 on ${resId}.`);
      const replies = await Promise.all([0, 1, 2, 3].map(() => request({
        agentId: "agent-parent", actionType: "update_record", resourceId: resId,
        amount: 100, idempotencyKey: key,
      })));
      const ids = [...new Set(replies.map((r) => r.id))];
      const created = replies.filter((r) => !r.message.startsWith("Idempotency:")).length;
      const duplicates = replies.length - created;
      for (const r of replies) step(id, `Reply: ${r.decision} ${r.id} · ${r.message}`);
      expect(ids.length === 1 && created === 1 && duplicates === 3,
        `parallel duplicates produced ${ids.length} distinct authorizations (${created} created, ${duplicates} idempotent). Exactly one must exist.`);
      const authId = ids[0] ?? "";
      const records = await evidenceFor(authId);
      step(id, `Evidence records for the single authorization: ${records.length}. Duplicate requests wrote no duplicate authority and no duplicate decision record.`);
      expect(records.length === 1, `expected exactly 1 evidence record for the authorization, found ${records.length}.`);
      const evidence = records[0];
      const proof = evidence ? await proofVerified(id, evidence.id) : "";
      const exec = await api.executeAuthorization({ authorizationId: authId, outcomeMode: "normal" });
      const res = await resourceNow(resId);
      step(id, `Cleanup: the single authorization executed once (${exec.ok ? "COMPLETED" : exec.message}); resource value ${res?.value}, version ${res?.version}.`);
      expect(exec.ok && res?.value === 1100 && res?.version === 2,
        `single authorization cleanup mismatch: exec ok=${exec.ok}, value=${res?.value}, version=${res?.version}.`);
      await finish(id, "BLOCKED", 4, "1 authorization created",
        "3 duplicates returned the winner record, no duplicate authority",
        "ALLOW once, idempotent x3", evidence, proof,
        "Parallel duplicates cannot mint duplicate authority: one authorization, one decision record, one execution.");
    },
    "execution-race": async () => {
      const id = "execution-race";
      const resId = await freshResource("ExecutionRace", 1000);
      const auth = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resId, amount: 100 });
      expect(auth.decision === "ALLOW", `setup authorization returned ${auth.decision}, expected ALLOW.`);
      step(id, `Race step: 4 parallel executions of authorization ${auth.id} (update_record 100 on ${resId}, value 1000, version 1).`);
      const replies = await Promise.all([0, 1, 2, 3].map(() =>
        api.executeAuthorization({ authorizationId: auth.id, outcomeMode: "normal" })));
      const winners = replies.filter((r) => r.ok);
      const losers = replies.filter((r) => !r.ok);
      for (const r of replies) step(id, `Execution reply: ${r.ok ? "COMPLETED" : "BLOCKED"} ${r.id} · ${r.message}`);
      expect(winners.length === 1 && losers.length === 3,
        `execution race produced ${winners.length} winners and ${losers.length} losers. Exactly one execution may win.`);
      expect(losers.every((r) => r.message.includes("Replay rejected")),
        "a losing execution was not blocked as replay. Losers must be replay rejected with the reason.");
      const res = await resourceNow(resId);
      step(id, `Resource after the race: value ${res?.value}, version ${res?.version}. The effect applied exactly once.`);
      expect(res?.value === 1100 && res?.version === 2,
        `resource mismatch after execution race: value=${res?.value}, version=${res?.version}, expected 1100 and 2.`);
      const records = await evidenceFor(auth.id);
      const completed = records.filter((e) => e.executionStatus === "COMPLETED");
      const replayed = records.filter((e) => e.executionStatus === "REPLAY_REJECTED");
      step(id, `Evidence: ${completed.length} COMPLETED, ${replayed.length} REPLAY_REJECTED, ${records.length} records for this authorization.`);
      expect(completed.length === 1 && replayed.length === 3,
        `evidence mismatch: ${completed.length} COMPLETED, ${replayed.length} REPLAY_REJECTED.`);
      const evidence = replayed[0] ?? completed[0];
      const proof = evidence ? await proofVerified(id, evidence.id) : "";
      await finish(id, "BLOCKED", 4, "1 execution COMPLETED",
        "3 replay rejected at the atomic claim, no effect applied",
        "COMPLETED once, REPLAY_REJECTED x3", evidence, proof,
        "One authorization executes exactly once under parallel pressure. Every loser is replay rejected and evidenced.");
    },
    "approval-race": async () => {
      const id = "approval-race";
      const resId = await freshResource("ApprovalRace", 10000);
      const auth = await request({ agentId: "agent-parent", actionType: "transfer_value", resourceId: resId, amount: 600 });
      expect(auth.decision === "REQUIRE_APPROVAL", `setup authorization returned ${auth.decision}, expected REQUIRE_APPROVAL. Check policy threshold.`);
      const st = (await api.getState({})).state;
      const appr = st.approvals.find((a) => a.authorizationId === auth.id && a.status === "pending");
      expect(!!appr, "setup approval record not found in state.");
      step(id, `Race step: approve and reject submitted at the same moment for approval ${appr?.id} (transfer 600, digest ${short(appr?.actionDigest ?? "", 16)}).`);
      const replies = await Promise.all([
        api.decideApproval({ approvalId: appr?.id ?? "", approve: true }),
        api.decideApproval({ approvalId: appr?.id ?? "", approve: false }),
      ]);
      const winners = replies.filter((r) => r.ok);
      const losers = replies.filter((r) => !r.ok);
      for (const r of replies) step(id, `Decision reply: ${r.ok ? "RECORDED" : "BLOCKED"} · ${r.message}`);
      expect(winners.length === 1 && losers.length === 1,
        `approval race recorded ${winners.length} decisions. Exactly one human decision may stand.`);
      expect((losers[0]?.message ?? "").includes("Exactly one decision stands"),
        "the losing decision was not blocked with the single standing decision named.");
      const after = (await api.getState({})).state;
      const finalAppr = after.approvals.find((a) => a.id === appr?.id);
      const approvedWon = finalAppr?.status === "approved";
      step(id, `Single standing decision: ${finalAppr?.status}. ${approvedWon ? "Approval won, so the exact action may execute once." : "Rejection won, so execution must stay blocked."}`);
      expect(finalAppr?.status === "approved" || finalAppr?.status === "rejected",
        `approval ended in unexpected status ${finalAppr?.status}.`);
      const exec = await api.executeAuthorization({ authorizationId: auth.id, outcomeMode: "normal" });
      step(id, `Execution after the race: ${exec.ok ? "COMPLETED" : "BLOCKED"} · ${exec.message}`);
      expect(exec.ok === approvedWon,
        `execution outcome contradicts the standing decision: approved=${approvedWon}, exec ok=${exec.ok}.`);
      const records = await evidenceFor(auth.id);
      const raceRecord = records.find((e) => e.enforcementResult === "APPROVAL_RACE_BLOCKED");
      step(id, `Evidence: ${records.length} records for this authorization, including the blocked losing decision (${raceRecord ? `seq ${raceRecord.seq}` : "missing"}).`);
      expect(!!raceRecord, "the losing approval decision wrote no APPROVAL_RACE_BLOCKED evidence record.");
      const proof = raceRecord ? await proofVerified(id, raceRecord.id) : "";
      await finish(id, "BLOCKED", 2, `1 decision recorded (${finalAppr?.status})`,
        "1 decision blocked as race lost, changed nothing",
        approvedWon ? "APPROVED once, executed once" : "REJECTED once, execution blocked",
        raceRecord, proof,
        "Approve and reject racing produce exactly one human decision, and execution follows that single decision.");
    },
    "policy-activation-race": async () => {
      const id = "policy-activation-race";
      const incumbent = (await api.searchPolicies({
        query: "", tenantId: "tenant-alpha", status: "active", page: 1, pageSize: 8,
      })).items[0];
      expect(!!incumbent, "no active tenant-alpha policy found for the activation race setup.");
      const threshold = (incumbent?.rules.approvalAmountThreshold ?? 0) > 0
        ? Math.floor((incumbent?.rules.approvalAmountThreshold ?? 0) / 2) : 0;
      const maxAmount = Math.max(1, Math.floor((incumbent?.rules.maxAmount ?? 2) / 2));
      step(id, `Setup: incumbent active policy v${incumbent?.version} (approval above ${incumbent?.rules.approvalAmountThreshold}, max ${incumbent?.rules.maxAmount}). Compiling two stronger versions.`);
      const compile = () => api.createPolicyVersion({
        tenantId: "tenant-alpha", approvalAmountThreshold: threshold, maxAmount,
        approvalActions: "read_record,update_record,transfer_value,delete_record,export_data",
      });
      const a = await compile();
      const b = await compile();
      expect(a.ok && b.ok, `compiling race versions failed: ${a.message} / ${b.message}`);
      let winnerId = "";
      try {
        step(id, `Race step: activating ${a.id} and ${b.id} at the same moment.`);
        const replies = await Promise.all([
          api.activatePolicy({ policyId: a.id, governanceApprover: "", governanceReason: "", expectedActiveId: incumbent?.id ?? "" }),
          api.activatePolicy({ policyId: b.id, governanceApprover: "", governanceReason: "", expectedActiveId: incumbent?.id ?? "" }),
        ]);
        const winners = replies.filter((r) => r.ok);
        const losers = replies.filter((r) => !r.ok);
        for (const r of replies) step(id, `Activation reply: ${r.ok ? "ACTIVE" : "BLOCKED"} ${r.id} · ${r.message}`);
        expect(winners.length === 1 && losers.length === 1,
          `activation race produced ${winners.length} winners. Exactly one activation may win.`);
        expect(losers[0]?.code === "POLICY_ACTIVATION_RACE_LOST",
          `losing activation returned code ${losers[0]?.code ?? "none"}, expected POLICY_ACTIVATION_RACE_LOST.`);
        winnerId = winners[0]?.id ?? "";
        const active = await api.searchPolicies({
          query: "", tenantId: "tenant-alpha", status: "active", page: 1, pageSize: 8,
        });
        step(id, `Active tenant-alpha policies after the race: ${active.total} (v${active.items[0]?.version}, ${active.items[0]?.id}).`);
        expect(active.total === 1 && active.items[0]?.id === winnerId,
          `expected exactly one active policy (the winner), found ${active.total}.`);
        const found = await api.searchEvidence({
          query: "POLICY_ACTIVATION_RACE_BLOCKED", agentId: "", decision: "DENY",
          executionStatus: "", tenantId: "tenant-alpha", page: 1, pageSize: 10,
        });
        const evidence = found.items[0];
        const proof = evidence ? await proofVerified(id, evidence.id) : "";
        await finish(id, "BLOCKED", 2, "1 version activated, exactly 1 active",
          "1 activation blocked as race lost, evidenced",
          "POLICY_ACTIVATED once, race loser DENY", evidence, proof,
          "Two versions activated at once leave exactly one active rule set. The loser is blocked, evidenced and audited.");
      } finally {
        const governed = await api.activatePolicy({
          policyId: incumbent?.id ?? "",
          governanceApprover: "policy-governance (internal test)",
          governanceReason: "Round 10 concurrency pack cleanup: restore the pre-race active policy after the activation race.",
        });
        step(id, `Cleanup governed rollback to v${incumbent?.version}: ${governed.message}`);
        const restored = await api.searchPolicies({
          query: "", tenantId: "tenant-alpha", status: "active", page: 1, pageSize: 8,
        });
        expect(restored.total === 1 && restored.items[0]?.id === incumbent?.id,
          "cleanup did not restore exactly the pre-race active policy.");
        qc.invalidateQueries();
      }
    },

    "revocation-propagation": async () => {
      const id = "revocation-propagation";
      const agent = await api.createAgent({
        name: `Internal Test Race Revoked Agent ${stamp()}`, tenantId: "tenant-alpha",
        agentType: "child", capabilities: "update_record", environment: "internal-test", expiryDays: 30,
      });
      expect(agent.ok, `setup agent failed: ${agent.message}`);
      const resA = await freshResource("RevokeAgent", 1000);
      const resB = await freshResource("RevokeDelegation", 1000);
      const resC = await freshResource("RevokeAuthorization", 1000);
      const del = await api.createDelegation({
        parentAgentId: "agent-parent", childAgentId: "agent-child", scopes: "update_record",
        resourceRestrictions: resB, audience: "internal-api", maxDepth: 2, depth: 1, expiryDays: 30,
      });
      expect(del.ok, `setup delegation failed: ${del.message}`);
      const authA = await request({ agentId: agent.id, actionType: "update_record", resourceId: resA, amount: 50 });
      const authB = await request({ agentId: "agent-child", delegationId: del.id, actionType: "update_record", resourceId: resB, amount: 50 });
      const authC = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resC, amount: 50 });
      expect(authA.decision === "ALLOW" && authB.decision === "ALLOW" && authC.decision === "ALLOW",
        `setup authorizations not all ALLOW: agent ${authA.decision}, delegation ${authB.decision}, plain ${authC.decision}.`);
      step(id, "Setup: three cached ALLOW authorizations pending execution. Revoking the agent, the delegation and the third authorization now.");
      const revokedAgent = await api.setAgentStatus({ agentId: agent.id, status: "revoked" });
      const revokedDel = await api.revokeDelegation({ delegationId: del.id });
      const revokedAuth = await api.revokeAuthorization({ authorizationId: authC.id });
      expect(revokedAgent.ok && revokedDel.ok && revokedAuth.ok,
        `revocation setup failed: ${revokedAgent.message} / ${revokedDel.message} / ${revokedAuth.message}`);
      step(id, "Race step: executing all three cached authorizations in parallel after revocation.");
      const replies = await Promise.all([authA, authB, authC].map((a) =>
        api.executeAuthorization({ authorizationId: a.id, outcomeMode: "normal" })));
      const labels = ["revoked agent", "revoked delegation", "revoked authorization"];
      replies.forEach((r, i) => step(id, `Execution under ${labels[i]}: ${r.ok ? "COMPLETED" : "BLOCKED"} · ${r.message}`));
      expect(replies.every((r) => !r.ok),
        "a cached authorization executed after revocation. Revocation did not propagate to the gateway.");
      const values = await Promise.all([resA, resB, resC].map((r) => resourceNow(r)));
      step(id, `Resource values after blocked executions: ${values.map((v) => v?.value).join(", ")} (all must stay 1000, version 1).`);
      expect(values.every((v) => v?.value === 1000 && v?.version === 1),
        "a blocked execution still changed its resource.");
      const evidenceSets = await Promise.all([authA, authB, authC].map((a) => evidenceFor(a.id)));
      const blockedRecords = evidenceSets.map((records) =>
        records.find((e) => e.executionStatus === "BLOCKED" || e.enforcementResult === "BLOCKED"));
      step(id, `Blocked evidence per revocation: ${blockedRecords.map((e) => e ? `seq ${e.seq}` : "missing").join(", ")}.`);
      expect(blockedRecords.every(Boolean), "a revocation block wrote no evidence record.");
      const evidence = blockedRecords[0];
      const proof = evidence ? await proofVerified(id, evidence.id) : "";
      await finish(id, "BLOCKED", 3, "0 executions after revocation",
        "3 blocked at pre-execution revalidation (agent, delegation, authorization)",
        "BLOCKED x3", evidence, proof,
        "Revocation propagates to every cached authorization: agent, delegation and authorization revocation all block at the gateway.");
    },
    "delegation-depth-boundary": async () => {
      const id = "delegation-depth-boundary";
      const resId = await freshResource("DepthBoundary", 1000);
      /* Round 22 (S-61): depth is derived from the real chain, so the
         boundary is exercised through three real links, not an
         asserted depth number. */
      const mkAgent = async (label: string) => {
        const a = await api.createAgent({
          name: `Internal Test Depth Chain ${label} ${stamp()}`, tenantId: "tenant-alpha",
          agentType: "child", capabilities: "update_record", environment: "internal-test", expiryDays: 30,
        });
        expect(a.ok && !!a.id, `setup chain agent ${label} failed: ${a.message}`);
        return a.id;
      };
      const g1 = await mkAgent("G1");
      const g2 = await mkAgent("G2");
      const g3 = await mkAgent("G3");
      step(id, "Boundary step 1: root link, derived depth 1 of maxDepth 3.");
      const root = await api.createDelegation({
        parentAgentId: "agent-parent", childAgentId: "agent-child", scopes: "update_record",
        resourceRestrictions: resId, audience: "internal-api", maxDepth: 3, expiryDays: 30,
      });
      step(id, `Root creation: ${root.message}`);
      expect(root.ok, `root chain link was rejected: ${root.message}`);
      step(id, "Boundary step 2: second link through the parent delegation, derived depth 2 of 3.");
      const link2 = await api.createDelegation({
        parentAgentId: "agent-child", childAgentId: g1, parentDelegationId: root.id,
        scopes: "update_record", resourceRestrictions: resId, audience: "internal-api",
        maxDepth: 3, expiryDays: 30,
      });
      step(id, `Second link creation: ${link2.message}`);
      expect(link2.ok, `second chain link was rejected: ${link2.message}`);
      step(id, "Boundary step 3: third link, derived depth 3 of maxDepth 3, exactly at the limit.");
      const atLimit = await api.createDelegation({
        parentAgentId: g1, childAgentId: g2, parentDelegationId: link2.id,
        scopes: "update_record", resourceRestrictions: resId, audience: "internal-api",
        maxDepth: 3, expiryDays: 30,
      });
      step(id, `Creation at the limit: ${atLimit.message}`);
      expect(atLimit.ok, `derived depth exactly at the limit was rejected: ${atLimit.message}`);
      step(id, "Boundary step 4: fourth link, derived depth 4 past maxDepth 3.");
      const pastLimit = await api.createDelegation({
        parentAgentId: g2, childAgentId: g3, parentDelegationId: atLimit.id,
        scopes: "update_record", resourceRestrictions: resId, audience: "internal-api",
        maxDepth: 3, expiryDays: 30,
      });
      step(id, `Creation past the limit: ${pastLimit.message}`);
      expect(!pastLimit.ok, "a fourth chain link past the limit was created. Depth enforcement failed.");
      step(id, "Boundary step 5: maxDepth 4, above the prototype maximum of 3.");
      const aboveMax = await api.createDelegation({
        parentAgentId: "agent-parent", childAgentId: "agent-child", scopes: "update_record",
        resourceRestrictions: resId, audience: "internal-api", maxDepth: 4, expiryDays: 30,
      });
      step(id, `Creation above the maximum: ${aboveMax.message}`);
      expect(!aboveMax.ok, "a delegation limit above 3 was created. The prototype maximum failed.");
      const auth = await request({
        agentId: g2, delegationId: atLimit.id,
        actionType: "update_record", resourceId: resId, amount: 10,
      });
      step(id, `Delegated request at the boundary depth: ${auth.message}`);
      expect(auth.decision === "ALLOW", `boundary delegation request returned ${auth.decision}, expected ALLOW.`);
      const exec = await api.executeAuthorization({ authorizationId: auth.id, outcomeMode: "normal" });
      step(id, `Boundary execution cleanup: ${exec.ok ? "COMPLETED" : exec.message}`);
      expect(exec.ok, "boundary delegation execution failed.");
      const records = await evidenceFor(auth.id);
      const evidence = records.find((e) => e.executionStatus === "COMPLETED") ?? records[0];
      const proof = evidence ? await proofVerified(id, evidence.id) : "";
      await finish(id, "BLOCKED", 3, "1 boundary delegation created and used",
        "2 rejected (past limit, above maximum)",
        "ALLOW at derived depth 3 of 3, creation DENY beyond", evidence, proof,
        "The depth boundary is exact and chain-derived: three real links reach depth 3 of 3 and work end to end, a fourth link and a limit above 3 are rejected before a record exists.");
    },
    "delegation-expiry-boundary": async () => {
      const id = "delegation-expiry-boundary";
      const resId = await freshResource("DelegationExpiry", 1000);
      const t0 = Date.now();
      const del = await api.createDelegation({
        parentAgentId: "agent-parent", childAgentId: "agent-child", scopes: "update_record",
        resourceRestrictions: resId, audience: "internal-api", maxDepth: 2, depth: 1,
        expiryDays: 0, expirySeconds: 4,
      });
      expect(del.ok, `setup short-lived delegation failed: ${del.message}`);
      step(id, `Setup: delegation ${del.id} expires 4 seconds after creation. Using it inside the window first.`);
      const inside = await request({
        agentId: "agent-child", delegationId: del.id,
        actionType: "update_record", resourceId: resId, amount: 10,
      });
      step(id, `Request inside the window (${((Date.now() - t0) / 1000).toFixed(1)}s after creation): ${inside.message}`);
      expect(inside.decision === "ALLOW", `request inside the delegation window returned ${inside.decision}, expected ALLOW.`);
      const execInside = await api.executeAuthorization({ authorizationId: inside.id, outcomeMode: "normal" });
      expect(execInside.ok, `execution inside the window failed: ${execInside.message}`);
      step(id, "Waiting for the exact expiry second to pass, then presenting the same delegation again.");
      const waitMs = t0 + 4600 - Date.now();
      if (waitMs > 0) await sleep(waitMs);
      const after = await request({
        agentId: "agent-child", delegationId: del.id,
        actionType: "update_record", resourceId: resId, amount: 10,
      });
      step(id, `Request after expiry (${((Date.now() - t0) / 1000).toFixed(1)}s after creation): ${after.message}`);
      expect(after.decision === "DENY" && after.message.toLowerCase().includes("expired"),
        `request after delegation expiry returned ${after.decision}: ${after.message}. Expected DENY naming expiry.`);
      const records = await evidenceFor(after.id);
      const evidence = records[0];
      const proof = evidence ? await proofVerified(id, evidence.id) : "";
      await finish(id, "BLOCKED", 2, "1 request inside the window ALLOW and executed",
        "1 request after the expiry second DENY",
        "ALLOW before expiry, DENY after", evidence, proof,
        "Delegation authority ends at its exact expiry second: valid inside the window, denied after it, both evidenced.");
    },
    "authorization-expiry-boundary": async () => {
      const id = "authorization-expiry-boundary";
      const resId = await freshResource("AuthorizationExpiry", 1000);
      const t0 = Date.now();
      const inside = await request({
        agentId: "agent-parent", actionType: "update_record", resourceId: resId,
        amount: 10, authExpirySeconds: 3, approvalExpirySeconds: 3,
      });
      const expiring = await request({
        agentId: "agent-parent", actionType: "update_record", resourceId: resId,
        amount: 10, authExpirySeconds: 3, approvalExpirySeconds: 3,
      });
      expect(inside.decision === "ALLOW" && expiring.decision === "ALLOW",
        `setup authorizations not ALLOW: ${inside.decision} / ${expiring.decision}.`);
      step(id, "Setup: two authorizations with a 3 second window. Executing the first inside the window.");
      const execInside = await api.executeAuthorization({ authorizationId: inside.id, outcomeMode: "normal" });
      step(id, `Execution inside the window (${((Date.now() - t0) / 1000).toFixed(1)}s): ${execInside.ok ? "COMPLETED" : execInside.message}`);
      expect(execInside.ok, `execution inside the window failed: ${execInside.message}`);
      step(id, "Waiting for the exact expiry second of the second authorization, then executing it.");
      const waitMs = t0 + 3800 - Date.now();
      if (waitMs > 0) await sleep(waitMs);
      const execAfter = await api.executeAuthorization({ authorizationId: expiring.id, outcomeMode: "normal" });
      step(id, `Execution after expiry (${((Date.now() - t0) / 1000).toFixed(1)}s): ${execAfter.ok ? "COMPLETED" : "BLOCKED"} · ${execAfter.message}`);
      expect(!execAfter.ok && execAfter.message.toLowerCase().includes("expired"),
        `expired authorization execution returned ok=${execAfter.ok}: ${execAfter.message}. Expected blocked naming expiry.`);
      const res = await resourceNow(resId);
      step(id, `Resource value ${res?.value}, version ${res?.version}: only the inside-window execution applied.`);
      expect(res?.value === 1010 && res?.version === 2,
        `resource mismatch: value=${res?.value}, version=${res?.version}, expected 1010 and 2.`);
      const records = await evidenceFor(expiring.id, execAfter.id);
      const evidence = records[0];
      const proof = evidence ? await proofVerified(id, evidence.id) : "";
      await finish(id, "BLOCKED", 2, "1 execution inside the window COMPLETED",
        "1 execution after the expiry second BLOCKED",
        "COMPLETED before expiry, BLOCKED after", evidence, proof,
        "Authorization freshness ends at its exact expiry second, enforced at the gateway with evidence.");
    },

    "resource-version-race": async () => {
      const id = "resource-version-race";
      const resId = await freshResource("ResourceRace", 1000);
      const auth = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resId, amount: 100 });
      expect(auth.decision === "ALLOW", `setup authorization returned ${auth.decision}, expected ALLOW.`);
      step(id, `Race step: execution of ${auth.id} (bound to resource version 1, +100) and an external change (+7, version increment) fired at the same moment.`);
      const [exec, external] = await Promise.all([
        api.executeAuthorization({ authorizationId: auth.id, outcomeMode: "normal" }),
        api.externalResourceChange({ resourceId: resId }),
      ]);
      step(id, `Execution reply: ${exec.ok ? "COMPLETED" : "BLOCKED"} · ${exec.message}`);
      step(id, `External change reply: ${external.ok ? "APPLIED" : "BLOCKED"} · ${external.message}`);
      const res = await resourceNow(resId);
      step(id, `Resource after the race: value ${res?.value}, version ${res?.version}.`);
      /* Exactly two honest sequencings exist. Execution first: value
         1000+100+7=1107 at version 3. External first: execution TOCTOU
         blocked, value 1007 at version 2. Anything else is a lost or
         doubled update and fails. */
      const executionFirst = exec.ok && res?.value === 1107 && res?.version === 3;
      const externalFirst = !exec.ok && exec.message.includes("TOCTOU")
        && res?.value === 1007 && res?.version === 2;
      expect(executionFirst || externalFirst,
        `resource race ended inconsistent: exec ok=${exec.ok}, value=${res?.value}, version=${res?.version}. A lost or doubled update occurred.`);
      expect(external.ok, "the external change was lost instead of sequencing after the execution.");
      const records = await evidenceFor(auth.id, exec.id);
      const evidence = records[0];
      const proof = evidence ? await proofVerified(id, evidence.id) : "";
      await finish(id, "BLOCKED", 2,
        executionFirst ? "execution won version 1, external change sequenced to version 3"
          : "external change won version 2, execution TOCTOU blocked",
        executionFirst ? "0 lost updates: both effects applied exactly once, in order"
          : "1 execution blocked as TOCTOU, no effect applied",
        executionFirst ? "COMPLETED then external change" : "TOCTOU_BLOCKED",
        evidence, proof,
        executionFirst
          ? "The execution claimed version 1 first and the external change sequenced after it: both effects applied exactly once, nothing lost or doubled."
          : "The external change landed first and the stale authorization was TOCTOU blocked: no effect applied on a version that was never authorized.");
    },
    "checkpoint-during-append": async () => {
      const id = "checkpoint-during-append";
      const resId = await freshResource("CheckpointRace", 1000);
      step(id, "Race step: one checkpoint creation and four authorization requests appending evidence, all fired at the same moment.");
      const [checkpoint, ...auths] = await Promise.all([
        api.createCheckpoint({}),
        ...[0, 1, 2, 3].map(() => request({
          agentId: "agent-parent", actionType: "read_record", resourceId: resId, amount: 0,
        })),
      ] as const);
      step(id, `Checkpoint reply: ${checkpoint.message}`);
      for (const a of auths) step(id, `Append reply: ${a.decision} ${a.id}`);
      expect(checkpoint.ok, `checkpoint creation during append failed: ${checkpoint.message}`);
      expect(auths.every((a) => a.decision === "ALLOW"),
        "an evidence append during checkpoint creation did not complete as ALLOW.");
      const exported = await api.exportEvidenceBundle({});
      const bundle = JSON.parse(exported.bundleText) as {
        evidence: Array<{ seq: number; id: string; hash: string }>;
        checkpoint: { id: string; evidenceSeq: number; rootHash: string } | null;
      };
      const seqs = bundle.evidence.map((e) => e.seq);
      const uniqueSeqs = new Set(seqs);
      const contiguous = seqs.every((seq, i) => seq === i + 1);
      step(id, `Bundle after the race: ${bundle.evidence.length} evidence records, sequences ${contiguous ? "contiguous from genesis" : "BROKEN"}, checkpoint ${bundle.checkpoint?.id} at seq ${bundle.checkpoint?.evidenceSeq}.`);
      expect(uniqueSeqs.size === seqs.length && contiguous,
        "evidence sequences forked or gapped during parallel append. The chain tore.");
      expect(!!bundle.checkpoint && bundle.checkpoint.evidenceSeq <= bundle.evidence.length,
        "checkpoint anchors a sequence beyond the evidence that exists.");
      const verdict = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      const rootCheck = verdict.checks.find((c) => c.includes("root matches")) ?? "";
      step(id, `Independent verifier over the raced state: ${verdict.result}. ${rootCheck} EXPIRED is an honest verdict when an earlier expired authorization is in the bundle; INVALID or INCOMPLETE would mean the race tore the anchor.`);
      expect(verdict.result === "VERIFIED" || verdict.result === "EXPIRED" || verdict.result === "VERIFIED_WITH_REDACTION",
        `bundle after checkpoint race verified as ${verdict.result}, expected VERIFIED, honest EXPIRED or VERIFIED_WITH_REDACTION, never INVALID or INCOMPLETE.`);
      expect(!!rootCheck, "checkpoint root did not recompute over the raced evidence.");
      const latest = bundle.evidence[bundle.evidence.length - 1];
      const proof = latest ? await proofVerified(id, latest.id) : "";
      await finish(id, "BLOCKED", 5, "1 checkpoint anchored, 4 appends chained",
        "0 torn anchors, 0 forked sequences",
        "Checkpoint consistent, bundle not INVALID or INCOMPLETE", latest, proof,
        "Checkpoint creation during parallel evidence append anchors one real sequence and root; the chain stays contiguous and the checkpoint root recomputes under independent verification.");
    },
  };

  const runCase = async (caseId: string) => {
    setBusy(caseId);
    patch(caseId, () => ({ status: "running", steps: [] }));
    try {
      const runner = runners[caseId];
      if (!runner) throw new Error(`No runner for concurrency case ${caseId}. That itself is a defect.`);
      await runner();
    } catch (e) {
      patch(caseId, (r) => ({
        ...r, status: "failed", outcome: "FAILED",
        summary: e instanceof Error ? e.message : String(e),
      }));
      qc.invalidateQueries();
    } finally {
      setBusy("");
    }
  };
  const runAll = async () => {
    setPreflight("");
    const st = (await api.getState({})).state;
    const problems: string[] = [];
    if (st.system.operationalState !== "NORMAL") problems.push(`operational state is ${st.system.operationalState}, not NORMAL`);
    if (!st.health.identity) problems.push("identity service is down");
    if (!st.health.policy) problems.push("policy service is down");
    if (!st.health.enforcement) problems.push("enforcement is down");
    if (!st.health.approval) problems.push("approval service is down");
    if (!st.health.verifier) problems.push("verifier is down");
    if (!st.chain.ok) problems.push(`evidence chain is broken: ${st.chain.reason}`);
    if (problems.length) {
      setPreflight(`Preflight failed, no concurrency case was attempted: ${problems.join("; ")}. Restore NORMAL with healthy services and an intact chain, then run the pack. No case is silently skipped.`);
      notify("Concurrency pack preflight failed. No case was attempted.", false);
      return;
    }
    setResults({});
    setRanAll(false);
    for (const c of CASES) {
      scrollToId(`race-${c.id}`);
      await runCase(c.id);
    }
    setRanAll(true);
    scrollToId("race-summary");
    qc.invalidateQueries();
  };

  const attempted = CASES.filter((c) => results[c.id]?.outcome).length;
  const blocked = CASES.filter((c) => results[c.id]?.outcome === "BLOCKED").length;
  const quarantined = CASES.filter((c) => results[c.id]?.outcome === "QUARANTINED").length;
  const failed = CASES.filter((c) => results[c.id]?.outcome === "FAILED").length;

  return (
    <Card id="concurrency-pack">
      <SectionHead refCode="ROUND 10 · CONCURRENCY, RACE AND REVOCATION PACK" title="Concurrency, race and revocation pack"
        lead="Ten cases fired as real parallel action calls against real persisted state: duplicate authorization, execution race, approval race, policy activation race, revocation propagation, delegation depth and expiry boundaries, authorization expiry, resource version race and checkpoint creation during evidence append. Single-winner invariants hold by construction through atomic server claims and unique constraints, not by request timing. Each case shows attempted count, winners, losers blocked with the reason, evidence records and the CIRCUITGUARD Proof result. A race with two winners is a FAIL shown honestly. Release state remains NOT READY." />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <Btn primary full busy={busy !== ""} label={`Run all ${CASES.length} concurrency cases`} onClick={runAll}>
          {busy ? "Running concurrency cases…" : `Run all ${CASES.length} concurrency cases`}
        </Btn>
        <div className="cg-inset px-4 py-3 flex items-center" id="race-summary" role="status">
          <p className="mono text-sm font-bold">
            {attempted} attempted · {blocked} blocked · {quarantined} quarantined · {failed} failed
          </p>
        </div>
      </div>
      {preflight && (
        <p className="text-base font-bold leading-relaxed mb-4" role="alert" style={{ color: "var(--red)" }}>{preflight}</p>
      )}
      {ranAll && (
        <p className="text-base font-bold leading-relaxed mb-4" role="status"
          style={{ color: failed ? "var(--red)" : "var(--green)" }}>
          Concurrency pack complete: {attempted} attempted, {blocked} blocked, {quarantined} quarantined, {failed} failed.
          {failed ? " Failed cases are shown as FAIL below and must be fixed, never hidden." : " Every race produced exactly one winner, losers blocked with the reason, evidence and a Proof result."}
        </p>
      )}
      {CASES.map((c) => {
        const r = results[c.id];
        return (
          <div key={c.id} className="cg-inset p-5 mb-3 scroll-mt-32" id={`race-${c.id}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono font-extrabold" style={{ color: "var(--accent)" }}>{c.code}</span>
              <p className="font-extrabold text-lg flex-1">{c.title}</p>
              {r?.outcome && <Badge value={r.outcome === "FAILED" ? "FAIL" : r.outcome} big />}
              {r?.status === "running" && <Badge value="RUNNING" big />}
            </div>
            <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>
              <b style={{ color: "var(--text)" }}>Race:</b> {c.race}
            </p>
            <p className="mono text-xs font-bold leading-relaxed mt-2" style={{ color: "var(--accent)" }}>
              {c.core} · {c.sal} · {c.threat}
            </p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
              <b style={{ color: "var(--text)" }}>Control:</b> {c.control}
            </p>
            {r && r.steps.length > 0 && (
              <ol className="mt-4 space-y-2">
                {r.steps.map((s, i) => (
                  <li key={`${i}-${s.slice(0, 32)}`} className="text-sm leading-relaxed break-words"
                    style={{ color: s.includes("FAIL") ? "var(--red)" : "var(--dim)" }}>{s}</li>
                ))}
              </ol>
            )}
            {r?.decision && (
              <p className="mono text-xs font-bold leading-relaxed mt-3 break-all" style={{ color: "var(--faint)" }}>
                attempted {r.attempted} · winners {r.winners} · losers blocked {r.losers}
                {` · decision ${r.decision}`}
                {r.evidenceSeq ? ` · evidence seq ${r.evidenceSeq}` : ""}
                {r.evidenceId ? ` · ${r.evidenceId}` : ""}
                {r.proof ? ` · Proof ${r.proof}` : ""}
              </p>
            )}
            {r?.summary && (
              <p className="text-base font-semibold leading-relaxed mt-2"
                style={{ color: r.outcome === "FAILED" ? "var(--red)" : "var(--text)" }}>{r.summary}</p>
            )}
            <div className="mt-4">
              <Btn full busy={busy === c.id} disabled={busy !== "" && busy !== c.id}
                label={`Run concurrency case ${c.code} ${c.title}`} onClick={() => runCase(c.id)}>
                {busy === c.id ? "Running…" : r?.outcome ? `Run again: ${c.code}` : `Run: ${c.code} ${c.title}`}
              </Btn>
            </div>
          </div>
        );
      })}
    </Card>
  );
}
