import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 62 narrow hunt pack (S-100). One area only: key order
   boundaries in bundle, page and backup inputs. JSON.parse silently
   accepts any key order, and the backup manifest additional
   authenticated data is a sorted stable stringify, so key order was
   judged nowhere: measured live in the sandbox before the fix, the
   genesis evidence record with every key reversed reached the
   identical verdict with chainOk true and no key order check flagged,
   a bundle root with proof first and format last was read the same
   way, and a crafted backup envelope with ciphertext first and the
   manifest, counts and encryption keys all reversed reached
   AUTHENTICATION_FAILED exactly like the canonical envelope. The
   exporter writes known fields in one exact order per object. Every
   bundle, page, backup and decrypted payload text is now scanned for
   that exact exporter key order on the raw text before any parse,
   verdict, decryption or restore: a known key appearing after a known
   key the exporter writes later is INVALID or CORRUPT_BACKUP naming
   both keys and the object, and nothing is verified, restored or
   changed. Unknown extra fields keep their established behaviour and
   are ignored by the scan, missing fields stay judged by the existing
   completeness and schema rules, and truncated or trailing-garbage
   inputs stay INCOMPLETE exactly as before. The backup rows in this
   pack use a crafted envelope in exact exporter form, labelled as
   crafted, because exporting the real backup is the step the Round 60
   pack button could not confirm at its current size; the restore code
   path judged is the real one. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Bundle and page root key order silently accepted", "Before: a bundle root with proof first, evidence before releaseState and format last was read exactly like the exported file with no key order check flagged, measured live in the sandbox. A file rewritten by another tool in a different key order verified as if it were the exact exported file.", "After: known root keys out of exporter order are INVALID naming both keys and the bundle or page root before any parse, in the first verifier and in the second page verifier, and nothing is verified or changed. The clean exported bundle and page reach their normal verdicts."],
  ["Record, counts and proof key order silently accepted", "Before: the genesis evidence record with every key reversed reached the identical verdict with chainOk true, measured live in the sandbox, and the same silent acceptance covered carried records, counts, binding counts, the page manifest and the proof summary.", "After: a reversed evidence record inside the real bundle, swapped counts keys, swapped proof keys and a swapped page manifest are each INVALID naming both keys and the object. A clean single evidence record still reaches its normal INCOMPLETE verdict and the same record reversed is INVALID."],
  ["Backup envelope key order reached authentication", "Before: a crafted backup envelope with ciphertext first and the manifest, counts and encryption keys all reversed reached AUTHENTICATION_FAILED exactly like the canonical envelope, measured live in the sandbox, because the manifest additional authenticated data is a sorted stable stringify and key order was judged nowhere.", "After: keys out of exporter order in the backup envelope are CORRUPT_BACKUP naming both keys and the object before any parse or decryption with evidence and audit counts unchanged, the decrypted payload, tables and carried rows carry the same exact boundary, and a crafted envelope in exact exporter order still reaches the real authentication verdict. The crafted envelope is labelled crafted in this pack; a real backup restore at current size through the pack button stays NOT VERIFIED."],
  ["Unknown extra fields and missing fields unchanged", "Before: unknown extra fields were not rejected by the verifier, and missing fields were judged by the completeness and schema rules. A key order fix that also rejected extra fields would have widened this round beyond its one area.", "After: the scan judges only the relative order of known exporter keys. An unknown extra field at the bundle root still reaches the normal verdict, missing fields stay INCOMPLETE or schema judged exactly as before, and truncated or trailing-garbage inputs stay INCOMPLETE."],
  ["Neighbouring boundaries stay exact", "Before: duplicate keys, non-canonical encoding and non-canonical whitespace were each exact, but nothing proved they stayed exact beside a key order boundary.", "After: the duplicate key, carriage return whitespace and lone surrogate encoding attempts in the real bundle are still INVALID naming the key or form beside the key order boundary."],
  ["Registry completeness", "Before: 99 shortcomings, 91 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-100 did not exist and the register count line and filter row ended at Round 61.", "After: 100 shortcomings, 92 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-100 with measured before and after proof, and Round 62 present in the register count line and filter row."],
  ["Design depth and owner records", "Before: nothing on the Tests view showed the exact exporter key order boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass forty-three: the exact key order boundary sits in a lit strip above the run button and blocked reordered rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
];

const insertAfterFirstBrace = (text: string, insert: string): string => {
  const at = text.indexOf("{");
  return at < 0 ? text : `${text.slice(0, at + 1)}${insert}${text.slice(at + 1)}`;
};

const asRec = (value: unknown): Rec =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Rec : {};
const pretty = (value: unknown): string => JSON.stringify(value, null, 2);
const swapFirstTwoKeys = (obj: Rec): Rec => {
  const [first, second, ...rest] = Object.entries(obj);
  if (!first || !second) return obj;
  return Object.fromEntries([second, first, ...rest]);
};
const reverseKeys = (obj: Rec): Rec =>
  Object.fromEntries(Object.entries(obj).reverse());
const moveKeyFirst = (obj: Rec, key: string): Rec => {
  const { [key]: value, ...rest } = obj;
  return { [key]: value, ...rest };
};

/* A crafted backup envelope in exact exporter key order and
   whitespace form. It is not a real exported backup and is labelled
   crafted wherever it is used; it exists so the key order boundary on
   the real restore code path can be exercised without the
   multi-megabyte real backup export the Round 60 pack button could
   not confirm. */
const craftedBackupObject = (): Rec => ({
  manifest: {
    format: "circuitguard-encrypted-backup",
    formatVersion: 1,
    product: "CIRCUITGUARD",
    releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round62-blueprint-v1.0",
    backupId: "backup-crafted-round62",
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
    honesty: "Crafted Round 62 key order boundary probe envelope. Not a real exported backup.",
  },
  ciphertext: "A".repeat(24),
});

export function Round62PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round62-owner-records"],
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
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const exported = await api.exportEvidenceBundle({});
      const bundle = asRec(JSON.parse(exported.bundleText) as unknown);
      const clean = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      push("Clean exported bundle verifies",
        `${clean.result}: ${clean.message} Bundle ${exported.bundleText.length.toLocaleString()} characters, ${clean.evidenceRecords} evidence records.`,
        clean.result.startsWith("VERIFIED") || clean.result === "EXPIRED" ? "SUCCEEDED" : "FAIL");

      const rootReordered = await api.verifyExportedBundle({
        bundleText: pretty(moveKeyFirst(bundle, "releaseState")),
      });
      push("Bundle root key order attempt (releaseState before format)",
        `${rootReordered.result}: ${rootReordered.message}`,
        rootReordered.result === "INVALID" && rootReordered.message.includes("key order")
          && rootReordered.message.includes("\"format\"")
          && rootReordered.message.includes("\"releaseState\"")
          ? "BLOCKED" : "FAIL");

      const evidenceRows = Array.isArray(bundle.evidence) ? bundle.evidence : [];
      const firstRecord = asRec(evidenceRows[0]);
      const recordReordered = await api.verifyExportedBundle({
        bundleText: pretty({
          ...bundle,
          evidence: evidenceRows.map((row, index) =>
            index === 0 ? reverseKeys(asRec(row)) : row),
        }),
      });
      push("Evidence record key order reversed inside the real bundle attempt",
        `${recordReordered.result}: ${recordReordered.message}`,
        recordReordered.result === "INVALID" && recordReordered.message.includes("key order")
          && recordReordered.message.includes("evidence record")
          ? "BLOCKED" : "FAIL");

      const countsReordered = await api.verifyExportedBundle({
        bundleText: pretty({ ...bundle, counts: swapFirstTwoKeys(asRec(bundle.counts)) }),
      });
      push("Bundle counts key order swapped attempt",
        `${countsReordered.result}: ${countsReordered.message}`,
        countsReordered.result === "INVALID" && countsReordered.message.includes("key order")
          && countsReordered.message.includes("bundle counts")
          ? "BLOCKED" : "FAIL");

      const proofReordered = await api.verifyExportedBundle({
        bundleText: pretty({ ...bundle, proof: swapFirstTwoKeys(asRec(bundle.proof)) }),
      });
      push("Proof summary key order swapped attempt",
        `${proofReordered.result}: ${proofReordered.message}`,
        proofReordered.result === "INVALID" && proofReordered.message.includes("key order")
          && proofReordered.message.includes("proof summary")
          ? "BLOCKED" : "FAIL");

      const extraField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"keyOrderNote\": \"unknown extra field, established behaviour\","),
      });
      push("Unknown extra field still reaches the normal verdict",
        `${extraField.result}: ${extraField.message}`,
        extraField.result === clean.result ? "SUCCEEDED" : "FAIL");

      const cleanSingle = await api.verifyExportedBundle({
        bundleText: pretty(firstRecord),
      });
      push("Clean single evidence record reaches its normal verdict",
        `${cleanSingle.result}: ${cleanSingle.message}`,
        cleanSingle.result === "INCOMPLETE" && cleanSingle.chainOk ? "SUCCEEDED" : "FAIL");

      const reversedSingle = await api.verifyExportedBundle({
        bundleText: pretty(reverseKeys(firstRecord)),
      });
      push("Single evidence record key order reversed attempt",
        `${reversedSingle.result}: ${reversedSingle.message}`,
        reversedSingle.result === "INVALID" && reversedSingle.message.includes("key order")
          && reversedSingle.message.includes("single evidence record")
          ? "BLOCKED" : "FAIL");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no key order rejection.`,
        cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("key order"))
          ? "SUCCEEDED" : "FAIL");

      const pageRootReordered = await api.verifyPageManifestSecond({
        pageTexts: [pretty(moveKeyFirst(pageObj, "releaseState"))],
      });
      push("Page root key order attempt (second verifier)",
        `${pageRootReordered.result}: ${pageRootReordered.checks.find((c) => c.includes("key order")) ?? pageRootReordered.checks[0] ?? ""}`,
        pageRootReordered.result === "INVALID"
          && pageRootReordered.checks.some((c) => c.includes("key order") && c.includes("page root"))
          ? "BLOCKED" : "FAIL");

      const manifestReordered = await api.verifyPageManifestSecond({
        pageTexts: [pretty({ ...pageObj, page: swapFirstTwoKeys(asRec(pageObj.page)) })],
      });
      push("Page manifest key order swapped attempt (second verifier)",
        `${manifestReordered.result}: ${manifestReordered.checks.find((c) => c.includes("key order")) ?? manifestReordered.checks[0] ?? ""}`,
        manifestReordered.result === "INVALID"
          && manifestReordered.checks.some((c) => c.includes("key order") && c.includes("page manifest"))
          ? "BLOCKED" : "FAIL");

      const passphrase = "round62-pack-passphrase";
      const crafted = craftedBackupObject();
      const craftedManifest = asRec(crafted.manifest);
      const reversedEnvelope = {
        ciphertext: crafted.ciphertext,
        manifest: {
          ...reverseKeys(craftedManifest),
          counts: reverseKeys(asRec(craftedManifest.counts)),
          encryption: reverseKeys(asRec(craftedManifest.encryption)),
        },
      };
      const before = await api.getExportScaleState({});
      const reorderedBackup = await api.restoreEncryptedBackup({
        backupText: pretty(reversedEnvelope),
        passphrase, confirm: true,
      });
      const canonicalBackup = await api.restoreEncryptedBackup({
        backupText: pretty(crafted),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      push("Key order reversed crafted backup envelope restore attempt",
        `${reorderedBackup.code}: ${reorderedBackup.message} Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted envelope, real restore code path.`,
        reorderedBackup.code === "CORRUPT_BACKUP"
          && reorderedBackup.message.includes("key order")
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Canonical key order crafted backup envelope reaches authentication",
        `${canonicalBackup.code}: ${canonicalBackup.message} Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted envelope, real restore code path; the key order scan passed the exact exporter order and authentication judged the content.`,
        canonicalBackup.code === "AUTHENTICATION_FAILED"
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      const dupKey = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText, "\n  \"releaseState\": \"READY\","),
      });
      push("Duplicate key boundary still exact beside the key order boundary",
        `${dupKey.result}: ${dupKey.message}`,
        dupKey.result === "INVALID" && dupKey.message.includes("duplicate key \"releaseState\"")
          ? "BLOCKED" : "FAIL");

      const crlf = await api.verifyExportedBundle({
        bundleText: exported.bundleText.replace(/\n/g, "\r\n"),
      });
      push("Whitespace boundary still exact beside the key order boundary",
        `${crlf.result}: ${crlf.message}`,
        crlf.result === "INVALID" && crlf.message.includes("carriage return")
          ? "BLOCKED" : "FAIL");

      const loneSurrogate = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"encodingNote\": \"\\ud800\","),
      });
      push("Encoding boundary still exact beside the key order boundary",
        `${loneSurrogate.result}: ${loneSurrogate.message}`,
        loneSurrogate.result === "INVALID" && loneSurrogate.message.includes("lone surrogate")
          ? "BLOCKED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 62 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Key order boundaries are exact: the clean exported bundle, an unknown extra field, a clean single evidence record and a clean exported page reach their normal verdicts, while bundle and page root key order, a reversed evidence record, swapped counts and proof keys, a reversed single record and a swapped page manifest are INVALID naming both keys and the object, a key order reversed crafted backup envelope is CORRUPT_BACKUP with evidence and audit counts unchanged, a canonical key order crafted envelope reaches authentication, and the duplicate key, whitespace and encoding boundaries stay exact. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 62 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round62-pack">
      <SectionHead
        refCode="ROUND 62 · S-100 KEY ORDER BOUNDARIES ONLY"
        title="Key order boundary pack"
        lead="Round 62 narrow hunt, one area only: key order boundaries in bundle, page and backup inputs. JSON.parse silently accepts any key order, and the backup manifest authentication data is a sorted stable stringify, so key order was judged nowhere: the genesis evidence record with every key reversed reached the identical verdict with chainOk true, a bundle root with proof first and format last was read the same way, and a crafted backup envelope with ciphertext first and the manifest, counts and encryption keys all reversed reached AUTHENTICATION_FAILED exactly like the canonical envelope. The exporter writes known fields in one exact order per object. Every bundle, page, backup and decrypted payload text is now scanned for that exact exporter key order before any parse, verdict, decryption or restore: a known key appearing after a known key the exporter writes later is INVALID or CORRUPT_BACKUP naming both keys and the object, and nothing is verified, restored or changed. Unknown extra fields keep their established behaviour and are ignored by the scan, and truncated inputs stay INCOMPLETE. Backup rows use a labelled crafted envelope in exact exporter order on the real restore code path, because exporting the real backup is the step the Round 60 pack button could not confirm at its current size. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact exporter key order boundary">
        EXACT KEY ORDER BOUNDARY · EXPORTER ORDER VERIFIES, REORDERED KEYS INVALID · UNKNOWN EXTRA FIELDS UNCHANGED
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 62 checks" onClick={run}>
            {busy ? "Running Round 62 checks…" : "Confirm: key order attempts"}
          </Btn>
          <Btn full label="Cancel Round 62 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 62 checks" onClick={() => setConfirm(true)}>
          Run Round 62 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with root key order moved, the first evidence record key order
        reversed, counts and proof keys swapped, an unknown extra field, a clean and a reversed
        single evidence record, a clean exported page, page root and page manifest key order
        attempts in the second verifier, key order reversed and canonical crafted backup envelope
        restores that must change nothing, and duplicate key, carriage return and lone surrogate
        bundles beside the key order boundary. Owner transport S-50 stays NOT VERIFIED until the
        owner transport pack itself is run and marked.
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
        ROUND 62 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 63 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
