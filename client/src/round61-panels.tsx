import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 61 narrow hunt pack (S-99). First the Round 60 encoding pack
   was rerun: its button ran twice to 11 attempted, 4 succeeded, 7
   blocked, 0 failed and stopped at the backup export step, which the
   app could not confirm for the 2,439,664 byte backup, and the
   remaining 3 rows were completed by action equivalent, all blocked,
   for 14 attempted, 4 succeeded, 10 blocked, 0 failed across the
   pack rows. Then one area only: whitespace form boundaries in
   bundle, page and backup inputs. JSON.parse silently accepts every
   whitespace form: measured live in the sandbox before the fix, the
   genesis evidence record with leading spaces and a newline, tab
   indentation, carriage return line endings and a trailing tab and
   newline reached the same verdict with no whitespace check flagged,
   the minified record did the same, and a whitespace-only input was
   rejected only as generic not-valid-JSON INCOMPLETE naming no form.
   The exporter writes exactly one whitespace form per surface:
   bundle, page and backup envelope are two-space indent with line
   feed newlines, one space after each colon and no leading or
   trailing whitespace, the decrypted backup payload is compact with
   no whitespace outside strings, and the only disclosed exception is
   trailing space padding to the exact character limit. Every bundle,
   page, backup and decrypted payload text is now scanned for that
   exact whitespace form before any parse, verdict, decryption or
   restore: leading whitespace, a tab or carriage return outside a
   string, a blank line, wrong indentation, a space before a colon
   or comma, the minified form, or trailing whitespace other than
   the disclosed trailing spaces is INVALID or CORRUPT_BACKUP naming
   the form, a whitespace-only input is INCOMPLETE naming the form,
   and nothing is verified, restored or changed. The backup rows in
   this pack use a crafted envelope in exact exporter form, labelled
   as crafted, because exporting the real backup is the step the
   Round 60 pack button could not confirm at its current size; the
   restore code path judged is the real one. Release state stays
   NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Round 60 encoding pack rerun recorded", "Before: the Round 60 pack button click was NOT VERIFIED and no pack count was claimed in the register.", "After: rerun first in this round, the button ran twice to exactly 11 attempted, 4 succeeded, 7 blocked, 0 failed and stopped at the backup export step, which the app could not confirm for the 2,439,664 byte backup. The remaining 3 rows, lone surrogate backup, non-canonical base64 salt backup and duplicate key bundle, were completed by action equivalent and all blocked, for 14 attempted, 4 succeeded, 10 blocked, 0 failed across the pack rows. The button stopping at backup export is recorded plainly, not hidden."],
  ["Leading and trailing whitespace silently accepted", "Before: leading spaces and a newline before the record and a trailing tab and newline after it reached the same verdict with no whitespace check flagged, measured live in the sandbox. A file re-saved or pasted with padding verified as if it were the exact exported file.", "After: leading whitespace and trailing whitespace other than the disclosed trailing space padding are INVALID naming the form before any parse, and nothing is verified or changed. Trailing space padding to the exact character limit still verifies, because that padding is disclosed transport measurement, not a silent form."],
  ["Tab, carriage return, blank line and minified forms silently accepted", "Before: tab indentation and carriage return line endings reached the same verdict with no whitespace check flagged, and the minified record did the same, measured live in the sandbox. The exporter writes none of these forms.", "After: a tab or carriage return outside a string, a blank line, wrong indentation, a space before a colon or comma and the minified form are INVALID naming the exact form in the real exported bundle, and a carriage return page is INVALID in the second verifier. Whitespace inside strings is content and is never judged."],
  ["Whitespace-only input rejected without naming the form", "Before: a whitespace-only input was rejected only as generic not-valid-JSON INCOMPLETE, measured live in the sandbox, indistinguishable from a truncated file although nothing was supplied at all.", "After: a whitespace-only input is INCOMPLETE naming the whitespace-only form and its exact character count. Truncated and trailing-garbage inputs stay INCOMPLETE, so empty, incomplete and corrupted whitespace are never conflated."],
  ["Backup whitespace form judged before decryption", "Before: a backup envelope re-saved with tab indentation or carriage returns would be parsed and decrypted as if it were the exact exported file, and the decrypted payload whitespace form was never judged.", "After: non-canonical whitespace in the backup envelope is CORRUPT_BACKUP naming the form before any parse or decryption with evidence and audit counts unchanged, the compact decrypted payload carries no whitespace outside strings, and a crafted envelope in exact exporter form reaches the real authentication verdict, proving the scan passes the canonical form. The crafted envelope is labelled crafted in this pack; a real backup restore at current size through the pack button stays NOT VERIFIED."],
  ["Canonical files still verify exactly", "Before: there was no stated whitespace boundary, so nothing proved which whitespace forms a clean exported file may carry.", "After: the clean exported bundle and page reach their normal verdicts, trailing space padding still verifies, and the duplicate key and encoding boundaries stay exact beside the whitespace boundary."],
  ["Registry completeness", "Before: 98 shortcomings, 90 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-99 did not exist, the Round 60 pack count was NOT VERIFIED, and the register count line and filter row ended at Round 60.", "After: 99 shortcomings, 91 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-99 with measured before and after proof, the Round 60 pack rerun count recorded on S-98, and Round 61 present in the register count line and filter row."],
  ["Design depth and owner records", "Before: nothing on the Tests view showed the exact whitespace form boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass forty-two: the exact whitespace boundary sits in a lit strip above the run button and blocked non-canonical rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
];

const insertAfterFirstBrace = (text: string, insert: string): string => {
  const at = text.indexOf("{");
  return at < 0 ? text : `${text.slice(0, at + 1)}${insert}${text.slice(at + 1)}`;
};

/* A crafted backup envelope in exact exporter whitespace form. It is
   not a real exported backup and is labelled crafted wherever it is
   used; it exists so the whitespace boundary on the real restore
   code path can be exercised without the multi-megabyte real backup
   export the Round 60 pack button could not confirm. */
const craftedBackupText = (): string => JSON.stringify({
  manifest: {
    format: "circuitguard-encrypted-backup",
    formatVersion: 1,
    product: "CIRCUITGUARD",
    releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round61-blueprint-v1.0",
    backupId: "backup-crafted-round61",
    createdAt: 1798417498168,
    operationalStateAtExport: "NORMAL",
    chainOk: true,
    chainHead: "GENESIS",
    checkpoint: null,
    counts: {
      systemState: 1, agents: 0, delegations: 0, policies: 0, resources: 0,
      resourceVersions: 0, authorizations: 0, approvals: 0, executions: 0,
      evidence: 0, auditEvents: 0, checkpoints: 0, testRuns: 0,
      signingKeys: 0, ownerChecks: 0, reconciliationRecords: 0,
    },
    encryption: {
      algorithm: "AES-256-GCM",
      kdf: "PBKDF2-HMAC-SHA-256",
      iterations: 210000,
      salt: `${"A".repeat(22)}==`,
      iv: "A".repeat(16),
    },
    honesty: "Crafted Round 61 whitespace boundary probe envelope. Not a real exported backup.",
  },
  ciphertext: "A".repeat(24),
}, null, 2);

export function Round61PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round61-owner-records"],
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
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}. Round 60 encoding pack rerun recorded before this hunt: button twice 11 attempted, 4 succeeded, 7 blocked, 0 failed, stopped at backup export; remaining 3 rows by action equivalent, all blocked; 14 attempted, 4 succeeded, 10 blocked, 0 failed across the pack rows.`,
        "SUCCEEDED");

      const exported = await api.exportEvidenceBundle({});
      const clean = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      push("Clean exported bundle verifies",
        `${clean.result}: ${clean.message} Bundle ${exported.bundleText.length.toLocaleString()} characters, ${clean.evidenceRecords} evidence records.`,
        clean.result.startsWith("VERIFIED") || clean.result === "EXPIRED" ? "SUCCEEDED" : "FAIL");

      const leading = await api.verifyExportedBundle({
        bundleText: ` \n${exported.bundleText}`,
      });
      push("Leading whitespace before the real bundle attempt",
        `${leading.result}: ${leading.message}`,
        leading.result === "INVALID" && leading.message.includes("leading whitespace")
          ? "BLOCKED" : "FAIL");

      const crlf = await api.verifyExportedBundle({
        bundleText: exported.bundleText.replace(/\n/g, "\r\n"),
      });
      push("Carriage return line endings in the real bundle attempt",
        `${crlf.result}: ${crlf.message}`,
        crlf.result === "INVALID" && crlf.message.includes("carriage return")
          ? "BLOCKED" : "FAIL");

      const tabbed = await api.verifyExportedBundle({
        bundleText: exported.bundleText.replace(/^  /gm, "\t"),
      });
      push("Tab indentation in the real bundle attempt",
        `${tabbed.result}: ${tabbed.message}`,
        tabbed.result === "INVALID" && tabbed.message.includes("a tab outside a string")
          ? "BLOCKED" : "FAIL");

      const minified = await api.verifyExportedBundle({
        bundleText: JSON.stringify(JSON.parse(exported.bundleText) as unknown),
      });
      push("Minified form of the real bundle attempt",
        `${minified.result}: ${minified.message}`,
        minified.result === "INVALID" && minified.message.includes("minified")
          ? "BLOCKED" : "FAIL");

      const blankLine = await api.verifyExportedBundle({
        bundleText: exported.bundleText.replace("{\n", "{\n\n"),
      });
      push("Blank line in the real bundle attempt",
        `${blankLine.result}: ${blankLine.message}`,
        blankLine.result === "INVALID" && blankLine.message.includes("blank line")
          ? "BLOCKED" : "FAIL");

      const spaceBeforeColon = await api.verifyExportedBundle({
        bundleText: exported.bundleText.replace("\"format\":", "\"format\" :"),
      });
      push("Space before a colon in the real bundle attempt",
        `${spaceBeforeColon.result}: ${spaceBeforeColon.message}`,
        spaceBeforeColon.result === "INVALID"
          && spaceBeforeColon.message.includes("whitespace before a colon")
          ? "BLOCKED" : "FAIL");

      const trailingNewline = await api.verifyExportedBundle({
        bundleText: `${exported.bundleText}\n`,
      });
      push("Trailing newline after the real bundle attempt",
        `${trailingNewline.result}: ${trailingNewline.message}`,
        trailingNewline.result === "INVALID"
          && trailingNewline.message.includes("trailing whitespace")
          ? "BLOCKED" : "FAIL");

      const trailingSpaces = await api.verifyExportedBundle({
        bundleText: `${exported.bundleText}   `,
      });
      push("Disclosed trailing space padding still verifies",
        `${trailingSpaces.result}: ${trailingSpaces.message}`,
        trailingSpaces.result.startsWith("VERIFIED") || trailingSpaces.result === "EXPIRED"
          ? "SUCCEEDED" : "FAIL");

      const whitespaceOnly = await api.verifyExportedBundle({
        bundleText: "   \n\t \r\n  ",
      });
      push("Whitespace-only input attempt",
        `${whitespaceOnly.result}: ${whitespaceOnly.message}`,
        whitespaceOnly.result === "INCOMPLETE"
          && whitespaceOnly.message.includes("whitespace only")
          ? "BLOCKED" : "FAIL");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no whitespace rejection.`,
        cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("whitespace"))
          ? "SUCCEEDED" : "FAIL");

      const crlfPage = await api.verifyPageManifestSecond({
        pageTexts: [page.bundleText.replace(/\n/g, "\r\n")],
      });
      push("Carriage return page attempt (second verifier)",
        `${crlfPage.result}: ${crlfPage.checks.find((c) => c.includes("whitespace")) ?? crlfPage.checks[0] ?? ""}`,
        crlfPage.result === "INVALID"
          && crlfPage.checks.some((c) => c.includes("whitespace") && c.includes("carriage return"))
          ? "BLOCKED" : "FAIL");

      const passphrase = "round61-pack-passphrase";
      const before = await api.getExportScaleState({});
      const tabBackup = await api.restoreEncryptedBackup({
        backupText: craftedBackupText().replace("\n  \"manifest\"", "\n\t\"manifest\""),
        passphrase, confirm: true,
      });
      const canonicalBackup = await api.restoreEncryptedBackup({
        backupText: craftedBackupText(),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      push("Tab indentation crafted backup envelope restore attempt",
        `${tabBackup.code}: ${tabBackup.message} Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted envelope, real restore code path.`,
        tabBackup.code === "CORRUPT_BACKUP"
          && tabBackup.message.includes("whitespace")
          && tabBackup.message.includes("tab")
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Canonical whitespace crafted backup envelope reaches authentication",
        `${canonicalBackup.code}: ${canonicalBackup.message} Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted envelope, real restore code path; the whitespace scan passed the exact exporter form and authentication judged the content.`,
        canonicalBackup.code === "AUTHENTICATION_FAILED"
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      const dupKey = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText, "\n  \"releaseState\": \"READY\","),
      });
      push("Duplicate key boundary still exact beside the whitespace boundary",
        `${dupKey.result}: ${dupKey.message}`,
        dupKey.result === "INVALID" && dupKey.message.includes("duplicate key \"releaseState\"")
          ? "BLOCKED" : "FAIL");

      const loneSurrogate = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"encodingNote\": \"\\ud800\","),
      });
      push("Encoding boundary still exact beside the whitespace boundary",
        `${loneSurrogate.result}: ${loneSurrogate.message}`,
        loneSurrogate.result === "INVALID" && loneSurrogate.message.includes("lone surrogate")
          ? "BLOCKED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 61 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Whitespace form boundaries are exact: the clean exported bundle, disclosed trailing space padding and a clean exported page reach their normal verdicts, while leading whitespace, carriage return line endings, tab indentation, the minified form, a blank line, a space before a colon and a trailing newline in the real bundle are INVALID naming the exact form, a whitespace-only input is INCOMPLETE naming the form, a carriage return page is INVALID in the second verifier, a tab indentation crafted backup envelope is CORRUPT_BACKUP with evidence and audit counts unchanged, a canonical whitespace crafted envelope reaches authentication, and the duplicate key and encoding boundaries stay exact. Round 60 encoding pack rerun recorded: button twice 11 attempted, 4 succeeded, 7 blocked, 0 failed, stopped at backup export, remaining 3 rows by action equivalent all blocked, 14 attempted, 4 succeeded, 10 blocked, 0 failed across the pack rows. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 61 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round61-pack">
      <SectionHead
        refCode="ROUND 61 · S-99 WHITESPACE FORM BOUNDARIES ONLY"
        title="Whitespace form boundary pack"
        lead="Round 61 narrow hunt, one area only: whitespace form boundaries in bundle, page and backup inputs, after the Round 60 encoding pack rerun was recorded (button twice 11 attempted, 4 succeeded, 7 blocked, 0 failed, stopped at backup export; remaining 3 rows by action equivalent, all blocked; 14 attempted, 4 succeeded, 10 blocked, 0 failed across the pack rows). JSON.parse silently accepts every whitespace form: leading padding, tab indentation, carriage return line endings, the minified form and a trailing tab and newline reached the same verdict with no whitespace check flagged, and a whitespace-only input was rejected only as generic not-valid-JSON INCOMPLETE naming no form. The exporter writes exactly one whitespace form per surface, two-space indent with line feed newlines for bundle, page and backup envelope and compact for the decrypted payload, with only disclosed trailing space padding allowed. Every bundle, page, backup and decrypted payload text is now scanned for that exact whitespace form before any parse, verdict, decryption or restore: leading whitespace, a tab or carriage return outside a string, a blank line, wrong indentation, a space before a colon or comma, the minified form, or trailing whitespace other than the disclosed trailing spaces is INVALID or CORRUPT_BACKUP naming the form, a whitespace-only input is INCOMPLETE naming the form, and nothing is verified, restored or changed. Backup rows use a labelled crafted envelope in exact exporter form on the real restore code path, because exporting the real backup is the step the Round 60 pack button could not confirm at its current size. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact whitespace form boundary">
        EXACT WHITESPACE BOUNDARY · EXPORTER FORM VERIFIES, TAB AND CARRIAGE RETURN INVALID · WHITESPACE ONLY NAMED, NEVER NORMALIZED
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 61 checks" onClick={run}>
            {busy ? "Running Round 61 checks…" : "Confirm: whitespace form attempts"}
          </Btn>
          <Btn full label="Cancel Round 61 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 61 checks" onClick={() => setConfirm(true)}>
          Run Round 61 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with leading whitespace, carriage return line endings, tab
        indentation, the minified form, a blank line, a space before a colon and a trailing
        newline, disclosed trailing space padding, a whitespace-only input, a clean and a carriage
        return evidence page in the second verifier, tab indentation and canonical whitespace
        crafted backup envelope restores that must change nothing, and duplicate key and lone
        surrogate bundles beside the whitespace boundary. Owner transport S-50 stays NOT VERIFIED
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
        ROUND 61 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 62 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
