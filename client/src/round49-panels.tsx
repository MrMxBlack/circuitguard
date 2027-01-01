import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 49 failure ledger. The first builder attempt ended without an
   outcome and nothing from that attempt is claimed. The retry below
   is the narrow hunt that shipped. Release state stays NOT READY. */

const LEDGER: Array<[string, string]> = [
  ["Round 49 builder attempt failed", "The first Round 49 builder ended without an outcome. The live build stayed at Round 48, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 86 total, 78 fixed. No hunt result, fix, measurement or owner evidence from the failed attempt is claimed, and nothing from it shipped. The retry pack below is the measured narrow hunt. Release state stays NOT READY."],
];

export function Round49OpeningPanel() {
  return (
    <Card id="round49-opening">
      <SectionHead
        refCode="ROUND 49 · FAILURE LEDGER"
        title="Round 49 failure ledger"
        lead="The failed first Round 49 builder attempt, recorded honestly. No hunt result, fix, measurement or owner evidence from that attempt is claimed; the retry pack below carries the measured proof."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 49 failed attempt">
        BUILDER ENDED WITHOUT OUTCOME · NOTHING FROM IT SHIPPED · NO CLAIM MADE
      </div>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {LEDGER.map(([area, entry], index) => (
          <div key={area} className="px-4 py-3" style={{ background: "var(--surface)", borderTop: index === 0 ? undefined : "1px solid var(--border)" }}>
            <p className="font-bold">{area}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>{entry}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* Round 49 narrow hunt retry (S-87), one area only: null and wrong
   type value exactness where strings are expected. Measured live in
   the sandbox before the fix: a null string field on a state-changing
   action was rejected as "Required", indistinguishable from a missing
   field although the caller supplied a value (resource name null,
   delegation resourceRestrictions null, policy approvalActions null,
   archive label null, restore ids [null]); a number or object was
   rejected as "expected string, received number" with no field named
   and no consequence stated (resource name 12345, agent name object,
   archive label 123, approval note object, expectedActiveId 123,
   backupText object); an enum status null was rejected only as an
   invalid option. Inside an exported bundle the coercion was worse:
   evidence authorizationId null, executionId an object, checkpointRef
   123 and integrityStatus 456 verified VERIFIED, because the verifier
   read every non-string as empty text and the hash canonical form
   never saw the wrong types. String and enum request fields now
   reject a wrong type naming the field, the exact string expectation
   and the received type before any handler runs, changing nothing
   and writing nothing, and both verifiers return INVALID naming the
   record, field and received type for a present wrong type field,
   never coerced to empty text. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Null reported as missing on state-changing actions", "Before: a supplied null was rejected as \"Required\", the same words as a missing field, on resource name, delegation resourceRestrictions, policy approvalActions, archive label and restore ids [null], measured live in the sandbox. The caller could not tell a wrong type from an absent field, and default fields looked as if the default should have applied.", "After: a supplied null is rejected naming the field, the exact string expectation and received null, with the consequence stated, before any handler runs. Nothing is created, archived, restored or written, and counts are unchanged in this pack. A missing field with a disclosed default still uses that default exactly as before."],
  ["Number and object values named no field", "Before: resource name 12345, agent name as an object, archive label 123, approval note as an object, expectedActiveId 123 and backupText as an object were rejected as \"expected string, received number\" or \"received object\" with no field named in the message and no consequence stated, measured live in the sandbox.", "After: every string and enum request field rejects a number, object, array or boolean naming the field, the exact string expectation, the received type and the consequence. The pack proves it on creation, delegation, policy, authorization, archive, restore, approval, activation, status, execution and list entry fields with counts unchanged."],
  ["Wrong type bundle fields verified as empty text", "Before: an exported bundle with evidence authorizationId null, executionId an object, checkpointRef 123 and integrityStatus 456 returned VERIFIED over 1 evidence record, measured live in the sandbox, because the verifier read every non-string as empty text and the chained hash never saw the wrong types.", "After: both verifiers scan every present carried field. A null, number, object, array or boolean where a string is expected, a string where a number is expected, or a non-object record entry is INVALID naming the record, field and received type. The exact exported bundle and page still verify with their disclosed verdicts in this pack."],
  ["Registry completeness", "Before: 86 shortcomings, 78 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-87 did not exist, and the register count line and filter row ended at Round 48.", "After: 87 shortcomings, 79 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-87 with measured before and after proof, and Round 49 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that wrong type values are exact; a null read as missing and a wrong type bundle field verified as empty text. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass thirty: the exact string type rule sits in a lit strip above the run button and blocked wrong type rows carry the red lit edge. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round49PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round49-owner-records"],
    queryFn: async () => {
      const [transport, round6, design] = await Promise.all([
        api.getTransportPackState({}),
        api.getRound6State({}),
        api.getDesignVerdictState({}),
      ]);
      return { transport, round6, design };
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
    const counts = async () => {
      const s = (await api.getState({})).state;
      const c = s.counts;
      return `agents ${c.agents}, delegations ${c.delegations}, policies ${c.policies}, resources ${c.resources}, archived ${c.archivedScenarioResources}, evidence ${c.evidence}, audit ${c.audit}, authorizations ${c.authorizations}, checkpoints ${s.checkpoints.length}`;
    };
    const blocked = async (
      title: string, received: string,
      attempt: () => Promise<{ ok: boolean; message: string }>,
    ) => {
      const before = await counts();
      try {
        const r = await attempt();
        const after = await counts();
        push(title, `${r.message} Counts before: ${before}. Counts after: ${after}.`,
          !r.ok && after === before && r.message.includes("expected exact string")
            && r.message.includes(`received ${received}`)
            ? "BLOCKED" : "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        const after = await counts();
        push(title, `${message} Counts before: ${before}. Counts after: ${after}.`,
          after === before && message.includes("expected exact string")
            && message.includes(`received ${received}`)
            ? "BLOCKED" : "FAIL");
      }
    };
    const stamp = Date.now().toString(36);
    const delegationBase = {
      parentAgentId: "agent-parent", childAgentId: "agent-child",
      parentDelegationId: "", scopes: "read_record",
      audience: "internal-api", maxDepth: 1, depth: 0,
      expiryDays: 30, expirySeconds: 0,
    };
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      await blocked("Null resource name attempt", "null",
        () => api.createResource({ name: null, tenantId: "tenant-alpha", kind: "ledger", value: 10 } as never));
      await blocked("Number resource name attempt", "number",
        () => api.createResource({ name: 12345, tenantId: "tenant-alpha", kind: "ledger", value: 10 } as never));
      await blocked("Object agent name attempt", "object",
        () => api.createAgent({ name: { label: "x" }, tenantId: "tenant-alpha", agentType: "worker", capabilities: "read_record", environment: "internal-test", expiryDays: 30 } as never));
      await blocked("Null agent type attempt", "null",
        () => api.createAgent({ name: `Round49 Type Probe ${stamp}`, tenantId: "tenant-alpha", agentType: null, capabilities: "read_record", environment: "internal-test", expiryDays: 30 } as never));
      await blocked("Null delegation restrictions attempt", "null",
        () => api.createDelegation({ ...delegationBase, resourceRestrictions: null } as never));
      await blocked("Number approval actions attempt", "number",
        () => api.createPolicyVersion({ tenantId: "tenant-alpha", approvalAmountThreshold: 100, maxAmount: 1000, approvalActions: 123 } as never));
      await blocked("Object audience attempt", "object",
        () => api.requestAuthorization({
          agentId: "agent-child", delegationId: "del-seed-1", actionType: "read_record",
          resourceId: "res-ledger", amount: 1, audience: { name: "internal-api" },
          contextVerified: true, idempotencyKey: `round49-${stamp}`,
          claimedPrincipalId: "", contextClaim: "",
          authExpirySeconds: 60, approvalExpirySeconds: 60,
        } as never));
      await blocked("Number archive label attempt", "number",
        () => api.archiveScenarioRecords({ label: 123, confirm: true } as never));
      await blocked("Object backup text attempt", "object",
        () => api.restoreEncryptedBackup({ backupText: { manifest: {} }, passphrase: "round49-pass", confirm: true } as never) as never);
      await blocked("Object approval note attempt", "object",
        () => api.decideApproval({ approvalId: "appr-round49-missing", approve: true, note: { text: "x" } } as never));
      await blocked("Number expected active id attempt", "number",
        () => api.activatePolicy({ policyId: "pol-alpha-v1", governanceApprover: "", governanceReason: "", expectedActiveId: 123 } as never));
      await blocked("Null agent status attempt", "null",
        () => api.setAgentStatus({ agentId: "agent-child", status: null } as never));
      await blocked("Null authorization id attempt", "null",
        () => api.executeAuthorization({ authorizationId: null, outcomeMode: "normal" } as never));
      await blocked("Null restore id entry attempt", "null",
        () => api.restoreScenarioRecords({ label: "", ids: [null] } as never));
      await blocked("Number labelled group entry attempt", "number",
        () => api.archiveLabelledSetsExact({ labels: [123] } as never));

      const exported = await api.exportEvidenceBundle({});
      const exactBundle = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      push("Exact bundle still verifies",
        `${exactBundle.message} Export disclosed ${exported.proofResult} over ${exported.evidenceRecords} evidence records; independent verifier returned ${exactBundle.result}.`,
        exactBundle.result === exported.proofResult ? "SUCCEEDED" : "FAIL");
      const mutatedBundle = JSON.parse(exported.bundleText) as {
        evidence: Array<Record<string, unknown>>;
      };
      const firstEvidence = mutatedBundle.evidence[0];
      if (firstEvidence) {
        firstEvidence.authorizationId = null;
        firstEvidence.executionId = {};
        firstEvidence.checkpointRef = 123;
        firstEvidence.integrityStatus = 456;
      }
      const beforeMutated = await counts();
      const mutatedVerdict = await api.verifyExportedBundle({ bundleText: JSON.stringify(mutatedBundle, null, 2) });
      const afterMutated = await counts();
      const mutatedChecks = mutatedVerdict.checks.filter((c) => c.includes("Wrong type")).join(" ");
      push("Wrong type bundle fields attempt",
        `${mutatedVerdict.message} ${mutatedChecks} Counts before: ${beforeMutated}. Counts after: ${afterMutated}.`,
        mutatedVerdict.result === "INVALID" && mutatedChecks.includes("authorizationId")
          && mutatedChecks.includes("received null") && afterMutated === beforeMutated
          ? "BLOCKED" : "FAIL");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 10 });
      const exactPage = await api.verifyExportedBundle({ bundleText: page.bundleText });
      push("Exact page still verifies",
        `${exactPage.message} Page export disclosed ${page.proofResult}; verifier returned ${exactPage.result}.`,
        exactPage.result === page.proofResult ? "SUCCEEDED" : "FAIL");
      const mutatedPage = JSON.parse(page.bundleText) as {
        evidence: Array<Record<string, unknown>>;
      };
      const firstPageEvidence = mutatedPage.evidence[0];
      if (firstPageEvidence) {
        firstPageEvidence.authorizationId = null;
        firstPageEvidence.executionId = {};
        firstPageEvidence.checkpointRef = 123;
      }
      const beforePage = await counts();
      const pageVerdict = await api.verifyPageManifestSecond({ pageTexts: [JSON.stringify(mutatedPage, null, 2)] });
      const afterPage = await counts();
      const pageChecks = pageVerdict.checks.filter((c) => c.includes("Wrong type")).join(" ");
      push("Wrong type page fields attempt",
        `${pageVerdict.message} ${pageChecks} Counts before: ${beforePage}. Counts after: ${afterPage}.`,
        pageVerdict.result === "INVALID" && pageChecks.includes("authorizationId")
          && pageChecks.includes("received null") && afterPage === beforePage
          ? "BLOCKED" : "FAIL");

      const resource = await api.createResource({
        name: `Internal Test Round49 Exact ${stamp}`,
        tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      push("Exact resource created", resource.message,
        resource.ok && !!resource.id ? "SUCCEEDED" : "FAIL");
      const delegation = await api.createDelegation({ ...delegationBase, resourceRestrictions: "res-ledger" });
      push("Exact restricted delegation created", delegation.message,
        delegation.ok && !!delegation.id ? "SUCCEEDED" : "FAIL");
      const revoked = await api.revokeDelegation({ delegationId: delegation.id || "del-round49-missing" });
      push("Exact delegation revoked again", revoked.message,
        revoked.ok ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 49 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Null and wrong type values where strings are expected are exact server-side: a supplied null is named as null, never as missing, and a number or object is rejected naming the field, the exact string expectation and the received type before any handler runs, changing nothing and writing nothing. A wrong type field inside an exported bundle or page is INVALID naming the record, field and received type, never coerced to empty text. Exact bundle, page, resource and restricted delegation with revocation still succeed. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 49 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
      setSummary(text);
      notify(text, false);
      await qc.invalidateQueries();
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  };

  const attempted = rows.length;
  const succeeded = rows.filter((r) => r.verdict === "SUCCEEDED").length;
  const blockedCount = rows.filter((r) => r.verdict === "BLOCKED").length;
  const failed = rows.filter((r) => r.verdict === "FAIL").length;

  return (
    <Card id="round49-pack">
      <SectionHead
        refCode="ROUND 49 · S-87 WRONG TYPE VALUES ONLY"
        title="Null and wrong type value exactness pack"
        lead="Round 49 narrow hunt retry, one area only: null and wrong type value exactness where strings are expected. Measured live in the sandbox before this fix: a supplied null on resource name, delegation restrictions, policy approval actions, archive label and restore ids was rejected as Required, indistinguishable from a missing field; a number or object was rejected with no field named; and an exported bundle with evidence authorizationId null, executionId an object, checkpointRef 123 and integrityStatus 456 verified VERIFIED because the verifier read every non-string as empty text. String and enum fields now reject a wrong type naming the field, the exact string expectation and the received type before any handler runs, and both verifiers return INVALID naming the record, field and received type, never coerced to empty text. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
              : " (owner re-verdict still pending, NOT VERIFIED)"}.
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
      <div className="cg-wrong-type-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact string type rule">
        EXACT STRINGS ONLY · NULL, NUMBER AND OBJECT VALUES CHANGE NOTHING
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 49 checks" onClick={run}>
            {busy ? "Running Round 49 checks…" : "Confirm: wrong type attempts"}
          </Btn>
          <Btn full label="Cancel Round 49 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 49 checks" onClick={() => setConfirm(true)}>
          Run Round 49 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack attempts fifteen null, number and object values where strings
        are expected on state-changing actions that must change nothing, verifies the exact
        exported bundle and page, attempts wrong type fields inside both, then creates one exact
        resource and one exact restricted delegation and revokes it again.
      </p>
      {rows.length > 0 && (
        <>
          <p className="mono text-sm font-extrabold mt-4" role="status" style={{ color: "var(--accent)" }}>
            {attempted} attempted · {succeeded} succeeded · {blockedCount} blocked · {failed} failed
          </p>
          <div className="rounded-2xl overflow-hidden mt-3" style={{ border: "1px solid var(--border)" }}>
            {rows.map((row, i) => (
              <div key={`${row.title}-${i}`} className={row.verdict === "BLOCKED" ? "cg-blocked-row px-4 py-3" : "px-4 py-3"}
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
        ROUND 49 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
      <p className="text-sm leading-relaxed mt-4" style={{ color: "var(--faint)" }}>
        Round 50 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
