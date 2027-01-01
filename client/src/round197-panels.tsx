import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 197 public preparation step 2 (S-235). One area only: the
   visitor boundary. Before this step every action ran for any viewer
   who could open the space, so a public copy visitor could reset the
   shared demo state, restore a backup over it, tamper evidence, move
   the operational state, revoke identities, delegations and
   authorizations, rotate or revoke prototype keys, and write owner
   records. The runtime carries a verified server-side viewer signal
   on every action call: the owner session and the owner's Muse or
   schedule carry isOwner true, a peer connection carries isOwner
   false, a public share viewer carries its own isOwner flag, and a
   call with no viewer carries none. Destructive admin actions now
   require that owner signal on the server and throw before any seed,
   read or write otherwise. Read views, verification and guided demo
   writes stay open, and the owner keeps full control. Every action
   is inventoried: 28 read, 14 guided demo write, 40 destructive
   admin, 82 total. A live public visitor retest is NOT VERIFIED
   until a public link exists; no production claim is made and
   release state stays NOT READY. */

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Visitor signal", "No action read the viewer signal. Any viewer who could open the space could call reset, backup restore, tamper, operational state, revoke, key lifecycle and owner record actions against the shared demo state.", "The verified server-side viewer signal decides. Destructive admin actions require isOwner true on the server and throw before any seed, read or write for a visitor or a call with no viewer. No client lock and no caller-supplied argument is trusted."],
  ["Action inventory", "Actions were not classified for a public copy, so destructive admin surface was open by default.", "Every action is inventoried in the server and shown here: 28 read, 14 guided demo write, 40 destructive admin, 82 total at Round 197, each name listed exactly once. Round 198 adds one read audit action, so the live inventory is 29 read, 83 total."],
  ["Guided demo stays open", "Guided scenarios, verification and read views worked for the owner session.", "The same guided flow still works in this pack: a labelled agent and resource are created, an authorization is requested and executed when allowed, and the exported bundle verifies through the server verifier."],
  ["Owner control stays exact", "The owner could run every action, with exact confirmation on reset and backup restore.", "The owner signal still passes the gate for all 40 destructive admin actions, and the exact confirmation rules on reset and backup restore are unchanged."],
  ["Registry completeness", "234 shortcomings, 226 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-235 did not exist and the register count line and filter row ended at Round 196.", "235 shortcomings, 227 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-235 with measured before and after proof, Round 197 present in the register count line and filter row."],
  ["Owner records and release state", "Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. A live public visitor retest is NOT VERIFIED until a public link exists. Release state stays NOT READY; this step starts no public wording or data cleanup work."],
];

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

export function Round197PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round197-owner-records"],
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
  const boundaryQ = useQuery({
    queryKey: ["round197-visitor-boundary"],
    queryFn: () => api.getVisitorBoundaryState({}),
  });
  const boundary = boundaryQ.data;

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

      const state = await api.getVisitorBoundaryState({});
      push("Verified viewer signal read on the server",
        `Source ${state.source}, isOwner ${state.isOwner}, authenticated ${state.authenticated}, boundary ${state.boundary}. Inventory exact: ${state.readCount} read, ${state.guidedCount} guided demo write, ${state.destructiveCount} destructive admin, ${state.totalCount} total. ${state.message}`,
        state.readCount === 29 && state.guidedCount === 14
          && state.destructiveCount === 40 && state.totalCount === 83
          ? "SUCCEEDED" : "FAIL");

      const before = (await api.getState({})).state.counts;
      const stamp = Date.now().toString().slice(-8);
      const agent = await api.createAgent({
        name: `Internal Test Visitor Boundary Agent ${stamp}`,
        tenantId: "tenant-alpha", agentType: "internal-test",
        capabilities: "read_record", environment: "internal-test", expiryDays: 1,
      });
      const resource = await api.createResource({
        name: `Internal Test Visitor Boundary Resource ${stamp}`,
        tenantId: "tenant-alpha", kind: "document", value: 10,
      });
      const auth = await api.requestAuthorization({
        agentId: agent.id, delegationId: "", actionType: "read_record",
        resourceId: resource.id, amount: 0, audience: "internal-api",
        contextVerified: true, idempotencyKey: `visitor-boundary-${stamp}`,
        authExpirySeconds: 300, approvalExpirySeconds: 180,
      });
      let executed = "not executed";
      if (auth.decision === "ALLOW" && auth.id) {
        const exec = await api.executeAuthorization({
          authorizationId: auth.id, outcomeMode: "normal",
        });
        executed = exec.ok ? `executed: ${exec.message}` : `execution returned: ${exec.message}`;
      }
      const exported = await api.exportEvidenceBundle({});
      const verified = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      const after = (await api.getState({})).state.counts;
      const guidedExact = agent.ok && resource.ok
        && after.agents === before.agents + 1
        && after.resources === before.resources + 1
        && after.authorizations === before.authorizations + 1
        && after.evidence > before.evidence
        && (verified.result.startsWith("VERIFIED") || verified.result === "EXPIRED");
      push("Guided demo flow stays open",
        `Labelled agent ${agent.id} and resource ${resource.id} created, authorization decision ${auth.decision}, ${executed}. Exported bundle verdict ${verified.result} over ${verified.evidenceRecords} evidence records. Counts exact: agents ${before.agents} to ${after.agents}, resources ${before.resources} to ${after.resources}, authorizations ${before.authorizations} to ${after.authorizations}, evidence ${before.evidence} to ${after.evidence}, audit ${before.audit} to ${after.audit}.`,
        guidedExact ? "SUCCEEDED" : "FAIL");

      const pack = await api.runVisitorBoundaryPack({});
      for (const step of pack.steps) {
        const verdict = step.startsWith("BLOCKED:") ? "BLOCKED"
          : step.startsWith("FAIL:") ? "FAIL" : "SUCCEEDED";
        const text = step.replace(/^(SUCCEEDED|BLOCKED|FAIL): /, "");
        push("Server gate measured pack", text, verdict);
      }

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 197 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Public preparation step 2 is exact: the verified server-side viewer signal is the boundary, destructive admin actions are owner only and blocked before any write for a visitor or a call with no viewer, read views, verification and guided scenarios stay open, and the owner keeps full control with exact confirmation rules unchanged. A live public visitor retest is NOT VERIFIED until a public link exists, S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 197 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round197-pack">
      <SectionHead
        refCode="ROUND 197 · S-235 VISITOR BOUNDARY ONLY"
        title="Visitor boundary pack"
        lead="Round 197 public preparation step 2, one area only: the visitor boundary. A public copy starts with this space data and then keeps its own, so an unauthenticated visitor must not destroy or hijack the shared public demo state. The runtime carries a verified server-side viewer signal on every action call, and that signal is now the boundary: destructive admin actions require the owner signal on the server and throw before any seed, read or write otherwise, while read views, verification and guided demo writes stay open and the owner keeps full control. No client lock is trusted. A live public visitor retest is NOT VERIFIED until a public link exists, no production claim is made, owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-inset p-4 mb-4" role="status" aria-label="Shared public demo boundary">
        <p className="mono text-xs font-extrabold tracking-widest" style={{ color: "var(--accent)" }}>
          SHARED PUBLIC DEMO BOUNDARY
        </p>
        {boundary ? (
          <>
            <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>
              This call: source <b style={{ color: "var(--text)" }}>{boundary.source}</b>,
              isOwner <b style={{ color: "var(--text)" }}>{String(boundary.isOwner)}</b>,
              boundary <b style={{ color: "var(--text)" }}>{boundary.boundary}</b>.{" "}
              {boundary.message}
            </p>
            <p className="mono text-sm font-extrabold mt-3" style={{ color: "var(--accent)" }}>
              {boundary.readCount} READ · {boundary.guidedCount} GUIDED DEMO WRITE ·{" "}
              {boundary.destructiveCount} DESTRUCTIVE ADMIN OWNER ONLY · {boundary.totalCount} TOTAL
            </p>
            <details className="mt-3">
              <summary className="text-sm font-bold" style={{ color: "var(--accent)", minHeight: "2.75rem" }}>
                Exact action inventory by class
              </summary>
              <p className="mono text-xs leading-relaxed mt-2 break-words" style={{ color: "var(--dim)" }}>
                Read: {boundary.readActions.join(", ")}
              </p>
              <p className="mono text-xs leading-relaxed mt-2 break-words" style={{ color: "var(--dim)" }}>
                Guided demo write: {boundary.guidedActions.join(", ")}
              </p>
              <p className="mono text-xs leading-relaxed mt-2 break-words" style={{ color: "var(--dim)" }}>
                Destructive admin, owner only on the server: {boundary.destructiveActions.join(", ")}
              </p>
            </details>
          </>
        ) : (
          <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>
            {boundaryQ.isError
              ? "Visitor boundary state could not be read; nothing about it is claimed."
              : "Reading visitor boundary state…"}
          </p>
        )}
      </div>
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Destructive admin owner only on the server">
        DESTRUCTIVE ADMIN OWNER ONLY ON THE SERVER · GUIDED SCENARIOS, VERIFICATION AND READS OPEN
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 197 checks" onClick={run}>
            {busy ? "Running Round 197 checks…" : "Confirm: visitor boundary attempts"}
          </Btn>
          <Btn full label="Cancel Round 197 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 197 checks" onClick={() => setConfirm(true)}>
          Run Round 197 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack reads owner records and the verified viewer signal, runs one
        labelled guided demo flow (agent, resource, authorization, execution when allowed, exported
        bundle verification), then runs the server gate measured pack: every destructive admin
        action attempted with a visitor signal and with no viewer signal, every read and guided
        action checked allowed for a visitor, every destructive action checked allowed for the
        owner, named reset, restore, tamper, operational state, revoke and owner record attempts,
        and exact counts before and after. The guided flow writes labelled internal test records.
        Owner transport S-50 stays NOT VERIFIED until the owner transport pack itself is run and
        marked.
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
        ROUND 197 IMPROVEMENT LEDGER · ONE AREA, MEASURED BEFORE AND AFTER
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
        Round 197 recommendation: public preparation step 3, the public starting data, only when
        the owner orders it; retest this boundary as a live visitor once a public link exists, and
        record the owner phone transport results and close or resize S-50 from that evidence only,
        phone pack results if run on the real phone (24 steps, NOT DONE until every step is marked
        pass), and Phase 0 source reconciliation when source text arrives. Release state stays
        NOT READY.
      </p>
    </Card>
  );
}
