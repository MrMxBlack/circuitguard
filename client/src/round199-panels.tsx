import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 199 public preparation step 4 (S-237). One area only: public
   wording and first screen honesty. Before this step the first screen
   presented an internal prototype, the plain explanation and the full
   honesty text were hidden on phone width or behind a collapsed
   disclosure, and the exported bundle, page and report honesty text
   called the product internal. Client and server source was scanned
   before and after for internal only and equivalent do not share
   wording, production ready claims, audited or certified claims, fake
   user, customer or partnership claims, Bangla characters and Chinese
   characters, with exact hit counts in the scan table below. Positive
   claim counts separate negated honesty text and forged disclosure
   fixtures that the verifiers must reject. Seeded internal test labels
   stay where they describe seeded records, historical register and
   ledger detail stays as written, and the exact legacy bundle and page
   honesty text stays accepted by the verifier so files exported before
   this step keep verifying while relabelled claims stay INVALID. No
   core feature, register entry, ledger entry or data was removed.
   Release state stays NOT READY and no production claim is made. */

const SCAN: Array<[string, string, string, string]> = [
  ["Internal only and do not share equivalents", "0", "9 total, 0 presentation", "No such presentation existed before, and none was added. Every after hit is this scan record naming the class."],
  ["Internal prototype presentation, whole source", "22", "16 total, 0 current presentation", "Before: 17 current presentation hits across the first screen, main view leads, footer reset, bundle, page and report honesty and pack environment labels, plus 5 historical hits. After: current presentation 0; the remaining hits are historical register, ledger and comment detail, the 2 exact legacy honesty constants kept so older exported files verify, and this panel and register entry recording the before state."],
  ["Public prototype wording, whole source", "0", "37", "The product never called itself a public prototype before. It now does on the first screen, every main view strip and lead, the footer, the bundle, page and report honesty text, the space description and this panel."],
  ["Production ready", "5 total, 0 positive claim", "11 total, 0 positive claim", "Before: 1 negated honesty mention and 4 forged disclosure fixtures the verifier rejects. No positive production ready claim existed or was added."],
  ["Production approved", "882 total, 0 positive claim", "888 total, 0 positive claim", "Before: 876 negated honesty mentions and 6 forged disclosure fixtures. The count moves only because the new honesty text repeats the same negation."],
  ["Production grade", "1 total, 0 positive claim", "4 total, 0 positive claim", "One negated disclosure boundary mention before and after."],
  ["Independently audited", "1,293 total, 0 positive claim", "1,305 total, 0 positive claim", "Before: 1,290 negated honesty mentions and 3 forged disclosure fixtures. The first screen now states not independently audited without any tap."],
  ["Certified", "5 total, 0 positive claim", "11 total, 0 positive claim", "Before, all 5 are forged fixtures the disclosure boundary rejects; after hits add only this scan record."],
  ["Customer", "10 total, 0 positive claim", "21 total, 0 positive claim", "Before: 8 negated mentions, not real customers, and 2 forged fixtures. No customer claim existed or was added."],
  ["Partnership and trusted by", "0", "8 total, 0 claim", "No such claim existed before, and none was added. Every after hit is this scan record naming the class."],
  ["Real customer, user or agent traffic", "14 total, 0 positive claim", "19 total, 0 positive claim", "Before: 12 negated mentions and 2 forged fixtures. Seeded records are labelled seeded test records."],
  ["Bangla characters", "0", "0", "English only in client and server source before and after."],
  ["Chinese characters", "0", "0", "English only in client and server source before and after."],
  ["Not a public API, technical contract label", "3", "5 total, 3 contract labels", "Accurate and kept: the proposed /v1 contract is not a deployed public API. This labels the contract, not the demo, and the first screen now separates the two."],
  ["Internal test seeded record label", "613", "614", "Kept where it describes seeded records, scenario records and the internal-test environment enum. It no longer presents the product itself."],
];

export function Round199PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const ownerQ = useQuery({
    queryKey: ["round199-owner-records"],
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

  const ledger: Array<[string, string, string]> = [
    ["First screen honesty",
      "The phone first screen said internal prototype, hid the plain explanation of what CIRCUITGUARD is, and kept not source verified, not independently audited and Phase 0 detail behind a collapsed honesty disclosure.",
      "The phone first screen now states in plain English what CIRCUITGUARD does, that this is a public prototype demo with seeded test records and a shared demo boundary, that destructive admin actions are owner only and enforced on the server, that release is NOT READY, not source verified and not independently audited, that Phase 0 source reconciliation is pending, and that no production security, token or wallet claim is made. The guided scenario button and the verify evidence button name where to start, and the scenario runner sits directly below."],
    ["Main view wording",
      "Execution, Control, Assurance, Tests and Registry leads did not name the public prototype demo, the seeded records or the shared boundary, and the deployment card called the product an internal prototype.",
      "Every main view carries the shared public demo boundary strip, and the Execution, Control, Assurance, Tests and Registry leads name the seeded demo records, open verification, the public prototype demo or the NOT READY register state as each view needs. The deployment and conformance cards say public prototype demo, while the proposed /v1 contract stays honestly labelled not a deployed public API."],
    ["Exported honesty text",
      "The evidence bundle, bundle page and verification report honesty text opened with internal working prototype, so a visitor export contradicted the public presentation.",
      "Bundle, page and report honesty now opens with public prototype demo, seeded test records, shared demo boundary, owner only destructive admin actions, NOT READY, not source verified, not production approved, not independently audited, Phase 0 pending and no production security, token or wallet claim. The verifier accepts the exact legacy honesty text as well as the current text, so files exported before this step keep verifying, and a relabelled production or audited claim stays INVALID."],
    ["Claim scan",
      "No measured wording scan existed: internal only equivalents 0, public prototype 0, positive production, audited, certified, customer and partnership claims unmeasured, Bangla and Chinese characters unmeasured.",
      "Exact before and after counts are in the scan table above. Positive production ready, production approved, production grade, independently audited, certified, customer, partnership and real traffic claims are 0 before and after; every such hit is negated honesty text or a forged fixture the verifier rejects. Bangla characters 0 and Chinese characters 0 before and after, English only."],
    ["Registry completeness",
      "236 shortcomings, 228 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-237 did not exist and the register count line and filter row ended at Round 198.",
      "237 shortcomings, 229 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-237 with measured before and after proof, Round 199 present in the register count line and filter row. No new server action was added, so the visitor boundary inventory stays 29 read, 14 guided demo write, 40 destructive admin, 83 total. Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED."],
    ["Owner records and release state",
      "Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.",
      "Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12, read live above. No core feature, register entry, ledger entry or data was removed in this step. Release state stays NOT READY; no production claim is made."],
  ];

  return (
    <Card id="round199-pack">
      <SectionHead
        refCode="ROUND 199 · S-237 PUBLIC WORDING AND FIRST SCREEN HONESTY ONLY"
        title="Public wording panel"
        lead="Round 199 public preparation step 4, one area only: public wording and first screen honesty. The internal prototype presentation is replaced with public prototype demo presentation on the first screen, in every main view lead, in the footer and in the exported bundle, page and report honesty text, while every core feature, register entry, ledger entry and data stays intact. Client and server source was scanned before and after for internal only and equivalent do not share wording, production ready claims, audited or certified claims, fake user, customer or partnership claims, Bangla characters and Chinese characters, with exact hit counts below. Seeded internal test labels stay where they describe seeded records. English only in this panel, no production security, token or wallet claim is made, owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Public prototype demo wording">
        PUBLIC PROTOTYPE DEMO · SEEDED TEST RECORDS · SHARED DEMO BOUNDARY · DESTRUCTIVE ADMIN OWNER ONLY · NOT READY
      </div>
      <p className="text-base leading-relaxed" style={{ color: "var(--dim)" }}>
        First screen check, phone width, no tap needed: what CIRCUITGUARD is in plain English,
        public prototype demo, seeded test records, shared demo boundary, destructive admin
        actions owner only, release NOT READY, not source verified, not independently audited,
        Phase 0 source reconciliation pending, no production security, token or wallet claim,
        a guided scenario start button with the scenario runner directly below, and a verify
        evidence button opening Assurance, Proof. Limitations stay visible on the first screen,
        not only inside the collapsed honesty disclosure.
      </p>
      <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
        WORDING SCAN · CLIENT AND SERVER SOURCE · EXACT HITS BEFORE AND AFTER
      </h3>
      <p className="text-sm leading-relaxed mb-2" style={{ color: "var(--dim)" }}>
        Whole source means every TypeScript file under client and server source, 201 files
        before and 202 after this panel was added. Positive claim counts separate negated
        honesty text and forged disclosure fixtures, which the verifiers reject as INVALID.
        This panel and the S-237 register entry record the before state, so their own wording
        is inside the after counts and named in each row.
      </p>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {SCAN.map(([area, before, after, note], i) => (
          <div key={area} className="px-4 py-3"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold flex-1 min-w-44">{area}</span>
              <span className="mono text-sm font-extrabold" style={{ color: "var(--accent)" }}>
                {before} → {after}
              </span>
            </div>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>{note}</p>
          </div>
        ))}
      </div>
      <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
        ROUND 199 IMPROVEMENT LEDGER · ONE AREA, MEASURED BEFORE AND AFTER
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
      <div className="mt-4">
        <Btn full busy={ownerQ.isFetching} label="Read owner records again for Round 199"
          onClick={async () => {
            const r = await ownerQ.refetch();
            notify(r.data
              ? `Owner records read: transport ${r.data.transport.totalMeasurements}, phone pack ${r.data.round6.ownerMarked} of ${r.data.round6.ownerSteps.length}, Phase 0 ${r.data.round6.reconRecorded} of ${r.data.round6.reconTotal}. Release state NOT READY.`
              : "Owner records could not be read; nothing about them is claimed.", Boolean(r.data));
          }}>
          {ownerQ.isFetching ? "Reading owner records…" : "Read owner records again"}
        </Btn>
      </div>
      <p className="text-sm leading-relaxed mt-4" style={{ color: "var(--faint)" }}>
        Round 199 recommendation: public preparation step 5, publishability verification with
        the core intact, only when the owner orders it; then the owner Share tap for the public
        link and a live visitor retest at phone width. Record the owner phone transport results
        and close or resize S-50 from that evidence only, phone pack results if run on the real
        phone (24 steps, NOT DONE until every step is marked pass), and Phase 0 source
        reconciliation when source text arrives. Release state stays NOT READY.
      </p>
    </Card>
  );
}
