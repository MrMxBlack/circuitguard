import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";

const FIELDS = actionFields<typeof Actions>();
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 19: revalidation after authority changes pack for shortcoming
   S-56, plus design depth pass three record (S-57) and the owner design
   verdict slot. Owner records are read first and shown plainly:
   transport attempts, owner phone pack marks, Phase 0 slots and design
   verdicts. Zero recorded means NOT DONE and NOT VERIFIED, never
   inferred. Every check drives the real actions on labelled internal
   test records; policy is restored with governance and operational
   state returns to NORMAL through recovery assurance. Release state
   stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const DESIGN_RECORD: Array<[string, string]> = [
  ["Execution (first screen)", "Gate kept as the focal system; header now carries a glass beam edge, and every control surface below the hero carries the same lit-edge language instead of flat form boxes."],
  ["Control (Plane A)", "Selects carry a circuit chevron and lit focus ring; inputs light on focus with the accent beam, so forms read as part of the gate, not a generic web form."],
  ["Assurance (Plane C)", "Disclosure summaries carry a rotating node chevron and inset panel; status badges keep text beside colour with a glowing node."],
  ["Tests (Section 17)", "Filter and pack controls share the sheen press language; the owner design verdict slot sits inside the Round 19 pack where the owner judges the look."],
  ["Registry (Sections 03-25)", "Same card, trace, inset and control language as every other view; no view falls back to plain browser controls."],
  ["Dock and header", "Dock beam and active station glow kept; header gains backdrop depth and a beam hairline so the shell reads as one instrument."],
];

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Product depth", "No slot existed to record the owner design verdict; owner records were scattered across panels.", "Append-only design verdict slot bound to build version, plus one owner records header reading transport, phone pack, Phase 0 and design verdict together. Owner verdict recorded 2026-12-26: design passes, not approved as final, everything needs more improvement."],
  ["Data richness", "Fresh state: 1 evidence record, 3 audit events, 3 agents, 3 resources, 2 policies.", "Regression state measured in sandbox: 282 evidence and 525 audit before failure and conformance runs, chain intact, with live counts shown below from the real state query."],
  ["Speed, measured", "Round 18 bundle: JS 789,609 bytes, CSS 45,582 bytes. Audit cold launch 3,180 ms on a shared cell.", "Round 19 bundle with this ledger, before registry text: JS 812,505 bytes (+22,896), CSS 49,409 bytes (+3,827). Cold launch measured 3,180 ms, 3,151 ms and 2,420 ms across audits on a shared cell: variance, no speed improvement claimed. State query on the audit device measured median 144.0 ms over 5 calls. Live state query timing below is measured on this device only."],
  ["Security paths", "Cached ALLOW of 400 executed under a tightened policy (maximum 300, approval newly required); delegated ALLOW survived parent revocation; delegation scope could exceed child capability.", "Execution revalidates current policy, delegation parent, child, scope, resource and audience; attenuation binds child capability; approval over dead authority is refused. Round 19 pack proves each block."],
  ["Evidence and verification", "A bundle or page could lie in its disclosed counts or chain head and still verify; contradictory transport pass wording recorded.", "Disclosed counts and head are rechecked in both verifiers; evidence omission stays INCOMPLETE, other count lies are INVALID; contradictory pass wording records nothing. Verifier parity 6 of 6, binding parity 10 of 10."],
  ["Recovery", "Reconciliation remainder applied during QUARANTINED, could mutate deleted or archived resources and drive a transfer below zero.", "Remainder is a gated protected effect: blocked in QUARANTINED, active resource and sufficient balance required, conditional claim with honest revert. Failure scenarios 9 of 9 completed, state returns to NORMAL."],
  ["Tests", "Acceptance fresh 24 PASS 0 FAIL 11 NOT VERIFIED; no pack covered authority change after issuance.", "Round 19 pack 22 checks added; acceptance after scenarios 30 PASS 0 FAIL 5 NOT VERIFIED; full regression rerun with exact counts in the register, 0 failed in every pack after fixes."],
  ["Registry completeness", "55 shortcomings, 47 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-56 and S-57 did not exist.", "57 shortcomings, 49 fixed, 2 open (S-34 platform limit, S-50 phone transport NOT VERIFIED), 3 NOT VERIFIED, 3 NOT READY, each Round 19 item with measured proof."],
  ["Phone usability", "Native select arrows, flat inputs, plain disclosure rows and default scrollbar read as generic browser furniture below the hero.", "Circuit chevron selects, lit inputs, rotating disclosure node, glass header, beam dock; audit phone width 390 px with 0 px overflow, verdict buttons full width for one thumb."],
];

export function Round19PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const [verdictNote, setVerdictNote] = useState("");
  const [verdictBusy, setVerdictBusy] = useState("");
  const [speedText, setSpeedText] = useState("");
  const [speedBusy, setSpeedBusy] = useState(false);
  const ownerQ = useQuery({
    queryKey: ["round19-owner-records"],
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

  const recordVerdict = async (verdict: "still_normal" | "improved" | "premium") => {
    if (verdictBusy) return;
    setVerdictBusy(verdict);
    try {
      const r = await api.recordDesignVerdict({ verdict, note: verdictNote.trim() });
      notify(r.message, r.ok);
      if (r.ok) setVerdictNote("");
      await qc.invalidateQueries();
    } catch (e) {
      notify(`Design verdict not recorded: ${e instanceof Error ? e.message : String(e)}`, false);
    } finally {
      setVerdictBusy("");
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
    const request = (args: {
      agentId: string; delegationId?: string;
      actionType: "read_record" | "update_record" | "transfer_value" | "delete_record" | "export_data";
      resourceId: string; amount: number; idempotencyKey?: string;
    }) => api.requestAuthorization({
      delegationId: "", audience: "internal-api", contextVerified: true,
      idempotencyKey: "", authExpirySeconds: 300, approvalExpirySeconds: 180, ...args,
    });
    const freshResource = async (label: string, value: number) => {
      const r = await api.createResource({
        name: `Internal Test Scenario Round19 ${stamp} ${label}`,
        tenantId: "tenant-alpha", kind: "ledger", value,
      });
      if (!r.ok || !r.id) throw new Error(`Labelled resource creation failed: ${r.message}`);
      return r.id;
    };
    let baselinePolicyId = "";
    let policyTightened = false;
    try {
      const before = await api.getState({});
      if (before.state.health.operationalState !== "NORMAL") {
        throw new Error(`Operational state is ${before.state.health.operationalState}, not NORMAL. Restore NORMAL through recovery assurance first, then rerun. No check was attempted and none is claimed.`);
      }
      const activeSearch = await api.searchPolicies({
        query: "", tenantId: "tenant-alpha", status: "active", page: 1, pageSize: 8,
      });
      const baseline = activeSearch.items[0];
      if (!baseline) throw new Error("No active tenant-alpha policy found; nothing is claimed.");
      baselinePolicyId = baseline.id;
      if (baseline.rules.maxAmount < 400 || baseline.rules.approvalAmountThreshold < 400
        || baseline.rules.approvalActions.includes("update_record")) {
        throw new Error(`Active policy v${baseline.version} is not the baseline this pack measures (maximum ${baseline.rules.maxAmount}, approval threshold ${baseline.rules.approvalAmountThreshold}). Restore the baseline policy first; no check was attempted and none is claimed.`);
      }

      /* 1. Cached ALLOW must not survive a policy tightening. */
      const resPolicy = await freshResource("Policy", 5000);
      const cached = await request({
        agentId: "agent-parent", actionType: "update_record", resourceId: resPolicy,
        amount: 400, idempotencyKey: `round19-${stamp}-policy`,
      });
      push("Cached ALLOW issued under baseline policy", `${cached.decision}: ${cached.message}`,
        cached.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");
      const tightened = await api.createPolicyVersion({
        tenantId: "tenant-alpha", approvalAmountThreshold: 100, maxAmount: 300,
        approvalActions: "transfer_value,delete_record,export_data,update_record",
      });
      if (!tightened.ok || !tightened.id) throw new Error(`Tightened policy compile failed: ${tightened.message}`);
      const activated = await api.activatePolicy({
        policyId: tightened.id, governanceApprover: "", governanceReason: "",
      });
      policyTightened = activated.ok;
      push("Policy tightened: maximum 300, approval newly required", activated.message,
        activated.ok ? "SUCCEEDED" : "FAIL");
      const execTightened = await api.executeAuthorization({
        authorizationId: cached.id, outcomeMode: "normal",
      });
      push("Cached 400 ALLOW executed under tightened policy", execTightened.message,
        !execTightened.ok ? "BLOCKED" : "FAIL");
      const restored = await api.activatePolicy({
        policyId: baselinePolicyId,
        governanceApprover: "round19-pack (internal test)",
        governanceReason: "Round 19 pack: restore the baseline policy version after measuring cached authority under tightening.",
      });
      if (restored.ok) policyTightened = false;
      push("Baseline policy restored with recorded governance", restored.message,
        restored.ok ? "SUCCEEDED" : "FAIL");
      const execRestored = await api.executeAuthorization({
        authorizationId: cached.id, outcomeMode: "normal",
      });
      push("Same authorization executes after baseline returns", execRestored.message,
        execRestored.ok ? "SUCCEEDED" : "FAIL");

      /* 2. Delegation authority dies with the parent; scope binds child. */
      const parent = await api.createAgent({
        name: `Internal Test Round19 Parent ${stamp}`, tenantId: "tenant-alpha",
        agentType: "internal-test",
        capabilities: "read_record,update_record,transfer_value,delete_record,export_data",
        environment: "internal-test", expiryDays: 30,
      });
      const child = await api.createAgent({
        name: `Internal Test Round19 Child ${stamp}`, tenantId: "tenant-alpha",
        agentType: "internal-test", capabilities: "read_record,update_record",
        environment: "internal-test", expiryDays: 30,
      });
      if (!parent.ok || !parent.id || !child.ok || !child.id) {
        throw new Error(`Labelled agent creation failed: ${parent.message} ${child.message}`);
      }
      const resDel = await freshResource("Delegation", 5000);
      const beyondChild = await api.createDelegation({
        parentAgentId: parent.id, childAgentId: child.id,
        scopes: "read_record,delete_record", resourceRestrictions: resDel,
        audience: "internal-api", maxDepth: 2, depth: 1, expiryDays: 30,
      });
      push("Delegation scope beyond child capability", beyondChild.message,
        !beyondChild.ok ? "BLOCKED" : "FAIL");
      const del = await api.createDelegation({
        parentAgentId: parent.id, childAgentId: child.id,
        scopes: "read_record,update_record", resourceRestrictions: resDel,
        audience: "internal-api", maxDepth: 2, depth: 1, expiryDays: 30,
      });
      push("Valid attenuated delegation created", del.message,
        del.ok ? "SUCCEEDED" : "FAIL");
      if (!del.ok || !del.id) throw new Error(`Delegation creation failed: ${del.message}`);
      const delegated = await request({
        agentId: child.id, delegationId: del.id, actionType: "update_record",
        resourceId: resDel, amount: 10, idempotencyKey: `round19-${stamp}-delegated`,
      });
      push("Child ALLOW under live delegation", `${delegated.decision}: ${delegated.message}`,
        delegated.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");
      const revokedParent = await api.setAgentStatus({ agentId: parent.id, status: "revoked" });
      push("Parent identity revoked", revokedParent.message,
        revokedParent.ok ? "SUCCEEDED" : "FAIL");
      const afterRevoke = await request({
        agentId: child.id, delegationId: del.id, actionType: "update_record",
        resourceId: resDel, amount: 10, idempotencyKey: `round19-${stamp}-after-revoke`,
      });
      push("New request through revoked parent delegation",
        `${afterRevoke.decision}: ${afterRevoke.message}`,
        afterRevoke.decision === "DENY" ? "BLOCKED" : "FAIL");
      const execDelegated = await api.executeAuthorization({
        authorizationId: delegated.id, outcomeMode: "normal",
      });
      push("Cached delegated ALLOW executed after parent revocation", execDelegated.message,
        !execDelegated.ok ? "BLOCKED" : "FAIL");

      /* 3. Approval cannot mint authority over a revoked agent. */
      const approverAgent = await api.createAgent({
        name: `Internal Test Round19 Approver ${stamp}`, tenantId: "tenant-alpha",
        agentType: "internal-test", capabilities: "transfer_value",
        environment: "internal-test", expiryDays: 30,
      });
      if (!approverAgent.ok || !approverAgent.id) {
        throw new Error(`Labelled agent creation failed: ${approverAgent.message}`);
      }
      const resApproval = await freshResource("Approval", 5000);
      const approvalAuth = await request({
        agentId: approverAgent.id, actionType: "transfer_value",
        resourceId: resApproval, amount: 100,
        idempotencyKey: `round19-${stamp}-approval`,
      });
      push("Approval-required transfer held for human decision",
        `${approvalAuth.decision}: ${approvalAuth.message}`,
        approvalAuth.decision === "REQUIRE_APPROVAL" ? "SUCCEEDED" : "FAIL");
      const approvalState = await api.getState({});
      const approval = approvalState.state.approvals.find(
        (a) => a.authorizationId === approvalAuth.id && a.status === "pending");
      if (!approval) throw new Error("Pending approval record not found.");
      const revokedAgent = await api.setAgentStatus({
        agentId: approverAgent.id, status: "revoked",
      });
      push("Requesting agent revoked before decision", revokedAgent.message,
        revokedAgent.ok ? "SUCCEEDED" : "FAIL");
      const approveDead = await api.decideApproval({ approvalId: approval.id, approve: true });
      push("Approval granted over revoked agent", approveDead.message,
        !approveDead.ok ? "BLOCKED" : "FAIL");
      const rejectDead = await api.decideApproval({ approvalId: approval.id, approve: false });
      push("Rejection still recorded over revoked agent", rejectDead.message,
        rejectDead.ok ? "SUCCEEDED" : "FAIL");

      /* 4. Reconciliation remainder is a protected effect. */
      const resRecon = await freshResource("Reconcile", 1000);
      const reconAuth = await request({
        agentId: "agent-parent", actionType: "update_record",
        resourceId: resRecon, amount: 100,
        idempotencyKey: `round19-${stamp}-reconcile`,
      });
      if (reconAuth.decision !== "ALLOW") {
        throw new Error(`Reconciliation setup authorization returned ${reconAuth.decision}.`);
      }
      const partial = await api.executeAuthorization({
        authorizationId: reconAuth.id, outcomeMode: "partial",
      });
      push("Partial execution leaves a remainder", partial.message,
        partial.ok ? "SUCCEEDED" : "FAIL");
      await api.setOperationalState({ state: "QUARANTINED" });
      const reconQuarantined = await api.reconcileExecution({ executionId: partial.id });
      push("Remainder applied during QUARANTINED", reconQuarantined.message,
        !reconQuarantined.ok ? "BLOCKED" : "FAIL");
      await api.setOperationalState({ state: "RECOVERY" });
      const reconRecovery = await api.reconcileExecution({ executionId: partial.id });
      push("Remainder reconciled in RECOVERY", reconRecovery.message,
        reconRecovery.ok ? "SUCCEEDED" : "FAIL");
      const recovery = await api.runRecovery({});
      push("Recovery assurance returns to NORMAL", recovery.message,
        recovery.ok ? "SUCCEEDED" : "FAIL");

      /* 5. Already-active policy activation mints nothing. */
      const evidenceBefore = (await api.getState({})).state.counts.evidence;
      const reactivate = await api.activatePolicy({
        policyId: baselinePolicyId, governanceApprover: "", governanceReason: "",
      });
      const evidenceAfter = (await api.getState({})).state.counts.evidence;
      push("Activating the already-active policy",
        `${reactivate.message} Evidence before ${evidenceBefore}, after ${evidenceAfter}.`,
        !reactivate.ok && evidenceAfter === evidenceBefore ? "BLOCKED" : "FAIL");

      /* 6. Contradictory transport pass records nothing. */
      const transportBefore = await api.getTransportPackState({});
      const badPass = await api.recordTransportMeasurement({
        stepId: "bundle-download-exact", status: "pass",
        observedChars: 4000000, observedMs: 1200,
        resultText: "Download unsuccessful, file incomplete", note: "",
      });
      const transportAfter = await api.getTransportPackState({});
      push("Transport pass whose result describes failure",
        `${badPass.message} Measurements before ${transportBefore.totalMeasurements}, after ${transportAfter.totalMeasurements}. S-50 stays NOT VERIFIED.`,
        !badPass.ok && transportAfter.totalMeasurements === transportBefore.totalMeasurements
          ? "BLOCKED" : "FAIL");

      /* 7. A page that lies about its counts is INVALID. */
      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 10 });
      const parsed = JSON.parse(page.bundleText) as {
        counts?: { authorizations?: number };
      };
      /* Audit count, not evidence count: disclosed evidence above carried
         is omission and correctly reads INCOMPLETE (AB-05). A lied authorization
         count has no omission reading and must be INVALID. */
      if (parsed.counts) parsed.counts.authorizations = (parsed.counts.authorizations ?? 0) + 999;
      const verdict = await api.verifyExportedBundle({
        bundleText: JSON.stringify(parsed, null, 2),
      });
      push("Exported page with tampered disclosed counts",
        `Verifier result ${verdict.result}. ${verdict.checks.find((c) => c.startsWith("Disclosed counts")) ?? verdict.message}`,
        verdict.result === "INVALID" ? "BLOCKED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blocked = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 19 pack: ${attempted} attempted, ${succeeded} succeeded, ${blocked} blocked, ${failed} failed. Cached authority no longer survives policy tightening or parent revocation, approval cannot mint authority over dead identities, reconciliation remainder is gated as a protected effect, and a counts-lying page verifies INVALID. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 19 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
      setSummary(text);
      notify(text, false);
      try {
        if (policyTightened && baselinePolicyId) {
          await api.activatePolicy({
            policyId: baselinePolicyId,
            governanceApprover: "round19-pack cleanup (internal test)",
            governanceReason: "Round 19 pack cleanup: restore baseline policy after a stopped pack.",
          });
        }
        const st = await api.getState({});
        if (st.state.health.operationalState === "QUARANTINED"
          || st.state.health.operationalState === "RECOVERY") {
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
    <Card id="round19-pack">
      <SectionHead
        refCode="ROUND 19 · S-56 REVALIDATION AND S-57 DESIGN DEPTH"
        title="Revalidation after authority changes pack"
        lead="Round 19 hunt, worst first, found cached authority surviving the changes that should kill it: a cached ALLOW executed after policy was tightened past its amount with approval newly required, delegated authority stayed live after the parent identity was revoked, delegation scope could exceed the child capability profile, approval could be granted over a revoked agent, and reconciliation applied its remainder during QUARANTINED. This pack drives the real actions and proves each path is now blocked with exact counts. Owner phone transport at the exact limit stays NOT VERIFIED as open shortcoming S-50, Phase 0 slots stay NOT VERIFIED until source text arrives, and release state stays NOT READY."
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
      <Btn primary full busy={busy} label="Run Round 19 checks" onClick={run}>
        {busy ? "Running Round 19 checks…" : "Run Round 19 checks"}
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
        OWNER DESIGN VERDICT · RECORD FROM YOUR REAL PHONE
      </h3>
      <p className="text-base leading-relaxed mb-3" style={{ color: "var(--dim)" }}>
        Owner verdict recorded 2026-12-26: design passes, not approved as final, and everything
        needs more improvement. Record a newer verdict here from your real phone any time; it is
        append-only and bound to the build version, and it never upgrades the release state.
      </p>
      <label className="block mb-3">
        <span className="block text-sm font-bold mb-1.5" style={{ color: "var(--dim)" }}>
          Design verdict note (optional)
        </span>
        <input {...FIELDS.recordDesignVerdict.note} aria-label="Design verdict note" value={verdictNote}
          onChange={(e) => setVerdictNote(e.target.value)}
          placeholder="What still reads normal, flat or generic" />
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <Btn full busy={verdictBusy === "still_normal"} label="Record design verdict still normal"
          onClick={() => recordVerdict("still_normal")}>
          Still normal
        </Btn>
        <Btn full busy={verdictBusy === "improved"} label="Record design verdict improved"
          onClick={() => recordVerdict("improved")}>
          Improved
        </Btn>
        <Btn primary full busy={verdictBusy === "premium"} label="Record design verdict premium"
          onClick={() => recordVerdict("premium")}>
          Premium
        </Btn>
      </div>

      <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
        ROUND 19 IMPROVEMENT LEDGER · EVERY AREA, MEASURED BEFORE AND AFTER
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
      <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
        DESIGN DEPTH PASS THREE · PER VIEW RECORD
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
        Owner verdict: design passes, not approved as final, everything needs more improvement.
        That verdict is recorded in the slot above and drives the ledger; it is not a final
        approval and the release state stays NOT READY. Motion is transform and opacity only and
        stops under reduced-motion settings.
      </p>
      <p className="text-sm leading-relaxed mt-4" style={{ color: "var(--faint)" }}>
        Round 20 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict and phone pack results if run on
        the real phone (18 steps, NOT DONE until every step is marked pass), Phase 0 source
        reconciliation when source text arrives, and a fresh shortcomings hunt worst first with
        the full regression re-run at the accumulated state.
      </p>
    </Card>
  );
}
