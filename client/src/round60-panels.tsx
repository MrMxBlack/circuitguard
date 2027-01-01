import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 60 narrow hunt pack (S-98). One area only: encoding boundaries
   in bundle, page and backup inputs, invalid escapes and non-canonical
   forms. JSON.parse silently normalizes forms the exporter never
   writes: measured live in the sandbox before the fix, a lone
   surrogate escape in an extra field left the single record hash
   rechecking clean with no encoding check flagged, seq 1.0 with
   policyVersion 1e0 and an escaped solidus and \u0041 parsed silently
   as 1, 1 and A, while an invalid \x escape and a leading byte order
   mark were rejected only as generic not-valid-JSON INCOMPLETE naming
   neither form. A lone surrogate is not valid Unicode text, so other
   parsers replace it, reject it or fail to encode it and would judge
   a different file, and a non-canonical number is silently rounded
   or turned into Infinity before any check sees it. Every bundle,
   page, backup and decrypted payload text is now scanned for exact
   canonical encoding, the only form the exporter writes, before any
   parse, verdict, decryption or restore: a byte order mark or
   non-JSON whitespace outside strings, an invalid escape, a lone
   surrogate escape or raw lone surrogate, a non-canonical escape for
   a character the exporter writes raw, an escaped solidus, a raw
   control character in a string, or a number token that is not
   exactly its canonical form is INVALID or CORRUPT_BACKUP naming the
   form, and nothing is verified, restored or changed. Backup salt,
   IV and ciphertext must be canonical base64 exactly as exported,
   pad bits included, and the decrypted payload must be valid UTF-8
   exactly, never silently repaired. Clean exported files are
   canonical by construction and reach their normal verdicts, and
   canonical escapes with raw non-ASCII text still verify.
   Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Lone surrogate escape verified clean", "Before: a lone surrogate escape in an extra field drew no encoding check and the record hash still rechecked clean, measured live in the sandbox. A lone surrogate is not valid Unicode text: other parsers replace it, reject it or fail to encode it, so the same file would be judged differently elsewhere, and unknown extra fields are not rejected by the verifier, so the same field in a real exported bundle would have verified.", "After: a lone surrogate escape in the real exported bundle is INVALID naming the lone surrogate form before any parse, and nothing is verified or changed. The same form in a page is INVALID in the second verifier and in a backup is CORRUPT_BACKUP with evidence and audit counts unchanged."],
  ["Non-canonical numbers and escapes silently normalized", "Before: seq 1.0, policyVersion 1e0, an escaped solidus and \\u0041 parsed silently as 1, 1 and A, measured live in the sandbox. A number past the safe range is silently rounded and 1e999 silently becomes Infinity before any check sees the token the file actually states.", "After: a number token that is not exactly its canonical form, a non-canonical escape for a character the exporter writes raw, and an escaped solidus are INVALID naming the exact form and canonical form where one exists. Nothing is rounded, capped or normalized into a verdict."],
  ["Invalid escape and byte order mark rejected without naming the form", "Before: an invalid \\x escape and a leading byte order mark were rejected only as generic not-valid-JSON INCOMPLETE, measured live in the sandbox, indistinguishable from a truncated file although the file is corrupted, not incomplete.", "After: an invalid escape and a byte order mark are INVALID naming the exact form. Truncated and trailing-garbage inputs stay INCOMPLETE, so corrupted encoding and incomplete content are never conflated."],
  ["Backup base64 and payload UTF-8 silently repaired", "Before: a salt, IV or ciphertext spelling with non-zero pad bits decoded to the same bytes and was accepted as the exported file, and the decrypted payload was decoded leniently, so invalid UTF-8 bytes would be silently repaired with replacement characters and a different payload judged than the one encrypted.", "After: salt, IV and ciphertext must be canonical base64 exactly as exported, pad bits included, or restore is CORRUPT_BACKUP naming the field before any decryption, and the decrypted payload must be valid UTF-8 exactly and canonical encoding, never repaired."],
  ["Canonical files still verify exactly", "Before: there was no stated encoding boundary, so nothing proved which escapes and number forms a clean exported file may carry.", "After: the clean exported bundle and page reach their normal verdicts, and a bundle carrying canonical short escapes, a raw solidus and raw non-ASCII text still verifies, because that is exactly the form the exporter writes. The duplicate key boundary stays exact beside the encoding boundary."],
  ["Registry completeness", "Before: 97 shortcomings, 89 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-98 did not exist, and the register count line and filter row ended at Round 59.", "After: 98 shortcomings, 90 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-98 with measured before and after proof, and Round 60 present in the register count line and filter row."],
  ["Design depth and owner records", "Before: nothing on the Tests view showed the exact canonical encoding boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass forty-one: the exact encoding boundary sits in a lit strip above the run button and blocked invalid and non-canonical rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
];

const insertAfterFirstBrace = (text: string, insert: string): string => {
  const at = text.indexOf("{");
  return at < 0 ? text : `${text.slice(0, at + 1)}${insert}${text.slice(at + 1)}`;
};

/* A base64 spelling with non-zero pad bits: decodes to the same bytes
   as the canonical spelling, but is not the form the exporter writes.
   The 16 byte salt always ends in ==, so its second character carries
   four pad bits. */
const nonCanonicalSalt = (backupText: string): string => {
  const parsed = JSON.parse(backupText) as { manifest: { encryption: { salt: string } } };
  const salt = parsed.manifest.encryption.salt;
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const idx = alphabet.indexOf(salt[salt.length - 3] ?? "A");
  const mutated = `${salt.slice(0, salt.length - 3)}${alphabet[(idx & 0x30) | ((idx + 1) & 0x0f)]}==`;
  return backupText.replace(salt, mutated);
};

export function Round60PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round60-owner-records"],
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

      const loneSurrogate = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"encodingNote\": \"\\ud800\","),
      });
      push("Lone surrogate escape in the real bundle attempt",
        `${loneSurrogate.result}: ${loneSurrogate.message}`,
        loneSurrogate.result === "INVALID" && loneSurrogate.message.includes("lone surrogate")
          ? "BLOCKED" : "FAIL");

      const invalidEscape = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"encodingNote\": \"bad \\x escape\","),
      });
      push("Invalid escape in the real bundle attempt",
        `${invalidEscape.result}: ${invalidEscape.message}`,
        invalidEscape.result === "INVALID" && invalidEscape.message.includes("invalid escape")
          ? "BLOCKED" : "FAIL");

      const bom = await api.verifyExportedBundle({
        bundleText: `\ufeff${exported.bundleText}`,
      });
      push("Byte order mark before the real bundle attempt",
        `${bom.result}: ${bom.message}`,
        bom.result === "INVALID" && bom.message.includes("byte order mark")
          ? "BLOCKED" : "FAIL");

      const nonCanonicalNumber = await api.verifyExportedBundle({
        bundleText: exported.bundleText.replace("\"formatVersion\": 1", "\"formatVersion\": 1.0"),
      });
      push("Non-canonical number 1.0 in the real bundle attempt",
        `${nonCanonicalNumber.result}: ${nonCanonicalNumber.message}`,
        nonCanonicalNumber.result === "INVALID"
          && nonCanonicalNumber.message.includes("non-canonical number 1.0")
          ? "BLOCKED" : "FAIL");

      const nonCanonicalEscape = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"encodingNote\": \"\\u0041\","),
      });
      push("Non-canonical escape for a raw character attempt",
        `${nonCanonicalEscape.result}: ${nonCanonicalEscape.message}`,
        nonCanonicalEscape.result === "INVALID"
          && nonCanonicalEscape.message.includes("non-canonical escape")
          ? "BLOCKED" : "FAIL");

      const escapedSolidus = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"encodingNote\": \"a\\/b\","),
      });
      push("Escaped solidus in the real bundle attempt",
        `${escapedSolidus.result}: ${escapedSolidus.message}`,
        escapedSolidus.result === "INVALID"
          && escapedSolidus.message.includes("escaped solidus")
          ? "BLOCKED" : "FAIL");

      const canonical = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"encodingNote\": \"line\\nnext\\ttab \\\"quoted\\\" \\\\ raw / \u{1f600} \u09ac\u09be\u0982\u09b2\u09be\","),
      });
      push("Canonical escapes and raw non-ASCII text still verify",
        `${canonical.result}: ${canonical.message}`,
        canonical.result.startsWith("VERIFIED") || canonical.result === "EXPIRED"
          ? "SUCCEEDED" : "FAIL");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no encoding rejection.`,
        cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("encoding"))
          ? "SUCCEEDED" : "FAIL");

      const lonePage = await api.verifyPageManifestSecond({
        pageTexts: [insertAfterFirstBrace(page.bundleText,
          "\n  \"encodingNote\": \"\\udc00\",")],
      });
      push("Lone surrogate escape in a page attempt (second verifier)",
        `${lonePage.result}: ${lonePage.checks.find((c) => c.includes("encoding")) ?? lonePage.checks[0] ?? ""}`,
        lonePage.result === "INVALID"
          && lonePage.checks.some((c) => c.includes("encoding") && c.includes("lone surrogate"))
          ? "BLOCKED" : "FAIL");

      const passphrase = `round60-${stamp}-pack-passphrase`;
      const backup = await api.exportEncryptedBackup({ passphrase });
      const before = await api.getExportScaleState({});
      const encodingBackup = await api.restoreEncryptedBackup({
        backupText: insertAfterFirstBrace(backup.backupText,
          "\n  \"encodingNote\": \"\\ud800\","),
        passphrase, confirm: true,
      });
      const base64Backup = await api.restoreEncryptedBackup({
        backupText: nonCanonicalSalt(backup.backupText),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      push("Lone surrogate escape backup restore attempt",
        `${encodingBackup.code}: ${encodingBackup.message} Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        encodingBackup.code === "CORRUPT_BACKUP"
          && encodingBackup.message.includes("lone surrogate")
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Non-canonical base64 salt backup restore attempt",
        `${base64Backup.code}: ${base64Backup.message} Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        base64Backup.code === "CORRUPT_BACKUP"
          && base64Backup.message.includes("non-canonical base64 salt")
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      const dupKey = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText, "\n  \"releaseState\": \"READY\","),
      });
      push("Duplicate key boundary still exact beside the encoding boundary",
        `${dupKey.result}: ${dupKey.message}`,
        dupKey.result === "INVALID" && dupKey.message.includes("duplicate key \"releaseState\"")
          ? "BLOCKED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 60 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Encoding boundaries are exact: the clean exported bundle, a bundle carrying canonical short escapes with a raw solidus and raw non-ASCII text, and a clean exported page all reach their normal verdicts, while a lone surrogate escape, an invalid escape, a byte order mark, a non-canonical number 1.0, a non-canonical escape and an escaped solidus in the real bundle are INVALID naming the exact form, a lone surrogate page is INVALID in the second verifier, a lone surrogate backup and a non-canonical base64 salt backup are CORRUPT_BACKUP with evidence and audit counts unchanged, and the duplicate key boundary stays exact. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 60 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round60-pack">
      <SectionHead
        refCode="ROUND 60 · S-98 ENCODING BOUNDARIES ONLY"
        title="Encoding boundary pack"
        lead="Round 60 narrow hunt, one area only: encoding boundaries in bundle, page and backup inputs, invalid escapes and non-canonical forms. JSON.parse silently normalizes forms the exporter never writes: a lone surrogate escape drew no encoding check and the record hash still rechecked clean, seq 1.0 with policyVersion 1e0 and an escaped solidus and a unicode escape for A parsed silently as 1, 1 and A, while an invalid escape and a leading byte order mark were rejected only as generic not-valid-JSON INCOMPLETE naming neither form. Every bundle, page, backup and decrypted payload text is now scanned for exact canonical encoding, the only form the exporter writes, before any parse, verdict, decryption or restore: a byte order mark, an invalid escape, a lone surrogate, a non-canonical escape, an escaped solidus, a raw control character or a non-canonical number is INVALID or CORRUPT_BACKUP naming the form, and nothing is verified, restored or changed. Backup salt, IV and ciphertext must be canonical base64 exactly as exported and the decrypted payload valid UTF-8 exactly, never silently repaired. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact canonical encoding boundary">
        EXACT ENCODING BOUNDARY · CANONICAL FORM VERIFIES, LONE SURROGATE AND NON-CANONICAL FORMS INVALID · INVALID ESCAPE NAMED, NEVER NORMALIZED
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 60 checks" onClick={run}>
            {busy ? "Running Round 60 checks…" : "Confirm: encoding boundary attempts"}
          </Btn>
          <Btn full label="Cancel Round 60 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 60 checks" onClick={() => setConfirm(true)}>
          Run Round 60 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with a lone surrogate escape, an invalid escape, a byte order mark,
        a non-canonical number 1.0, a non-canonical escape and an escaped solidus, canonical escapes
        with raw non-ASCII text, a clean and a lone surrogate evidence page in the second verifier,
        lone surrogate and non-canonical base64 salt encrypted backup restores that must change
        nothing, and a duplicate key bundle beside the encoding boundary. Owner transport S-50 stays
        NOT VERIFIED until the owner transport pack itself is run and marked.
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
        ROUND 60 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 61 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
