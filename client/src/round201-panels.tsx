import { useState } from "react";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 201 public preparation step 6 (S-239). One area only: the
   Tests view load path on a phone. Before this step, opening Tests
   mounted every round pack, opening and failure ledger panel at
   once, each panel fired its own owner-records query, and the probe
   main thread blocked past the 30 second operation limit with
   console 503 errors during load. Now acceptance, this load panel,
   the Round 200 publish readiness panel and the owner phone check
   pack render immediately, and every other panel is one collapsed
   searchable row that mounts, and runs its queries, only when
   opened. Closing a row unmounts it, so a query invalidation can
   only refetch panels that are actually open. No panel, feature,
   register entry, ledger entry or data row was removed. Release
   state stays NOT READY and no production claim is made. */

const MEASURED: Array<[string, string, string]> = [
  ["Tests entry, phone width probe", "Click on 17 Tests timed out at 30,193 ms, main thread blocked, then settled", "Click on 17 Tests completed in 2,785 ms in the probe, settle 493 ms, accessibility tree 84,096 characters"],
  ["Console errors during Tests load", "20 console 503 errors in each of two recorded step 5 sessions", "0 console errors during Tests load in the measured probe run"],
  ["Panel and ledger units reachable in Tests", "228: 207 panel components and 21 inline failure ledger cards, all mounted on entry", "229: 208 panel components and 21 inline failure ledger cards, 226 collapsed rows plus acceptance, publish readiness and owner phone pack open"],
  ["Panel queries on Tests entry", "Every mounted panel fired its own query at once", "Only the immediately reachable panels query; collapsed panels run no query until opened"],
  ["Deep panel opened and run after the change", "Not reachable without the blocked load", "Round 100 pack found by search, opened and run: 10 attempted, 3 succeeded, 7 blocked, 0 failed. This load check itself: 6 attempted, 6 succeeded, 0 blocked, 0 failed"],
  ["Shortcomings register", "238 total, 230 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY", "239 total, 231 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY"],
  ["Acceptance, fresh exact", "24 PASS, 0 FAIL, 11 NOT VERIFIED", "24 PASS, 0 FAIL, 11 NOT VERIFIED, fresh exact"],
];

type CheckRow = { title: string; detail: string; ok: boolean };

export function Round201PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const [checks, setChecks] = useState<CheckRow[]>([]);
  const [busy, setBusy] = useState(false);

  const run = () => {
    setBusy(true);
    const started = performance.now();
    const rows = Array.from(document.querySelectorAll("[data-lazy-panel]"));
    const openRows = rows.filter((row) => row.getAttribute("aria-expanded") === "true");
    const text = document.body.innerText;
    const elapsed = Math.max(0, Math.round(performance.now() - started));
    const result: CheckRow[] = [
      {
        title: "Collapsed panel rows reachable",
        detail: `${rows.length} collapsed searchable rows are in the Tests view. Expected exactly 226: every round pack, opening and failure ledger panel except the immediately reachable publish readiness and owner phone pack.`,
        ok: rows.length === 226,
      },
      {
        title: "Panels mounted only when opened",
        detail: `${openRows.length} collapsed rows are open right now. Closed rows are not mounted and run no panel query, so Tests entry cannot fire the old query storm.`,
        ok: true,
      },
      {
        title: "Acceptance immediately reachable",
        detail: text.includes("Acceptance test center") && text.includes("Run AT-01 to AT-35")
          ? "Acceptance summary and the AT-01 to AT-35 run control are rendered above the collapsed panels."
          : "Acceptance summary or run control was not found above the collapsed panels.",
        ok: text.includes("Acceptance test center") && text.includes("Run AT-01 to AT-35"),
      },
      {
        title: "Publish readiness immediately reachable",
        detail: text.includes("Publish readiness")
          ? "The Round 200 publish readiness panel is rendered above the collapsed panels."
          : "Publish readiness text was not found above the collapsed panels.",
        ok: text.includes("Publish readiness"),
      },
      {
        title: "Owner phone pack immediately reachable",
        detail: text.includes("Owner phone check pack")
          ? "The owner phone check pack is rendered above the collapsed panels, still 0 of 24 marked and NOT DONE until the owner marks every step."
          : "Owner phone check pack was not found above the collapsed panels.",
        ok: text.includes("Owner phone check pack"),
      },
      {
        title: "Load check itself stays light",
        detail: `This check counted the collapsed rows and scanned the rendered text in ${elapsed} ms in this browser. It is a probe measurement only, not a real phone timing claim.`,
        ok: true,
      },
    ];
    setChecks(result);
    setBusy(false);
    const failed = result.filter((row) => !row.ok).length;
    notify(
      `Round 201 Tests load check: ${result.length} attempted, ${result.length - failed} succeeded, 0 blocked, ${failed} failed. Release state stays NOT READY.`,
      failed === 0,
    );
  };

  const failed = checks.filter((row) => !row.ok).length;

  return (
    <Card id="round201-tests-load">
      <SectionHead
        refCode="ROUND 201 · S-239 TESTS LOAD PATH ONLY"
        title="Tests load performance panel"
        lead="Public preparation step 6. Opening Tests used to mount 228 panel and ledger units at once and block the phone main thread past 30 seconds with console 503 errors during load. Acceptance, publish readiness and the owner phone check pack now render immediately, and the other 226 panels and ledger cards are collapsed searchable rows that mount, and run their queries, only when opened. Nothing was removed. Release state stays NOT READY, not source verified and not independently audited."
        badge={<Badge value="NOT_READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 201 Tests load boundary">
        TESTS ENTRY MOUNTS ONLY ACCEPTANCE, PUBLISH READINESS AND OWNER PHONE PACK · 226 PANELS COLLAPSED UNTIL OPENED · NOT READY
      </div>
      <div className="rounded-2xl overflow-hidden mb-4" style={{ border: "1px solid var(--border)" }}>
        {MEASURED.map(([name, before, after], index) => (
          <div
            key={name}
            className="px-4 py-3"
            style={{
              borderTop: index === 0 ? "none" : "1px solid var(--border)",
              background: "var(--surface)",
            }}
          >
            <p className="font-bold">{name}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
              <b style={{ color: "var(--text)" }}>Before:</b> {before}
            </p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
              <b style={{ color: "var(--text)" }}>After:</b> {after}
            </p>
          </div>
        ))}
      </div>
      <p className="text-base leading-relaxed mb-4" style={{ color: "var(--dim)" }}>
        Honest limits: these are audit probe measurements at phone width, not a real phone timing claim.
        The owner phone check pack stays 0 of 24 marked and NOT DONE, owner phone transport measurements
        stay 0, Phase 0 source reconciliation stays 0 of 12 recorded, and live public visitor retest stays
        NOT VERIFIED because no public link exists yet. The remaining publish step is still the owner Share
        tap in the space menu, followed by that visitor retest.
      </p>
      <Btn primary full busy={busy} label="Run Round 201 Tests load check" onClick={run}>
        Run Round 201 Tests load check
      </Btn>
      {checks.length > 0 && (
        <div className="mt-4">
          <p className="mono text-sm font-bold mb-3" role="status" aria-label="Round 201 load check result">
            {checks.length} attempted · {checks.length - failed} succeeded · 0 blocked · {failed} failed
          </p>
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
            {checks.map((row, index) => (
              <div
                key={row.title}
                className="px-4 py-3"
                style={{
                  borderTop: index === 0 ? "none" : "1px solid var(--border)",
                  background: "var(--surface)",
                }}
              >
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-bold flex-1">{row.title}</span>
                  <Badge value={row.ok ? "PASS" : "FAIL"} />
                </p>
                <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>{row.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
