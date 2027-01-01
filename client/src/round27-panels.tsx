import { Badge, Card, SectionHead } from "./ui";

/* Round 27 ledger. Narrow rerun only: the first builder attempt
   failed, then the Round 26 pack reran exact and complete in the
   sandbox. No new hunt, no new shortcoming and no owner evidence is
   claimed, and release state stays NOT READY. */

const LEDGER: Array<[string, string]> = [
  ["Round 27 builder attempt failed", "The first Round 27 builder ended without an outcome. The live build stayed at Round 26, acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED, and shortcomings stayed at 65 total, 57 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. The Round 26 pack rerun was still NOT VERIFIED at that point: its first run measured 12 attempted, 4 succeeded, 7 blocked, 1 failed, and no completed rerun after the shortening fix had been measured. No hunt result, fix or measurement from the failed attempt is claimed, and nothing from it shipped. Release state stays NOT READY."],
  ["Round 26 pack rerun completed", "Round 27 narrow rerun only, measured in the sandbox, not owner phone evidence. Owner records read first and plainly: transport 0 measurements recorded, 0 of 4 steps passed, S-50 stays open and NOT VERIFIED; owner phone pack 0 of 24 marked, NOT DONE; Phase 0 reconciliation 0 of 12 recorded, every slot NOT VERIFIED; design verdicts 1 recorded, latest improved on the Round 19 build, design passes, not approved as final, everything needs more improvement. The Round 26 pack reran exact and complete: 12 attempted, 4 succeeded, 8 blocked, 0 failed. The 8 blocked attempts were wrong-case decision deny, typo decision DENYY, wrong-case execution status completed, invented tenant tenant-gamma, wrong-case agent status Active, typo audit event acceptance-runn, wrong-case incident status open and an inverted date range, each rejected with the invalid value named and no search run. The audit event rejection now names the invalid value, the exact count of 71 event names and examples instead of all 71 names, so the shortening fix from the first run (12 attempted, 4 succeeded, 7 blocked, 1 failed) is proven and no failed case remained to fix. The 4 succeeded checks were the owner records read and the exact filters decision GENESIS total 1, tenant tenant-alpha total 2 agents and event acceptance_run total 44. Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED. Shortcomings unchanged: 65 total, 57 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. No new shortcoming and no owner phone step is added by this rerun; the pack stays 24 steps, NOT DONE. Round 28 recommendation: record the owner phone transport results and close or resize S-50 from that evidence only, record the owner design verdict on the current look and phone pack results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0 source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in one more area. Release state stays NOT READY."],
];

export function Round27OpeningPanel() {
  return (
    <Card id="round27-opening">
      <SectionHead
        refCode="ROUND 27 · RERUN LEDGER"
        title="Round 27 rerun ledger"
        lead="Narrow rerun only: the failed first builder attempt, then the Round 26 pack rerun exact and complete. No new hunt, no new shortcoming and no owner evidence is claimed."
        badge={<Badge value="NOT READY" />}
      />
      <div className="cg-exact-names mono text-xs font-bold mb-3" role="status" aria-label="Round 26 pack rerun exact counts">
        ROUND 26 PACK RERUN · 12 ATTEMPTED · 4 SUCCEEDED · 8 BLOCKED · 0 FAILED · ACCEPTANCE 24 PASS · 0 FAIL · 11 NOT VERIFIED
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
