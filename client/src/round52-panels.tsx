import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 52 narrow hunt (S-90), one area only: wildcard and pattern
   character exactness in label matching, percent, underscore and
   escape characters in search and archive labels. Search text was
   already literal: measured live in the sandbox, resource search
   for "Wild52 A%B", "Wild52 A_B" and "Wild52 A\B" each returned
   exactly its own record, and the escape sequences "Wild52 \%"
   and a double backslash returned total 0. But the archive and
   restore label matched as a bare substring, so a partial label
   widened the bulk operation exactly like a wildcard: measured
   live in the sandbox before the fix, archiveScenarioRecords with
   label "Wild5" archived all 6 records named "Internal Test
   Scenario Wild52 ..." (res-012b59c7b, res-2f6b66483,
   res-334d04f29, res-d7a0413d5, res-bdb67af67, res-9fe86f681),
   label "%B on" archived res-012b59c7b named "Internal Test
   Scenario Wild52 A%B one", and label "_B thr" archived
   res-334d04f29 named "Internal Test Scenario Wild52 A_B three",
   although none of those labels is a label any record carries.
   The label now matches only as whole space-separated token(s)
   after the scenario prefix, with percent, underscore, backslash,
   star, question mark and bracket characters escaped to name only
   themselves, so partial-token, pattern-shaped and
   escape-sequence labels archive and restore nothing, while exact
   token labels archive and restore exactly their own records.
   Free-text search stays literal substring and case-insensitive
   by the disclosed Round 26 design; it changes nothing and names
   no record for a state change. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Partial archive label archived records it did not name", "Before: archiveScenarioRecords with label \"Wild5\" archived all 6 records named \"Internal Test Scenario Wild52 ...\" (res-012b59c7b, res-2f6b66483, res-334d04f29, res-d7a0413d5, res-bdb67af67, res-9fe86f681), measured live in the sandbox. The label was escaped for pattern characters but matched as a bare substring, so a partial label widened the bulk operation exactly like a wildcard.", "After: the archive and restore label matches only as whole space-separated token(s) after the scenario prefix. A partial-token label archives and restores zero records, and the exact token label still archives and restores exactly its own set. The bulk operation audit record is still written for the attempt; no scenario record changes."],
  ["Percent and underscore partial labels archived their records", "Before: label \"%B on\" archived res-012b59c7b named \"Internal Test Scenario Wild52 A%B one\" and label \"_B thr\" archived res-334d04f29 named \"Internal Test Scenario Wild52 A_B three\", measured live in the sandbox. Percent and underscore named only themselves, but the partial token around them still widened matching past the label the caller named.", "After: percent, underscore and backslash partial-token labels archive and restore zero records, while the exact whole-token labels carrying those characters archive and restore exactly their own record and never the plain neighbour."],
  ["Pattern and escape sequence labels name only themselves", "Before: star, question mark and bracket labels were already escaped, and search escape sequences were already literal, but nothing in the product proved percent, underscore, backslash, bracket class and escape sequence labels together against exact neighbours.", "After: question mark, star, bracket class and backslash-percent labels archive zero records, search for the exact percent, underscore and backslash tokens returns exactly one record each, and search escape sequences return total 0. Pattern characters name only themselves in search and in archive labels."],
  ["Registry completeness", "Before: 89 shortcomings, 81 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-90 did not exist, and the register count line and filter row ended at Round 51.", "After: 90 shortcomings, 82 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-90 with measured before and after proof, and Round 52 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that an archive label must be whole tokens; a partial label archived records reading as a different label. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass thirty-three: the exact token label rule sits in a lit strip above the run button and blocked partial and pattern rows carry the red lit edge. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round52PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round52-owner-records"],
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
    const token = `Wild52${stamp}`;
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const create = async (suffix: string, title: string) => {
        const created = await api.createResource({
          name: `Internal Test Scenario ${token} ${suffix}`,
          tenantId: "tenant-alpha", kind: "ledger", value: 10,
        });
        push(title, created.message, created.ok && !!created.id ? "SUCCEEDED" : "FAIL");
        return created;
      };
      const percent = await create("A%B percent", "Percent token resource created");
      const neighbour = await create("AXB neighbour", "Plain neighbour resource created");
      const underscore = await create("A_B underscore", "Underscore token resource created");
      const backslash = await create("A\\B backslash", "Backslash token resource created");
      const bracket = await create("[a] bracket", "Bracket token resource created");
      const plain = await create("a plain", "Plain a resource created");
      const allIds = [percent.id, neighbour.id, underscore.id, backslash.id, bracket.id, plain.id];

      const searchExact = async (query: string, id: string, title: string) => {
        const found = await api.searchResources({
          query, tenantId: "", status: "", page: 1, pageSize: 8,
        });
        push(title,
          `Search "${query}" returned total ${found.total} with ids ${found.items.map((r) => r.id).join(", ") || "none"}. The pattern character names only itself, never the plain neighbour ${neighbour.id}.`,
          found.total === 1 && found.items[0]?.id === id ? "SUCCEEDED" : "FAIL");
      };
      await searchExact(`${token} A%B`, percent.id, "Search percent token exact");
      await searchExact(`${token} A_B`, underscore.id, "Search underscore token exact");
      await searchExact(`${token} A\\B`, backslash.id, "Search backslash token exact");

      const searchNone = async (query: string, title: string) => {
        const found = await api.searchResources({
          query, tenantId: "", status: "", page: 1, pageSize: 8,
        });
        push(title,
          `Search "${query}" returned total ${found.total}. An escape sequence is literal text, never an instruction to widen or narrow the match.`,
          found.total === 0 ? "BLOCKED" : "FAIL");
      };
      await searchNone(`${token} \\%`, "Search escape percent attempt");
      await searchNone(`${token} \\\\`, "Search double backslash attempt");

      const archiveNone = async (label: string, title: string) => {
        const attempt = await api.archiveScenarioRecords({ label, confirm: true });
        push(title,
          `${attempt.message} Archived ids: ${attempt.ids.join(", ") || "none"}. A partial, pattern-shaped or escape-sequence label names no whole token any record carries, so no scenario record changes.`,
          attempt.resources === 0 && !attempt.ids.some((id) => allIds.includes(id)) ? "BLOCKED" : "FAIL");
      };
      await archiveNone(token.slice(0, -1), "Partial token archive attempt");
      await archiveNone("%B percent", "Partial percent label archive attempt");
      await archiveNone("_B underscore", "Partial underscore label archive attempt");
      await archiveNone("\\B backslash", "Partial backslash label archive attempt");
      await archiveNone(`${token} A?B`, "Question-mark pattern archive attempt");
      await archiveNone(`${token} A*B`, "Star pattern archive attempt");
      await archiveNone(`${token} [^a]`, "Bracket class archive attempt");
      await archiveNone(`${token} \\%`, "Escape sequence label archive attempt");

      const archiveExact = async (label: string, id: string, title: string) => {
        const archived = await api.archiveScenarioRecords({ label, confirm: true });
        push(title,
          `${archived.message} Archived ids: ${archived.ids.join(", ") || "none"}.`,
          archived.resources === 1 && archived.ids.includes(id)
            && !archived.ids.includes(neighbour.id) && !archived.ids.includes(plain.id)
            ? "SUCCEEDED" : "FAIL");
        return archived;
      };
      const restoreExact = async (label: string, id: string, title: string) => {
        const restored = await api.restoreScenarioRecords({ label });
        push(title,
          `${restored.message} Restored ids: ${restored.ids.join(", ") || "none"}.`,
          restored.resources === 1 && restored.ids.includes(id) ? "SUCCEEDED" : "FAIL");
        return restored;
      };

      await archiveExact(`${token} A%B`, percent.id, "Exact percent label archived its own record only");
      const partialRestore = await api.restoreScenarioRecords({ label: "%B percent" });
      push("Partial percent label restore attempt",
        `${partialRestore.message} Restored ids: ${partialRestore.ids.join(", ") || "none"}. The percent record ${percent.id} stays archived until its exact whole-token label names it.`,
        partialRestore.resources === 0 && !partialRestore.ids.includes(percent.id) ? "BLOCKED" : "FAIL");
      await restoreExact(`${token} A%B`, percent.id, "Exact percent label restored its own record");
      await archiveExact(`${token} A_B`, underscore.id, "Exact underscore label archived its own record only");
      await restoreExact(`${token} A_B`, underscore.id, "Exact underscore label restored its own record");
      await archiveExact(`${token} A\\B`, backslash.id, "Exact backslash label archived its own record only");
      await restoreExact(`${token} A\\B`, backslash.id, "Exact backslash label restored its own record");
      await archiveExact(`${token} [a]`, bracket.id, "Exact bracket label archived its own record only");
      await restoreExact(`${token} [a]`, bracket.id, "Exact bracket label restored its own record");

      const archivedToken = await api.archiveScenarioRecords({ label: token, confirm: true });
      push("Exact token label archived its whole set",
        `${archivedToken.message} Archived ids: ${archivedToken.ids.join(", ") || "none"}.`,
        archivedToken.resources === 6 && allIds.every((id) => archivedToken.ids.includes(id))
          ? "SUCCEEDED" : "FAIL");
      const restoredToken = await api.restoreScenarioRecords({ label: token });
      push("Exact token label restored its whole set",
        `${restoredToken.message} Restored ids: ${restoredToken.ids.join(", ") || "none"}.`,
        restoredToken.resources === 6 && allIds.every((id) => restoredToken.ids.includes(id))
          ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 52 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Archive and restore labels match only as whole space-separated tokens with percent, underscore, backslash, star, question mark and bracket characters naming only themselves: partial-token, pattern-shaped and escape-sequence labels change no scenario record, exact pattern-character labels archive and restore exactly their own records, and search percent, underscore and backslash tokens return exactly one record each while search escape sequences return total 0. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 52 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round52-pack">
      <SectionHead
        refCode="ROUND 52 · S-90 WILDCARD AND PATTERN CHARACTERS ONLY"
        title="Wildcard and pattern character pack"
        lead="Round 52 narrow hunt, one area only: wildcard and pattern character exactness in label matching, percent, underscore and escape characters in search and archive labels. Search text was already literal: resource search for 'Wild52 A%B', 'Wild52 A_B' and a backslash token each returned exactly its own record, and escape sequences returned total 0. But the archive and restore label matched as a bare substring, so a partial label widened the bulk operation exactly like a wildcard. Measured live in the sandbox before this fix: archiveScenarioRecords with label 'Wild5' archived all 6 records named 'Internal Test Scenario Wild52 ...' (res-012b59c7b, res-2f6b66483, res-334d04f29, res-d7a0413d5, res-bdb67af67, res-9fe86f681), label '%B on' archived res-012b59c7b named 'Internal Test Scenario Wild52 A%B one', and label '_B thr' archived res-334d04f29 named 'Internal Test Scenario Wild52 A_B three'. The label now matches only as whole space-separated token(s) with pattern characters naming only themselves: partial-token, pattern-shaped and escape-sequence labels archive and restore nothing, while exact percent, underscore, backslash and bracket labels archive and restore exactly their own records. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact token label rule">
        WHOLE TOKEN LABEL ONLY · PERCENT, UNDERSCORE AND ESCAPE CHARACTERS NAME ONLY THEMSELVES
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 52 checks" onClick={run}>
            {busy ? "Running Round 52 checks…" : "Confirm: partial and pattern label attempts"}
          </Btn>
          <Btn full label="Cancel Round 52 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 52 checks" onClick={() => setConfirm(true)}>
          Run Round 52 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack creates percent, underscore, backslash, bracket and plain
        neighbour scenario resources, searches exact pattern tokens and escape sequences, attempts
        partial-token, pattern-shaped and escape-sequence archive labels that must change no
        scenario record, and archives and restores the exact labels and the whole token set.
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
        ROUND 52 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 53 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
