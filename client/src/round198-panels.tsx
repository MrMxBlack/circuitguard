import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 198 public preparation step 3 (S-236). One area only: the
   public starting data audit. A public copy starts with this space
   data, so before any public wording step the copied data itself is
   inventoried and scanned: every schema table with exact row counts
   before and after the audit, every copied text field and the
   default visitor exports scanned for personal identifier labels,
   email, phone, wallet address, credential, secret, private key and
   seed phrase material, Bangla characters and Chinese characters,
   with exact hit counts by class and table and field class locations
   only, never a matched value. Secret label mentions in honesty text
   are counted separately from secret material. Seeded records are
   checked for an internal test or demo label wherever a visitor sees
   them. Nothing is reset, deleted, redacted or reduced in this
   step; if a private item were found, its table and field class
   would be named here and removal left for an explicit next step.
   No production claim is made and release state stays NOT READY. */

export function Round198PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const ownerQ = useQuery({
    queryKey: ["round198-owner-records"],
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
  const auditQ = useQuery({
    queryKey: ["round198-public-data-readiness"],
    queryFn: () => api.getPublicDataReadinessState({}),
    staleTime: Infinity,
  });
  const audit = auditQ.data;
  const materialHits = audit
    ? audit.copiedHits.filter((h) => !h.className.includes("mention"))
      .reduce((a, h) => a + h.hits, 0)
    : 0;
  const mentionHits = audit
    ? audit.copiedHits.filter((h) => h.className.includes("mention"))
      .reduce((a, h) => a + h.hits, 0)
    : 0;
  const exportMaterialHits = audit
    ? audit.exports.reduce((a, e) => a + e.hits
      .filter((h) => !h.className.includes("mention"))
      .reduce((b, h) => b + h.hits, 0), 0)
    : 0;
  const countsExact = audit
    ? audit.totalRowsBefore === audit.totalRowsAfter
      && audit.tables.every((t) => t.rowsBefore === t.rowsAfter)
    : false;

  const ledger: Array<[string, string, string]> = [
    ["Copied table inventory",
      "No public starting data inventory existed. A public copy would start with this space data with no exact table or row count record.",
      audit
        ? `${audit.tables.length} tables inventoried, ${audit.totalRowsBefore.toLocaleString()} rows before the audit and ${audit.totalRowsAfter.toLocaleString()} rows after, exact per table in the inventory above. The audit is read only.`
        : "Inventory running on the server; exact counts appear above when it returns."],
    ["Copied data scan",
      "No scan of the copied rows for personal identifiers, email, phone, wallet address, credential, secret, private key, seed phrase, Bangla or Chinese characters existed.",
      audit
        ? `${audit.textFieldsScanned.toLocaleString()} text fields and ${audit.textCharsScanned.toLocaleString()} characters scanned. Material or personal hits: ${materialHits}. Secret label mentions in honesty text, not material: ${mentionHits}, counted separately. Locations name table and field class only; no matched value is printed.`
        : "Scan running on the server; exact hit counts by class appear above when it returns."],
    ["Default visitor exports scan",
      "The evidence bundle, verification report and bundle page downloads had honesty text but no measured scan result.",
      audit
        ? `${audit.exports.map((e) => `${e.name} ${e.chars.toLocaleString()} characters`).join(", ")} scanned with the same classes. Material or personal hits across the three exports: ${exportMaterialHits}. The transport bundle file is bundle page 1 padded, so it carries the same content. The encrypted backup is owner only under a passphrase, not a default visitor export; its payload tables are the copied rows scanned above.`
        : "Export scan running on the server; exact counts appear above when it returns."],
    ["Seeded record labels",
      "Seeded agents, policies and resources carried Internal Test names, but no measured check covered every seeded record wherever a visitor sees it, and the seeded delegation del-seed-1 carried no explicit internal test label in its chain view.",
      audit
        ? `Seeded records labelled ${audit.seededLabelled} of ${audit.seededTotal}, each named above with its label. The delegation chain now labels del-seed-1 a seeded internal test delegation (demo record). Bundle and page honesty text labels the exported records internal test records.`
        : "Seeded label check running on the server; each seeded record appears above when it returns."],
    ["Registry completeness",
      "235 shortcomings, 227 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-236 did not exist and the register count line and filter row ended at Round 197.",
      "236 shortcomings, 228 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-236 with measured before and after proof, Round 198 present in the register count line and filter row. The visitor boundary inventory is now 29 read, 14 guided demo write, 40 destructive admin, 83 total, because this audit is one new read action."],
    ["Owner records and release state",
      "Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.",
      "Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Nothing was reset, deleted, redacted or reduced in this step, and no public wording change beyond the seeded delegation label was started. Release state stays NOT READY; no production claim is made."],
  ];

  return (
    <Card id="round198-pack">
      <SectionHead
        refCode="ROUND 198 · S-236 PUBLIC STARTING DATA AUDIT ONLY"
        title="Public data readiness panel"
        lead="Round 198 public preparation step 3, one area only: the public starting data audit. A public copy starts with this space data, so every table that would copy is inventoried with exact row counts before and after this audit, and every copied text field plus the default visitor exports (evidence bundle JSON, verification report text, evidence bundle page 1 JSON) are scanned for personal identifier labels, email, phone, wallet address, credential, secret, private key and seed phrase material, Bangla characters and Chinese characters. Hit counts are exact by class, locations name table and field class only, and no matched value is ever printed. Secret label mentions in honesty text are counted separately from secret material. Seeded records are checked for an internal test or demo label wherever a visitor sees them. Nothing is reset, deleted, redacted or reduced in this step. English only in this panel, no production claim is made, owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Public starting data audit read only">
        READ ONLY AUDIT · NO RESET, DELETE, REDACT OR REDUCE · NOT READY
      </div>
      <Btn primary full busy={auditQ.isFetching} label="Run Round 198 public data audit again"
        onClick={async () => {
          const r = await auditQ.refetch();
          if (r.data) notify(r.data.message, r.data.ok);
          await qc.invalidateQueries({ queryKey: ["round198-owner-records"] });
        }}>
        {auditQ.isFetching ? "Running public data audit…" : "Run public data audit again"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This audit reads every copied table and builds the three default visitor exports on the
        server to scan them. It writes nothing. Counts can move between runs when guided demo
        scenarios write labelled records; each run reports its own exact before and after counts.
      </p>
      {auditQ.isError && (
        <p className="text-base leading-relaxed mt-4" role="status" style={{ color: "var(--dim)" }}>
          The public data audit could not be read; nothing about the copied data is claimed from
          this panel. Release state stays NOT READY.
        </p>
      )}
      {audit && (
        <>
          <p className="mono text-sm font-extrabold mt-4" role="status" style={{ color: "var(--accent)" }}>
            {audit.tables.length} TABLES · {audit.totalRowsBefore.toLocaleString()} ROWS BEFORE ·{" "}
            {audit.totalRowsAfter.toLocaleString()} ROWS AFTER · COUNTS {countsExact ? "EXACT" : "MOVED"}
          </p>
          <p className="text-base leading-relaxed mt-2" role="status" style={{ color: "var(--dim)" }}>
            {audit.message}
          </p>
          <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
            COPIED TABLE INVENTORY · EXACT ROWS BEFORE AND AFTER
          </h3>
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            {audit.tables.map((t, i) => (
              <div key={t.table} className="px-4 py-2.5 flex flex-wrap items-center gap-2"
                style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                <span className="mono font-bold flex-1 min-w-44 break-all">{t.table}</span>
                <span className="mono text-sm" style={{ color: "var(--dim)" }}>
                  {t.rowsBefore.toLocaleString()} before · {t.rowsAfter.toLocaleString()} after
                </span>
                <Badge value={t.rowsBefore === t.rowsAfter ? "PASS" : "FAIL"} />
              </div>
            ))}
          </div>
          <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
            COPIED DATA SCAN · EXACT HITS BY CLASS · TABLE AND FIELD CLASS ONLY
          </h3>
          <p className="text-sm leading-relaxed mb-2" style={{ color: "var(--dim)" }}>
            Scanned {audit.textFieldsScanned.toLocaleString()} non-empty text fields,{" "}
            {audit.textCharsScanned.toLocaleString()} characters, across every copied row. Material
            patterns require a value after the label, so honesty text that says no private keys,
            seed phrases, passwords or other secrets counts as a label mention, never as material.
            Phone patterns cover Bangladesh mobile and formatted international numbers; wallet
            patterns cover EVM, Bitcoin and Tron address shapes.
          </p>
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            {audit.copiedHits.map((h, i) => (
              <div key={h.className} className="px-4 py-3"
                style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold flex-1 min-w-44">{h.className}</span>
                  <span className="mono font-extrabold" style={{ color: "var(--accent)" }}>
                    {h.hits.toLocaleString()} hit(s)
                  </span>
                </div>
                {h.locations.length > 0 && (
                  <p className="mono text-xs leading-relaxed mt-1 break-words" style={{ color: "var(--dim)" }}>
                    Locations, table and field class only: {h.locations.join(", ")}
                  </p>
                )}
              </div>
            ))}
          </div>
          <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
            DEFAULT VISITOR EXPORTS SCAN · SAME CLASSES
          </h3>
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            {audit.exports.map((e, i) => (
              <div key={e.name} className="px-4 py-3"
                style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                <p className="font-bold">{e.name} · {e.chars.toLocaleString()} characters</p>
                <p className="mono text-xs leading-relaxed mt-1 break-words" style={{ color: "var(--dim)" }}>
                  {e.hits.map((h) => `${h.className}: ${h.hits.toLocaleString()}`).join(" · ")}
                </p>
              </div>
            ))}
          </div>
          <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
            The transport bundle file is evidence bundle page 1 padded to the exact transport
            limit, so its content scan is the page scan above. The encrypted backup and transport
            backup are owner only under a passphrase, not default visitor exports; the backup
            payload tables are the copied rows scanned above, and its manifest honesty text labels
            them internal test records.
          </p>
          <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
            SEEDED RECORD LABELS · {audit.seededLabelled} OF {audit.seededTotal} LABELLED
          </h3>
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            {audit.seeded.map((s, i) => (
              <div key={s.record} className="px-4 py-3"
                style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mono font-bold flex-1 min-w-44 break-all">{s.record}</span>
                  <Badge value={s.labelled ? "PASS" : "FAIL"} />
                </div>
                <p className="text-sm leading-relaxed mt-1 break-words" style={{ color: "var(--dim)" }}>
                  {s.labelled ? `Label a visitor sees: ${s.label}` : "No internal test or demo label found wherever a visitor sees this record."}
                </p>
              </div>
            ))}
          </div>
          <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
            VISITOR VISIBLE NAMES WITHOUT AN INTERNAL TEST OR DEMO LABEL
          </h3>
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            {audit.unlabelledVisible.map((u, i) => (
              <div key={u.table} className="px-4 py-3"
                style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                <p className="font-bold">
                  {u.table}: {u.unlabelled.toLocaleString()} of {u.total.toLocaleString()} names
                  without an internal test, demo, prototype or seeded label
                </p>
                {u.ids.length > 0 && (
                  <p className="mono text-xs leading-relaxed mt-1 break-words" style={{ color: "var(--dim)" }}>
                    Record ids, first {u.ids.length}: {u.ids.join(", ")}
                  </p>
                )}
              </div>
            ))}
          </div>
          <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
            Accumulated guided demo and pack records are part of the public starting data exactly
            as they stand. This step names unlabelled visitor visible names and changes none of
            them; any relabel, removal or reduction is an explicit later step only.
          </p>
        </>
      )}
      <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
        ROUND 198 IMPROVEMENT LEDGER · ONE AREA, MEASURED BEFORE AND AFTER
      </h3>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {ledger.map(([area, before, after], i) => (
          <div key={area} className="px-4 py-3"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
            <p className="font-bold">{area}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>Before: {before}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>After: {after}</p>
          </div>
        ))}
      </div>
      <p className="text-sm leading-relaxed mt-4" style={{ color: "var(--faint)" }}>
        Round 198 recommendation: public preparation step 4, public wording, only when the owner
        orders it; record the owner phone transport results and close or resize S-50 from that
        evidence only, phone pack results if run on the real phone (24 steps, NOT DONE until every
        step is marked pass), and Phase 0 source reconciliation when source text arrives. Release
        state stays NOT READY.
      </p>
    </Card>
  );
}
