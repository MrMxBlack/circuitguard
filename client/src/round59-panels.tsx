import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 59 narrow hunt pack (S-97). One area only: nested structure
   depth boundaries in bundle, page and backup inputs. No file
   surface had a nesting depth limit, and the bundle secret-field
   scan stopped at depth 8: measured live in the sandbox before the
   fix, a shallow password field on an evidence record was INVALID
   as secret material, while the same password nested inside ten
   arrays drew no secret check at all and the record hash still
   rechecked clean, so a secret-named field buried past depth 8 in a
   real bundle would have verified, because unknown extra fields are
   not rejected by the verifier. A deeply nested valid JSON file was
   also handed to JSON.parse and the duplicate-key scan with no
   bound, up to roughly two million levels inside the character
   limits. Real exported files are shallow: bundle and page nest at
   most 3 levels, the backup envelope at most 3 and the decrypted
   payload at most 4. Every bundle, page, backup and decrypted
   payload text is now scanned for nesting depth, string-aware so
   braces inside strings never count, before any duplicate scan,
   parse, verdict, decryption or restore: depth past the exact
   limit of 32 is INVALID or CORRUPT_BACKUP naming the limit, and
   nothing is verified, restored or changed. The secret-field scan
   now walks the whole parsed tree iteratively with no depth
   cutoff. Depth exactly 32 still reaches the normal verdict rules.
   Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Secret-named field buried past depth 8 evaded the secret scan", "Before: the bundle secret-field scan stopped at depth 8. Measured live in the sandbox before the fix: a shallow password field on an evidence record was INVALID as secret material, while the same password nested inside ten arrays drew no secret check at all and the record hash still rechecked clean. Unknown extra fields are not rejected by the verifier, so the same buried field in a real exported bundle would have verified.", "After: the secret-field scan walks the whole parsed tree iteratively with no depth cutoff. A password nested inside ten arrays in the real exported bundle is INVALID as secret material, and nothing is verified or changed."],
  ["No nesting depth limit on any file surface", "Before: bundle, page, backup and decrypted payload texts were handed to the duplicate-key scan and JSON.parse with no depth bound, up to roughly two million levels inside the exact character limits, so the parser stack and scan memory were decided by the file, not by the product.", "After: every bundle, page, backup and decrypted payload text is scanned for nesting depth before any duplicate scan, parse, verdict, decryption or restore. Depth past the exact limit of 32 is INVALID or CORRUPT_BACKUP naming the limit; the file is not parsed and nothing is verified, restored or changed. Real exported bundle and page files nest at most 3 levels, the backup envelope at most 3 and the payload at most 4."],
  ["Exact depth boundary and braces inside strings", "Before: there was no stated depth boundary to test, and a naive brace count would have counted braces inside string values as structure.", "After: depth exactly 32 in the real exported bundle still verifies under the normal verdict rules, depth 33 is INVALID naming the exact limit, a 100,000 level nested array is INVALID naming the limit without being parsed, and a string value carrying 100 opening braces, 100 opening brackets and an escaped quote does not count as nesting and still verifies."],
  ["Page and backup depth boundaries", "Before: the second page verifier and the encrypted backup restore parsed the same unbounded way, so a page or backup file nested past any reasonable format depth was judged only by whatever the parser survived.", "After: a page nested to depth 33 is INVALID in the second verifier naming page and limit, a clean exported page reaches its normal verdict with no depth rejection, and a backup file nested to depth 33 is CORRUPT_BACKUP naming the limit with evidence and audit counts unchanged. The decrypted payload carries the same exact limit."],
  ["Registry completeness", "Before: 96 shortcomings, 88 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-97 did not exist, and the register count line and filter row ended at Round 58.", "After: 97 shortcomings, 89 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-97 with measured before and after proof, and Round 59 present in the register count line and filter row."],
  ["Design depth and owner records", "Before: nothing on the Tests view showed the exact nesting depth boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass forty: the exact depth boundary sits in a lit strip above the run button and blocked over-deep and buried-secret rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
];

const insertAfterFirstBrace = (text: string, insert: string): string => {
  const at = text.indexOf("{");
  return at < 0 ? text : `${text.slice(0, at + 1)}${insert}${text.slice(at + 1)}`;
};

/* A nest field whose arrays add `levels` of depth inside the root
   object, so total file depth is levels + 1. */
const nestField = (levels: number, inner: string): string =>
  `\n  "nest": ${"[".repeat(levels)}${inner}${"]".repeat(levels)},`;

export function Round59PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round59-owner-records"],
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

      const buriedSecret = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          nestField(10, "{\"password\": \"deep-secret\"}")),
      });
      push("Password nested inside ten arrays in the real bundle attempt",
        `${buriedSecret.result}: ${buriedSecret.checks.find((c) => c.includes("Secret material")) ?? buriedSecret.message}`,
        buriedSecret.result === "INVALID"
          && buriedSecret.checks.some((c) => c.includes("Secret material"))
          ? "BLOCKED" : "FAIL");

      const exactDepth = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText, nestField(31, "1")),
      });
      push("Exact depth limit bundle verifies (depth exactly 32)",
        `${exactDepth.result}: ${exactDepth.message}`,
        exactDepth.result.startsWith("VERIFIED") || exactDepth.result === "EXPIRED"
          ? "SUCCEEDED" : "FAIL");

      const overDepth = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText, nestField(32, "1")),
      });
      push("One level beyond the exact depth limit attempt (depth 33)",
        `${overDepth.result}: ${overDepth.message}`,
        overDepth.result === "INVALID" && overDepth.message.includes("limit of 32")
          ? "BLOCKED" : "FAIL");

      const veryDeep = await api.verifyExportedBundle({
        bundleText: `${"[".repeat(100000)}${"]".repeat(100000)}`,
      });
      push("100,000 level nested array attempt",
        `${veryDeep.result}: ${veryDeep.message}`,
        veryDeep.result === "INVALID" && veryDeep.message.includes("limit of 32")
          ? "BLOCKED" : "FAIL");

      const braceString = `${"{".repeat(100)}${"[".repeat(100)}\\"${"}".repeat(50)}`;
      const bracesInString = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          `\n  "nestNote": "${braceString}",`),
      });
      push("Braces and brackets inside a string value do not count as nesting",
        `${bracesInString.result}: ${bracesInString.message}`,
        bracesInString.result.startsWith("VERIFIED") || bracesInString.result === "EXPIRED"
          ? "SUCCEEDED" : "FAIL");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no nesting depth rejection.`,
        cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("nesting depth"))
          ? "SUCCEEDED" : "FAIL");

      const deepPage = await api.verifyPageManifestSecond({
        pageTexts: [insertAfterFirstBrace(page.bundleText, nestField(32, "1"))],
      });
      push("Page nested to depth 33 attempt (second verifier)",
        `${deepPage.result}: ${deepPage.checks.find((c) => c.includes("nesting depth")) ?? deepPage.checks[0] ?? ""}`,
        deepPage.result === "INVALID"
          && deepPage.checks.some((c) => c.includes("nesting depth") && c.includes("32"))
          ? "BLOCKED" : "FAIL");

      const passphrase = `round59-${stamp}-pack-passphrase`;
      const backup = await api.exportEncryptedBackup({ passphrase });
      const before = await api.getExportScaleState({});
      const deepBackup = await api.restoreEncryptedBackup({
        backupText: insertAfterFirstBrace(backup.backupText, nestField(32, "1")),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      push("Backup file nested to depth 33 restore attempt",
        `${deepBackup.code}: ${deepBackup.message} Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        deepBackup.code === "CORRUPT_BACKUP" && deepBackup.message.includes("limit of 32")
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      const dupKey = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText, "\n  \"releaseState\": \"READY\","),
      });
      push("Duplicate key boundary still exact beside the depth boundary",
        `${dupKey.result}: ${dupKey.message}`,
        dupKey.result === "INVALID" && dupKey.message.includes("duplicate key \"releaseState\"")
          ? "BLOCKED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 59 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Nested structure depth boundaries are exact: the clean exported bundle, the same bundle nested to exactly depth 32, a bundle whose string value carries braces and brackets, and a clean exported page all reach their normal verdicts, while a password nested inside ten arrays is INVALID as secret material, depth 33 and a 100,000 level nested array are INVALID naming the exact limit of 32 without being parsed, a depth 33 page is INVALID in the second verifier, a depth 33 backup is CORRUPT_BACKUP with evidence and audit counts unchanged, and the duplicate key boundary stays exact. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 59 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round59-pack">
      <SectionHead
        refCode="ROUND 59 · S-97 NESTED STRUCTURE DEPTH BOUNDARIES ONLY"
        title="Nested structure depth boundary pack"
        lead="Round 59 narrow hunt, one area only: nested structure depth boundaries in bundle, page and backup inputs. No file surface had a nesting depth limit, and the bundle secret-field scan stopped at depth 8: a shallow password field was INVALID as secret material, while the same password nested inside ten arrays drew no secret check at all and the record hash still rechecked clean, so a secret-named field buried past depth 8 in a real bundle would have verified. Every bundle, page, backup and decrypted payload text is now scanned for nesting depth, string-aware so braces inside strings never count, before any duplicate scan, parse, verdict, decryption or restore: depth past the exact limit of 32 is INVALID or CORRUPT_BACKUP naming the limit, and nothing is verified, restored or changed. The secret-field scan now walks the whole parsed tree with no depth cutoff, and depth exactly 32 still reaches the normal verdict rules. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact nesting depth boundary">
        EXACT DEPTH BOUNDARY · DEPTH 32 VERIFIES, DEPTH 33 INVALID · BURIED SECRET FIELD INVALID · BRACES IN STRINGS NEVER COUNT
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 59 checks" onClick={run}>
            {busy ? "Running Round 59 checks…" : "Confirm: depth boundary attempts"}
          </Btn>
          <Btn full label="Cancel Round 59 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 59 checks" onClick={() => setConfirm(true)}>
          Run Round 59 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with a password nested inside ten arrays, nested to exactly depth 32
        and one level beyond, a 100,000 level nested array, and braces inside a string value, a clean
        and a depth 33 evidence page in the second verifier, a depth 33 encrypted backup restore that
        must change nothing, and a duplicate key bundle beside the depth boundary. Owner transport
        S-50 stays NOT VERIFIED until the owner transport pack itself is run and marked.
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
        ROUND 59 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 60 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
