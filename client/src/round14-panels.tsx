import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";

const FIELDS = actionFields<typeof Actions>();
import { Badge, Btn, Card, Field, SectionHead, scrollToId, short } from "./ui";

/* Round 14: second independent page manifest verifier, exact character
   limit boundary, and archive of the accumulated labelled load sets.
   The second verifier is a separate server code path that reads only the
   exported page texts in presented order and recomputes anchors, chain
   links, record hashes, prototype signatures and the checkpoint root.
   It is compared with the first verifier on intact, tampered, omitted
   page, reordered and redacted inputs with exact counts per input type.
   The verifier bundle limit is exercised at exactly 4,000,000 characters
   (accepted) and 4,000,001 (rejected before any verdict), and encrypted
   backup restore at exactly 8,000,000 characters with server-measured
   milliseconds and 8,000,001 rejected with state unchanged. Padding is
   trailing JSON whitespace and is disclosed as padding, not as a
   naturally grown file. Accumulated Round 11 to 13 labelled sets archive
   and restore by exact record ids with counts before, during and after;
   evidence is never deleted. Release state remains NOT READY. */

type Outcome = "succeeded" | "blocked" | "failed";
type Comparison = {
  type: string; caseName: string; first: string; second: string;
  expected: string; match: boolean; detail: string;
};
type PageExport = Awaited<ReturnType<typeof api.exportEvidenceBundlePage>>;

const fmtMs = (ms: number) => `${Math.round(ms).toLocaleString()} ms`;

export function Round14PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const stateQ = useQuery({ queryKey: ["round14"], queryFn: () => api.getRound14State({}) });
  const ownerQ = useQuery({ queryKey: ["round6"], queryFn: () => api.getRound6State({}) });
  const [passphrase, setPassphrase] = useState("");
  const [armed, setArmed] = useState(false);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState("");
  const [preflight, setPreflight] = useState("");
  const [lines, setLines] = useState<string[]>([]);
  const [comparisons, setComparisons] = useState<Comparison[]>([]);
  const [verdict, setVerdict] = useState("");
  const [verdictOk, setVerdictOk] = useState(false);
  const [counts, setCounts] = useState({ attempted: 0, succeeded: 0, blocked: 0, failed: 0 });

  const run = async () => {
    if (passphrase.length < 8) {
      setPreflight("Set a pack passphrase of at least 8 characters first. It encrypts the boundary backup, is used only inside this run, and is never stored.");
      return;
    }
    setRunning(true);
    setArmed(false);
    setPreflight("");
    setLines([]);
    setComparisons([]);
    setVerdict("");
    const out: string[] = [];
    const comps: Comparison[] = [];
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
    /* First verifier set verdict: verify each supplied page with the first
       verifier in presented order, then aggregate. Aggregation is pack
       code and is disclosed: INVALID if any page is INVALID or manifest
       page numbers do not ascend contiguously from page 1 in presented
       order, INCOMPLETE if fewer pages are supplied than the manifest
       promises or any page is INCOMPLETE, otherwise the page verdict. */
    const firstAggregate = async (
      pageTexts: string[],
      pageNos: number[],
      pagesPromised: number,
    ): Promise<string> => {
      const results: string[] = [];
      for (const text of pageTexts) {
        const v = await measure(
          () => api.verifyExportedBundle({ bundleText: text }),
          (r) => ({ outcome: "succeeded", detail: `first verifier returned ${r.result}` }));
        results.push(v?.result ?? "FAILED");
      }
      let orderOk = true;
      for (let i = 0; i < pageNos.length; i++) {
        if ((pageNos[i] ?? 0) !== i + 1) {
          /* A gap with ascending numbers is omission, handled below; a
             descent or repeat is reorder. */
          if (i > 0 && (pageNos[i] ?? 0) <= (pageNos[i - 1] ?? 0)) orderOk = false;
          if (i === 0 && (pageNos[0] ?? 0) < 1) orderOk = false;
        }
      }
      if (!orderOk || results.includes("INVALID")) return "INVALID";
      if (pageTexts.length < pagesPromised || results.includes("INCOMPLETE")
        || results.includes("FAILED") || results.includes("INDETERMINATE")) return "INCOMPLETE";
      if (results.includes("VERIFIED_PAGE_WITH_REDACTION")) return "VERIFIED_PAGE_WITH_REDACTION";
      if (results.includes("EXPIRED_PAGE")) return "EXPIRED_PAGE";
      return "VERIFIED_PAGE";
    };

    const compare = async (
      type: string,
      caseName: string,
      expected: string,
      firstTexts: string[],
      firstPageNos: number[],
      pagesPromised: number,
      secondTexts: string[],
    ) => {
      const first = await firstAggregate(firstTexts, firstPageNos, pagesPromised);
      const secondRun = await measure(
        () => api.verifyPageManifestSecond({ pageTexts: secondTexts }),
        (r) => ({ outcome: "succeeded", detail: `second verifier returned ${r.result}` }));
      const second = secondRun?.result ?? "FAILED";
      const match = first === second;
      const expectedOk = expected === "VERIFIED_PAGE*"
        ? (first.startsWith("VERIFIED_PAGE") || first === "EXPIRED_PAGE")
          && (second.startsWith("VERIFIED_PAGE") || second === "EXPIRED_PAGE")
        : first === expected && second === expected;
      if (!match) fail(`${caseName}: first verifier ${first}, second verifier ${second}. MISMATCH shown plainly, not hidden.`);
      if (!expectedOk) fail(`${caseName}: expected ${expected}, first verifier ${first}, second verifier ${second}.`);
      const detail = secondRun
        ? `second verifier: ${secondRun.pagesSupplied} of ${secondRun.pagesPromised} pages, ${secondRun.evidenceRecords} of ${secondRun.totalEvidence} records, seq ${secondRun.fromSeq} to ${secondRun.toSeq}, anchor ${short(secondRun.anchorPrevHash, 16)}, head ${short(secondRun.pageHeadHash, 16)}, checkpoint ${secondRun.checkpointRef || "none"} at seq ${secondRun.checkpointSeq} root ${secondRun.checkpointChecked ? (secondRun.checkpointRootOk ? "recomputed exact" : "MISMATCH") : "not rechecked from this set"}, redacted records ${secondRun.redactedRecords}, expired records ${secondRun.expiredRecords}, verified ${secondRun.proofVerified}, invalid ${secondRun.proofInvalid}, incomplete ${secondRun.proofIncomplete}, server ${fmtMs(secondRun.elapsedMs)}`
        : "second verifier call failed";
      comps.push({ type, caseName, first, second, expected, match, detail });
      setComparisons([...comps]);
      push(`${caseName}: first verifier ${first}, second verifier ${second}, ${match ? "MATCH" : "MISMATCH"}, expected ${expected}. ${detail}.`);
      return { first, second, secondRun };
    };

    const exportAllPages = async (label: string): Promise<PageExport[]> => {
      const st = await api.getRound14State({});
      const total = st.counts.evidence;
      const pageSize = Math.min(100, Math.max(10, Math.ceil(total / 4)));
      const pages = Math.max(1, Math.ceil(total / pageSize));
      const exported: PageExport[] = [];
      for (let page = 1; page <= pages; page++) {
        const pg = await measure(
          () => api.exportEvidenceBundlePage({ page, pageSize }),
          (r) => ({
            outcome: r.page === page && r.pages === pages && r.totalEvidence === total
              && (r.proofResult.startsWith("VERIFIED_PAGE") || r.proofResult === "EXPIRED_PAGE") ? "succeeded" : "failed",
            detail: `${label} page export ${page} of ${pages}: proof ${r.proofResult}, total ${r.totalEvidence} expected ${total}`,
          }));
        if (!pg) throw new Error(`${label} page export ${page} failed.`);
        exported.push(pg);
      }
      push(`${label}: exported ${pages} pages at ${pageSize} records per page over ${total} evidence records, seq ${exported[0]?.fromSeq} to ${exported[exported.length - 1]?.toSeq}, checkpoint ${exported[0]?.checkpointRef || "none"} at seq ${exported[0]?.checkpointSeq}, page sizes ${exported.map((p) => `${p.chars.toLocaleString()} chars`).join(", ")}.`);
      return exported;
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
        problems.push("active policy shape does not match the pack lanes (update_record must ALLOW without approval)");
      }
      if (problems.length) {
        setPreflight(`Preflight failed, no Round 14 operation was attempted: ${problems.join("; ")}. Restore NORMAL with healthy services, an intact chain and the baseline policy shape, then run the pack. No operation is silently skipped.`);
        notify("Round 14 pack preflight failed. No operation was attempted.", false);
        return;
      }
      scrollToId("round14-summary");

      /* Phase 1a: labelled Round 14 lanes so the page set is multi-page
         even in a fresh state, and so the archive phase always has this
         round's own set beside the accumulated Round 11 to 13 sets. */
      setPhase("Phase 1: labelled lanes, checkpoint and page export…");
      const beforeLanes = await api.getRound14State({});
      const laneResources = await Promise.all([0, 1, 2, 3, 4, 5].map((i) =>
        measure(
          () => api.createResource({
            name: `Internal Test Scenario Round14 ${stamp} Lane ${i + 1}`,
            tenantId: "tenant-alpha", kind: "ledger", value: 10000,
          }),
          (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }))));
      const resourceIds = laneResources.map((r) => r?.id ?? "");
      if (resourceIds.some((id) => !id)) throw new Error("Round 14 lane setup failed: a lane resource was not created.");
      const auths = await Promise.all(resourceIds.map((resourceId, i) =>
        measure(
          () => api.requestAuthorization({
            agentId: "agent-parent", delegationId: "", actionType: "update_record",
            resourceId, amount: 10, audience: "internal-api", contextVerified: true,
            idempotencyKey: `round14-${stamp}-u${i}`,
            claimedPrincipalId: "", contextClaim: "",
            authExpirySeconds: 300, approvalExpirySeconds: 180,
          }),
          (r) => ({
            outcome: r.decision === "ALLOW" ? "succeeded" : "failed",
            detail: `Round 14 authorization returned ${r.decision}, expected ALLOW`,
          }))));
      const authIds = auths.map((r) => r?.id ?? "");
      if (authIds.some((id) => !id)) throw new Error("Round 14 lanes failed: an authorization lane returned no record.");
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
      const afterLanes = await api.getRound14State({});
      const dEv = afterLanes.counts.evidence - beforeLanes.counts.evidence;
      const dAu = afterLanes.counts.auditEvents - beforeLanes.counts.auditEvents;
      const dAuth = afterLanes.counts.authorizations - beforeLanes.counts.authorizations;
      const dExec = afterLanes.counts.executions - beforeLanes.counts.executions;
      const dRes = afterLanes.counts.resources - beforeLanes.counts.resources;
      const dVer = afterLanes.counts.resourceVersions - beforeLanes.counts.resourceVersions;
      if (dEv === 14 && dAu === 20 && dAuth === 6 && dExec === 8 && dRes === 6 && dVer === 12) {
        push("Round 14 lanes counts exact: evidence +14, audit +20, authorizations +6, executions +8 (6 completed, 2 replay blocked), resources +6, resource versions +12.");
      } else {
        fail(`Round 14 lane counts: evidence +${dEv} (expected 14), audit +${dAu} (20), authorizations +${dAuth} (6), executions +${dExec} (8), resources +${dRes} (6), versions +${dVer} (12).`);
      }
      await measure(
        () => api.createCheckpoint({}),
        (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }));
      const pages = await exportAllPages("Intact set");
      const pageTexts = pages.map((p) => p.bundleText);
      const pageNos = pages.map((p) => p.page);
      const pagesPromised = pages[0]?.pages ?? pages.length;
      if (pages.length < 2) fail(`page set has ${pages.length} page; omitted and reordered page cases need at least 2 pages.`);

      setPhase("Phase 1: first versus second verifier on intact, tampered, omitted and reordered inputs…");
      await compare("intact", "Intact page set", "VERIFIED_PAGE*",
        pageTexts, pageNos, pagesPromised, pageTexts);

      const tamperedPage = JSON.parse(pageTexts[0] ?? "{}") as {
        evidence: Array<Record<string, unknown>>;
      };
      const firstRec = tamperedPage.evidence[0];
      if (firstRec) firstRec.decision = firstRec.decision === "ALLOW" ? "DENY" : "ALLOW";
      const tamperedText = JSON.stringify(tamperedPage, null, 2);
      await compare("tampered", "Tampered page (decision flipped in page 1 record 1)", "INVALID",
        [tamperedText], [1], 1, [tamperedText, ...pageTexts.slice(1)]);

      const omittedTexts = pageTexts.slice(0, -1);
      const omittedNos = pageNos.slice(0, -1);
      await compare("omitted page", `Omitted page (page ${pagesPromised} withheld)`, "INCOMPLETE",
        omittedTexts, omittedNos, pagesPromised, omittedTexts);

      const reorderedPage = JSON.parse(pageTexts[0] ?? "{}") as {
        evidence: Array<Record<string, unknown>>;
      };
      reorderedPage.evidence.reverse();
      const reorderedText = JSON.stringify(reorderedPage, null, 2);
      await compare("reordered", "Reordered page (records reversed inside page 1)", "INVALID",
        [reorderedText], [1], 1, [reorderedText, ...pageTexts.slice(1)]);

      const reversedTexts = [...pageTexts].reverse();
      const reversedNos = [...pageNos].reverse();
      await compare("reordered", "Reordered pages (page set presented in reverse order)", "INVALID",
        reversedTexts, reversedNos, pagesPromised, reversedTexts);

      setPhase("Phase 1: privacy deletion, then redacted page set comparison…");
      const privacy = await measure(
        () => api.runPrivacyDeletionExercise({}),
        (r) => ({
          outcome: r.ok && r.plaintextAfter === 0 && r.evidenceSeqs.length >= 1
            ? "succeeded" : "failed",
          detail: `privacy deletion: ok ${r.ok}, plaintext before ${r.plaintextBefore}, after ${r.plaintextAfter}, evidence seqs ${r.evidenceSeqs.join(",")}`,
        }));
      if (privacy) {
        push(`Privacy deletion exercised on internal test data: plaintext ${privacy.plaintextBefore} to ${privacy.plaintextAfter}, tombstone ${privacy.tombstoneId}, redacted evidence seq ${privacy.evidenceSeqs.join(", ")}, fields redacted ${privacy.fieldsRedacted.length}. Evidence was not deleted or edited.`);
      }
      await measure(
        () => api.createCheckpoint({}),
        (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }));
      const redactedPages = await exportAllPages("Redacted set");
      const redactedTexts = redactedPages.map((p) => p.bundleText);
      const redactedNos = redactedPages.map((p) => p.page);
      const redactedPromised = redactedPages[0]?.pages ?? redactedPages.length;
      const redactedCompare = await compare("redacted", "Redacted page set (tombstone-covered records)", "VERIFIED_PAGE_WITH_REDACTION",
        redactedTexts, redactedNos, redactedPromised, redactedTexts);
      if ((redactedCompare.secondRun?.redactedRecords ?? 0) < 1) {
        fail("redacted set: second verifier counted 0 redacted records, expected at least 1.");
      }

      const typeCounts = ["intact", "tampered", "omitted page", "reordered", "redacted"]
        .map((t) => `${t} ${comps.filter((c) => c.type === t).length} case(s), ${comps.filter((c) => c.type === t && c.match).length} match, ${comps.filter((c) => c.type === t && !c.match).length} mismatch`)
        .join("; ");
      push(`Verifier comparison exact counts per input type: ${typeCounts}. Total ${comps.length} comparisons, ${comps.filter((c) => c.match).length} match, ${comps.filter((c) => !c.match).length} mismatch. Scope update from Round 15: both verifiers now recompute the disclosed manifest binding digest and recheck authorization, execution, delegation, policy, revocation and signing-key bindings over the same scope; this Round 14 pack remains the boundary and accumulated archive measurement.`);

      /* Phase 2: archive accumulated labelled sets by exact ids. */
      setPhase("Phase 2: archive accumulated labelled load sets, then restore exact ids…");
      const beforeArchive = await api.getRound14State({});
      push(`Archive before: ${beforeArchive.groups.map((g) => `${g.title}: ${g.active} active, ${g.archived} archived, ${g.total} total`).join("; ")}. Evidence ${beforeArchive.counts.evidence}, audit ${beforeArchive.counts.auditEvents}, resource versions ${beforeArchive.counts.resourceVersions}, chain head ${short(beforeArchive.chainHead, 16)}.`);
      const archivedIds = new Map<string, string[]>();
      let totalArchivedNow = 0;
      for (const group of beforeArchive.groups) {
        const res = await measure(
          () => api.archiveScenarioRecords({ label: group.label, confirm: true }),
          (r) => ({
            outcome: r.ok && r.resources === group.active && r.ids.length === r.resources
              ? "succeeded" : "failed",
            detail: `archive ${group.label}: ${r.resources} resources, expected ${group.active} active`,
          }));
        archivedIds.set(group.id, res?.ids ?? []);
        totalArchivedNow += res?.resources ?? 0;
        push(`Archived ${group.title}: ${res?.resources ?? 0} resources and ${res?.delegations ?? 0} delegations by label "${group.label}", exact ids recorded for restore. Evidence and audit history were not deleted.`);
      }
      const duringArchive = await api.getRound14State({});
      const duringOk = duringArchive.groups.every((g) => {
        const before = beforeArchive.groups.find((x) => x.id === g.id);
        return before !== undefined && g.active === 0
          && g.archived === before.archived + before.active && g.total === before.total;
      }) && duringArchive.counts.evidence === beforeArchive.counts.evidence
        && duringArchive.counts.auditEvents === beforeArchive.counts.auditEvents + beforeArchive.groups.length
        && duringArchive.counts.resourceVersions === beforeArchive.counts.resourceVersions + totalArchivedNow
        && duringArchive.chainOk;
      if (duringOk) {
        push(`Archive during, exact: ${duringArchive.groups.map((g) => `${g.label} ${g.active} active, ${g.archived} archived`).join("; ")}. Evidence unchanged at ${duringArchive.counts.evidence} (never deleted), audit +${beforeArchive.groups.length} for the archive operations, resource versions +${totalArchivedNow}, chain intact.`);
      } else {
        fail(`archive during counts: ${duringArchive.groups.map((g) => `${g.label} ${g.active} active ${g.archived} archived`).join("; ")}, evidence ${duringArchive.counts.evidence} vs before ${beforeArchive.counts.evidence}, audit ${duringArchive.counts.auditEvents} vs before ${beforeArchive.counts.auditEvents} + ${beforeArchive.groups.length}, versions ${duringArchive.counts.resourceVersions} vs before ${beforeArchive.counts.resourceVersions} + ${totalArchivedNow}, chain ok ${duringArchive.chainOk}.`);
      }
      for (const group of beforeArchive.groups) {
        const ids = archivedIds.get(group.id) ?? [];
        const res = await measure(
          () => api.restoreScenarioRecords({ label: group.label, ids }),
          (r) => ({
            outcome: r.ok && r.resources === ids.length && r.ids.length === ids.length
              ? "succeeded" : "failed",
            detail: `restore ${group.label}: ${r.resources} resources, expected exactly ${ids.length} archived ids`,
          }));
        push(`Restored ${group.title}: exactly ${res?.resources ?? 0} resources and ${res?.delegations ?? 0} delegations from the recorded ids; older archived records sharing the label were not swept in.`);
      }
      const afterArchive = await api.getRound14State({});
      const afterOk = afterArchive.groups.every((g) => {
        const before = beforeArchive.groups.find((x) => x.id === g.id);
        return before !== undefined && g.active === before.active
          && g.archived === before.archived && g.total === before.total;
      }) && afterArchive.counts.evidence === beforeArchive.counts.evidence
        && afterArchive.counts.auditEvents === beforeArchive.counts.auditEvents + beforeArchive.groups.length * 2
        && afterArchive.counts.resourceVersions === beforeArchive.counts.resourceVersions + totalArchivedNow * 2
        && afterArchive.chainOk;
      if (afterOk) {
        push(`Archive after restore, exact return: ${afterArchive.groups.map((g) => `${g.label} ${g.active} active, ${g.archived} archived`).join("; ")}, identical to before. Evidence unchanged at ${afterArchive.counts.evidence} across archive and restore (never deleted), audit +${beforeArchive.groups.length * 2}, resource versions +${totalArchivedNow * 2}, chain intact head ${short(afterArchive.chainHead, 16)}. Accumulated Round 11 to 13 sets archived in this run: Load ${archivedIds.get("load")?.length ?? 0}, ExportScale ${archivedIds.get("export-scale")?.length ?? 0}; Round 14 set ${archivedIds.get("round14")?.length ?? 0}. A zero accumulated count is the exact state of this prototype, shown plainly, not filled with invented sets.`);
      } else {
        fail(`archive after restore counts do not return exactly: ${afterArchive.groups.map((g) => `${g.label} ${g.active} active ${g.archived} archived`).join("; ")}, evidence ${afterArchive.counts.evidence} vs before ${beforeArchive.counts.evidence}, audit ${afterArchive.counts.auditEvents}, versions ${afterArchive.counts.resourceVersions}, chain ok ${afterArchive.chainOk}.`);
      }
      qc.invalidateQueries();

      /* Phase 3: exact character limit boundary, exercised server-side
         in one action. Transporting a 4,000,000 or 8,000,000 character
         body from the audit browser was blocked by the client inspector
         in the first Round 14 audit run, so phone transport at the exact
         limit is NOT VERIFIED and is not claimed; the boundary itself is
         measured with the same schema objects and the real verifier and
         restore code inside the boundary action. */
      setPhase("Phase 3: exact character limit boundary, server-side…");
      const pageOneText = redactedTexts[0] ?? "";
      const boundary = await measure(
        () => api.runExactLimitBoundary({ passphrase, pageText: pageOneText }),
        (r) => ({
          outcome: r.ok && (r.verifierVerdict.startsWith("VERIFIED_PAGE") || r.verifierVerdict === "EXPIRED_PAGE")
            && r.verifierOverRejected && r.backupOverRejected
            && r.stateUnchangedOnRejection && r.proofResult === "VERIFIED"
            && r.operationalState === "NORMAL" && r.chainOk
            && r.verifierExactChars === r.verifierLimit
            && r.backupExactChars === r.backupRestoreLimit
            ? "succeeded" : "failed",
          detail: `exact limit boundary: ok ${r.ok}, verifier ${r.verifierVerdict} at ${r.verifierExactChars} chars, over rejected ${r.verifierOverRejected}, backup restore at ${r.backupExactChars} chars Proof ${r.proofResult}, over rejected ${r.backupOverRejected}, state unchanged ${r.stateUnchangedOnRejection}`,
        }));
      if (!boundary) throw new Error("Exact limit boundary action failed.");
      for (const check of boundary.checks) {
        if (check.startsWith("FAIL") || check.includes(" FAIL:")) fail(check);
        else push(check);
      }
      const verifierLimit = boundary.verifierLimit;
      const backupLimit = boundary.backupRestoreLimit;
      const restoreMs = boundary.backupRestoreElapsedMs;
      qc.invalidateQueries();

      const owner = await api.getRound6State({});
      push(owner.ownerCheckDone
        ? `Owner phone check pack: DONE, ${owner.ownerPassed} of ${owner.ownerSteps.length} steps marked pass on the real phone.`
        : `Owner phone check pack: NOT DONE (${owner.ownerPassed} pass, ${owner.ownerFailed} fail, ${owner.ownerSteps.length - owner.ownerMarked} not marked of ${owner.ownerSteps.length} steps). A sandbox run is not an owner phone pass, and this pack does not mark steps for the owner.`);

      const ok = tally.failed === 0 && integrityOk;
      setVerdictOk(ok);
      setVerdict(
        `${ok ? "Round 14 pack complete" : "Round 14 pack finished with FAILURES shown above"}: `
        + `${tally.attempted} operations attempted, ${tally.succeeded} succeeded, ${tally.blocked} blocked with reason, ${tally.failed} failed. `
        + `First and second verifier compared on ${comps.length} cases (${typeCounts}), ${comps.filter((c) => c.match).length} match and ${comps.filter((c) => !c.match).length} mismatch. `
        + `Verifier bundle at exactly ${verifierLimit.toLocaleString()} characters accepted and ${(verifierLimit + 1).toLocaleString()} rejected before verdict, and backup restore at exactly ${backupLimit.toLocaleString()} characters measured at server ${fmtMs(restoreMs)} and ${(backupLimit + 1).toLocaleString()} rejected with state unchanged, exercised server-side in one boundary action with 2 over-limit rejections inside it; phone transport at the exact limit is NOT VERIFIED. `
        + `Accumulated labelled sets archived and restored by exact ids with evidence never deleted. Owner phone pack ${owner.ownerCheckDone ? "DONE" : "NOT DONE"}. Release state remains NOT READY.`);
      setPhase("");
      scrollToId("round14-summary");
      notify(ok ? "Round 14 pack complete. See exact comparison counts." : "Round 14 pack finished with failures. See exact counts.", ok);
      qc.invalidateQueries();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setVerdictOk(false);
      setVerdict(`FAIL: Round 14 pack stopped: ${message} Operations attempted before the stop are counted exactly (${tally.attempted} attempted, ${tally.succeeded} succeeded, ${tally.blocked} blocked, ${tally.failed} failed); nothing was silently skipped. Release state remains NOT READY.`);
      setPhase("");
      notify("Round 14 pack stopped with a failure. See exact counts.", false);
      qc.invalidateQueries();
    } finally {
      setRunning(false);
      setPassphrase("");
    }
  };

  const g = stateQ.data;
  const owner = ownerQ.data;
  return (
    <Card id="round14-pack">
      <SectionHead refCode="ROUND 14 · SECOND VERIFIER, EXACT LIMIT BOUNDARY AND ACCUMULATED ARCHIVE PACK"
        title="Second verifier, exact limit boundary and accumulated archive pack"
        lead="A second independent implementation of the page manifest verifier reads only the exported pages in presented order and recomputes anchors, chain links, hashes, signatures and the checkpoint root, compared with the first verifier on intact, tampered, omitted page, reordered and redacted inputs with exact counts per input type. The verifier bundle boundary is exercised server-side at exactly 4,000,000 characters accepted and 4,000,001 rejected before verdict, and encrypted backup restore at exactly 8,000,000 characters with server milliseconds and 8,000,001 rejected with state unchanged; phone transport of an exact-limit body is NOT VERIFIED. Accumulated Round 11 to 13 labelled load sets archive and restore by exact ids with counts before, during and after; evidence is never deleted. Release state remains NOT READY."
        badge={<Badge value="NOT_VERIFIED" big />} />
      <div className="cg-inset px-4 py-3 mb-4" id="round14-summary" role="status">
        <p className="mono text-sm font-bold">
          {counts.attempted} attempted · {counts.succeeded} succeeded · {counts.blocked} blocked · {counts.failed} failed
          {g ? ` · now ${g.counts.evidence} evidence · ${g.counts.auditEvents} audit · chain ${g.chainOk ? "intact" : "BROKEN"} · ${g.operationalState}` : ""}
        </p>
        {phase && <p className="text-sm font-semibold mt-1.5" style={{ color: "var(--accent)" }}>{phase}</p>}
        {g && (
          <p className="text-sm font-semibold mt-1.5" style={{ color: "var(--dim)" }}>
            Accumulated labelled sets now: {g.groups.map((x) => `${x.title} ${x.active} active, ${x.archived} archived`).join("; ")}.
            Exact limits: verifier at most {g.verifierInputLimit.toLocaleString()} characters;
            backup restore at most {g.backupRestoreLimit.toLocaleString()} characters.
            One character beyond either is rejected before any verdict or state change.
          </p>
        )}
        {owner && (
          <p className="text-sm font-semibold mt-1.5" style={{ color: owner.ownerCheckDone ? "var(--green)" : "var(--amber)" }}>
            Owner phone check pack: {owner.ownerCheckDone
              ? "DONE, every step marked pass on the real phone."
              : `NOT DONE (${owner.ownerPassed} pass, ${owner.ownerFailed} fail, ${owner.ownerSteps.length - owner.ownerMarked} not marked of ${owner.ownerSteps.length} steps). A sandbox run is not an owner phone pass.`}
          </p>
        )}
        {stateQ.error && (
          <p className="text-sm font-bold mt-1.5" role="alert" style={{ color: "var(--red)" }}>
            Failed to read Round 14 state: {stateQ.error.message}
          </p>
        )}
      </div>
      <Field label="Pack passphrase (encrypts the boundary backup, never stored)"
        hint="At least 8 characters. The pack grows labelled lanes, exercises a privacy deletion, archives and restores the accumulated labelled sets, then restores the encrypted backup taken seconds earlier in the same pack, padded to the exact restore limit.">
        <input {...FIELDS.exportEncryptedBackup.passphrase} type="password" aria-label="Round 14 pack passphrase" value={passphrase}
          autoComplete="new-password"
          onChange={(e) => { setPassphrase(e.target.value); setArmed(false); }}
          placeholder="Pack passphrase, at least 8 characters" />
      </Field>
      {!armed ? (
        <Btn primary full busy={running} label="Run Round 14 pack"
          onClick={() => {
            if (passphrase.length < 8) {
              setPreflight("Set a pack passphrase of at least 8 characters first. It encrypts the boundary backup, is used only inside this run, and is never stored.");
              return;
            }
            setPreflight("");
            setArmed(true);
          }}>
          Run Round 14 pack (second verifier, boundary, archive, restore)
        </Btn>
      ) : (
        <Btn danger full busy={running} label="Confirm Round 14 pack" onClick={run}>
          Confirm: compare verifiers, archive sets, restore at exact limit
        </Btn>
      )}
      {preflight && (
        <p className="text-base font-bold leading-relaxed mt-4" role="alert" style={{ color: "var(--red)" }}>{preflight}</p>
      )}
      {verdict && (
        <p className="text-base font-bold leading-relaxed mt-4" role="status"
          style={{ color: verdictOk ? "var(--green)" : "var(--red)" }}>{verdict}</p>
      )}

      {comparisons.length > 0 && (
        <div className="mt-5">
          <h3 className="font-extrabold text-lg mb-2">First versus second verifier, exact verdicts</h3>
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            {comparisons.map((c, i) => (
              <div key={`${c.type}-${c.caseName}`} className="px-4 py-3"
                style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="mono font-extrabold" style={{ color: "var(--accent)" }}>{c.type.toUpperCase()}</span>
                  <span className="font-bold flex-1 min-w-40">{c.caseName}</span>
                  <Badge value={c.match ? "MATCH" : "MISMATCH"} />
                </p>
                <p className="mono text-xs font-bold leading-relaxed mt-1.5 break-words" style={{ color: "var(--dim)" }}>
                  first {c.first} · second {c.second} · expected {c.expected}
                </p>
                <p className="text-sm leading-relaxed mt-1 break-words" style={{ color: "var(--faint)" }}>{c.detail}</p>
              </div>
            ))}
          </div>
          <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
            Since Round 15 both verifiers recompute the disclosed manifest binding
            digest and recheck the same bindings; the Round 15 pack below is the
            binding parity measurement with tampered binding cases.
          </p>
        </div>
      )}

      {lines.length > 0 && (
        <div className="mt-5" id="round14-lines">
          <h3 className="font-extrabold text-lg mb-2">Measured checks</h3>
          <ul className="space-y-2">
            {lines.map((line, i) => (
              <li key={`${i}-${line.slice(0, 24)}`} className="text-sm leading-relaxed break-words"
                style={{ color: line.startsWith("FAIL") ? "var(--red)" : "var(--dim)" }}>{line}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-base leading-relaxed mt-5" style={{ color: "var(--dim)" }}>
        Round 15, implemented in the pack below: second verifier binding-scope
        parity through a disclosed binding digest in the page manifest,
        naturally grown near-limit bundle and backup measured without
        whitespace padding, phone transport at the exact character limit kept
        NOT VERIFIED as open S-50, archive of the Round 14 set with the
        accumulated sets under one exact-id operation, and owner phone pack
        results recorded if the owner has run it.
      </p>
    </Card>
  );
}
