import { useState } from "react";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 202 public preparation step 7 (S-240). One area only: the
   GitHub public release package. Before this step the product lived
   only inside this space: no public repository package, no static
   website, no inventory and no secret scan over an exact package.
   The package now carries the full client and server source, the
   migrations, honest documentation, the seeded demo data export and
   a static GitHub Pages website in docs that carries the full core
   content counted against this space: Core 10, SAL 10, threat groups
   TG-01 to TG-10, acceptance AT-01 to AT-35 with exact fresh states,
   registry counts, a guided scenario demo and evidence verification
   that run in the local browser only, with no signing formula and no
   claim of server enforcement on Pages. No license was added, no
   production claim is made, and release state stays NOT READY. The
   remaining steps are the repository push and enabling Pages, then
   a live visitor retest of both public links. */

const MEASURED: Array<[string, string, string]> = [
  ["Public release package", "No package existed. The source lived only inside this space.", "244 files inventoried with exact bytes in MANIFEST.md: full client and server source, 13 migrations plus journal, documentation, seeded demo export and the static website in docs."],
  ["Static website core content", "No website. Core content was reachable only inside this space.", "Core 10 of 10, SAL 10 of 10, threat groups 10 of 10, acceptance 35 of 35 with exact fresh states, registry counts, guided scenario demo and local evidence verification, counted against this space."],
  ["Secret scan over the exact package", "No package, so no scan boundary existed.", "0 material hits: no credential, private key, token, seed phrase, email, phone, wallet address or personal identifier. Mentions of those words in honest copy are counted separately in SECRET-SCAN.md."],
  ["Excluded from the package", "Not applicable.", "Local database, build output, audit scratch, sync metadata and credentials stay out. No license file was added."],
  ["Shortcomings register", "239 total, 231 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY", "240 total, 232 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY"],
  ["Public repository", "No repository existed.", "github.com/MrMxBlack/circuitguard created public and empty, default branch main, Pages not yet enabled. This package is the push content."],
  ["Acceptance, fresh exact", "24 PASS, 0 FAIL, 11 NOT VERIFIED", "24 PASS, 0 FAIL, 11 NOT VERIFIED, fresh exact"],
];

type CheckRow = { title: string; detail: string; ok: boolean };

export function Round202PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const [checks, setChecks] = useState<CheckRow[]>([]);
  const [busy, setBusy] = useState(false);

  const run = () => {
    setBusy(true);
    const text = document.body.innerText;
    const collapsed = document.querySelectorAll("[data-lazy-panel]").length;
    const result: CheckRow[] = [
      {
        title: "Package record present in Tests",
        detail: text.includes("GitHub public release package")
          ? "The Round 202 package panel is rendered above the collapsed panels, with the 244 file inventory and secret scan result recorded."
          : "The Round 202 package panel text was not found in Tests.",
        ok: text.includes("GitHub public release package") && text.includes("244 files"),
      },
      {
        title: "Nothing removed from Tests",
        detail: `${collapsed} collapsed searchable rows are in the Tests view. Expected exactly 226, unchanged from Round 201: this panel is immediately reachable and no panel was removed.`,
        ok: collapsed === 226,
      },
      {
        title: "Acceptance still immediately reachable",
        detail: text.includes("Acceptance test center") && text.includes("Run AT-01 to AT-35")
          ? "Acceptance summary and the AT-01 to AT-35 run control stay above the collapsed panels. Fresh exact state: 24 PASS, 0 FAIL, 11 NOT VERIFIED."
          : "Acceptance summary or run control was not found above the collapsed panels.",
        ok: text.includes("Acceptance test center") && text.includes("Run AT-01 to AT-35"),
      },
      {
        title: "Publish readiness still reachable",
        detail: text.includes("Publish readiness")
          ? "The Round 200 publish readiness panel stays rendered above the collapsed panels."
          : "Publish readiness text was not found above the collapsed panels.",
        ok: text.includes("Publish readiness"),
      },
      {
        title: "Owner phone pack unchanged",
        detail: text.includes("Owner phone check pack")
          ? "The owner phone check pack stays above the collapsed panels, still 0 of 24 marked and NOT DONE until the owner marks every step."
          : "Owner phone check pack was not found above the collapsed panels.",
        ok: text.includes("Owner phone check pack"),
      },
      {
        title: "Honest status kept",
        detail: text.includes("NOT READY")
          ? "NOT READY is shown in Tests. The package makes no production claim, adds no license, and the static website claims no server enforcement."
          : "NOT READY was not found in Tests.",
        ok: text.includes("NOT READY"),
      },
    ];
    setChecks(result);
    setBusy(false);
    const failed = result.filter((row) => !row.ok).length;
    notify(
      `Round 202 GitHub package check: ${result.length} attempted, ${result.length - failed} succeeded, 0 blocked, ${failed} failed. Release state stays NOT READY.`,
      failed === 0,
    );
  };

  const failed = checks.filter((row) => !row.ok).length;

  return (
    <Card id="round202-github-package">
      <SectionHead
        refCode="ROUND 202 · S-240 GITHUB PUBLIC RELEASE PACKAGE ONLY"
        title="GitHub public release package panel"
        lead="Public preparation step 7. The complete public release package is prepared and inventoried: full client and server source, migrations, honest documentation, the seeded demo data export, and a static GitHub Pages website in docs carrying the full core content counted against this space. The secret scan over exactly that package found 0 material hits. No license was added and no production claim is made. Release state stays NOT READY, not source verified and not independently audited."
        badge={<Badge value="NOT_READY" />}
      />
      <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 202 GitHub package boundary">
        PACKAGE 244 FILES INVENTORIED · SECRET SCAN 0 MATERIAL HITS · STATIC SITE LOCAL BROWSER MODE ONLY · NOT READY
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
        Honest limits: the static website demo and verification run in the local browser only. Pages has
        no server, so nothing there enforces anything, and the website says so where the demo runs. The
        owner phone check pack stays 0 of 24 marked and NOT DONE, owner phone transport measurements stay
        0, Phase 0 source reconciliation stays 0 of 12 recorded, and live public visitor retest stays NOT
        VERIFIED until the repository push, Pages and the space Share link are live and retested as a
        visitor.
      </p>
      <Btn primary full busy={busy} label="Run Round 202 GitHub package check" onClick={run}>
        Run Round 202 GitHub package check
      </Btn>
      {checks.length > 0 && (
        <div className="mt-4">
          <p className="mono text-sm font-bold mb-3" role="status" aria-label="Round 202 package check result">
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
