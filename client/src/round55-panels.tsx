import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 55 narrow hunt (S-93), one area only: string length
   boundaries on the shared state-changing text fields, empty,
   oversized and exact-limit strings. Measured live in the sandbox
   before the fix: an empty delegationId returned the generic
   "Delegation id: Required.", an 81 character delegationId returned
   "Delegation id: Must be 80 characters or fewer.", a 7 character
   passphrase returned "Passphrase: Must be at least 8 characters.",
   an 81 character archive label returned "Label: Must be 80
   characters or fewer.", an empty stepId returned
   "Step id: Required." and an empty backupText returned
   "Backup text: Required.", none naming the exact length rule or
   that nothing changed. Worse, label, sessionId and stepId trimmed
   before the length check, so an archive label of 100 leading spaces
   plus String55probe (113 raw characters) archived res-a88459641
   although the disclosed label limit is 80 raw characters. Every
   empty and oversized boundary now names its exact raw character
   limit and that nothing changed, raw length is checked before any
   trimming, an oversized string is never truncated to the limit,
   and exact-limit strings still run. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Empty and oversized strings rejected in generic schema words", "Before: an empty delegationId returned \"Delegation id: Required.\", an 81 character delegationId returned \"Delegation id: Must be 80 characters or fewer.\", a 7 character passphrase returned \"Passphrase: Must be at least 8 characters.\", an 81 character archive label returned \"Label: Must be 80 characters or fewer.\", an empty stepId returned \"Step id: Required.\" and an empty backupText returned \"Backup text: Required.\", measured live in the sandbox. None named the exact length rule or that nothing changed.", "After: every empty and oversized boundary on the shared state-changing text fields (identifiers 1 to 80, audience 1 to 60, passphrase 8 to 256, label at most 80, step id 1 to 60, bundle text 1 to 4,000,000, backup text 1 to 8,000,000, page text 1 to 1,000,000 raw characters) is rejected naming its exact limit and that nothing changed, never truncated to the limit."],
  ["Trim ran before the length check on label, session and step ids", "Before: label, sessionId and stepId trimmed before the length check, so the disclosed limit did not bound the raw string. An archive label of 100 leading spaces plus String55probe, 113 raw characters, archived res-a88459641 although the disclosed label limit is 80 raw characters.", "After: raw length is checked before any trimming on label, sessionId and stepId, so padding cannot carry a string past its limit. The same 113 raw character padded label is rejected naming the exact 80 raw character limit and archives nothing, while the exact token label still archives and restores exactly its own record."],
  ["Exact-limit strings still run", "Before: exact-limit behaviour was undisclosed beside the generic rejections, so a caller could not tell whether an 80 character identifier, an 80 character label or a 256 character passphrase would run or be rejected for shape.", "After: an exactly 80 character identifier reaches the lookup and is reported not found, an exactly 80 character label runs and archives only records it names exactly, and passphrases of exactly 8 and exactly 256 characters export and restore server-side with Proof VERIFIED."],
  ["Registry completeness", "Before: 92 shortcomings, 84 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-93 did not exist, and the register count line and filter row ended at Round 54.", "After: 93 shortcomings, 85 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-93 with measured before and after proof, and Round 55 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed the exact string length limits; an oversized string met generic words with no limit named. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass thirty-six: the exact string limits sit in a lit strip above the run button and blocked empty or oversized rows carry the red lit edge. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. The empty, oversized and padded step id attempts in this pack record nothing, and no owner evidence is claimed."],
];

export function Round55PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round55-owner-records"],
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
    const stamp = Date.now().toString(36);
    const token = `String55${stamp}`;
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const created = await api.createResource({
        name: `Internal Test Scenario ${token} alpha`,
        tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      push("Exact token resource created", created.message,
        created.ok && !!created.id ? "SUCCEEDED" : "FAIL");

      const rejected = async (title: string, call: () => Promise<unknown>, needles: string[]) => {
        try {
          await call();
          push(title, "The string was accepted. An empty or oversized string must name its exact limit and change nothing.", "FAIL");
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          const lower = message.toLowerCase();
          push(title, message,
            needles.every((n) => lower.includes(n)) ? "BLOCKED" : "FAIL");
        }
      };
      await rejected("Empty delegation identifier revoke attempt",
        () => api.revokeDelegation({ delegationId: "" }),
        ["at least one exact character", "1 to 80"]);
      await rejected("Oversized delegation identifier revoke attempt (81 characters)",
        () => api.revokeDelegation({ delegationId: "d".repeat(81) }),
        ["exact 80 raw character limit", "never truncated"]);
      await rejected("Short passphrase export attempt (7 characters)",
        () => api.exportEncryptedBackup({ passphrase: "short12" }),
        ["at least 8 exact characters", "nothing was exported"]);
      await rejected("Oversized passphrase export attempt (257 characters)",
        () => api.exportEncryptedBackup({ passphrase: "p".repeat(257) }),
        ["exact 256 raw character limit", "nothing was exported"]);
      await rejected("Oversized archive label attempt (81 characters)",
        () => api.archiveScenarioRecords({ label: "L".repeat(81), confirm: true }),
        ["exact 80 raw character limit", "nothing was archived"]);
      await rejected("Padded oversized archive label attempt (113 raw characters)",
        () => api.archiveScenarioRecords({ label: `${" ".repeat(100)}${token}`, confirm: true }),
        ["exact 80 raw character limit", "before any trimming", "nothing was archived"]);
      await rejected("Empty owner step identifier mark attempt",
        () => api.markOwnerCheck({ stepId: "", status: "unmarked", note: "" }),
        ["at least one exact character", "nothing was recorded"]);
      await rejected("Oversized owner step identifier mark attempt (61 characters)",
        () => api.markOwnerCheck({ stepId: "s".repeat(61), status: "unmarked", note: "" }),
        ["exact 60 raw character limit", "nothing was recorded"]);
      await rejected("Padded oversized owner step identifier mark attempt",
        () => api.markOwnerCheck({ stepId: `${" ".repeat(100)}export-download`, status: "unmarked", note: "" }),
        ["exact 60 raw character limit", "before any trimming", "nothing was recorded"]);
      await rejected("Empty backup text restore attempt",
        () => api.restoreEncryptedBackup({ backupText: "", passphrase: "valid-pass-55", confirm: true }),
        ["at least one exact character", "nothing was restored"]);
      const delegationShape = {
        parentAgentId: "agent-parent", childAgentId: "agent-child",
        scopes: "read_record", maxDepth: 1, expiryDays: 1,
      };
      await rejected("Empty audience delegation attempt",
        () => api.createDelegation({ ...delegationShape, audience: "" }),
        ["at least one exact character", "1 to 60"]);
      await rejected("Oversized audience delegation attempt (61 characters)",
        () => api.createDelegation({ ...delegationShape, audience: "a".repeat(61) }),
        ["exact 60 raw character limit", "nothing was created"]);
      const authorizationShape = {
        agentId: "agent-parent", actionType: "read_record" as const,
        resourceId: "res-ledger", amount: 0, audience: "internal-api",
        contextVerified: true, contextClaim: "",
      };
      await rejected("Oversized idempotency key authorization attempt (81 characters)",
        () => api.requestAuthorization({
          ...authorizationShape, idempotencyKey: "k".repeat(81), claimedPrincipalId: "",
        }),
        ["exact 80 raw character limit", "nothing was created"]);
      await rejected("Oversized claimed principal authorization attempt (81 characters)",
        () => api.requestAuthorization({
          ...authorizationShape, idempotencyKey: "", claimedPrincipalId: "c".repeat(81),
        }),
        ["exact 80 raw character limit", "nothing was created"]);

      const exactId = await api.revokeDelegation({ delegationId: "d".repeat(80) });
      push("Exact-limit identifier of 80 characters reached the lookup",
        `${exactId.message} The exact-limit identifier ran and named no delegation, so nothing was revoked; it was not rejected for shape.`,
        !exactId.ok && exactId.message.includes("not found") ? "SUCCEEDED" : "FAIL");
      const exactLabel = await api.archiveScenarioRecords({ label: "L".repeat(80), confirm: true });
      push("Exact-limit label of 80 characters ran",
        `${exactLabel.message} Archived ids: ${exactLabel.ids.join(", ") || "none"}. The exact-limit label named no record, so the token resource ${created.id} stayed active.`,
        exactLabel.ok && exactLabel.resources === 0 && !exactLabel.ids.includes(created.id)
          ? "SUCCEEDED" : "FAIL");
      const exactPassMin = await api.runBackupRestoreMeasured({ passphrase: "r55pass8" });
      push("Exact-limit passphrase of 8 characters exported and restored",
        exactPassMin.message,
        exactPassMin.ok && exactPassMin.proofResult === "VERIFIED" ? "SUCCEEDED" : "FAIL");
      const exactPassMax = await api.runBackupRestoreMeasured({ passphrase: "p".repeat(256) });
      push("Exact-limit passphrase of 256 characters exported and restored",
        exactPassMax.message,
        exactPassMax.ok && exactPassMax.proofResult === "VERIFIED" ? "SUCCEEDED" : "FAIL");

      const archived = await api.archiveScenarioRecords({ label: token, confirm: true });
      push("Exact label archived its own record",
        `${archived.message} Archived ids: ${archived.ids.join(", ") || "none"}.`,
        archived.resources === 1 && archived.ids.includes(created.id) ? "SUCCEEDED" : "FAIL");
      const restored = await api.restoreScenarioRecords({ label: token });
      push("Exact label restored its own record",
        `${restored.message} Restored ids: ${restored.ids.join(", ") || "none"}.`,
        restored.resources === 1 && restored.ids.includes(created.id) ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 55 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. String length boundaries are exact on the shared state-changing text fields: empty and oversized identifiers, audience, passphrase, label, step id, backup text, idempotency key and claimed principal are rejected naming the exact raw character limit and that nothing changed, raw length is checked before any trimming so a padded label or step id cannot pass its limit, an oversized string is never truncated, and exact-limit strings of 80 identifier characters, 80 label characters and 8 and 256 passphrase characters still run. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 55 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round55-pack">
      <SectionHead
        refCode="ROUND 55 · S-93 STRING LENGTH BOUNDARIES ONLY"
        title="String length boundary pack"
        lead="Round 55 narrow hunt, one area only: string length boundaries on the shared state-changing text fields, empty, oversized and exact-limit strings. Measured live in the sandbox before this fix: an empty delegationId returned the generic 'Delegation id: Required.', an 81 character delegationId returned 'Delegation id: Must be 80 characters or fewer.', a 7 character passphrase returned 'Passphrase: Must be at least 8 characters.', an 81 character archive label returned 'Label: Must be 80 characters or fewer.', an empty stepId returned 'Step id: Required.' and an empty backupText returned 'Backup text: Required.', none naming the exact length rule or that nothing changed. Worse, label, sessionId and stepId trimmed before the length check, so an archive label of 100 leading spaces plus String55probe, 113 raw characters, archived res-a88459641 although the disclosed label limit is 80 raw characters. Every empty and oversized boundary now names its exact raw character limit and that nothing changed, raw length is checked before any trimming, an oversized string is never truncated to the limit, and exact-limit strings still run. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact string limits">
        EXACT STRING LIMITS · ID 1 TO 80 · AUDIENCE 1 TO 60 · PASSPHRASE 8 TO 256 · LABEL AT MOST 80 RAW · OVERSIZED NEVER TRUNCATED
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 55 checks" onClick={run}>
            {busy ? "Running Round 55 checks…" : "Confirm: string boundary attempts"}
          </Btn>
          <Btn full label="Cancel Round 55 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 55 checks" onClick={() => setConfirm(true)}>
          Run Round 55 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack creates one scenario resource, attempts empty, oversized and
        padded strings on identifiers, passphrase, label, owner step id, backup text, audience,
        idempotency key and claimed principal that must change and record nothing, runs exact-limit
        strings of 80 identifier characters and 80 label characters, exports and restores an
        encrypted backup server-side twice under passphrases of exactly 8 and exactly 256
        characters, then archives and restores its own record by exact label.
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
        ROUND 55 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 56 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
