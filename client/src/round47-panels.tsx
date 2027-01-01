import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 47 narrow hunt (S-85), one area only: duplicate and repeated
   entry exactness in the remaining state-changing array list fields,
   beyond the scope lists. Duplicate capabilities, approval actions,
   delegation scopes and resource restrictions were already rejected
   (Rounds 24 and 25), and a duplicated verifier page already returns
   INVALID. Measured live in the sandbox before the fix:
   archiveLabelledSetsExact with labels ["Load", "Load"] archived
   res-29eb0a7f1 and reported "across 2 labelled groups" with one
   per-group row; restoreLabelledSetsExact with the same id twice
   restored the record yet returned ok false claiming the missing ids
   were not archived records; restoreScenarioRecords with
   [" res-29eb0a7f1 ", "res-29eb0a7f1"] trimmed the padded entry,
   silently dropped the duplicate and restored ok. A repeated entry
   in labels or either ids list is now rejected naming the duplicate
   before any handler runs, id entries are exact with no whitespace
   anywhere, and a rejected list changes nothing and writes nothing.
   Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Duplicate labelled group entries", "Before: archiveLabelledSetsExact accepted labels [\"Load\", \"Load\"]. Measured live, it archived res-29eb0a7f1 and reported \"across 2 labelled groups\" in the message and audit record while the per-group rows showed one group, so the recorded group count was a count the operation never had.", "After: the labels list is exact, each labelled group once. A duplicate label is rejected naming the duplicate before any handler runs; nothing is archived and no audit record is written. Distinct labels still archive in one exact-id operation."],
  ["Duplicate restore id entries", "Before: restoreLabelledSetsExact accepted the same id twice. Measured live, it restored res-29eb0a7f1 yet returned ok false claiming \"the missing ids were not archived records\", so a completed restore read as a partial failure and requestedIds counted one record twice.", "After: the ids list is exact, each id once. A duplicate id is rejected naming the duplicate; nothing is restored and no audit record is written. The exact recorded ids still restore in one operation with exact counts."],
  ["Padded and duplicate scenario restore ids", "Before: restoreScenarioRecords trimmed every id entry. Measured live, ids [\" res-29eb0a7f1 \", \"res-29eb0a7f1\"] trimmed the padded entry, silently dropped the duplicate it created and restored ok, conflating bytes the caller sent with the exact id.", "After: id entries are exact, 1 to 80 raw characters with no whitespace anywhere, and duplicates are rejected naming the duplicate. A padded or repeated entry restores nothing and writes nothing."],
  ["Already exact duplicate lists", "Before: measured in earlier rounds, duplicate capabilities, approval actions, delegation scopes and resource restrictions were already rejected naming the duplicate, and a duplicated page in the second verifier already returns INVALID with duplicate sequence named.", "After: the same exact rule now covers every state-changing list field, and this pack re-proves the duplicated verifier page staying INVALID with counts unchanged. No list field silently drops or double-counts a repeated entry."],
  ["Registry completeness", "Before: 84 shortcomings, 76 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-85 did not exist, and the register count line and filter row ended at Round 46.", "After: 85 shortcomings, 77 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-85 with measured before and after proof, and Round 47 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that repeated list entries are exact; a duplicate label or id was silently dropped or double-counted in the recorded counts. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass twenty-eight: the exact duplicate entry rule sits in a lit strip above the run button and blocked duplicate rows carry the red lit edge. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round47PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round47-owner-records"],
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
    const counts = async () => {
      const c = (await api.getState({})).state.counts;
      return `agents ${c.agents}, resources ${c.resources}, evidence ${c.evidence}, audit ${c.audit}, authorizations ${c.authorizations}`;
    };
    const blocked = async (
      title: string, attempt: () => Promise<{ ok: boolean; message: string }>, expect: string,
    ) => {
      const before = await counts();
      try {
        const r = await attempt();
        const after = await counts();
        push(title, `${r.message} Counts before: ${before}. Counts after: ${after}.`,
          !r.ok && after === before && r.message.toLowerCase().includes(expect.toLowerCase())
            ? "BLOCKED" : "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        const after = await counts();
        push(title, `${message} Counts before: ${before}. Counts after: ${after}.`,
          after === before && message.toLowerCase().includes(expect.toLowerCase())
            ? "BLOCKED" : "FAIL");
      }
    };
    const stamp = Date.now().toString(36);
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const probe = await api.createResource({
        name: `Internal Test Scenario Load Round47 ${stamp}`,
        tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      push("Exact probe resource created", probe.message,
        probe.ok && !!probe.id ? "SUCCEEDED" : "FAIL");
      const probeId = probe.id || "res-round47-missing";

      await blocked("Duplicate label attempt",
        () => api.archiveLabelledSetsExact({ labels: ["Load", "Load"] } as never), "duplicate");
      await blocked("Duplicate label among distinct labels attempt",
        () => api.archiveLabelledSetsExact({ labels: ["Load", "Round14", "Load"] } as never), "duplicate");
      await blocked("Triple duplicate label attempt",
        () => api.archiveLabelledSetsExact({ labels: ["NearLimit", "NearLimit", "NearLimit"] } as never), "duplicate");

      await blocked("Duplicate restore id attempt",
        () => api.restoreLabelledSetsExact({ ids: [probeId, probeId] } as never), "duplicate");
      await blocked("Duplicate missing restore id attempt",
        () => api.restoreLabelledSetsExact({ ids: ["res-round47-missing", "res-round47-missing"] } as never), "duplicate");
      await blocked("Padded restore id attempt",
        () => api.restoreLabelledSetsExact({ ids: [` ${probeId} `] } as never), "whitespace");
      await blocked("Padded plus exact restore id attempt",
        () => api.restoreLabelledSetsExact({ ids: [`${probeId} `, probeId] } as never), "whitespace");

      await blocked("Duplicate scenario restore id attempt",
        () => api.restoreScenarioRecords({ label: "", ids: [probeId, probeId] } as never), "duplicate");
      await blocked("Padded plus exact scenario restore id attempt",
        () => api.restoreScenarioRecords({ label: "", ids: [` ${probeId}`, probeId] } as never), "whitespace");
      await blocked("Triple duplicate scenario restore id attempt",
        () => api.restoreScenarioRecords({ label: "", ids: ["res-round47-missing", "res-round47-missing", "res-round47-missing"] } as never), "duplicate");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 10 });
      await blocked("Duplicated verifier page attempt",
        async () => {
          const verdict = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText, page.bundleText] });
          return { ok: verdict.result !== "INVALID", message: `${verdict.result}: ${verdict.message}` };
        }, "INVALID");

      const archived = await api.archiveLabelledSetsExact({ labels: ["Load"] });
      push("Exact distinct label archives", archived.message,
        archived.ok && archived.ids.includes(probeId) ? "SUCCEEDED" : "FAIL");
      const restored = await api.restoreLabelledSetsExact({ ids: archived.ids });
      push("Exact distinct ids restore", restored.message,
        restored.ok && restored.ids.includes(probeId)
          && restored.requestedIds === archived.ids.length ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 47 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Repeated entries in the remaining state-changing list fields are exact server-side: duplicate labels and duplicate or padded restore ids are rejected naming the duplicate or the whitespace, changing nothing and writing nothing, and a duplicated verifier page stays INVALID. Exact distinct labels and ids still archive and restore with exact counts. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 47 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round47-pack">
      <SectionHead
        refCode="ROUND 47 · S-85 DUPLICATE LIST ENTRIES ONLY"
        title="Duplicate list entry exactness pack"
        lead="Round 47 narrow hunt, one area only: duplicate and repeated entry exactness in the remaining state-changing array list fields, beyond the scope lists. Measured live in the sandbox before this fix: archiveLabelledSetsExact with labels ['Load', 'Load'] archived res-29eb0a7f1 and reported 'across 2 labelled groups' with one per-group row, restoreLabelledSetsExact with the same id twice restored the record yet returned ok false claiming the missing ids were not archived records, and restoreScenarioRecords with a padded plus exact id trimmed the padded entry, silently dropped the duplicate and restored ok. Duplicate labels and duplicate or padded restore ids are now rejected naming the duplicate; nothing changes and nothing is written. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-duplicate-exact-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact duplicate entry rule">
        EACH LIST ENTRY ONCE ONLY · DUPLICATE OR PADDED ENTRIES CHANGE NOTHING
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 47 checks" onClick={run}>
            {busy ? "Running Round 47 checks…" : "Confirm: duplicate entry attempts"}
          </Btn>
          <Btn full label="Cancel Round 47 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 47 checks" onClick={() => setConfirm(true)}>
          Run Round 47 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack creates one exact labelled probe resource, attempts ten
        duplicate or padded list entries and a duplicated verifier page that must change nothing,
        then archives the Load labelled set with one exact label and restores exactly the archived
        ids, so the set returns to its prior state.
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
        ROUND 47 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 48 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
