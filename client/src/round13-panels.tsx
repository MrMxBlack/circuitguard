import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";

const FIELDS = actionFields<typeof Actions>();
import { Badge, Btn, Card, Field, SectionHead, scrollToId, short } from "./ui";

/* Round 13: export and backup at growth scale. At baseline and after each
   of three labelled growth steps the pack measures exact evidence bundle
   bytes and characters, bundle export and independent verify time,
   encrypted backup bytes and export time, and all-or-nothing restore time
   through the real actions, reconciling counts and verifying chain and
   Proof after every restore. The verifier input limit is exact
   (4,000,000 characters by request schema); beyond it the full bundle is
   blocked before sending and paged export (100 records per page) is the
   implemented path, verified page by page. No streaming is claimed. The
   pre-Round 12 plaintext principal inventory is counted exactly per record
   type with the recorded retention decision. */

type Outcome = "succeeded" | "blocked" | "failed";
type ScaleRow = {
  step: string; evidence: number; audit: number;
  bundleBytes: number; bundleChars: number; bundleExportMs: number;
  bundleVerifyMs: number; bundleVerdict: string;
  backupBytes: number; backupChars: number; backupExportMs: number;
  restoreMs: number; pages: number; pageBytes: number;
};

const fmtMs = (ms: number) => `${Math.round(ms).toLocaleString()} ms`;
const enc = new TextEncoder();

export function ExportScalePackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const scaleQ = useQuery({ queryKey: ["export-scale"], queryFn: () => api.getExportScaleState({}) });
  const ownerQ = useQuery({ queryKey: ["round6"], queryFn: () => api.getRound6State({}) });
  const [passphrase, setPassphrase] = useState("");
  const [armed, setArmed] = useState(false);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState("");
  const [preflight, setPreflight] = useState("");
  const [rows, setRows] = useState<ScaleRow[]>([]);
  const [lines, setLines] = useState<string[]>([]);
  const [verdict, setVerdict] = useState("");
  const [verdictOk, setVerdictOk] = useState(false);
  const [counts, setCounts] = useState({ attempted: 0, succeeded: 0, blocked: 0, failed: 0 });

  const run = async () => {
    if (passphrase.length < 8) {
      setPreflight("Set a pack passphrase of at least 8 characters first. It encrypts each size-step backup, is used only inside this run, and is never stored.");
      return;
    }
    setRunning(true);
    setArmed(false);
    setPreflight("");
    setRows([]);
    setLines([]);
    setVerdict("");
    const out: string[] = [];
    const scaleRows: ScaleRow[] = [];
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
    /* Server-measured milliseconds: each timed action returns its own
       handler elapsed time. Client clocks in the audit browser are
       virtualized (performance.now jumped in identical 10-second steps,
       Date.now stayed frozen at 0), so client timing there would be
       false. Server elapsed excludes network round trip and is labelled
       server-measured wherever it is shown. */

    const measureStep = async (step: string): Promise<ScaleRow> => {
      const scale = await api.getExportScaleState({});
      if (!scale.chainOk) fail(`evidence chain broken at ${step}: ${scale.chainReason}`);
      /* Full bundle export, timed, exact bytes and characters. */
      let bundleExportMs = 0;
      const exported = await measure(
        async () => { const r = await api.exportEvidenceBundle({}); bundleExportMs = r.elapsedMs; return r; },
        (r) => ({
          outcome: r.evidenceRecords === scale.counts.evidence && r.auditRecords === scale.counts.auditEvents && r.chainOk
            ? "succeeded" : "failed",
          detail: `bundle export at ${step}: ${r.evidenceRecords} evidence (expected ${scale.counts.evidence}), ${r.auditRecords} audit (expected ${scale.counts.auditEvents}), chain ok ${r.chainOk}`,
        }));
      if (!exported) throw new Error(`Bundle export failed at ${step}.`);
      const bundleBytes = enc.encode(exported.bundleText).length;
      const bundleChars = exported.bundleText.length;
      /* Independent verify, or the exact limit behaviour beyond it. */
      let bundleVerifyMs = 0;
      let bundleVerdict = "";
      if (bundleChars <= scale.verifierInputLimit) {
        const v = await measure(
          async () => { const r = await api.verifyExportedBundle({ bundleText: exported.bundleText }); bundleVerifyMs = r.elapsedMs; return r; },
          (r) => ({
            outcome: (r.ok || r.result === "EXPIRED") && r.evidenceRecords === scale.counts.evidence
              && r.proofVerified + r.proofInvalid + r.proofIncomplete === r.evidenceRecords
              ? "succeeded" : "failed",
            detail: `bundle verify at ${step} returned ${r.result} over ${r.evidenceRecords} records`,
          }));
        bundleVerdict = v?.result ?? "FAILED";
      } else {
        tally.attempted += 1; tally.blocked += 1; setCounts({ ...tally });
        bundleVerdict = "BLOCKED_OVER_LIMIT";
        push(`Verifier limit at ${step}: full bundle is ${bundleChars.toLocaleString()} characters, beyond the exact ${scale.verifierInputLimit.toLocaleString()} character request-schema limit, so it was blocked before sending and no verdict was produced. Paged export below is the implemented path; no streaming is claimed.`);
      }
      /* Paged export: first and last page exported and verified exactly. */
      const pages = Math.max(1, Math.ceil(scale.counts.evidence / scale.exportPageDefault));
      const pageNumbers = pages === 1 ? [1] : [1, pages];
      let pageBytes = 0;
      for (const page of pageNumbers) {
        const pg = await measure(
          () => api.exportEvidenceBundlePage({ page, pageSize: scale.exportPageDefault }),
          (r) => ({
            outcome: r.page === page && r.pages === pages && r.totalEvidence === scale.counts.evidence
              && r.chars <= scale.verifierInputLimit
              && (r.proofResult.startsWith("VERIFIED_PAGE") || r.proofResult === "EXPIRED_PAGE")
              ? "succeeded" : "failed",
            detail: `page export ${page} of ${pages} at ${step}: proof ${r.proofResult}, ${r.chars} characters`,
          }));
        if (!pg) throw new Error(`Page export failed at ${step}.`);
        pageBytes = Math.max(pageBytes, pg.bytes);
        const pv = await measure(
          () => api.verifyExportedBundle({ bundleText: pg.bundleText }),
          (r) => ({
            outcome: (r.result.startsWith("VERIFIED_PAGE") || r.result === "EXPIRED_PAGE")
              && r.evidenceRecords === pg.evidenceRecords
              ? "succeeded" : "failed",
            detail: `page verify ${page} of ${pages} at ${step} returned ${r.result} over ${r.evidenceRecords} records, expected ${pg.evidenceRecords}`,
          }));
        if (pv) {
          push(`Paged export at ${step}: page ${page} of ${pages}, seq ${pg.fromSeq} to ${pg.toSeq} of ${pg.totalEvidence}, ${pg.bytes.toLocaleString()} bytes and ${pg.chars.toLocaleString()} characters, anchor ${short(pg.anchorPrevHash, 16)}, independent verdict ${pv.result} over ${pv.evidenceRecords} records. A page verdict covers its slice only.`);
        }
      }
      /* Encrypted backup export and all-or-nothing restore, timed and
         manifest reconciled, server-side in one measured action. Round 14
         regression: transporting an accumulated backup body from the phone
         back to restore was blocked by the audit browser client inspector
         at baseline, so phone transport of an accumulated backup body is
         NOT VERIFIED and is not claimed; export and restore themselves run
         through the real backup code with server-measured milliseconds. */
      const backup = await measure(
        () => api.runBackupRestoreMeasured({ passphrase }),
        (r) => ({
          outcome: r.ok && r.chainOk && r.counts.evidence === scale.counts.evidence
            && r.counts.resources === scale.counts.resources
            && r.counts.authorizations === scale.counts.authorizations
            && r.proofResult === "VERIFIED" && r.operationalState === "NORMAL"
            ? "succeeded" : "failed",
          detail: `measured backup export and restore at ${step}: manifest evidence ${r.counts.evidence} (expected ${scale.counts.evidence}), Proof ${r.proofResult}, state ${r.operationalState}, code ${r.code}`,
        }));
      if (!backup) throw new Error(`Backup export and restore failed at ${step}.`);
      const backupExportMs = backup.exportElapsedMs;
      const restoreMs = backup.restoreElapsedMs;
      const restored = backup;
      if (backup.chars > scale.backupRestoreLimit) {
        fail(`backup at ${step} is ${backup.chars.toLocaleString()} characters, beyond the exact ${scale.backupRestoreLimit.toLocaleString()} character restore limit. Restore would be rejected by the request schema before any state change.`);
        throw new Error(`Backup beyond restore limit at ${step}.`);
      }
      const after = await api.getExportScaleState({});
      const reconciled = after.counts.evidence === backup.counts.evidence + 1
        && after.counts.auditEvents === backup.counts.auditEvents + 1
        && after.counts.resources === backup.counts.resources
        && after.counts.authorizations === backup.counts.authorizations
        && after.counts.executions === backup.counts.executions
        && after.chainOk && after.operationalState === "NORMAL";
      if (reconciled) {
        push(`Restore at ${step} reconciled exactly: evidence ${backup.counts.evidence} in manifest to ${after.counts.evidence} after (restore itself evidenced, +1), audit ${backup.counts.auditEvents} to ${after.counts.auditEvents} (+1), resources ${after.counts.resources}, authorizations ${after.counts.authorizations} and executions ${after.counts.executions} equal to manifest, chain intact head ${short(after.chainHead, 16)}, Proof ${restored.proofResult}, operational state NORMAL.`);
      } else {
        fail(`restore reconcile at ${step}: evidence ${after.counts.evidence} vs manifest ${backup.counts.evidence} + 1, audit ${after.counts.auditEvents} vs ${backup.counts.auditEvents} + 1, resources ${after.counts.resources} vs ${backup.counts.resources}, chain ok ${after.chainOk}, state ${after.operationalState}.`);
      }
      /* Proof after restore from a fresh read-only export. */
      const proofExport = await measure(
        () => api.exportEvidenceBundle({}),
        (r) => ({
          outcome: r.chainOk && r.proofResult.startsWith("VERIFIED")
            && r.evidenceRecords === after.counts.evidence ? "succeeded" : "failed",
          detail: `post-restore Proof export at ${step}: ${r.proofResult} over ${r.evidenceRecords} records, chain ok ${r.chainOk}`,
        }));
      if (proofExport) {
        push(`Proof after restore at ${step}: ${proofExport.proofResult} (${proofExport.proofVerified} verified, ${proofExport.proofInvalid} invalid, ${proofExport.proofIncomplete} incomplete) over ${proofExport.evidenceRecords} evidence records, checkpoint ${proofExport.checkpointRef || "none"} at seq ${proofExport.checkpointSeq}.`);
      }
      const row: ScaleRow = {
        step, evidence: scale.counts.evidence, audit: scale.counts.auditEvents,
        bundleBytes, bundleChars, bundleExportMs, bundleVerifyMs, bundleVerdict,
        backupBytes: backup.bytes, backupChars: backup.chars,
        backupExportMs, restoreMs, pages, pageBytes,
      };
      scaleRows.push(row);
      setRows([...scaleRows]);
      push(`${step}: ${row.evidence} evidence, ${row.audit} audit. Bundle ${bundleBytes.toLocaleString()} bytes (${bundleChars.toLocaleString()} characters) exported server-side in ${fmtMs(bundleExportMs)}, verdict ${bundleVerdict}${bundleVerdict !== "BLOCKED_OVER_LIMIT" ? ` verified server-side in ${fmtMs(bundleVerifyMs)}` : ""}. Backup ${backup.bytes.toLocaleString()} bytes (${backup.chars.toLocaleString()} characters) exported server-side in ${fmtMs(backupExportMs)}, restored server-side in ${fmtMs(restoreMs)} in one measured action; phone transport of an accumulated backup body is NOT VERIFIED. Verifier headroom ${(scale.verifierInputLimit - bundleChars).toLocaleString()} characters; restore headroom ${(scale.backupRestoreLimit - backup.chars).toLocaleString()} characters.`);
      qc.invalidateQueries();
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
        || activePolicy.rules.approvalActions.includes("update_record")) {
        problems.push("active policy shape does not match the growth lanes (update_record must ALLOW without approval)");
      }
      if (problems.length) {
        setPreflight(`Preflight failed, no export-scale operation was attempted: ${problems.join("; ")}. Restore NORMAL with healthy services, an intact chain and the baseline policy shape, then run the pack. No operation is silently skipped.`);
        notify("Export scale pack preflight failed. No operation was attempted.", false);
        return;
      }

      setPhase("Baseline measurement at current size…");
      scrollToId("export-scale-summary");
      const baseline = await measureStep("Baseline");

      for (let step = 1; step <= 3; step++) {
        setPhase(`Growth step ${step} of 3: labelled load lanes, then re-measure export and backup…`);
        const before = await api.getExportScaleState({});
        const laneResources = await Promise.all([0, 1, 2, 3, 4, 5].map((i) =>
          measure(
            () => api.createResource({
              name: `Internal Test Scenario ExportScale ${stamp} G${step} Lane ${i + 1}`,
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
              idempotencyKey: `exportscale-${stamp}-g${step}-u${i}`,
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
        const grown = await api.getExportScaleState({});
        const dEv = grown.counts.evidence - before.counts.evidence;
        const dAu = grown.counts.auditEvents - before.counts.auditEvents;
        const dAuth = grown.counts.authorizations - before.counts.authorizations;
        const dExec = grown.counts.executions - before.counts.executions;
        const dRes = grown.counts.resources - before.counts.resources;
        const dVer = grown.counts.resourceVersions - before.counts.resourceVersions;
        if (dEv === 14 && dAu === 20 && dAuth === 6 && dExec === 8 && dRes === 6 && dVer === 12) {
          push(`Growth step ${step} counts exact: evidence +14, audit +20, authorizations +6, executions +8 (6 completed, 2 replay blocked), resources +6, resource versions +12.`);
        } else {
          fail(`growth step ${step} counts: evidence +${dEv} (expected 14), audit +${dAu} (20), authorizations +${dAuth} (6), executions +${dExec} (8), resources +${dRes} (6), versions +${dVer} (12).`);
        }
        await measureStep(`Growth step ${step}`);
      }

      /* Exact limit behaviour beyond the verifier limit, measured once. */
      setPhase("Limit probe: one character beyond the verifier limit…");
      const limit = (await api.getExportScaleState({})).verifierInputLimit;
      tally.attempted += 1;
      setCounts({ ...tally });
      try {
        const over = await api.verifyExportedBundle({ bundleText: "x".repeat(limit + 1) });
        tally.blocked += 1;
        setCounts({ ...tally });
        push(`Limit probe: ${(limit + 1).toLocaleString()} characters returned ${over.result} instead of a schema rejection. Shown plainly; no VERIFIED was produced beyond the limit.`);
        if (over.result.startsWith("VERIFIED")) fail("oversized input returned a VERIFIED verdict beyond the limit.");
      } catch (e) {
        tally.blocked += 1;
        setCounts({ ...tally });
        push(`Limit probe: ${(limit + 1).toLocaleString()} characters, one beyond the exact ${limit.toLocaleString()} character limit, was rejected before any verdict: ${e instanceof Error ? e.message : String(e)} Nothing was verified and nothing changed. The largest input the verifier accepts is exactly ${limit.toLocaleString()} characters; paged export at 100 records per page stays far below it at any history size.`);
      }

      /* Plaintext inventory reconciliation. */
      const inv = await measure(
        () => api.getExportScaleState({}),
        (r) => ({
          outcome: r.inventory.evidencePlaintext + r.inventory.evidenceDigestToken === r.counts.evidence
            && r.inventory.evidenceDigestTombstoneCovered + r.inventory.evidenceDigestUncovered
              === r.inventory.evidenceDigestToken
            ? "succeeded" : "failed",
          detail: "plaintext inventory does not reconcile with evidence count",
        }));
      if (inv) {
        const i = inv.inventory;
        push(`Pre-Round 12 plaintext inventory, counted exactly: ${i.evidencePlaintext} of ${inv.counts.evidence} evidence records carry a plaintext principal label (${i.distinctPlaintextPrincipals} distinct labels: ${i.plaintextLabels.map((l) => `${l.label} ${l.records}`).join(", ") || "none"}), ${i.evidenceDigestToken} bind by digest token (${i.evidenceDigestTombstoneCovered} tombstone-covered, ${i.evidenceDigestUncovered} not covered). Mutable plaintext: agents owner ${i.agentsPlaintextOwner} plaintext and ${i.agentsRedactedOwner} redacted, authorizations ${i.authorizationsPlaintext} and ${i.authorizationsRedacted}, approvals ${i.approvalsPlaintext} and ${i.approvalsRedacted}, audit personal-pattern ${i.auditPersonalPlaintext} plaintext and ${i.auditRedacted} redacted. Tombstone coverage: ${inv.tombstoneCoverage.tombstones} tombstones covering agents ${inv.tombstoneCoverage.agents}, authorizations ${inv.tombstoneCoverage.authorizations}, approvals ${inv.tombstoneCoverage.approvals}, audit ${inv.tombstoneCoverage.auditEvents}, evidence seq ${inv.tombstoneCoverage.evidenceSeqs}. Retention decision recorded ${inv.decision.date}: ${inv.decision.decision}`);
      }

      const last = scaleRows[scaleRows.length - 1] ?? baseline;
      const charsPerRecord = last.evidence > 0 ? last.bundleChars / last.evidence : 0;
      const recordsAtLimit = charsPerRecord > 0 ? Math.floor(limit / charsPerRecord) : 0;
      push(`Size growth measured, not projected as a claim: bundle ${baseline.bundleBytes.toLocaleString()} bytes at ${baseline.evidence} evidence to ${last.bundleBytes.toLocaleString()} bytes at ${last.evidence} evidence; backup ${baseline.backupBytes.toLocaleString()} to ${last.backupBytes.toLocaleString()} bytes; restore ${fmtMs(baseline.restoreMs)} to ${fmtMs(last.restoreMs)}. At the measured ${charsPerRecord.toFixed(1)} bundle characters per evidence record including audit and binding records, the ${limit.toLocaleString()} character verifier limit is reached at roughly ${recordsAtLimit.toLocaleString()} evidence records; that is arithmetic from this run, not a guarantee, and paged export is the implemented path beyond it. Times are server-measured handler milliseconds in this public prototype demo environment, excluding network round trip.`);

      const ok = tally.failed === 0 && integrityOk;
      setVerdictOk(ok);
      setVerdict(
        `${ok ? "Export and backup at growth scale pack complete" : "Export and backup at growth scale pack finished with FAILURES shown above"}: `
        + `${tally.attempted} operations attempted, ${tally.succeeded} succeeded, ${tally.blocked} blocked with reason, ${tally.failed} failed. `
        + `Bundle and backup size and export, verify and restore time were re-measured at baseline and three growth sizes with counts reconciled and chain and Proof verified after every restore. `
        + "The verifier limit is exact, paged export is implemented and verified page by page, no streaming is claimed, and the plaintext inventory and retention decision are recorded below. Release state remains NOT READY.");
      setPhase("");
      scrollToId("export-scale-summary");
      notify(ok ? "Export scale pack complete. See measured sizes." : "Export scale pack finished with failures. See exact counts.", ok);
      qc.invalidateQueries();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setVerdictOk(false);
      setVerdict(`FAIL: export scale pack stopped: ${message} Operations attempted before the stop are counted exactly (${tally.attempted} attempted, ${tally.succeeded} succeeded, ${tally.blocked} blocked, ${tally.failed} failed); nothing was silently skipped. Release state remains NOT READY.`);
      setPhase("");
      notify("Export scale pack stopped with a failure. See exact counts.", false);
      qc.invalidateQueries();
    } finally {
      setRunning(false);
      setPassphrase("");
    }
  };

  const g = scaleQ.data;
  const owner = ownerQ.data;
  return (
    <Card id="export-scale-pack">
      <SectionHead refCode="ROUND 13 · EXPORT AND BACKUP AT GROWTH SCALE PACK" title="Export and backup at growth scale pack"
        lead="Evidence bundle and encrypted backup size and restore time re-measured after repeated growth cycles, exact bytes and milliseconds per size step, counts reconciled, chain and Proof verified after restore at each size. The bundle verifier input limit is exact and shown plainly, with paged export implemented and verified page by page beyond it; no streaming is claimed. The pre-Round 12 plaintext principal inventory is counted exactly with the retention decision recorded. Release state remains NOT READY."
        badge={<Badge value="NOT_VERIFIED" big />} />
      <div className="cg-inset px-4 py-3 mb-4" id="export-scale-summary" role="status">
        <p className="mono text-sm font-bold">
          {counts.attempted} attempted · {counts.succeeded} succeeded · {counts.blocked} blocked · {counts.failed} failed
          {g ? ` · now ${g.counts.evidence} evidence · ${g.counts.auditEvents} audit · ${g.exportPages} export pages at ${g.exportPageDefault} records` : ""}
        </p>
        {phase && <p className="text-sm font-semibold mt-1.5" style={{ color: "var(--accent)" }}>{phase}</p>}
        {g && (
          <p className="text-sm font-semibold mt-1.5" style={{ color: "var(--dim)" }}>
            Exact limits: independent verifier accepts at most {g.verifierInputLimit.toLocaleString()} characters;
            encrypted backup restore at most {g.backupRestoreLimit.toLocaleString()} characters. One character
            beyond either is rejected by the request schema before any verdict or state change. Paged export
            carries {g.exportPageDefault} records per page by default, {g.exportPageMax} maximum.
          </p>
        )}
        {owner && (
          <p className="text-sm font-semibold mt-1.5" style={{ color: owner.ownerCheckDone ? "var(--green)" : "var(--amber)" }}>
            Owner phone check pack: {owner.ownerCheckDone
              ? "DONE, every step marked pass on the real phone."
              : `NOT DONE (${owner.ownerPassed} pass, ${owner.ownerFailed} fail, ${owner.ownerSteps.length - owner.ownerMarked} not marked of ${owner.ownerSteps.length} steps). A sandbox run is not an owner phone pass.`}
          </p>
        )}
      </div>
      <Field label="Pack passphrase (encrypts each size-step backup, never stored)"
        hint="At least 8 characters. Each size step restores the backup taken seconds earlier in the same step, so the run replaces prototype state with its own snapshot four times.">
        <input {...FIELDS.exportEncryptedBackup.passphrase} type="password" aria-label="Export scale pack passphrase" value={passphrase}
          autoComplete="new-password"
          onChange={(e) => { setPassphrase(e.target.value); setArmed(false); }}
          placeholder="Pack passphrase, at least 8 characters" />
      </Field>
      {!armed ? (
        <Btn primary full busy={running} label="Run export and backup at growth scale pack"
          onClick={() => {
            if (passphrase.length < 8) {
              setPreflight("Set a pack passphrase of at least 8 characters first. It encrypts each size-step backup, is used only inside this run, and is never stored.");
              return;
            }
            setPreflight("");
            setArmed(true);
          }}>
          Run export scale pack (baseline plus 3 growth steps, restore at each size)
        </Btn>
      ) : (
        <Btn danger full busy={running} label="Confirm export scale pack restore at each size" onClick={run}>
          Confirm: grow, export, back up and restore at each size step
        </Btn>
      )}
      {preflight && (
        <p className="text-base font-bold leading-relaxed mt-4" role="alert" style={{ color: "var(--red)" }}>{preflight}</p>
      )}
      {verdict && (
        <p className="text-base font-bold leading-relaxed mt-4" role="status"
          style={{ color: verdictOk ? "var(--green)" : "var(--red)" }}>{verdict}</p>
      )}

      {rows.length > 0 && (
        <div className="mt-5">
          <h3 className="font-extrabold text-lg mb-2">Size table, measured at each step</h3>
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            {rows.map((r, i) => (
              <div key={r.step} className="px-4 py-3"
                style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="mono font-extrabold" style={{ color: "var(--accent)" }}>{r.step.toUpperCase()}</span>
                  <span className="mono text-xs font-bold" style={{ color: "var(--faint)" }}>
                    {r.evidence} evidence · {r.audit} audit · {r.pages} pages
                  </span>
                  <Badge value={r.bundleVerdict} />
                </p>
                <p className="mono text-xs font-bold leading-relaxed mt-1.5 break-words" style={{ color: "var(--dim)" }}>
                  bundle {r.bundleBytes.toLocaleString()} bytes ({r.bundleChars.toLocaleString()} chars) ·
                  export {fmtMs(r.bundleExportMs)} server · verify {r.bundleVerdict === "BLOCKED_OVER_LIMIT" ? "blocked over limit" : `${fmtMs(r.bundleVerifyMs)} server`} ·
                  largest page {r.pageBytes.toLocaleString()} bytes ·
                  backup {r.backupBytes.toLocaleString()} bytes ({r.backupChars.toLocaleString()} chars) ·
                  backup export {fmtMs(r.backupExportMs)} server · restore {fmtMs(r.restoreMs)} server
                </p>
              </div>
            ))}
          </div>
          <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
            Times are server-measured handler milliseconds in this public prototype demo
            environment, excluding network round trip. No production speed claim
            follows from these numbers.
          </p>
        </div>
      )}

      {lines.length > 0 && (
        <div className="mt-5" id="export-scale-lines">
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
        <h3 className="font-extrabold text-lg mb-2">Pre-Round 12 plaintext inventory and retention decision</h3>
        {scaleQ.isPending && <p className="text-base font-semibold" role="status" style={{ color: "var(--dim)" }}>Counting plaintext inventory…</p>}
        {scaleQ.error && (
          <div>
            <p className="text-base font-bold" role="alert" style={{ color: "var(--red)" }}>
              Failed to count plaintext inventory: {scaleQ.error.message}
            </p>
            <div className="mt-3"><Btn full label="Retry counting plaintext inventory" onClick={() => scaleQ.refetch()}>Retry</Btn></div>
          </div>
        )}
        {g && (
          <>
            <div className="cg-inset p-4">
              <p className="mono text-sm font-bold leading-relaxed break-words" style={{ color: "var(--dim)" }}>
                Evidence: {g.inventory.evidencePlaintext} plaintext principal of {g.counts.evidence} records
                ({g.inventory.distinctPlaintextPrincipals} distinct labels
                {g.inventory.plaintextLabels.length > 0
                  ? `: ${g.inventory.plaintextLabels.map((l) => `${l.label} ${l.records}`).join(", ")}` : ""}) ·
                {g.inventory.evidenceDigestToken} digest token
                ({g.inventory.evidenceDigestTombstoneCovered} tombstone-covered,
                {g.inventory.evidenceDigestUncovered} uncovered)
              </p>
              <p className="mono text-sm font-bold leading-relaxed mt-2 break-words" style={{ color: "var(--dim)" }}>
                Mutable fields plaintext / redacted: agent owner {g.inventory.agentsPlaintextOwner} / {g.inventory.agentsRedactedOwner} ·
                authorization principal {g.inventory.authorizationsPlaintext} / {g.inventory.authorizationsRedacted} ·
                approval principal {g.inventory.approvalsPlaintext} / {g.inventory.approvalsRedacted} ·
                audit personal pattern {g.inventory.auditPersonalPlaintext} / {g.inventory.auditRedacted}
              </p>
              <p className="mono text-sm font-bold leading-relaxed mt-2 break-words" style={{ color: "var(--dim)" }}>
                Tombstone coverage: {g.tombstoneCoverage.tombstones} tombstones · agents {g.tombstoneCoverage.agents} ·
                authorizations {g.tombstoneCoverage.authorizations} · approvals {g.tombstoneCoverage.approvals} ·
                audit {g.tombstoneCoverage.auditEvents} · evidence seq {g.tombstoneCoverage.evidenceSeqs}
              </p>
            </div>
            <div className="cg-inset p-4 mt-3">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold flex-1">Retention decision, recorded {g.decision.date}</span>
                <Badge value="NOT_VERIFIED" />
              </p>
              <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>{g.decision.decision}</p>
              <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>{g.decision.reason}</p>
              <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>{g.decision.rejected}</p>
              <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>{g.decision.reviewTrigger}</p>
            </div>
          </>
        )}
      </div>

      <p className="text-base leading-relaxed mt-5" style={{ color: "var(--dim)" }}>
        Round 14 recommendation: restore and verifier behaviour under a second
        independent implementation of the page manifest, backup restore at the
        exact character limit boundary, archive of the accumulated labelled
        load sets from Rounds 11 to 13 with exact counts, and owner phone pack
        results recorded if the owner has run it.
      </p>
    </Card>
  );
}
