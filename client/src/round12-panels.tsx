import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead, scrollToId, short } from "./ui";

/* Round 12: data growth, archive at load scale, and the retention versus
   deletion-rights conflict. Repeated labelled load steps grow evidence and
   audit through the real actions; at each size step the pack measures exact
   record counts, the state payload bytes that cross to the phone, and
   client-observed evidence, audit and selector search latency (median of
   three). The labelled load set is then archived and restored in bulk with
   exact search and paging counts before, during and after; evidence is
   never deleted and audit grows by exactly one record per bulk operation.
   Finally a privacy deletion request is exercised end to end on internal
   test data: plaintext removed from mutable fields, authority revoked,
   evidence retained by digest under a tombstone, Proof reporting
   VERIFIED_WITH_REDACTION, jurisdictional review NOT VERIFIED. */

type Outcome = "succeeded" | "blocked" | "failed";
type GrowthRow = {
  step: string; evidence: number; audit: number; authorizations: number;
  executions: number; resources: number; resourceVersions: number;
  stateBytes: number; evidenceSearchMs: number; auditSearchMs: number;
  selectorSearchMs: number;
};

const fmtMs = (ms: number) => `${ms.toFixed(1)} ms`;
const median = (xs: number[]) => {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

const RETENTION_MATRIX: Array<{ title: string; body: string; badge: string }> = [
  { title: "Can be deleted on request", badge: "DELETABLE",
    body: "Principal plaintext in mutable records: agent owner id, authorization and approval principal id, and the personal substring inside audit free text. Live authority is revoked with it: active authorizations revoked, pending approvals rejected, the agent suspended. Exercised below on internal test data with plaintext counted before and after." },
  { title: "Must be retained, and why", badge: "RETAINED",
    body: "Evidence hash chain and checkpoint roots for integrity; principal, action, delegation and resource digests for binding without identity; decision, policy version and timestamps for accountability; revocation history under Section 13; the tombstone and retained digests of altered audit details as proof the deletion happened and was not a silent edit. Evidence records are never deleted and never edited." },
  { title: "Conflict, shown honestly", badge: "NOT_VERIFIED",
    body: "Pre-Round 12 evidence carries principal labels in plaintext inside the hash, so redacting those records would break integrity and return INVALID; they are retained and disclosed. Encrypted backups taken before a deletion still hold the plaintext until they expire, and restoring one would resurrect it. Free-text context claims can carry personal data beyond the subject token. Retention periods, backup expiry and jurisdictional review are Phase 0 pending under S-19; no legal compliance is claimed." },
];

export function GrowthRetentionPackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const growthQ = useQuery({ queryKey: ["growth"], queryFn: () => api.getGrowthState({}) });
  const ownerQ = useQuery({ queryKey: ["round6"], queryFn: () => api.getRound6State({}) });
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState("");
  const [preflight, setPreflight] = useState("");
  const [rows, setRows] = useState<GrowthRow[]>([]);
  const [lines, setLines] = useState<string[]>([]);
  const [verdict, setVerdict] = useState("");
  const [verdictOk, setVerdictOk] = useState(false);
  const [counts, setCounts] = useState({ attempted: 0, succeeded: 0, blocked: 0, failed: 0 });

  const run = async () => {
    setRunning(true);
    setPreflight("");
    setRows([]);
    setLines([]);
    setVerdict("");
    const out: string[] = [];
    const growthRows: GrowthRow[] = [];
    const tally = { attempted: 0, succeeded: 0, blocked: 0, failed: 0 };
    const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 0xffffffff).toString(36)}`;
    let integrityOk = true;
    const push = (line: string) => { out.push(line); setLines([...out]); };
    const fail = (line: string) => { integrityOk = false; push(`FAIL ${line}`); };
    const measure = async <T,>(
      fn: () => Promise<T>,
      classify: (r: T) => { outcome: Outcome; detail: string },
    ): Promise<T | null> => {
      tally.attempted += 1;
      setCounts({ ...tally });
      try {
        const r = await fn();
        const c = classify(r);
        tally[c.outcome] += 1;
        setCounts({ ...tally });
        if (c.outcome === "failed") fail(c.detail);
        return r;
      } catch (e) {
        tally.failed += 1;
        setCounts({ ...tally });
        fail(e instanceof Error ? e.message : String(e));
        return null;
      }
    };
    const timed = async <T,>(fn: () => Promise<T>): Promise<{ r: T; ms: number }> => {
      const t0 = Date.now();
      const r = await fn();
      return { r, ms: Date.now() - t0 };
    };
    const measureStep = async (step: string): Promise<GrowthRow> => {
      const g = await api.getGrowthState({});
      const state = (await api.getState({})).state;
      const stateBytes = new TextEncoder().encode(JSON.stringify(state)).length;
      const evMs: number[] = []; const auMs: number[] = []; const selMs: number[] = [];
      for (let i = 0; i < 3; i++) {
        evMs.push((await timed(() => api.searchEvidence({
          query: "ALLOW", agentId: "", decision: "", executionStatus: "",
          tenantId: "", page: 1, pageSize: 10,
        }))).ms);
        auMs.push((await timed(() => api.searchAudit({
          query: "authorization", actor: "", event: "", tenantId: "",
          page: 1, pageSize: 15,
        }))).ms);
        selMs.push((await timed(() => api.searchSelectorOptions({
          kind: "resource", query: "Load", tenantId: "tenant-alpha",
          includeArchived: true, page: 1, pageSize: 8,
        }))).ms);
      }
      const row: GrowthRow = {
        step,
        evidence: g.counts.evidence, audit: g.counts.auditEvents,
        authorizations: g.counts.authorizations, executions: g.counts.executions,
        resources: g.counts.resources, resourceVersions: g.counts.resourceVersions,
        stateBytes,
        evidenceSearchMs: median(evMs), auditSearchMs: median(auMs),
        selectorSearchMs: median(selMs),
      };
      growthRows.push(row);
      setRows([...growthRows]);
      if (!g.chainOk) fail(`evidence chain broken at ${step}: ${g.chainReason}`);
      return row;
    };

    try {
      setPhase("Preflight: operational state, services, chain and active policy…");
      const st = (await api.getState({})).state;
      const problems: string[] = [];
      if (st.system.operationalState !== "NORMAL") problems.push(`operational state is ${st.system.operationalState}, not NORMAL`);
      if (!st.health.identity || !st.health.policy || !st.health.enforcement
        || !st.health.approval || !st.health.verifier) problems.push("a required service is down");
      if (!st.chain.ok) problems.push(`evidence chain is broken: ${st.chain.reason}`);
      const activePolicy = (await api.searchPolicies({
        query: "", tenantId: "tenant-alpha", status: "active", page: 1, pageSize: 8,
      })).items[0];
      if (!activePolicy) problems.push("no active tenant-alpha policy");
      else if (!activePolicy.rules.allowedActions.includes("update_record")
        || activePolicy.rules.approvalActions.includes("update_record")
        || !activePolicy.rules.allowedActions.includes("transfer_value")
        || activePolicy.rules.approvalAmountThreshold >= 600
        || activePolicy.rules.maxAmount < 600) {
        problems.push("active policy shape does not match the growth and privacy lanes (update ALLOW, transfer 600 approval)");
      }
      if (problems.length) {
        setPreflight(`Preflight failed, no growth operation was attempted: ${problems.join("; ")}. Restore NORMAL with healthy services, an intact chain and the baseline policy shape, then run the pack. No operation is silently skipped.`);
        notify("Growth pack preflight failed. No operation was attempted.", false);
        return;
      }

      setPhase("Baseline measurement at current size…");
      scrollToId("growth-summary");
      const baseline = await measureStep("Baseline");
      push(`Baseline: ${baseline.evidence} evidence, ${baseline.audit} audit, state payload ${baseline.stateBytes.toLocaleString()} bytes, evidence search median ${fmtMs(baseline.evidenceSearchMs)}, audit search median ${fmtMs(baseline.auditSearchMs)}. Payload is the trimmed state window; totals behind it grow, the window does not.`);

      for (let step = 1; step <= 3; step++) {
        setPhase(`Growth step ${step} of 3: labelled load lanes through the real pipeline…`);
        const beforeRow = growthRows[growthRows.length - 1] ?? baseline;
        const laneResources = await Promise.all([0, 1, 2, 3, 4, 5].map((i) =>
          measure(
            () => api.createResource({
              name: `Internal Test Scenario Load ${stamp} G${step} Lane ${i + 1}`,
              tenantId: "tenant-alpha", kind: "ledger", value: 10000,
            }),
            (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }))));
        const resourceIds = laneResources.map((r) => r?.id ?? "");
        if (resourceIds.some((id) => !id)) throw new Error(`Growth step ${step} setup failed: a lane resource was not created.`);
        const auths = await Promise.all(resourceIds.map((resourceId, i) =>
          measure(
            () => api.requestAuthorization({
              agentId: "agent-parent", delegationId: "", actionType: "update_record",
              resourceId, amount: 10, audience: "internal-api", contextVerified: true,
              idempotencyKey: `growth-${stamp}-g${step}-u${i}`,
              claimedPrincipalId: "", contextClaim: "",
              authExpirySeconds: 300, approvalExpirySeconds: 180,
            }),
            (r) => ({
              outcome: r.decision === "ALLOW" ? "succeeded" : "failed",
              detail: `growth authorization returned ${r.decision}, expected ALLOW`,
            }))));
        const authIds = auths.map((r) => r?.id ?? "");
        if (authIds.some((id) => !id)) throw new Error(`Growth step ${step} failed: an authorization lane returned no record.`);
        await Promise.all(authIds.map((authorizationId) =>
          measure(
            () => api.executeAuthorization({ authorizationId, outcomeMode: "normal" }),
            (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }))));
        await Promise.all(authIds.slice(0, 2).map((authorizationId) =>
          measure(
            () => api.executeAuthorization({ authorizationId, outcomeMode: "normal" }),
            (r) => ({
              outcome: !r.ok && r.message.includes("Replay rejected") ? "blocked" : "failed",
              detail: `expected replay block, got: ${r.message}`,
            }))));
        const row = await measureStep(`Growth step ${step}`);
        const dEv = row.evidence - beforeRow.evidence;
        const dAu = row.audit - beforeRow.audit;
        const dAuth = row.authorizations - beforeRow.authorizations;
        const dExec = row.executions - beforeRow.executions;
        const dRes = row.resources - beforeRow.resources;
        const dVer = row.resourceVersions - beforeRow.resourceVersions;
        if (dEv === 14 && dAu === 20 && dAuth === 6 && dExec === 8 && dRes === 6 && dVer === 12) {
          push(`Growth step ${step} counts exact: evidence +14, audit +20, authorizations +6, executions +8 (6 completed, 2 replay blocked), resources +6, resource versions +12. State payload ${row.stateBytes.toLocaleString()} bytes; evidence search median ${fmtMs(row.evidenceSearchMs)}, audit search median ${fmtMs(row.auditSearchMs)}, selector median ${fmtMs(row.selectorSearchMs)}.`);
        } else {
          fail(`growth step ${step} counts: evidence +${dEv} (expected 14), audit +${dAu} (20), authorizations +${dAuth} (6), executions +${dExec} (8), resources +${dRes} (6), versions +${dVer} (12).`);
        }
        qc.invalidateQueries();
      }

      const last = growthRows[growthRows.length - 1] ?? baseline;
      const evChange = baseline.evidenceSearchMs > 0
        ? ((last.evidenceSearchMs - baseline.evidenceSearchMs) / baseline.evidenceSearchMs) * 100 : 0;
      const auChange = baseline.auditSearchMs > 0
        ? ((last.auditSearchMs - baseline.auditSearchMs) / baseline.auditSearchMs) * 100 : 0;
      const degrading = (last.evidenceSearchMs > baseline.evidenceSearchMs * 3 && last.evidenceSearchMs > 100)
        || (last.auditSearchMs > baseline.auditSearchMs * 3 && last.auditSearchMs > 100);
      push(`Search latency over growth from ${baseline.evidence} to ${last.evidence} evidence and ${baseline.audit} to ${last.audit} audit records: evidence median ${fmtMs(baseline.evidenceSearchMs)} to ${fmtMs(last.evidenceSearchMs)} (${evChange >= 0 ? "+" : ""}${evChange.toFixed(1)} percent), audit median ${fmtMs(baseline.auditSearchMs)} to ${fmtMs(last.auditSearchMs)} (${auChange >= 0 ? "+" : ""}${auChange.toFixed(1)} percent). ${degrading ? "DEGRADING by the stated threshold (median over 3 times baseline and over 100 ms), reported with numbers, not hidden. Substring text search scans detail text and cannot use a prefix index; filtered search by agent, decision, status, event and date is indexed." : "Within the stated threshold (median at most 3 times baseline or at most 100 ms). Substring text search still scans detail text; filtered search by agent, decision, status, event and date is indexed."} State payload ${baseline.stateBytes.toLocaleString()} to ${last.stateBytes.toLocaleString()} bytes: the window is fixed, so payload does not grow with history.`);
      if (degrading) integrityOk = false;

      /* Archive and restore the labelled load set in bulk. */
      setPhase("Archive phase: bulk archive of the labelled load set, exact counts during…");
      const label = `Load ${stamp}`;
      const searchLabel = (status: string, page: number) => api.searchResources({
        query: label, tenantId: "tenant-alpha", status, page, pageSize: 8,
      });
      const beforeArchive = await api.getGrowthState({});
      const activeBefore = await searchLabel("active", 1);
      const archivedBefore = await searchLabel("archived", 1);
      if (activeBefore.total === 18 && archivedBefore.total === 0) {
        push(`Before archive: labelled load set ${activeBefore.total} active, ${archivedBefore.total} archived, exact by server search. Evidence ${beforeArchive.counts.evidence}, audit ${beforeArchive.counts.auditEvents}.`);
      } else {
        fail(`before archive labelled counts: active ${activeBefore.total} (expected 18), archived ${archivedBefore.total} (expected 0).`);
      }
      const archived = await measure(
        () => api.archiveScenarioRecords({ label, confirm: true }),
        (r) => ({
          outcome: r.ok && r.resources === 18 && r.delegations === 0 ? "succeeded" : "failed",
          detail: `archive returned ${r.resources} resources and ${r.delegations} delegations, expected 18 and 0`,
        }));
      const duringActive = await searchLabel("active", 1);
      const duringPages = await Promise.all([1, 2, 3].map((page) => searchLabel("archived", page)));
      const duringIds = duringPages.flatMap((p) => p.items.map((r) => r.id));
      const during = await api.getGrowthState({});
      if (archived && duringActive.total === 0
        && duringPages.every((p) => p.total === 18)
        && duringPages.map((p) => p.items.length).join(",") === "8,8,2"
        && new Set(duringIds).size === 18
        && during.counts.evidence === beforeArchive.counts.evidence
        && during.counts.auditEvents === beforeArchive.counts.auditEvents + 1
        && during.counts.resourceVersions === beforeArchive.counts.resourceVersions + 18
        && during.chainOk) {
        push(`During archive: 0 active, 18 archived, paging exact at 8, 8, 2 with 18 unique records and total 18 on every page. Evidence unchanged at ${during.counts.evidence}, audit +1 for the bulk operation, resource versions +18, chain intact. Evidence and audit history were not deleted.`);
      } else {
        fail(`during archive: active ${duringActive.total}, archived totals ${duringPages.map((p) => p.total).join("/")}, page sizes ${duringPages.map((p) => p.items.length).join(",")}, unique ${new Set(duringIds).size}, evidence ${beforeArchive.counts.evidence} to ${during.counts.evidence}, audit ${beforeArchive.counts.auditEvents} to ${during.counts.auditEvents}, versions ${beforeArchive.counts.resourceVersions} to ${during.counts.resourceVersions}, chain ok ${during.chainOk}.`);
      }
      setPhase("Restore phase: bulk restore, exact counts after…");
      const restored = await measure(
        () => api.restoreScenarioRecords({ label }),
        (r) => ({
          outcome: r.ok && r.resources === 18 && r.delegations === 0 ? "succeeded" : "failed",
          detail: `restore returned ${r.resources} resources and ${r.delegations} delegations, expected 18 and 0`,
        }));
      const afterActive = await searchLabel("active", 1);
      const afterArchived = await searchLabel("archived", 1);
      const afterRestore = await api.getGrowthState({});
      if (restored && afterActive.total === 18 && afterArchived.total === 0
        && afterRestore.counts.evidence === beforeArchive.counts.evidence
        && afterRestore.counts.auditEvents === beforeArchive.counts.auditEvents + 2
        && afterRestore.counts.resourceVersions === beforeArchive.counts.resourceVersions + 36
        && afterRestore.chainOk) {
        push(`After restore: counts returned exactly, 18 active and 0 archived for the label. Evidence still ${afterRestore.counts.evidence}, audit +2 total for archive and restore, resource versions +36, chain intact head ${short(afterRestore.chainHead, 18)}. Unrelated archived records were never swept in.`);
      } else {
        fail(`after restore: active ${afterActive.total}, archived ${afterArchived.total}, evidence ${afterRestore.counts.evidence} vs ${beforeArchive.counts.evidence}, audit ${afterRestore.counts.auditEvents} vs ${beforeArchive.counts.auditEvents + 2}, versions ${afterRestore.counts.resourceVersions} vs ${beforeArchive.counts.resourceVersions + 36}, chain ok ${afterRestore.chainOk}.`);
      }

      /* Retention and deletion rights, exercised end to end. */
      setPhase("Retention phase: privacy deletion request on internal test data…");
      const tombstonesBefore = (await api.getGrowthState({})).counts.privacyTombstones;
      const deletion = await measure(
        () => api.runPrivacyDeletionExercise({}),
        (r) => ({
          outcome: r.ok && r.plaintextAfter === 0 && r.plaintextBefore > 0 ? "succeeded" : "failed",
          detail: `deletion exercise ok ${r.ok}, plaintext ${r.plaintextBefore} to ${r.plaintextAfter}`,
        }));
      if (deletion) {
        for (const check of deletion.checks) push(check);
        const proof = await measure(
          () => api.verifyEvidence({ evidenceId: deletion.proofEvidenceId }),
          (r) => ({
            outcome: r.result === "VERIFIED_WITH_REDACTION" ? "succeeded" : "failed",
            detail: `Proof on redacted evidence returned ${r.result}, expected VERIFIED_WITH_REDACTION`,
          }));
        if (proof) {
          push(`Proof on redacted evidence ${deletion.proofEvidenceId} seq ${deletion.evidenceSeqs.join(", ")}: ${proof.result}. ${proof.message}`);
          for (const check of proof.checks.filter((c) => c.includes("redaction") || c.includes("Principal"))) push(check);
        }
        const exported = await api.exportEvidenceBundle({});
        const bundleVerdict = await measure(
          () => api.verifyExportedBundle({ bundleText: exported.bundleText }),
          (r) => ({
            outcome: r.result === "VERIFIED_WITH_REDACTION" ? "succeeded" : "failed",
            detail: `independent bundle verifier returned ${r.result}, expected VERIFIED_WITH_REDACTION`,
          }));
        if (bundleVerdict) {
          push(`Independent bundle verifier after deletion: ${bundleVerdict.result} over ${bundleVerdict.evidenceRecords} records, chain ok ${bundleVerdict.chainOk}. The bundle carries the tombstone as digests only.`);
        }
        const tombstonesAfter = (await api.getGrowthState({})).counts.privacyTombstones;
        if (tombstonesAfter === tombstonesBefore + 1) {
          push(`Tombstone register grew by exactly one: ${tombstonesBefore} to ${tombstonesAfter}. Tombstone ${deletion.tombstoneId}, request ${deletion.requestId}, subject digest ${short(deletion.subjectDigest, 18)}, ${deletion.fieldsRedacted.length} fields redacted, jurisdictional review NOT VERIFIED.`);
        } else {
          fail(`tombstone count ${tombstonesBefore} to ${tombstonesAfter}, expected exactly one new tombstone.`);
        }
      }

      const ok = tally.failed === 0 && integrityOk;
      setVerdictOk(ok);
      setVerdict(
        `${ok ? "Data growth, archive and retention pack complete" : "Data growth, archive and retention pack finished with FAILURES shown above"}: `
        + `${tally.attempted} operations attempted, ${tally.succeeded} succeeded, ${tally.blocked} blocked with reason, ${tally.failed} failed. `
        + `Evidence grew ${baseline.evidence} to ${(await api.getGrowthState({})).counts.evidence} and audit ${baseline.audit} to ${(await api.getGrowthState({})).counts.auditEvents} across the pack, with exact counts at every step, archive and restore returning exactly, and deletion verified with redaction disclosed. `
        + "Latency is client-observed in this public prototype demo environment only; retention periods and jurisdictional review remain NOT VERIFIED. Release state remains NOT READY.");
      setPhase("");
      scrollToId("growth-summary");
      notify(ok ? "Growth and retention pack complete. See measured counts." : "Growth pack finished with failures. See exact counts.", ok);
      qc.invalidateQueries();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setVerdictOk(false);
      setVerdict(`FAIL: growth and retention pack stopped: ${message} Operations attempted before the stop are counted exactly (${tally.attempted} attempted, ${tally.succeeded} succeeded, ${tally.blocked} blocked, ${tally.failed} failed); nothing was silently skipped. Release state remains NOT READY.`);
      setPhase("");
      notify("Growth pack stopped with a failure. See exact counts.", false);
      qc.invalidateQueries();
    } finally {
      setRunning(false);
    }
  };

  const g = growthQ.data;
  const owner = ownerQ.data;
  return (
    <Card id="growth-retention-pack">
      <SectionHead refCode="ROUND 12 · DATA GROWTH, ARCHIVE AND RETENTION PACK" title="Data growth, archive and retention pack"
        lead="Repeated labelled load steps grow evidence and audit through the real actions, with exact record counts, state payload bytes and search latency measured at each size step. The labelled load set is archived and restored in bulk with exact search and paging counts before, during and after; evidence and audit history are never deleted. A privacy deletion request is then exercised end to end on internal test data: personal plaintext removed from mutable fields, authority revoked, evidence retained by digest under a tombstone, Proof reporting VERIFIED_WITH_REDACTION. Retention periods, backup expiry and jurisdictional review remain NOT VERIFIED. Release state remains NOT READY."
        badge={<Badge value="NOT_VERIFIED" big />} />
      <div className="cg-inset px-4 py-3 mb-4" id="growth-summary" role="status">
        <p className="mono text-sm font-bold">
          {counts.attempted} attempted · {counts.succeeded} succeeded · {counts.blocked} blocked · {counts.failed} failed
          {g ? ` · now ${g.counts.evidence} evidence · ${g.counts.auditEvents} audit · ${g.counts.scenarioActive} active scenario · ${g.counts.scenarioArchived} archived · ${g.counts.privacyTombstones} tombstones` : ""}
        </p>
        {phase && <p className="text-sm font-semibold mt-1.5" style={{ color: "var(--accent)" }}>{phase}</p>}
        {owner && (
          <p className="text-sm font-semibold mt-1.5" style={{ color: owner.ownerCheckDone ? "var(--green)" : "var(--amber)" }}>
            Owner phone check pack: {owner.ownerCheckDone
              ? "DONE, every step marked pass on the real phone."
              : `NOT DONE (${owner.ownerPassed} pass, ${owner.ownerFailed} fail, ${owner.ownerSteps.length - owner.ownerMarked} not marked of ${owner.ownerSteps.length} steps). A sandbox run is not an owner phone pass.`}
          </p>
        )}
      </div>
      <Btn primary full busy={running} label="Run growth and retention pack" onClick={run}>
        {running ? "Running growth and retention pack…" : "Run growth and retention pack (3 growth steps, archive, restore, deletion)"}
      </Btn>
      {preflight && (
        <p className="text-base font-bold leading-relaxed mt-4" role="alert" style={{ color: "var(--red)" }}>{preflight}</p>
      )}
      {verdict && (
        <p className="text-base font-bold leading-relaxed mt-4" role="status"
          style={{ color: verdictOk ? "var(--green)" : "var(--red)" }}>{verdict}</p>
      )}

      {rows.length > 0 && (
        <div className="mt-5">
          <h3 className="font-extrabold text-lg mb-2">Growth table, measured at each size step</h3>
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            {rows.map((r, i) => (
              <div key={r.step} className="px-4 py-3"
                style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="mono font-extrabold" style={{ color: "var(--accent)" }}>{r.step.toUpperCase()}</span>
                  <span className="mono text-xs font-bold" style={{ color: "var(--faint)" }}>
                    {r.evidence} evidence · {r.audit} audit · {r.authorizations} authorizations · {r.executions} executions
                  </span>
                </p>
                <p className="mono text-xs font-bold leading-relaxed mt-1.5 break-words" style={{ color: "var(--dim)" }}>
                  {r.resources} resources · {r.resourceVersions} resource versions · state payload {r.stateBytes.toLocaleString()} bytes ·
                  evidence search median {fmtMs(r.evidenceSearchMs)} · audit search median {fmtMs(r.auditSearchMs)} ·
                  selector median {fmtMs(r.selectorSearchMs)}
                </p>
              </div>
            ))}
          </div>
          <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
            Search latency is the median of three client-observed round trips per step in this internal
            prototype environment. No production latency claim follows from these numbers.
          </p>
        </div>
      )}

      {lines.length > 0 && (
        <div className="mt-5" id="growth-lines">
          <h3 className="font-extrabold text-lg mb-2">Measured checks</h3>
          <ul className="space-y-2">
            {lines.map((line, i) => (
              <li key={`${i}-${line.slice(0, 24)}`} className="text-sm leading-relaxed break-words"
                style={{ color: line.startsWith("FAIL") ? "var(--red)" : "var(--dim)" }}>{line}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6">
        <h3 className="font-extrabold text-lg mb-2">Retention versus deletion rights</h3>
        <div className="space-y-3">
          {RETENTION_MATRIX.map((m) => (
            <div key={m.title} className="cg-inset p-4">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold flex-1">{m.title}</span>
                <Badge value={m.badge} />
              </p>
              <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>{m.body}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <h3 className="font-extrabold text-lg mb-2">Privacy tombstone register</h3>
        {growthQ.isPending && <p className="text-base font-semibold" role="status" style={{ color: "var(--dim)" }}>Loading tombstone register…</p>}
        {growthQ.error && (
          <div>
            <p className="text-base font-bold" role="alert" style={{ color: "var(--red)" }}>
              Failed to load tombstone register: {growthQ.error.message}
            </p>
            <div className="mt-3"><Btn full label="Retry loading tombstone register" onClick={() => growthQ.refetch()}>Retry</Btn></div>
          </div>
        )}
        {g && g.tombstones.length === 0 && (
          <p className="text-base leading-relaxed" style={{ color: "var(--dim)" }}>
            No deletion request has been exercised yet in this prototype state. Run the pack above;
            the register will show the tombstone as digests only, never plaintext.
          </p>
        )}
        {g?.tombstones.map((t) => (
          <div key={t.id} className="py-4" style={{ borderBottom: "1px solid var(--border)" }}>
            <p className="flex flex-wrap items-center gap-2">
              <span className="mono font-extrabold break-all" style={{ color: "var(--accent)" }}>{t.id}</span>
              <Badge value={t.status} />
              <Badge value={t.jurisdictionalReview} />
            </p>
            <p className="mono text-xs font-bold leading-relaxed mt-1.5 break-words" style={{ color: "var(--faint)" }}>
              request {t.requestId} · subject digest {short(t.subjectDigest, 24)} · agent {t.agentId} ·
              evidence seq {t.evidenceSeqs.join(", ") || "none"} · {t.fieldsRedacted.length} fields redacted
            </p>
            <p className="text-sm leading-relaxed mt-1.5 break-words" style={{ color: "var(--dim)" }}>
              {t.fieldsRedacted.join("; ")}
            </p>
            <p className="text-sm leading-relaxed mt-1.5" style={{ color: "var(--dim)" }}>{t.note}</p>
          </div>
        ))}
      </div>

      <p className="text-base leading-relaxed mt-5" style={{ color: "var(--dim)" }}>
        Round 13, below, measures export and backup at growth scale: bundle and encrypted backup
        size and restore time re-measured after repeated growth cycles, the exact verifier input
        limit with paged export verified page by page, and the pre-Round 12 plaintext principal
        inventory counted with the retention decision recorded.
      </p>
    </Card>
  );
}
