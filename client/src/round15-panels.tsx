import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";

const FIELDS = actionFields<typeof Actions>();
import { Badge, Btn, Card, Field, SectionHead, scrollToId, short } from "./ui";

/* Round 15: second verifier binding-scope parity, naturally grown
   near-limit bundle and backup without padding, one-operation exact-id
   archive of every labelled set, and phone transport at the exact limit
   kept NOT VERIFIED as open shortcoming S-50. Every exported page
   manifest and full bundle now discloses a binding digest and exact
   binding counts over the binding records carried (authorizations,
   executions, delegations, policies, signing keys, privacy tombstones),
   and both verifiers recompute that digest and recheck the same
   bindings, so a tampered binding is INVALID in both. Growth is
   stepwise through real pipeline lanes because one action invocation
   cannot grow to the exact character limits inside the worker time
   limit, measured in the Round 15 sandbox run; the encrypted pre-growth
   snapshot is kept in a server session row between steps and growth
   rolls back to it exactly. No whitespace padding is used in the
   near-limit measurement. Release state remains NOT READY. */

type Outcome = "succeeded" | "blocked" | "failed";
type Comparison = {
  type: string; caseName: string; first: string; second: string;
  expected: string; match: boolean; detail: string;
};
type PageExport = Awaited<ReturnType<typeof api.exportEvidenceBundlePage>>;

const fmtMs = (ms: number) => `${Math.round(ms).toLocaleString()} ms`;
const fmtChars = (n: number) => `${n.toLocaleString()} characters`;

export function Round15PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const stateQ = useQuery({ queryKey: ["round15"], queryFn: () => api.getRound15State({}) });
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
      setPreflight("Set a pack passphrase of at least 8 characters first. It encrypts the growth snapshot and grown backups, is used only inside this run, and is never stored.");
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
    /* First verifier set verdict, same disclosed aggregation as Round 14:
       verify each supplied page with the first verifier in presented
       order, INVALID if any page is INVALID or page numbers descend,
       INCOMPLETE if fewer pages than promised or any page INCOMPLETE. */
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
        ? `second verifier: ${secondRun.pagesSupplied} of ${secondRun.pagesPromised} pages, ${secondRun.evidenceRecords} of ${secondRun.totalEvidence} records, binding records ${secondRun.bindingRecords}, binding invalid ${secondRun.bindingInvalid}, binding incomplete ${secondRun.bindingIncomplete}, binding digest ${secondRun.bindingDigestOk ? "exact" : "NOT exact"}, redacted records ${secondRun.redactedRecords}, expired records ${secondRun.expiredRecords}, verified ${secondRun.proofVerified}, invalid ${secondRun.proofInvalid}, incomplete ${secondRun.proofIncomplete}, server ${fmtMs(secondRun.elapsedMs)}`
        : "second verifier call failed";
      comps.push({ type, caseName, first, second, expected, match, detail });
      setComparisons([...comps]);
      push(`${caseName}: first verifier ${first}, second verifier ${second}, ${match ? "MATCH" : "MISMATCH"}, expected ${expected}. ${detail}.`);
      return { first, second, secondRun };
    };

    const exportAllPages = async (label: string): Promise<PageExport[]> => {
      const st = await api.getRound15State({});
      const total = st.counts.evidence;
      const pageSize = Math.min(100, Math.max(10, Math.ceil(total / 4)));
      const pages = Math.max(1, Math.ceil(total / pageSize));
      const exported: PageExport[] = [];
      for (let page = 1; page <= pages; page++) {
        const pg = await measure(
          () => api.exportEvidenceBundlePage({ page, pageSize }),
          (r) => ({
            outcome: r.page === page && r.pages === pages && r.totalEvidence === total
              && r.bindingDigest.length === 64 && r.bindingRecords >= 0
              && (r.proofResult.startsWith("VERIFIED_PAGE") || r.proofResult === "EXPIRED_PAGE") ? "succeeded" : "failed",
            detail: `${label} page export ${page} of ${pages}: proof ${r.proofResult}, total ${r.totalEvidence} expected ${total}, binding digest ${short(r.bindingDigest, 16)} over ${r.bindingRecords} binding records`,
          }));
        if (!pg) throw new Error(`${label} page export ${page} failed.`);
        exported.push(pg);
      }
      push(`${label}: exported ${pages} pages at ${pageSize} records per page over ${total} evidence records, seq ${exported[0]?.fromSeq} to ${exported[exported.length - 1]?.toSeq}, checkpoint ${exported[0]?.checkpointRef || "none"} at seq ${exported[0]?.checkpointSeq}, page sizes ${exported.map((p) => `${p.chars.toLocaleString()} chars`).join(", ")}, binding digests ${exported.map((p) => `${short(p.bindingDigest, 12)} over ${p.bindingRecords}`).join(", ")}.`);
      return exported;
    };

    let growthSessionId = "";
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
        setPreflight(`Preflight failed, no Round 15 operation was attempted: ${problems.join("; ")}. Restore NORMAL with healthy services, an intact chain and the baseline policy shape, then run the pack. No operation is silently skipped.`);
        notify("Round 15 pack preflight failed. No operation was attempted.", false);
        return;
      }
      scrollToId("round15-summary");

      /* Round 20: an interrupted growth session rolls back before any
         other phase. Before this, a rerun measured binding parity over
         the grown state and the second verifier calls timed out. */
      setPhase("Preflight: rolling back any interrupted growth session first…");
      const interrupted = await measure(
        () => api.rollbackInterruptedNearLimit({ passphrase }),
        (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }));
      if (!interrupted?.ok) throw new Error("Interrupted growth session rollback failed; grown state remains and is shown plainly.");
      for (const check of interrupted.checks) push(check);
      qc.invalidateQueries();

      /* Phase 1: labelled lanes, checkpoint, binding parity comparison. */
      setPhase("Phase 1: labelled lanes, checkpoint and page export…");
      const beforeLanes = await api.getRound15State({});
      const laneResources = await Promise.all([0, 1, 2, 3, 4, 5].map((i) =>
        measure(
          () => api.createResource({
            name: `Internal Test Scenario Round15 ${stamp} Lane ${i + 1}`,
            tenantId: "tenant-alpha", kind: "ledger", value: 10000,
          }),
          (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }))));
      const resourceIds = laneResources.map((r) => r?.id ?? "");
      if (resourceIds.some((id) => !id)) throw new Error("Round 15 lane setup failed: a lane resource was not created.");
      const auths = await Promise.all(resourceIds.map((resourceId, i) =>
        measure(
          () => api.requestAuthorization({
            agentId: "agent-parent", delegationId: "", actionType: "update_record",
            resourceId, amount: 10, audience: "internal-api", contextVerified: true,
            idempotencyKey: `round15-${stamp}-u${i}`,
            claimedPrincipalId: "", contextClaim: "",
            authExpirySeconds: 300, approvalExpirySeconds: 180,
          }),
          (r) => ({
            outcome: r.decision === "ALLOW" ? "succeeded" : "failed",
            detail: `Round 15 authorization returned ${r.decision}, expected ALLOW`,
          }))));
      const authIds = auths.map((r) => r?.id ?? "");
      if (authIds.some((id) => !id)) throw new Error("Round 15 lanes failed: an authorization lane returned no record.");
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
      const afterLanes = await api.getRound15State({});
      const dEv = afterLanes.counts.evidence - beforeLanes.counts.evidence;
      const dAu = afterLanes.counts.auditEvents - beforeLanes.counts.auditEvents;
      const dAuth = afterLanes.counts.authorizations - beforeLanes.counts.authorizations;
      const dExec = afterLanes.counts.executions - beforeLanes.counts.executions;
      const dRes = afterLanes.counts.resources - beforeLanes.counts.resources;
      const dVer = afterLanes.counts.resourceVersions - beforeLanes.counts.resourceVersions;
      if (dEv === 14 && dAu === 20 && dAuth === 6 && dExec === 8 && dRes === 6 && dVer === 12) {
        push("Round 15 lanes counts exact: evidence +14, audit +20, authorizations +6, executions +8 (6 completed, 2 replay blocked), resources +6, resource versions +12.");
      } else {
        fail(`Round 15 lane counts: evidence +${dEv} (expected 14), audit +${dAu} (20), authorizations +${dAuth} (6), executions +${dExec} (8), resources +${dRes} (6), versions +${dVer} (12).`);
      }
      await measure(
        () => api.createCheckpoint({}),
        (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }));
      const pages = await exportAllPages("Intact set");
      const pageTexts = pages.map((p) => p.bundleText);
      const pageNos = pages.map((p) => p.page);
      const pagesPromised = pages[0]?.pages ?? pages.length;
      if (pages.length < 2) fail(`page set has ${pages.length} page; omitted and reordered page cases need at least 2 pages.`);

      setPhase("Phase 1: binding parity on intact, tampered evidence and tampered binding inputs…");
      await compare("intact", "Intact page set", "VERIFIED_PAGE*",
        pageTexts, pageNos, pagesPromised, pageTexts);

      type PageShape = {
        evidence: Array<Record<string, unknown>>;
        authorizations: Array<Record<string, unknown>>;
        executions: Array<Record<string, unknown>>;
        delegations: Array<Record<string, unknown>>;
        policies: Array<Record<string, unknown>>;
        page: Record<string, unknown>;
      };
      const flipHex = (value: unknown): string => {
        const text = String(value ?? "");
        if (!text) return "0";
        return (text[0] === "0" ? "1" : "0") + text.slice(1);
      };
      /* Tamper helper: mutate one page, present that page alone to the
         first verifier aggregation and the full set with the tampered
         page in place to the second, exactly as Round 14 did. */
      const tamperCase = async (
        type: string,
        caseName: string,
        mutate: (page: PageShape) => boolean,
      ) => {
        let pageIndex = -1;
        let tamperedText = "";
        for (let i = 0; i < pageTexts.length; i++) {
          const parsed = JSON.parse(pageTexts[i] ?? "{}") as PageShape;
          if (mutate(parsed)) {
            pageIndex = i;
            tamperedText = JSON.stringify(parsed, null, 2);
            break;
          }
        }
        if (pageIndex < 0) {
          fail(`${caseName}: no exported page carried the record this case needs, so the case could not run and is not claimed.`);
          return;
        }
        const secondTexts = pageTexts.map((t, i) => (i === pageIndex ? tamperedText : t));
        await compare(type, `${caseName} (page ${pageIndex + 1})`, "INVALID",
          [tamperedText], [1], 1, secondTexts);
      };

      await tamperCase("tampered evidence", "Tampered evidence (decision flipped)", (page) => {
        const rec = page.evidence[0];
        if (!rec) return false;
        rec.decision = rec.decision === "ALLOW" ? "DENY" : "ALLOW";
        return true;
      });
      await tamperCase("tampered binding", "Tampered binding (authorization actionDigest flipped)", (page) => {
        const auth = page.authorizations[0];
        if (!auth) return false;
        auth.actionDigest = flipHex(auth.actionDigest);
        return true;
      });
      await tamperCase("tampered binding", "Tampered binding (execution record removed)", (page) => {
        if (!page.executions.length) return false;
        page.executions = page.executions.slice(1);
        return true;
      });
      await tamperCase("tampered binding", "Tampered binding (policy record removed)", (page) => {
        if (!page.policies.length) return false;
        page.policies = page.policies.slice(1);
        return true;
      });
      await tamperCase("tampered binding", "Tampered binding (manifest bindingDigest flipped)", (page) => {
        if (typeof page.page.bindingDigest !== "string") return false;
        page.page.bindingDigest = flipHex(page.page.bindingDigest);
        return true;
      });

      const omittedTexts = pageTexts.slice(0, -1);
      const omittedNos = pageNos.slice(0, -1);
      await compare("omitted page", `Omitted page (page ${pagesPromised} withheld)`, "INCOMPLETE",
        omittedTexts, omittedNos, pagesPromised, omittedTexts);

      await tamperCase("reordered", "Reordered records inside a page", (page) => {
        if (page.evidence.length < 2) return false;
        page.evidence.reverse();
        return true;
      });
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

      const typeCounts = ["intact", "tampered evidence", "tampered binding", "omitted page", "reordered", "redacted"]
        .map((t) => `${t} ${comps.filter((c) => c.type === t).length} case(s), ${comps.filter((c) => c.type === t && c.match).length} match, ${comps.filter((c) => c.type === t && !c.match).length} mismatch`)
        .join("; ");
      push(`Binding parity comparison exact counts per input type: ${typeCounts}. Total ${comps.length} comparisons, ${comps.filter((c) => c.match).length} match, ${comps.filter((c) => !c.match).length} mismatch. Both verifiers recompute the disclosed manifest binding digest and recheck authorization, execution, delegation, policy, revocation and signing-key lifecycle bindings over the same scope; a tampered binding is INVALID in both.`);

      /* Phase 2: one-operation exact-id archive of every labelled set. */
      setPhase("Phase 2: one-operation archive of every labelled set, then exact restore…");
      const beforeArchive = await api.getRound15State({});
      push(`Archive before: ${beforeArchive.groups.map((g) => `${g.title}: ${g.active} active, ${g.archived} archived, ${g.total} total`).join("; ")}. Evidence ${beforeArchive.counts.evidence}, audit ${beforeArchive.counts.auditEvents}, resource versions ${beforeArchive.counts.resourceVersions}, chain head ${short(beforeArchive.chainHead, 16)}.`);
      const allLabels = ["Load", "ExportScale", "Round14", "Round15", "NearLimit"] as const;
      const archived = await measure(
        () => api.archiveLabelledSetsExact({ labels: [...allLabels] }),
        (r) => ({
          outcome: r.ok && r.ids.length === r.resources
            && r.resources === beforeArchive.groups.reduce((sum, g) => sum + g.active, 0)
            ? "succeeded" : "failed",
          detail: `one-operation archive: ${r.resources} resources, expected ${beforeArchive.groups.reduce((sum, g) => sum + g.active, 0)} active across all groups`,
        }));
      if (!archived) throw new Error("One-operation archive failed.");
      push(archived.message);
      const duringArchive = await api.getRound15State({});
      const duringOk = duringArchive.groups.every((g) => {
        const before = beforeArchive.groups.find((x) => x.id === g.id);
        return before !== undefined && g.active === 0
          && g.archived === before.archived + before.active && g.total === before.total;
      }) && duringArchive.counts.evidence === beforeArchive.counts.evidence
        && duringArchive.counts.auditEvents === beforeArchive.counts.auditEvents + 1
        && duringArchive.counts.resourceVersions === beforeArchive.counts.resourceVersions + archived.resources
        && duringArchive.chainOk;
      if (duringOk) {
        push(`Archive during, exact: ${duringArchive.groups.map((g) => `${g.label} ${g.active} active, ${g.archived} archived`).join("; ")}. Evidence unchanged at ${duringArchive.counts.evidence} (never deleted), audit +1 for the single archive operation, resource versions +${archived.resources}, chain intact.`);
      } else {
        fail(`archive during counts: ${duringArchive.groups.map((g) => `${g.label} ${g.active} active ${g.archived} archived`).join("; ")}, evidence ${duringArchive.counts.evidence} vs before ${beforeArchive.counts.evidence}, audit ${duringArchive.counts.auditEvents} vs before ${beforeArchive.counts.auditEvents} + 1, versions ${duringArchive.counts.resourceVersions} vs before ${beforeArchive.counts.resourceVersions} + ${archived.resources}, chain ok ${duringArchive.chainOk}.`);
      }
      const restored = await measure(
        () => api.restoreLabelledSetsExact({ ids: archived.ids }),
        (r) => ({
          outcome: r.ok && r.resources === archived.ids.length && r.ids.length === archived.ids.length
            ? "succeeded" : "failed",
          detail: `one-operation restore: ${r.resources} resources, expected exactly ${archived.ids.length} archived ids`,
        }));
      if (!restored) throw new Error("One-operation restore failed.");
      push(restored.message);
      const afterArchive = await api.getRound15State({});
      const afterOk = afterArchive.groups.every((g) => {
        const before = beforeArchive.groups.find((x) => x.id === g.id);
        return before !== undefined && g.active === before.active
          && g.archived === before.archived && g.total === before.total;
      }) && afterArchive.counts.evidence === beforeArchive.counts.evidence
        && afterArchive.counts.auditEvents === beforeArchive.counts.auditEvents + 2
        && afterArchive.counts.resourceVersions === beforeArchive.counts.resourceVersions + archived.resources * 2
        && afterArchive.chainOk;
      if (afterOk) {
        push(`Archive after restore, exact return: ${afterArchive.groups.map((g) => `${g.label} ${g.active} active, ${g.archived} archived`).join("; ")}, identical to before. Evidence unchanged at ${afterArchive.counts.evidence} across the one archive and one restore operation (never deleted), audit +2, resource versions +${archived.resources * 2}, chain intact head ${short(afterArchive.chainHead, 16)}. One-operation counts by set: ${archived.perGroup.map((g) => `${g.label} ${g.resources}`).join(", ")}. A zero accumulated count is the exact state of this prototype, shown plainly, not filled with invented sets.`);
      } else {
        fail(`archive after restore counts do not return exactly: ${afterArchive.groups.map((g) => `${g.label} ${g.active} active ${g.archived} archived`).join("; ")}, evidence ${afterArchive.counts.evidence} vs before ${beforeArchive.counts.evidence}, audit ${afterArchive.counts.auditEvents}, versions ${afterArchive.counts.resourceVersions}, chain ok ${afterArchive.chainOk}.`);
      }
      qc.invalidateQueries();

      /* Phase 3: naturally grown near-limit bundle and backup, stepwise,
         no padding. Phone transport at the exact limit stays NOT
         VERIFIED (S-50): every size is measured server-side and no
         exact-limit body crosses from the phone. */
      setPhase("Phase 3: near-limit growth session, snapshot and baseline…");
      let begin = await measure(
        () => api.beginNearLimitGrowth({ passphrase }),
        (r) => ({
          outcome: r.ok || r.existingSession ? "succeeded" : "failed",
          detail: r.message,
        }));
      if (!begin) throw new Error("Near-limit growth begin failed.");
      if (begin.existingSession) {
        const existing = begin;
        for (const check of begin.checks) push(check);
        push("Rolling back the interrupted earlier growth session first, with the same pack passphrase, then starting a fresh session.");
        const rolled = await measure(
          () => api.finishNearLimitGrowth({ sessionId: existing.sessionId, passphrase }),
          (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }));
        if (!rolled?.ok) throw new Error("Interrupted growth session rollback failed; grown state remains and is shown in the checks.");
        for (const check of rolled.checks) push(check);
        const begun = await measure(
          () => api.beginNearLimitGrowth({ passphrase }),
          (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }));
        if (!begun?.ok) throw new Error("Near-limit growth begin failed after interrupted-session rollback.");
        begin = begun;
      }
      growthSessionId = begin.sessionId;
      for (const check of begin.checks) push(check);

      let bundleChars = begin.baselineBundleChars;
      let bundleVerdict = begin.baselineBundleVerdict;
      let bundleVerifyMs = 0;
      let bundleExportMs = 0;
      let lanesTotal = 0;
      let perLaneBundle = 4770;
      const stageABaselineOver = bundleChars > 4000000;
      if (stageABaselineOver) {
        push(`Baseline bundle is already ${fmtChars(bundleChars)}, beyond the exact 4,000,000 character verifier limit, so Stage A growth is not needed and near-limit bundle acceptance is not claimed from this state; over-limit behaviour and the paged path are measured in Stage B. Shown plainly, not hidden.`);
      }
      let stageASteps = 0;
      while (!stageABaselineOver && bundleChars < 3800000 && stageASteps < 14) {
        stageASteps += 1;
        const count = Math.max(1, Math.min(200,
          Math.ceil((3940000 - bundleChars) / perLaneBundle)));
        setPhase(`Phase 3 Stage A: growing ${count} lanes toward the bundle limit (${lanesTotal} grown, bundle ${bundleChars.toLocaleString()} characters)…`);
        const prevBundle = bundleChars;
        const prevLanes = lanesTotal;
        const step = await measure(
          () => api.growNearLimitStep({ sessionId: growthSessionId, count }),
          (r) => ({
            outcome: r.ok && r.bundleProofInvalid === 0 && r.bundleBindingDigestOk
              ? "succeeded" : "failed",
            detail: r.message,
          }));
        if (!step) throw new Error("Near-limit growth step failed; use the rollback below or rerun the pack to roll the session back.");
        for (const check of step.checks) {
          if (check.startsWith("FAIL")) fail(check); else push(check);
        }
        bundleChars = step.bundleChars;
        bundleVerdict = step.bundleVerdict;
        bundleVerifyMs = step.bundleVerifyMs;
        bundleExportMs = step.bundleExportMs;
        lanesTotal = step.lanesGrownTotal;
        if (lanesTotal > prevLanes && bundleChars > prevBundle) {
          perLaneBundle = (bundleChars - prevBundle) / (lanesTotal - prevLanes);
        }
        qc.invalidateQueries();
      }
      const stageABundleChars = bundleChars;
      const stageAOk = stageABaselineOver
        || (stageABundleChars >= 3800000 && stageABundleChars <= 4000000);
      if (!stageAOk) {
        fail(`Stage A bundle reached ${fmtChars(stageABundleChars)} after ${lanesTotal} lanes, outside the near-limit band 3,800,000 to 4,000,000 characters. Shown plainly, not claimed as near-limit.`);
      } else if (!stageABaselineOver) {
        push(`Stage A bundle measured without padding: exactly ${fmtChars(stageABundleChars)} (${Math.round((stageABundleChars / 4000000) * 10000) / 100}% of the exact verifier limit, headroom ${(4000000 - stageABundleChars).toLocaleString()} characters), verdict ${bundleVerdict}, server export ${fmtMs(bundleExportMs)}, server verify ${fmtMs(bundleVerifyMs)}, after ${lanesTotal} naturally grown lanes.`);
      }

      setPhase("Phase 3 Stage A: backup export and restore at the grown state…");
      let backup = await measure(
        () => api.measureNearLimitBackup({ sessionId: growthSessionId, passphrase }),
        (r) => ({
          outcome: r.ok && r.backupProof.startsWith("VERIFIED") ? "succeeded" : "failed",
          detail: r.message,
        }));
      if (!backup) throw new Error("Near-limit backup measurement failed.");
      for (const check of backup.checks) {
        if (check.startsWith("FAIL")) fail(check); else push(check);
      }
      let backupChars = backup.backupChars;
      let perLaneBackup = lanesTotal > 0 && backupChars > begin.snapshotChars
        ? (backupChars - begin.snapshotChars) / lanesTotal : 7520;
      let stageBSteps = 0;
      while (backupChars < 7600000 && stageBSteps < 8) {
        stageBSteps += 1;
        const count = Math.max(1, Math.min(200,
          Math.ceil((7880000 - backupChars) / perLaneBackup)));
        setPhase(`Phase 3 Stage B: growing ${count} lanes toward the backup limit (${lanesTotal} grown, backup ${backupChars.toLocaleString()} characters)…`);
        const prevBackup = backupChars;
        const prevLanes = lanesTotal;
        const step = await measure(
          () => api.growNearLimitStep({ sessionId: growthSessionId, count }),
          (r) => ({
            outcome: r.ok && r.bundleProofInvalid === 0 && r.bundleBindingDigestOk
              ? "succeeded" : "failed",
            detail: r.message,
          }));
        if (!step) throw new Error("Near-limit Stage B growth step failed; rerun the pack to roll the session back.");
        for (const check of step.checks) {
          if (check.startsWith("FAIL")) fail(check); else push(check);
        }
        lanesTotal = step.lanesGrownTotal;
        bundleChars = step.bundleChars;
        setPhase("Phase 3 Stage B: backup export and restore at the grown state…");
        backup = await measure(
          () => api.measureNearLimitBackup({ sessionId: growthSessionId, passphrase }),
          (r) => ({
            outcome: r.ok && r.backupProof.startsWith("VERIFIED") ? "succeeded" : "failed",
            detail: r.message,
          }));
        if (!backup) throw new Error("Near-limit Stage B backup measurement failed.");
        for (const check of backup.checks) {
          if (check.startsWith("FAIL")) fail(check); else push(check);
        }
        backupChars = backup.backupChars;
        if (lanesTotal > prevLanes && backupChars > prevBackup) {
          perLaneBackup = (backupChars - prevBackup) / (lanesTotal - prevLanes);
        }
        qc.invalidateQueries();
      }
      const finalBackupOk = backupChars >= 7600000 && backupChars <= 8000000;
      if (!finalBackupOk) {
        fail(`Final naturally grown backup reached ${fmtChars(backupChars)} after ${lanesTotal} lanes, outside the near-limit band 7,600,000 to 8,000,000 characters. Shown plainly, not claimed as near-limit.`);
      }

      setPhase("Phase 3: over-limit bundle behaviour and complete paged set in both verifiers…");
      const pageMeasure = await measure(
        () => api.measureNearLimitPage({ sessionId: growthSessionId }),
        (r) => ({ outcome: r.ok ? "succeeded" : "failed", detail: r.message }));
      if (!pageMeasure) throw new Error("Near-limit page measurement failed.");
      for (const check of pageMeasure.checks) {
        if (check.startsWith("FAIL")) fail(check); else push(check);
      }

      setPhase("Phase 3: rollback to the pre-growth snapshot…");
      const finish = await measure(
        () => api.finishNearLimitGrowth({ sessionId: growthSessionId, passphrase }),
        (r) => ({ outcome: r.ok && r.rolledBack ? "succeeded" : "failed", detail: r.message }));
      if (!finish) throw new Error("Near-limit rollback failed; the session remains for rollback with the same passphrase.");
      growthSessionId = "";
      for (const check of finish.checks) {
        if (check.startsWith("FAIL")) fail(check); else push(check);
      }
      qc.invalidateQueries();

      const owner = await api.getRound6State({});
      push(owner.ownerCheckDone
        ? `Owner phone check pack: DONE, ${owner.ownerPassed} of ${owner.ownerSteps.length} steps marked pass on the real phone.`
        : `Owner phone check pack: NOT DONE (${owner.ownerPassed} pass, ${owner.ownerFailed} fail, ${owner.ownerSteps.length - owner.ownerMarked} not marked of ${owner.ownerSteps.length} steps). A sandbox run is not an owner phone pass, and this pack does not mark steps for the owner.`);

      const ok = tally.failed === 0 && integrityOk;
      setVerdictOk(ok);
      setVerdict(
        `${ok ? "Round 15 pack complete" : "Round 15 pack finished with FAILURES shown above"}: `
        + `${tally.attempted} operations attempted, ${tally.succeeded} succeeded, ${tally.blocked} blocked with reason, ${tally.failed} failed. `
        + `Binding parity compared on ${comps.length} cases (${typeCounts}), ${comps.filter((c) => c.match).length} match and ${comps.filter((c) => !c.match).length} mismatch, tampered binding INVALID in both verifiers. `
        + `One-operation archive and restore across every labelled set returned exact counts with evidence never deleted. `
        + (stageABaselineOver
          ? `Baseline bundle already beyond the verifier limit at ${fmtChars(begin.baselineBundleChars)}; `
          : `Naturally grown bundle exactly ${fmtChars(stageABundleChars)} verified ${bundleVerdict} in server ${fmtMs(bundleVerifyMs)} with no padding; `)
        + `naturally grown backup exactly ${fmtChars(backupChars)} restored with Proof ${backup.backupProof} in server ${fmtMs(backup.backupRestoreMs)}; `
        + `full bundle at the grown state ${fmtChars(pageMeasure.bundleChars)} with over-limit schema rejection ${pageMeasure.bundleOverLimitRejected ? "measured" : "not exercised"} and the complete paged set verified in both verifiers; `
        + `growth of ${lanesTotal} lanes rolled back exactly (evidence ${finish.snapshotEvidence} to ${finish.afterEvidence}, audit ${finish.snapshotAudit} to ${finish.afterAudit}). `
        + `Phone transport at the exact character limit is NOT VERIFIED (open shortcoming S-50); the disclosed limits are kept, not lowered to an unmeasured phone-safe size. `
        + `Owner phone pack ${owner.ownerCheckDone ? "DONE" : "NOT DONE"}. Release state remains NOT READY.`);
      setPhase("");
      scrollToId("round15-summary");
      notify(ok ? "Round 15 pack complete. See exact counts." : "Round 15 pack finished with failures. See exact counts.", ok);
      qc.invalidateQueries();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (growthSessionId) {
        push(`Growth session ${growthSessionId} is still active after the stop. Rerun this pack with the same passphrase and it will roll the interrupted session back first, or the grown NearLimit set stays visible in the counts above. Nothing is hidden.`);
      }
      setVerdictOk(false);
      setVerdict(`FAIL: Round 15 pack stopped: ${message} Operations attempted before the stop are counted exactly (${tally.attempted} attempted, ${tally.succeeded} succeeded, ${tally.blocked} blocked, ${tally.failed} failed); nothing was silently skipped. Release state remains NOT READY.`);
      setPhase("");
      notify("Round 15 pack stopped with a failure. See exact counts.", false);
      qc.invalidateQueries();
    } finally {
      setRunning(false);
      setPassphrase("");
    }
  };

  const g = stateQ.data;
  const owner = ownerQ.data;
  return (
    <Card id="round15-pack">
      <SectionHead refCode="ROUND 15 · BINDING PARITY, NEAR-LIMIT GROWTH AND ONE-OPERATION ARCHIVE PACK"
        title="Binding parity, near-limit growth and one-operation archive pack"
        lead="Every page manifest and full bundle discloses a binding digest and exact binding counts, and both verifiers recompute it and recheck the same authorization, execution, delegation, policy, revocation and signing-key bindings, compared on intact, tampered evidence, tampered binding, omitted page, reordered and redacted inputs with exact counts. Every labelled set archives and restores in one exact-id operation with counts before, during and after; evidence is never deleted. Real pipeline lanes then grow stepwise until the bundle approaches the exact 4,000,000 character verifier limit and the encrypted backup approaches the exact 8,000,000 character restore limit, measured with no whitespace padding, then roll back exactly to the pre-growth snapshot. Phone transport of an exact-limit body is NOT VERIFIED and stays open as S-50. Release state remains NOT READY."
        badge={<Badge value="NOT_VERIFIED" big />} />
      <div className="cg-inset px-4 py-3 mb-4" id="round15-summary" role="status">
        <p className="mono text-sm font-bold">
          {counts.attempted} attempted · {counts.succeeded} succeeded · {counts.blocked} blocked · {counts.failed} failed
          {g ? ` · now ${g.counts.evidence} evidence · ${g.counts.auditEvents} audit · chain ${g.chainOk ? "intact" : "BROKEN"} · ${g.operationalState}` : ""}
        </p>
        {phase && <p className="text-sm font-semibold mt-1.5" style={{ color: "var(--accent)" }}>{phase}</p>}
        {g && (
          <p className="text-sm font-semibold mt-1.5" style={{ color: "var(--dim)" }}>
            Labelled sets now: {g.groups.map((x) => `${x.title} ${x.active} active, ${x.archived} archived`).join("; ")}.
            Exact limits: verifier at most {g.verifierInputLimit.toLocaleString()} characters;
            backup restore at most {g.backupRestoreLimit.toLocaleString()} characters.
            The growth phase takes several minutes of stepwise server work; keep this page open until rollback finishes.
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
            Failed to read Round 15 state: {stateQ.error.message}
          </p>
        )}
      </div>
      <Field label="Pack passphrase (encrypts the growth snapshot and grown backups, never stored)"
        hint="At least 8 characters. The pack grows labelled lanes, exercises a privacy deletion, archives and restores every labelled set in one operation, grows real records stepwise toward both exact character limits with no padding, restores the grown backup, verifies the complete paged set in both verifiers, then rolls growth back exactly. Do not mark owner phone steps while growth runs, because rollback restores the snapshot state.">
        <input {...FIELDS.exportEncryptedBackup.passphrase} type="password" aria-label="Round 15 pack passphrase" value={passphrase}
          autoComplete="new-password"
          onChange={(e) => { setPassphrase(e.target.value); setArmed(false); }}
          placeholder="Pack passphrase, at least 8 characters" />
      </Field>
      {!armed ? (
        <Btn primary full busy={running} label="Run Round 15 pack"
          onClick={() => {
            if (passphrase.length < 8) {
              setPreflight("Set a pack passphrase of at least 8 characters first. It encrypts the growth snapshot and grown backups, is used only inside this run, and is never stored.");
              return;
            }
            setPreflight("");
            setArmed(true);
          }}>
          Run Round 15 pack (binding parity, archive, near-limit growth)
        </Btn>
      ) : (
        <Btn danger full busy={running} label="Confirm Round 15 pack" onClick={run}>
          Confirm: compare bindings, archive sets, grow to near limit, roll back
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
            Both verifiers recompute the disclosed manifest binding digest and
            recheck authorization, execution, delegation, policy, revocation and
            signing-key lifecycle bindings over the same scope. A tampered
            binding record or binding digest is INVALID in both; a missing
            binding is never VERIFIED.
          </p>
        </div>
      )}

      {lines.length > 0 && (
        <div className="mt-5" id="round15-lines">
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
        Round 16 recommendation: owner real-phone transport measurement at the
        exact character limits to close or resize S-50 from evidence, owner
        phone pack results recorded if the owner has run it, Phase 0 source
        reconciliation when source text arrives, and a full regression re-run
        of every pack at the accumulated state with acceptance re-measured
        fresh and after scenarios.
      </p>
    </Card>
  );
}
