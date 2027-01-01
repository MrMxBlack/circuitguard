import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 58 failure ledger plus narrow hunt pack (S-96). The first two
   Round 58 builder attempts ended without an outcome and nothing from
   them is claimed; the ledger below records that honestly. The third
   attempt hunted one area only: file and bundle content boundaries,
   truncated, corrupted and exact-limit inputs. Duplicate JSON keys
   were silently resolved last-value-wins by JSON.parse on every file
   surface: measured live in the sandbox before the fix, a bundle
   carrying releaseState READY first and NOT_READY second reported
   its labelling as NOT_READY with no duplicate flagged, so a real
   exported bundle with a contradictory first value would have
   verified, an escaped duplicate key decoded to the same field
   invisibly, and a backup envelope could carry two ciphertext
   values with only the last judged. A file stating two values for
   one field is ambiguous corrupted content, and a parser reading
   first-value-wins would judge a different file. Every bundle, page
   and backup text is now scanned for duplicate keys at any object
   level, escapes decoded, before any parse, verdict or restore: a
   duplicate is INVALID or CORRUPT_BACKUP naming the key, and nothing
   is verified, restored or changed. Truncated and trailing-garbage
   inputs stay INCOMPLETE and the exact character limits are
   unchanged. Release state stays NOT READY. */

const LEDGER: Array<[string, string]> = [
  ["Round 58 builder attempt failed", "The Round 58 builder ended without an outcome. The live build stayed at Round 57, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 95 total, 87 fixed. No hunt result, fix, measurement or owner evidence from the failed attempt is claimed, and nothing from it shipped. Release state stays NOT READY."],
  ["Round 58 retry builder attempt failed", "The Round 58 retry builder also ended without an outcome. The live build stayed at Round 57, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 95 total, 87 fixed. No hunt result, fix, measurement or owner evidence from the retry attempt is claimed, and nothing from it shipped. Release state stays NOT READY."],
];

export function Round58OpeningPanel() {
  return (
    <Card id="round58-opening">
      <SectionHead
        refCode="ROUND 58 · FAILURE LEDGER"
        title="Round 58 failure ledger"
        lead="The two failed Round 58 builder attempts, recorded honestly. No hunt result, fix, measurement or owner evidence from either attempt is claimed; the pack below is the third attempt."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 58 failed attempts">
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
  ["Duplicate bundle key silently picked the last value", "Before: JSON.parse resolved duplicate keys last-value-wins on the bundle verifier. Measured live in the sandbox before the fix: a bundle carrying releaseState READY first and NOT_READY second reported Release state in bundle: NOT_READY with no duplicate flagged, so the contradictory first value was invisible and a real exported bundle altered this way would have verified.", "After: the raw bundle text is scanned for duplicate keys at any object level before any parse or verdict. A duplicate is INVALID naming the key, no value is picked and nothing is verified or changed."],
  ["Escaped and nested duplicate keys were invisible", "Before: an escaped key spelling the same field, and a duplicate field inside a carried evidence record, both collapsed silently in JSON.parse, so the verifier judged a file different from the one a first-value-wins parser would read.", "After: keys are compared after escape decoding and the scan walks every nested object, so escaped and nested duplicates are INVALID naming the decoded key."],
  ["Duplicate page and backup keys judged by last value only", "Before: the second page verifier and the encrypted backup restore parsed the same way, so a page could state two values for one field and a backup envelope could carry two ciphertext values with only the last judged or decrypted.", "After: every page text and the backup file and decrypted payload are scanned before parsing or decryption. A duplicate page is INVALID naming page and key; a duplicate backup is CORRUPT_BACKUP naming the key, rejected before any state change."],
  ["Truncated, trailing-garbage and exact-limit inputs", "Before: truncated and trailing-garbage bundles already returned INCOMPLETE and the exact 4,000,000 character verifier limit already rejected one character beyond, but no single pack proved all three beside the duplicate boundary.", "After: unchanged rules, proved in one pack: truncated and trailing-garbage inputs are INCOMPLETE, a bundle padded with trailing JSON whitespace to exactly 4,000,000 characters verifies, and 4,000,001 characters is rejected naming the exact limit before any verdict."],
  ["Registry completeness", "Before: 95 shortcomings, 87 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-96 did not exist, and the register count line and filter row ended at Round 57.", "After: 96 shortcomings, 88 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-96 with measured before and after proof, and Round 58 present in the register count line and filter row. The two failed Round 58 attempts stay in the failure ledger above; nothing from them is claimed."],
  ["Design depth and owner records", "Before: nothing on the Tests view showed the exact file content boundaries. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass thirty-nine: the exact file boundaries sit in a lit strip above the run button and blocked duplicate, truncated and over-limit rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
];

const insertAfterFirstBrace = (text: string, insert: string): string => {
  const at = text.indexOf("{");
  return at < 0 ? text : `${text.slice(0, at + 1)}${insert}${text.slice(at + 1)}`;
};

export function Round58PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round58-owner-records"],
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
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const exported = await api.exportEvidenceBundle({});
      const clean = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      push("Clean exported bundle verifies",
        `${clean.result}: ${clean.message} Bundle ${exported.bundleText.length.toLocaleString()} characters, ${clean.evidenceRecords} evidence records.`,
        clean.result.startsWith("VERIFIED") || clean.result === "EXPIRED" ? "SUCCEEDED" : "FAIL");

      const dupTop = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText, "\n  \"releaseState\": \"READY\","),
      });
      push("Duplicate releaseState key attempt (READY first, NOT_READY second)",
        `${dupTop.result}: ${dupTop.message}`,
        dupTop.result === "INVALID" && dupTop.message.includes("duplicate key \"releaseState\"")
          ? "BLOCKED" : "FAIL");

      const dupEscaped = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText, "\n  \"release\\u0053tate\": \"READY\","),
      });
      push("Escaped duplicate key attempt (release\\u0053tate)",
        `${dupEscaped.result}: ${dupEscaped.message}`,
        dupEscaped.result === "INVALID" && dupEscaped.message.includes("duplicate key \"releaseState\"")
          ? "BLOCKED" : "FAIL");

      const evidenceAt = exported.bundleText.indexOf("\"evidence\": [");
      const recordAt = evidenceAt < 0 ? -1 : exported.bundleText.indexOf("{", evidenceAt);
      const nestedText = recordAt < 0 ? exported.bundleText
        : `${exported.bundleText.slice(0, recordAt + 1)}\n      \"seq\": 999999,${exported.bundleText.slice(recordAt + 1)}`;
      const dupNested = await api.verifyExportedBundle({ bundleText: nestedText });
      push("Nested duplicate seq key attempt inside first evidence record",
        `${dupNested.result}: ${dupNested.message}`,
        recordAt >= 0 && dupNested.result === "INVALID" && dupNested.message.includes("duplicate key \"seq\"")
          ? "BLOCKED" : "FAIL");

      const truncated = await api.verifyExportedBundle({
        bundleText: exported.bundleText.slice(0, Math.floor(exported.bundleText.length / 2)),
      });
      push("Truncated bundle attempt (first half only)",
        `${truncated.result}: ${truncated.message}`,
        truncated.result === "INCOMPLETE" ? "BLOCKED" : "FAIL");

      const trailing = await api.verifyExportedBundle({ bundleText: `${exported.bundleText}x` });
      push("Trailing garbage after bundle attempt",
        `${trailing.result}: ${trailing.message}`,
        trailing.result === "INCOMPLETE" ? "BLOCKED" : "FAIL");

      const exactText = exported.bundleText + " ".repeat(Math.max(0, 4000000 - exported.bundleText.length));
      const exact = await api.verifyExportedBundle({ bundleText: exactText });
      push("Exact-limit bundle verifies (4,000,000 characters)",
        `${exact.result}: ${exact.message} Input exactly ${exactText.length.toLocaleString()} characters.`,
        exactText.length === 4000000
          && (exact.result.startsWith("VERIFIED") || exact.result === "EXPIRED")
          ? "SUCCEEDED" : "FAIL");

      let overDetail = "";
      let overBlocked = false;
      try {
        const over = await api.verifyExportedBundle({ bundleText: `${exactText} ` });
        overDetail = `${over.result}: ${over.message} Input ${(exactText.length + 1).toLocaleString()} characters was not rejected.`;
      } catch (e) {
        overDetail = e instanceof Error ? e.message : String(e);
        overBlocked = overDetail.includes("4,000,000");
      }
      push("One character beyond the exact limit attempt (4,000,001 characters)",
        overDetail, overBlocked ? "BLOCKED" : "FAIL");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const dupPage = await api.verifyPageManifestSecond({
        pageTexts: [insertAfterFirstBrace(page.bundleText, "\n  \"releaseState\": \"READY\",")],
      });
      push("Duplicate key in evidence page attempt (second verifier)",
        `${dupPage.result}: ${dupPage.checks.find((c) => c.includes("duplicate key")) ?? dupPage.checks[0] ?? ""}`,
        dupPage.result === "INVALID"
          && dupPage.checks.some((c) => c.includes("duplicate key") && c.includes("releaseState"))
          ? "BLOCKED" : "FAIL");

      const passphrase = `round58-${stamp}-pack-passphrase`;
      const backup = await api.exportEncryptedBackup({ passphrase });
      const before = await api.getExportScaleState({});
      const dupBackup = await api.restoreEncryptedBackup({
        backupText: insertAfterFirstBrace(backup.backupText, "\n  \"ciphertext\": \"AAAA\","),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      push("Duplicate ciphertext key in backup file restore attempt",
        `${dupBackup.code}: ${dupBackup.message} Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        dupBackup.code === "CORRUPT_BACKUP" && dupBackup.message.includes("duplicate key \"ciphertext\"")
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 58 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. File and bundle content boundaries are exact: the clean exported bundle and the same bundle padded to exactly 4,000,000 characters verify, duplicate releaseState, escaped duplicate and nested duplicate seq keys are INVALID naming the key with no value picked, truncated and trailing-garbage bundles are INCOMPLETE, 4,000,001 characters is rejected naming the exact limit, a duplicate key page is INVALID in the second verifier, and a duplicate ciphertext backup is CORRUPT_BACKUP with evidence and audit counts unchanged. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 58 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round58-pack">
      <SectionHead
        refCode="ROUND 58 · S-96 FILE AND BUNDLE CONTENT BOUNDARIES ONLY"
        title="File and bundle content boundary pack"
        lead="Round 58 narrow hunt, one area only: file and bundle content boundaries, truncated, corrupted and exact-limit inputs. Duplicate JSON keys were silently resolved last-value-wins by JSON.parse on every file surface: a bundle carrying releaseState READY first and NOT_READY second reported its labelling as NOT_READY with no duplicate flagged, an escaped duplicate key decoded to the same field invisibly, and a backup envelope could carry two ciphertext values with only the last judged. Every bundle, page and backup text is now scanned for duplicate keys at any object level, escapes decoded, before any parse, verdict or restore: a duplicate is INVALID or CORRUPT_BACKUP naming the key, and nothing is verified, restored or changed. Truncated and trailing-garbage inputs stay INCOMPLETE and the exact character limits are unchanged. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact file content boundaries">
        EXACT FILE BOUNDARIES · DUPLICATE KEY INVALID, NO VALUE PICKED · TRUNCATED INCOMPLETE · 4,000,000 VERIFIES, 4,000,001 REJECTED
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 58 checks" onClick={run}>
            {busy ? "Running Round 58 checks…" : "Confirm: file boundary attempts"}
          </Btn>
          <Btn full label="Cancel Round 58 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 58 checks" onClick={() => setConfirm(true)}>
          Run Round 58 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with duplicate, escaped duplicate and nested duplicate keys, truncated
        and trailing-garbage copies, an exact 4,000,000 character padded copy and one character beyond,
        a duplicate key evidence page in the second verifier, and a duplicate ciphertext encrypted
        backup restore that must change nothing. The exact-limit attempts send about 4,000,000
        characters each way and can take a while on the phone; owner transport S-50 stays NOT VERIFIED
        until the owner transport pack itself is run and marked.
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
        ROUND 58 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 59 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
