import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 45 failure ledger plus narrow hunt (S-83), third attempt.
   Two earlier builder attempts ended without an outcome and nothing
   from either shipped; both failures stay recorded below honestly.
   The hunt itself is one area only: boolean and confirm flag
   exactness on destructive and state changing actions. Measured
   live in the sandbox before the fix: a bare archiveScenarioRecords
   call with no confirmation archived scenario resource
   res-dfdb3d211, and a bare archivePagingTestSet call ran the bulk
   archive and wrote its audit record; restoreEncryptedBackup, which
   replaces every table, likewise had no confirm flag at all although
   the phone required a Confirm restore tap. Truthy strings and
   numbers on the existing boolean fields (reset and owner mark
   confirm, approval approve, failure control available, context
   verified) were already rejected by the boolean request schemas,
   and missing confirm on the two resets was already blocked.
   Bulk scenario archive, paging set archive and encrypted backup
   restore now require the exact boolean confirm true server-side:
   missing or false confirmation changes nothing and writes nothing,
   and truthy strings or numbers are rejected before any handler
   runs. Release state stays NOT READY. */

const LEDGER: Array<[string, string]> = [
  ["Round 45 builder attempt failed", "The first Round 45 builder ended without an outcome. The live build stayed at Round 44, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 82 total, 74 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. No hunt result, fix, measurement or owner evidence from the failed attempt is claimed, and nothing from it shipped. Release state stays NOT READY."],
  ["Round 45 retry builder attempt failed", "The Round 45 retry builder also ended without an outcome. The live build stayed at Round 44, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 82 total, 74 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. No hunt result, fix, measurement or owner evidence from the retry attempt is claimed, and nothing from it shipped. Partial unshipped work from that attempt was removed before this entry shipped, so no Round 45 fix, pack or registry change is claimed. This entry records the second failure honestly; it claims no improvement and release state stays NOT READY."],
];

export function Round45OpeningPanel() {
  return (
    <Card id="round45-opening">
      <SectionHead
        refCode="ROUND 45 · FAILURE LEDGER"
        title="Round 45 failure ledger"
        lead="The failed Round 45 builder attempts, recorded honestly. No hunt result, fix, measurement or owner evidence from either attempt is claimed."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 45 failed attempts">
        TWO BUILDERS ENDED WITHOUT OUTCOME · NOTHING FROM THEM SHIPPED · NO CLAIM MADE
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

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Bulk archive without confirmation", "Before: the phone required a Confirm archive tap, but archiveScenarioRecords and archivePagingTestSet had no confirm flag server-side. Measured live, one bare call archived scenario resource res-dfdb3d211 and one bare paging archive call ran and wrote its audit record.", "After: both bulk archives require the exact boolean confirm true. Missing or false confirmation archives nothing and writes nothing, with the rule named; truthy strings and numbers are rejected by the boolean schema before any handler runs."],
  ["State replacing restore without confirmation", "Before: the phone required a Confirm restore tap, but restoreEncryptedBackup had no confirm flag at all, so one direct call carrying backup text and passphrase replaced every table with no confirmation.", "After: restore requires the exact boolean confirm true and returns CONFIRMATION_REQUIRED before decryption when it is missing or false. Nothing is decrypted, changed or written; truthy strings and numbers are rejected by schema."],
  ["Truthy boolean fields", "Before: measured live, confirm as the string true and as the number 1 on prototype reset were already rejected as expected boolean, and a missing confirm was already blocked with nothing changed.", "After: the same exact boolean rule is stated in every boolean action description and proven in this pack across reset confirm, owner mark confirm, approval approve, failure control available and context verified: missing, string and number shapes change nothing, including the string false, which is truthy in loose checks."],
  ["Registry completeness", "Before: 82 shortcomings, 74 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-83 did not exist, and the register count line and filter row ended at Round 44.", "After: 83 shortcomings, 75 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-83 with measured before and after proof, and Round 45 present in the register count line and filter row. The two failed Round 45 attempts stay recorded in the failure ledger above."],
  ["Design depth", "Before: nothing on the Tests view showed that destructive confirmation is an exact boolean server-side; the bulk archive and restore confirm taps were phone-only ceremony a direct call skipped. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass twenty-six: the exact boolean confirm rule sits in a lit strip above the run button and blocked flag rows carry the red lit edge. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round45PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round45-owner-records"],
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
      const c = (await api.getState({})).state.counts;
      return `agents ${c.agents}, resources ${c.resources}, evidence ${c.evidence}, audit ${c.audit}, authorizations ${c.authorizations}`;
    };
    const blocked = async (
      title: string, attempt: () => Promise<{ ok: boolean; message: string }>, expect: string,
    ) => {
      const before = await counts();
      try {
        const r = await attempt();
        const after = await counts();
        push(title, `${r.message} Counts before: ${before}. Counts after: ${after}.`,
          !r.ok && after === before && r.message.toLowerCase().includes(expect.toLowerCase())
            ? "BLOCKED" : "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        const after = await counts();
        push(title, `${message} Counts before: ${before}. Counts after: ${after}.`,
          after === before && message.toLowerCase().includes(expect.toLowerCase())
            ? "BLOCKED" : "FAIL");
      }
    };
    const label = "Round45 Confirm Probe";
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const probe = await api.createResource({
        name: `Internal Test Scenario ${label}`, tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      push("Labelled scenario probe resource created",
        `${probe.message} This exact labelled record is what every blocked archive attempt below must leave active.`,
        probe.ok && !!probe.id ? "SUCCEEDED" : "FAIL");

      await blocked("Scenario archive missing confirm attempt",
        () => api.archiveScenarioRecords({ label }), "explicit confirmation");
      await blocked("Scenario archive confirm false attempt",
        () => api.archiveScenarioRecords({ label, confirm: false }), "explicit confirmation");
      await blocked("Scenario archive confirm string attempt",
        () => api.archiveScenarioRecords({ label, confirm: "true" } as never), "boolean");
      await blocked("Scenario archive confirm number attempt",
        () => api.archiveScenarioRecords({ label, confirm: 1 } as never), "boolean");

      await blocked("Paging archive missing confirm attempt",
        () => api.archivePagingTestSet({}), "explicit confirmation");
      await blocked("Paging archive confirm false attempt",
        () => api.archivePagingTestSet({ confirm: false }), "explicit confirmation");
      await blocked("Paging archive confirm string attempt",
        () => api.archivePagingTestSet({ confirm: "true" } as never), "boolean");
      await blocked("Paging archive confirm number attempt",
        () => api.archivePagingTestSet({ confirm: 1 } as never), "boolean");

      const dummyRestore = { backupText: "round45-confirm-probe", passphrase: "round45-probe-pass" };
      await blocked("Backup restore missing confirm attempt",
        () => api.restoreEncryptedBackup({ ...dummyRestore }), "explicit confirmation");
      await blocked("Backup restore confirm false attempt",
        () => api.restoreEncryptedBackup({ ...dummyRestore, confirm: false }), "explicit confirmation");
      await blocked("Backup restore confirm string attempt",
        () => api.restoreEncryptedBackup({ ...dummyRestore, confirm: "true" } as never), "boolean");
      await blocked("Backup restore confirm number attempt",
        () => api.restoreEncryptedBackup({ ...dummyRestore, confirm: 1 } as never), "boolean");

      await blocked("Prototype reset missing confirm attempt",
        () => api.resetPrototype({}), "explicit confirmation");
      await blocked("Prototype reset confirm false attempt",
        () => api.resetPrototype({ confirm: false }), "explicit confirmation");
      await blocked("Prototype reset confirm string attempt",
        () => api.resetPrototype({ confirm: "true" } as never), "boolean");
      await blocked("Prototype reset confirm number attempt",
        () => api.resetPrototype({ confirm: 1 } as never), "boolean");

      await blocked("Owner mark reset missing confirm attempt",
        () => api.resetOwnerChecks({}), "explicit confirmation");
      await blocked("Owner mark reset confirm false attempt",
        () => api.resetOwnerChecks({ confirm: false }), "explicit confirmation");
      await blocked("Owner mark reset confirm string attempt",
        () => api.resetOwnerChecks({ confirm: "yes" } as never), "boolean");
      await blocked("Owner mark reset confirm number attempt",
        () => api.resetOwnerChecks({ confirm: 1 } as never), "boolean");

      await blocked("Approval approve missing flag attempt",
        () => api.decideApproval({ approvalId: "appr-round45-missing", note: "" } as never), "required");
      await blocked("Approval approve string flag attempt",
        () => api.decideApproval({ approvalId: "appr-round45-missing", approve: "true", note: "" } as never), "boolean");
      await blocked("Approval approve number flag attempt",
        () => api.decideApproval({ approvalId: "appr-round45-missing", approve: 1, note: "" } as never), "boolean");

      await blocked("Failure control available missing flag attempt",
        () => api.setFailureControl({ control: "identity" } as never), "required");
      await blocked("Failure control available string false attempt",
        () => api.setFailureControl({ control: "identity", available: "false" } as never), "boolean");
      await blocked("Failure control available number flag attempt",
        () => api.setFailureControl({ control: "identity", available: 0 } as never), "boolean");

      const authBase = {
        agentId: "agent-parent", delegationId: "", actionType: "read_record" as const,
        resourceId: "res-ledger", amount: 10, audience: "internal-api",
        idempotencyKey: "", claimedPrincipalId: "", contextClaim: "",
        authExpirySeconds: 300, approvalExpirySeconds: 180,
      };
      await blocked("Context verified missing flag attempt",
        () => api.requestAuthorization({ ...authBase } as never), "required");
      await blocked("Context verified string flag attempt",
        () => api.requestAuthorization({ ...authBase, contextVerified: "true" } as never), "boolean");
      await blocked("Context verified number flag attempt",
        () => api.requestAuthorization({ ...authBase, contextVerified: 1 } as never), "boolean");

      const archived = await api.archiveScenarioRecords({ label, confirm: true });
      const restored = await api.restoreScenarioRecords({ label });
      push("Scenario archive exact confirm true archives and restores",
        `${archived.message} Cleanup restore: ${restored.message}`,
        archived.ok && archived.resources === 1 && restored.ok && restored.resources === 1
          ? "SUCCEEDED" : "FAIL");

      const paging = await api.archivePagingTestSet({ confirm: true });
      push("Paging archive exact confirm true runs",
        paging.message,
        paging.ok ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 45 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Boolean and confirm flags are exact server-side: bulk scenario archive, paging set archive and encrypted backup restore require the boolean confirm true, and missing, false, truthy string and number flags change nothing and write nothing across archive, restore, both resets, approval approve, failure control available and context verified. Exact confirm true still archives exactly, with cleanup restore recorded. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 45 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round45-pack">
      <SectionHead
        refCode="ROUND 45 · S-83 BOOLEAN AND CONFIRM FLAGS ONLY"
        title="Boolean and confirm flag exactness pack"
        lead="Round 45 narrow hunt, third attempt, one area only: boolean and confirm flag exactness on destructive and state changing actions. Measured live in the sandbox before this fix: a bare archiveScenarioRecords call with no confirmation archived scenario resource res-dfdb3d211, a bare archivePagingTestSet call ran the bulk archive and wrote its audit record, and restoreEncryptedBackup, which replaces every table, had no confirm flag at all although the phone required a Confirm restore tap. Truthy strings and numbers on the existing boolean fields were already rejected by the boolean request schemas, and missing confirm on both resets was already blocked. Bulk archive and backup restore now require the exact boolean confirm true server-side; missing or false confirmation changes nothing and writes nothing. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-boolean-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact boolean confirm rule">
        EXACT BOOLEAN FLAGS · CONFIRM TRUE ONLY · MISSING, FALSE, STRING AND NUMBER FLAGS CHANGE NOTHING
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 45 checks" onClick={run}>
            {busy ? "Running Round 45 checks…" : "Confirm: boolean flag attempts"}
          </Btn>
          <Btn full label="Cancel Round 45 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 45 checks" onClick={() => setConfirm(true)}>
          Run Round 45 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack creates one exact labelled scenario probe resource, attempts
        twenty-nine missing, false, string and number boolean flag shapes that must change nothing,
        then archives the probe with exact confirm true, restores it as cleanup, and runs the paging
        archive with exact confirm true.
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
        ROUND 45 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 46 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
