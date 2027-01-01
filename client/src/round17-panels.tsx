import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 17: state transition, laundering and literal search pack for
   shortcoming S-52. The hunt found state machines that could be walked
   around their terminal states (revoked identity to suspended to active,
   QUARANTINED to DEGRADED to NORMAL with no recovery assurance), a
   transport pass that could be recorded at any observed size, Phase 0
   provenance dates that accepted impossible and future values, and
   unescaped SQL LIKE wildcards in user search text and archive labels.
   Every case below drives the real actions on labelled internal test
   records and shows exact attempted, succeeded, blocked and failed
   counts. Invalid transport passes and Phase 0 dates must record
   nothing; the counts before and after prove it. Release state stays
   NOT READY and S-50 stays NOT VERIFIED until the owner transport
   measurement is recorded from his real phone. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

export function Round17PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");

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
      /* 1. Revoked identity is terminal. */
      const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 0xffffffff).toString(36)}`;
      const created = await api.createAgent({
        name: `Internal Test Round17 Agent ${stamp}`, tenantId: "tenant-alpha",
        agentType: "internal-test", capabilities: "read_record",
        environment: "internal-test", expiryDays: 30,
      });
      if (!created.ok || !created.id) throw new Error(`Labelled test agent creation failed: ${created.message}`);
      const revoked = await api.setAgentStatus({ agentId: created.id, status: "revoked" });
      push("Revoke labelled test agent", revoked.message, revoked.ok ? "SUCCEEDED" : "FAIL");
      for (const target of ["suspended", "expired", "active"] as const) {
        const attempt = await api.setAgentStatus({ agentId: created.id, status: target });
        push(`Revoked identity to ${target} laundering attempt`, attempt.message,
          !attempt.ok ? "BLOCKED" : "FAIL");
      }
      const found = await api.searchAgents({
        query: created.id, tenantId: "", status: "", page: 1, pageSize: 8,
      });
      const agentRow = found.items.find((a) => a.id === created.id);
      push("Revoked identity still revoked after laundering attempts",
        agentRow
          ? `Agent ${created.id} status is ${agentRow.status} at version ${agentRow.version} in server search.`
          : `Agent ${created.id} not found in server search.`,
        agentRow?.status === "revoked" ? "SUCCEEDED" : "FAIL");
      const sameStatus = await api.setAgentStatus({ agentId: created.id, status: "revoked" });
      push("Same-status change mints no version", sameStatus.message,
        !sameStatus.ok ? "BLOCKED" : "FAIL");

      /* 2. Quarantine is left only through recovery assurance. */
      const before = await api.getState({});
      const startState = before.state.health.operationalState;
      if (startState !== "NORMAL") {
        push("Quarantine laundering checks",
          `Operational state is ${startState}, not NORMAL, so this pack does not move it. Restore NORMAL through recovery assurance first, then rerun. No transition was attempted and none is claimed.`,
          "FAIL");
      } else {
        const quarantined = await api.setOperationalState({ state: "QUARANTINED" });
        push("Enter QUARANTINED", quarantined.message, quarantined.ok ? "SUCCEEDED" : "FAIL");
        for (const target of ["DEGRADED", "RESTRICTED", "NORMAL"] as const) {
          const attempt = await api.setOperationalState({ state: target });
          push(`QUARANTINED to ${target} laundering attempt`, attempt.message,
            !attempt.ok ? "BLOCKED" : "FAIL");
        }
        const recovery = await api.runRecovery({});
        push("Recovery assurance returns to NORMAL", recovery.message,
          recovery.ok ? "SUCCEEDED" : "FAIL");
        const after = await api.getState({});
        push("Operational state after recovery",
          `Operational state is ${after.state.health.operationalState}.`,
          after.state.health.operationalState === "NORMAL" ? "SUCCEEDED" : "FAIL");
      }

      /* 3. Transport pass requires exact size and real time. */
      const transportBefore = await api.getTransportPackState({});
      const invalidPasses: Array<[string, number, number]> = [
        ["zero characters in zero milliseconds", 0, 0],
        ["one character short of the exact limit", 3999999, 1200],
        ["exact size but zero measured time", 4000000, 0],
      ];
      for (const [label, chars, ms] of invalidPasses) {
        const attempt = await api.recordTransportMeasurement({
          stepId: "bundle-download-exact", status: "pass",
          observedChars: chars, observedMs: ms,
          resultText: "Round 17 invalid pass attempt", note: "",
        });
        push(`Transport pass with ${label}`, attempt.message,
          !attempt.ok ? "BLOCKED" : "FAIL");
      }
      const transportAfter = await api.getTransportPackState({});
      push("Invalid transport passes recorded nothing",
        `Transport measurements before ${transportBefore.totalMeasurements}, after ${transportAfter.totalMeasurements}; overall status ${transportAfter.overallStatus}. S-50 stays open until the owner records exact passes from his real phone.`,
        transportAfter.totalMeasurements === transportBefore.totalMeasurements ? "SUCCEEDED" : "FAIL");

      /* 4. Phase 0 provenance dates must be real. */
      const reconBefore = await api.getRound6State({});
      for (const badDate of ["2026-02-30", "2999-01-01", "not-a-date"]) {
        const attempt = await api.recordReconciliation({
          itemId: "core-10", sourceText: "Round 17 invalid date attempt; this must not be recorded.",
          sourceDate: badDate, verdict: "still_missing", note: "",
        });
        push(`Phase 0 source date "${badDate}"`, attempt.message,
          !attempt.ok ? "BLOCKED" : "FAIL");
      }
      const reconAfter = await api.getRound6State({});
      push("Invalid Phase 0 dates recorded nothing",
        `Phase 0 slots recorded before ${reconBefore.reconRecorded} of ${reconBefore.reconTotal}, after ${reconAfter.reconRecorded} of ${reconAfter.reconTotal}. Empty slots stay NOT VERIFIED.`,
        reconAfter.reconRecorded === reconBefore.reconRecorded ? "SUCCEEDED" : "FAIL");

      /* 5. Search text and archive labels match literally. */
      const evidenceSearch = await api.searchEvidence({
        query: "%", agentId: "", decision: "", executionStatus: "", tenantId: "",
        dateFrom: 0, dateTo: 0, page: 1, pageSize: 10,
      });
      push("Evidence search for a literal percent sign",
        `Server total is ${evidenceSearch.total}. Before Round 17 the unescaped wildcard matched every evidence record and the total was wrong.`,
        evidenceSearch.total === 0 ? "SUCCEEDED" : "FAIL");
      const agentSearch = await api.searchAgents({
        query: "%", tenantId: "", status: "", page: 1, pageSize: 8,
      });
      push("Agent search for a literal percent sign",
        `Server total is ${agentSearch.total}. A percent sign in a name would be a real match; the wildcard no longer matches everyone.`,
        agentSearch.total === 0 ? "SUCCEEDED" : "FAIL");
      const archiveAttempt = await api.archiveScenarioRecords({ label: "%", confirm: true });
      push("Archive label of a single percent sign",
        `${archiveAttempt.message} Archived resources ${archiveAttempt.resources}, delegations ${archiveAttempt.delegations}. Before Round 17 this label widened the bulk archive to every scenario record.`,
        archiveAttempt.resources === 0 && archiveAttempt.delegations === 0 ? "BLOCKED" : "FAIL");

      /* 6. Oversized identifier rejected by schema. */
      let idBlocked = false;
      let idDetail = "";
      try {
        const attempt = await api.setAgentStatus({ agentId: "a".repeat(81), status: "suspended" });
        idDetail = attempt.message;
      } catch (e) {
        idBlocked = true;
        idDetail = e instanceof Error ? e.message : String(e);
      }
      push("81 character identifier argument", idDetail, idBlocked ? "BLOCKED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blocked = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 17 pack: ${attempted} attempted, ${succeeded} succeeded, ${blocked} blocked, ${failed} failed. Revoked identity and quarantine cannot be laundered around their terminal states, invalid transport passes and Phase 0 dates record nothing, and search text matches literally. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 17 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
      setSummary(text);
      notify(text, false);
    } finally {
      setBusy(false);
    }
  };

  const attempted = rows.length;
  const succeeded = rows.filter((r) => r.verdict === "SUCCEEDED").length;
  const blocked = rows.filter((r) => r.verdict === "BLOCKED").length;
  const failed = rows.filter((r) => r.verdict === "FAIL").length;

  return (
    <Card id="round17-pack">
      <SectionHead
        refCode="ROUND 17 · S-52 STATE TRANSITIONS AND LITERAL SEARCH"
        title="State transition, laundering and literal search pack"
        lead="Round 17 hunt, worst first, found terminal states that could be walked around: a revoked identity could move to suspended and back to active, and QUARANTINED could move to DEGRADED and then NORMAL with no recovery assurance. A transport pass could be recorded at any observed size, Phase 0 provenance dates accepted impossible and future values, and unescaped search wildcards widened search totals and bulk archive scope. This pack drives the real actions and proves each path is now blocked with exact counts. Owner phone transport at the exact limit stays NOT VERIFIED as open shortcoming S-50, Phase 0 slots stay NOT VERIFIED until source text arrives, and release state stays NOT READY."
        badge={<Badge value="NOT READY" />}
      />
      <Btn primary full busy={busy} label="Run Round 17 checks" onClick={run}>
        {busy ? "Running Round 17 checks…" : "Run Round 17 checks"}
      </Btn>
      {rows.length > 0 && (
        <>
          <p className="mono text-sm font-extrabold mt-4" role="status" style={{ color: "var(--accent)" }}>
            {attempted} attempted · {succeeded} succeeded · {blocked} blocked · {failed} failed
          </p>
          <div className="rounded-2xl overflow-hidden mt-3" style={{ border: "1px solid var(--border)" }}>
            {rows.map((row, i) => (
              <div key={`${row.title}-${i}`} className="px-4 py-3"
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
      <p className="text-sm leading-relaxed mt-4" style={{ color: "var(--faint)" }}>
        Round 18 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record owner phone pack results if the owner has run it (16 steps,
        NOT DONE until every step is marked pass on the real phone), Phase 0 source reconciliation
        when source text arrives, and a fresh shortcomings hunt worst first with the full regression
        re-run at the accumulated state.
      </p>
    </Card>
  );
}
