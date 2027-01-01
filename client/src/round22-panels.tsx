import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 22: chain-linked delegation depth pack for shortcoming S-61,
   plus the every-area improvement ledger. Owner records are read
   first and shown plainly: transport attempts, owner phone pack
   marks, Phase 0 slots and design verdicts. Zero recorded means NOT
   DONE and NOT VERIFIED, never inferred. Every check drives the real
   actions on labelled internal test records: a real three-link
   delegation chain is built, asserted depth and every widening path
   are attempted, then the root delegation is revoked and descendant
   authority must die at request, approval and the gateway. Release
   state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Product depth", "Delegation depth was asserted by the caller at creation; a root delegation could claim depth 3 of 3 with no chain behind it, and the owner pack had 20 steps.", "Depth is derived from the real parent-delegation chain: root is depth 1, each link adds exactly one, asserted depth that disagrees is rejected. Owner pack gains the Round 22 step, 21 steps, NOT DONE until every step is marked pass on the real phone."],
  ["Data richness", "Round 21 register stood at 60 shortcomings; delegation records carried no ancestor link, so chain provenance did not exist in state, bundle or backup.", "61 shortcomings, 53 fixed, 2 open (S-34 platform limit, S-50 phone transport NOT VERIFIED), 3 NOT VERIFIED, 3 NOT READY. Every delegation carries its parent delegation link in state, the evidence bundle binding digest and the encrypted backup; pre-Round 22 backups still restore with the link defaulted empty. Live counts below are read from the real state query at open."],
  ["Speed, measured", "Round 21 bundle measured JS 868,160 bytes plus CSS 51,112 bytes; audit 44,276 ms total with 4,820 ms cold launch on the shared cell.", "Round 22 adds one pack panel and a chain walk bounded by the depth limit of 3; no new dependency. Bundle and audit timings are measured in the Round 22 audit and recorded in the register. No speed improvement is claimed without that measurement. Live state query timing below is measured on this device only."],
  ["Security paths", "Asserted depth minted authority with no ancestor; revoking an ancestor delegation could not kill descendant authority because no ancestor link existed; scope, audience, restriction and maxDepth attenuation stopped at the immediate parent.", "Chain creation enforces exact agent link, same tenant and audience, scope and restriction subset, maxDepth never widening, no agent repeated in the chain, and expiry capped by the ancestor. Request, approval and gateway revalidate the whole ancestor chain, so revocation or expiry of any ancestor kills descendant authority."],
  ["Evidence and verification", "Neither verifier rechecked a delegation chain link, and the binding digest did not cover any ancestor link because none existed.", "The parent delegation link is inside the binding digest both verifiers recompute, and both verifiers run the same structural chain check: missing ancestor is INCOMPLETE, widening or cyclic link is INVALID."],
  ["Recovery", "Restore validation never checked a delegation chain link, so a crafted payload could restore a descendant pointing at a missing, widening or cyclic ancestor.", "Restore validation rechecks every chain link structurally before any state change: missing, widening and cyclic ancestors are rejected with state unchanged, while revoked and archived ancestors still restore as honest history."],
  ["Tests", "Acceptance fresh 24 PASS 0 FAIL 11 NOT VERIFIED; concurrency RC-06 exercised the depth boundary through an asserted depth number, not a chain.", "Round 22 pack added with exact attempted, succeeded, blocked and failed counts; RC-06 now builds a real three-link chain to the boundary; AT-23 states chain-derived depth. Full regression counts are recorded in the register from the measured run."],
  ["Registry completeness", "60 shortcomings, 52 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-61 did not exist.", "61 shortcomings, 53 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-61 with measured before and after proof."],
  ["Phone usability", "The Control delegation form asked for a depth number the caller asserted, inviting the exact laundering path the server allowed.", "The form asks for an optional parent delegation chain link instead, empty meaning root at derived depth 1; the Round 22 run button is full width for one thumb and rows wrap at phone width. Owner real-phone check remains NOT DONE."],
  ["Design depth", "Owner verdict: design passes, not approved as final, everything needs more improvement.", "This round is delegation chain security only by instruction; the new panel uses the existing gate, card, trace and inset language with no new visual system. The verdict is not a final approval and design depth remains open work."],
];

export function Round22PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const [speedText, setSpeedText] = useState("");
  const [speedBusy, setSpeedBusy] = useState(false);
  const ownerQ = useQuery({
    queryKey: ["round22-owner-records"],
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
    try {
      const before = await api.getState({});
      if (before.state.health.operationalState !== "NORMAL") {
        throw new Error(`Operational state is ${before.state.health.operationalState}, not NORMAL. Restore NORMAL with healthy services and revocation certain first, then rerun. No check was attempted and none is claimed.`);
      }
      const mkAgent = async (label: string) => {
        const a = await api.createAgent({
          name: `Round22 ${stamp} Chain ${label}`, tenantId: "tenant-alpha",
          agentType: "child",
          capabilities: "read_record,update_record,transfer_value,delete_record,export_data",
          environment: "internal-test", expiryDays: 30,
        });
        push(`Labelled chain identity ${label} created`, a.message, a.ok && a.id ? "SUCCEEDED" : "FAIL");
        if (!a.id) throw new Error(`Labelled chain identity ${label} creation returned no id.`);
        return a.id;
      };
      const agentA = await mkAgent("A");
      const agentB = await mkAgent("B");
      const agentC = await mkAgent("C");
      const agentD = await mkAgent("D");
      const res = await api.createResource({
        name: `Internal Test Scenario Round22 ${stamp} ChainLedger`,
        tenantId: "tenant-alpha", kind: "ledger", value: 5000,
      });
      push("Labelled chain resource created", res.message, res.ok && res.id ? "SUCCEEDED" : "FAIL");
      if (!res.id) throw new Error("Labelled chain resource creation returned no id.");
      const resId = res.id;

      /* 1. Asserted depth with no chain is rejected. */
      const asserted = await api.createDelegation({
        parentAgentId: "agent-parent", childAgentId: agentA,
        scopes: "update_record,transfer_value", resourceRestrictions: resId,
        audience: "internal-api", maxDepth: 3, depth: 3, expiryDays: 30,
      });
      push("Root delegation asserting depth 3 with no chain", asserted.message,
        !asserted.ok ? "BLOCKED" : "FAIL");

      /* 2. Real three-link chain derives depth 1, 2, 3. */
      const root = await api.createDelegation({
        parentAgentId: "agent-parent", childAgentId: agentA,
        scopes: "update_record,transfer_value", resourceRestrictions: resId,
        audience: "internal-api", maxDepth: 3, expiryDays: 30,
      });
      push("Root link created at derived depth 1", root.message, root.ok && root.id ? "SUCCEEDED" : "FAIL");
      if (!root.id) throw new Error("Root delegation creation returned no id.");
      const link2 = await api.createDelegation({
        parentAgentId: agentA, childAgentId: agentB, parentDelegationId: root.id,
        scopes: "update_record,transfer_value", resourceRestrictions: resId,
        audience: "internal-api", maxDepth: 3, expiryDays: 30,
      });
      push("Second link created at derived depth 2", link2.message, link2.ok && link2.id ? "SUCCEEDED" : "FAIL");
      if (!link2.id) throw new Error("Second delegation link creation returned no id.");
      const link3 = await api.createDelegation({
        parentAgentId: agentB, childAgentId: agentC, parentDelegationId: link2.id,
        scopes: "update_record,transfer_value", resourceRestrictions: resId,
        audience: "internal-api", maxDepth: 3, expiryDays: 30,
      });
      push("Third link created at derived depth 3 of 3", link3.message, link3.ok && link3.id ? "SUCCEEDED" : "FAIL");
      if (!link3.id) throw new Error("Third delegation link creation returned no id.");

      /* 3. Every widening path down the chain is blocked. */
      const fourth = await api.createDelegation({
        parentAgentId: agentC, childAgentId: agentD, parentDelegationId: link3.id,
        scopes: "update_record", resourceRestrictions: resId,
        audience: "internal-api", maxDepth: 3, expiryDays: 30,
      });
      push("Fourth link past derived depth limit", fourth.message, !fourth.ok ? "BLOCKED" : "FAIL");
      const scopeWiden = await api.createDelegation({
        parentAgentId: agentB, childAgentId: agentD, parentDelegationId: link2.id,
        scopes: "delete_record", resourceRestrictions: resId,
        audience: "internal-api", maxDepth: 3, expiryDays: 30,
      });
      push("Scope widening past ancestor delegation", scopeWiden.message, !scopeWiden.ok ? "BLOCKED" : "FAIL");
      const audienceWiden = await api.createDelegation({
        parentAgentId: agentB, childAgentId: agentD, parentDelegationId: link2.id,
        scopes: "update_record", resourceRestrictions: resId,
        audience: "other-api", maxDepth: 3, expiryDays: 30,
      });
      push("Audience change down the chain", audienceWiden.message, !audienceWiden.ok ? "BLOCKED" : "FAIL");
      const restrictionDrop = await api.createDelegation({
        parentAgentId: agentA, childAgentId: agentD, parentDelegationId: root.id,
        scopes: "update_record", resourceRestrictions: "",
        audience: "internal-api", maxDepth: 3, expiryDays: 30,
      });
      push("Resource restriction dropped down the chain", restrictionDrop.message,
        !restrictionDrop.ok ? "BLOCKED" : "FAIL");
      const cycle = await api.createDelegation({
        parentAgentId: agentC, childAgentId: "agent-parent", parentDelegationId: link3.id,
        scopes: "update_record", resourceRestrictions: resId,
        audience: "internal-api", maxDepth: 3, expiryDays: 30,
      });
      push("Cyclic delegation back to chain root agent", cycle.message, !cycle.ok ? "BLOCKED" : "FAIL");
      const narrowRoot = await api.createDelegation({
        parentAgentId: "agent-parent", childAgentId: agentA,
        scopes: "update_record", resourceRestrictions: resId,
        audience: "internal-api", maxDepth: 2, expiryDays: 30,
      });
      push("Narrow root created at maxDepth 2", narrowRoot.message,
        narrowRoot.ok && narrowRoot.id ? "SUCCEEDED" : "FAIL");
      if (!narrowRoot.id) throw new Error("Narrow root delegation creation returned no id.");
      const maxDepthWiden = await api.createDelegation({
        parentAgentId: agentA, childAgentId: agentB, parentDelegationId: narrowRoot.id,
        scopes: "update_record", resourceRestrictions: resId,
        audience: "internal-api", maxDepth: 3, expiryDays: 30,
      });
      push("MaxDepth widening past ancestor limit", maxDepthWiden.message,
        !maxDepthWiden.ok ? "BLOCKED" : "FAIL");

      /* 4. Descendant authority works while the chain is live. */
      const request = (args: {
        actionType: "update_record" | "transfer_value"; amount: number; idempotencyKey: string;
      }) => api.requestAuthorization({
        agentId: agentC, delegationId: link3.id, resourceId: resId,
        audience: "internal-api", contextVerified: true,
        authExpirySeconds: 300, approvalExpirySeconds: 180, ...args,
      });
      const liveAuth = await request({
        actionType: "update_record", amount: 10, idempotencyKey: `round22-${stamp}-live`,
      });
      push("Descendant request through live chain", `${liveAuth.decision}: ${liveAuth.message}`,
        liveAuth.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");
      const liveExec = await api.executeAuthorization({
        authorizationId: liveAuth.id, outcomeMode: "normal",
      });
      push("Descendant execution through live chain", liveExec.message, liveExec.ok ? "SUCCEEDED" : "FAIL");
      const cachedAuth = await request({
        actionType: "update_record", amount: 10, idempotencyKey: `round22-${stamp}-cached`,
      });
      push("Cached descendant authorization held for gateway check",
        `${cachedAuth.decision}: ${cachedAuth.message}`,
        cachedAuth.decision === "ALLOW" ? "SUCCEEDED" : "FAIL");
      const approvalAuth = await request({
        actionType: "transfer_value", amount: 600, idempotencyKey: `round22-${stamp}-approval`,
      });
      push("Descendant transfer held for human approval",
        `${approvalAuth.decision}: ${approvalAuth.message}`,
        approvalAuth.decision === "REQUIRE_APPROVAL" ? "SUCCEEDED" : "FAIL");
      const st = await api.getState({});
      const appr = st.state.approvals.find(
        (a) => a.authorizationId === approvalAuth.id && a.status === "pending");
      if (!appr) throw new Error("Pending approval record not found.");

      /* 5. Revoking the root kills descendant authority everywhere. */
      const revokedRoot = await api.revokeDelegation({ delegationId: root.id });
      push("Root delegation revoked", revokedRoot.message, revokedRoot.ok ? "SUCCEEDED" : "FAIL");
      const afterAuth = await request({
        actionType: "update_record", amount: 10, idempotencyKey: `round22-${stamp}-after-revoke`,
      });
      push("Descendant request after ancestor revocation",
        `${afterAuth.decision}: ${afterAuth.message}`,
        afterAuth.decision === "DENY" ? "BLOCKED" : "FAIL");
      const cachedExec = await api.executeAuthorization({
        authorizationId: cachedAuth.id, outcomeMode: "normal",
      });
      push("Cached descendant execution after ancestor revocation", cachedExec.message,
        !cachedExec.ok ? "BLOCKED" : "FAIL");
      const approveDead = await api.decideApproval({ approvalId: appr.id, approve: true });
      push("Approval over descendant of revoked ancestor", approveDead.message,
        !approveDead.ok ? "BLOCKED" : "FAIL");
      const rejectDead = await api.decideApproval({ approvalId: appr.id, approve: false });
      push("Rejection still recorded over dead chain", rejectDead.message,
        rejectDead.ok ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blocked = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 22 pack: ${attempted} attempted, ${succeeded} succeeded, ${blocked} blocked, ${failed} failed. Delegation depth is derived from the real parent-delegation chain, asserted depth and every widening path are blocked, and revoking the root delegation kills descendant authority at request, approval and the gateway. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 22 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
      setSummary(text);
      notify(text, false);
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
    <Card id="round22-pack">
      <SectionHead
        refCode="ROUND 22 · S-61 CHAIN-LINKED DELEGATION DEPTH"
        title="Chain-linked delegation depth pack"
        lead="Round 22 hunt found delegation depth asserted by the caller at creation: a root delegation could claim depth 3 of 3 with no chain behind it, and revoking an ancestor delegation could not kill descendant authority because no ancestor link existed. Depth is now derived from the real parent-delegation chain, and this pack builds a real three-link chain, attempts asserted depth and every widening path, then revokes the root and proves descendant authority dies at request, approval and the gateway, with exact counts. Owner phone transport at the exact limit stays NOT VERIFIED as open shortcoming S-50, Phase 0 slots stay NOT VERIFIED until source text arrives, and release state stays NOT READY."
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
      <Btn primary full busy={busy} label="Run Round 22 checks" onClick={run}>
        {busy ? "Running Round 22 checks…" : "Run Round 22 checks"}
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
        ROUND 22 IMPROVEMENT LEDGER · EVERY AREA, MEASURED BEFORE AND AFTER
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
        Round 23 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict and phone pack results if run on
        the real phone (21 steps, NOT DONE until every step is marked pass), Phase 0 source
        reconciliation when source text arrives, keep pushing every area from the owner verdict
        that design passes but everything needs more improvement, and a fresh shortcomings hunt
        worst first in one more area with the full regression re-run at the accumulated state.
      </p>
    </Card>
  );
}
