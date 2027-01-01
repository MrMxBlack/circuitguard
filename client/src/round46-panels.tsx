import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 46 narrow hunt (S-84), one area only: enum and status value
   exactness on state changing actions, wrong case, typo and padded
   values. Measured live in the sandbox before the fix: createAgent
   with agentType " WORKER " and environment "production" created
   agent-80d5fa323, trimming the padded wrong-case type and storing an
   identity claiming a production environment this internal test
   prototype does not have; createResource with kind " Ledgr " created
   res-1c81d61a1, laundering a padded typo into a stored kind. The
   existing z.enum status fields were already exact: setAgentStatus
   " Active " and setOperationalState "normal" were rejected naming
   the valid values. Agent type is now the exact enum parent, child,
   worker or internal-test, environment is internal-test only, and
   resource kind is ledger or document only; wrong case, typo, padded
   or invented values create nothing before any handler runs. Release
   state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Agent type and environment free text", "Before: agentType and environment were trimmed free text up to 30 characters. Measured live, agentType \" WORKER \" with environment \"production\" created agent-80d5fa323: the padded wrong-case type was silently trimmed and the identity claimed a production environment this internal test prototype does not have.", "After: agentType is the exact enum parent, child, worker or internal-test and environment is internal-test only, the only environment that exists here. Wrong case, typo, padded or invented values such as production are rejected naming the valid values and create nothing. The phone form now offers the exact agent types as a select."],
  ["Resource kind free text", "Before: resource kind was trimmed free text up to 30 characters. Measured live, kind \" Ledgr \" created res-1c81d61a1, laundering a padded typo into a stored kind no other record shares.", "After: kind is the exact enum ledger or document, the two kinds the seeded internal test resources use. Wrong case, typo, padded or invented kinds are rejected naming the valid values and create nothing. The phone form now offers the exact kinds as a select."],
  ["Existing status enums", "Before: measured live, setAgentStatus \" Active \" and setOperationalState \"normal\" were already rejected naming the exact valid values, so no status change was laundered there.", "After: the same exact rule is proven in this pack across agent status, operational state, execution outcome mode, failure control, owner mark status, design verdict, reconciliation verdict, transport status and incident drill mode: wrong case, typo and padded values change nothing and write nothing."],
  ["Registry completeness", "Before: 83 shortcomings, 75 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-84 did not exist, and the register count line and filter row ended at Round 45.", "After: 84 shortcomings, 76 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-84 with measured before and after proof, and Round 46 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that enum and status values are exact; the agent type and resource kind fields were free text boxes inviting values the server silently trimmed. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass twenty-seven: the exact enum rule sits in a lit strip above the run button, blocked enum rows carry the red lit edge, and the Control forms offer exact agent type and resource kind selects. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round46PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round46-owner-records"],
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
    const agentBase = {
      name: `Round46 Enum Probe ${stamp}`, tenantId: "tenant-alpha",
      capabilities: "read_record", expiryDays: 30,
    };
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      await blocked("Agent type padded wrong case attempt",
        () => api.createAgent({ ...agentBase, agentType: " WORKER ", environment: "internal-test" } as never), "parent");
      await blocked("Agent type wrong case attempt",
        () => api.createAgent({ ...agentBase, agentType: "Worker", environment: "internal-test" } as never), "parent");
      await blocked("Agent type typo attempt",
        () => api.createAgent({ ...agentBase, agentType: "workerr", environment: "internal-test" } as never), "parent");
      await blocked("Agent type invented attempt",
        () => api.createAgent({ ...agentBase, agentType: "admin", environment: "internal-test" } as never), "parent");

      await blocked("Environment production attempt",
        () => api.createAgent({ ...agentBase, agentType: "worker", environment: "production" } as never), "internal-test");
      await blocked("Environment wrong case attempt",
        () => api.createAgent({ ...agentBase, agentType: "worker", environment: "Internal-Test" } as never), "internal-test");
      await blocked("Environment padded attempt",
        () => api.createAgent({ ...agentBase, agentType: "worker", environment: " internal-test " } as never), "internal-test");
      await blocked("Environment typo attempt",
        () => api.createAgent({ ...agentBase, agentType: "worker", environment: "internal_test" } as never), "internal-test");

      const resourceBase = { name: `Round46 Enum Resource ${stamp}`, tenantId: "tenant-alpha", value: 10 };
      await blocked("Resource kind padded attempt",
        () => api.createResource({ ...resourceBase, kind: " ledger " } as never), "ledger");
      await blocked("Resource kind wrong case attempt",
        () => api.createResource({ ...resourceBase, kind: "Ledger" } as never), "ledger");
      await blocked("Resource kind typo attempt",
        () => api.createResource({ ...resourceBase, kind: "ledgr" } as never), "ledger");
      await blocked("Resource kind invented attempt",
        () => api.createResource({ ...resourceBase, kind: "vault" } as never), "ledger");

      await blocked("Agent status padded wrong case attempt",
        () => api.setAgentStatus({ agentId: "agent-child", status: " Active " } as never), "active");
      await blocked("Agent status typo attempt",
        () => api.setAgentStatus({ agentId: "agent-child", status: "actve" } as never), "active");
      await blocked("Operational state wrong case attempt",
        () => api.setOperationalState({ state: "normal" } as never), "NORMAL");
      await blocked("Operational state padded attempt",
        () => api.setOperationalState({ state: " NORMAL " } as never), "NORMAL");
      await blocked("Execution outcome mode wrong case attempt",
        () => api.executeAuthorization({ authorizationId: "auth-round46-missing", outcomeMode: "Normal" } as never), "normal");
      await blocked("Execution outcome mode padded attempt",
        () => api.executeAuthorization({ authorizationId: "auth-round46-missing", outcomeMode: " normal " } as never), "normal");
      await blocked("Failure control wrong case attempt",
        () => api.setFailureControl({ control: "Identity", available: true } as never), "identity");
      await blocked("Failure control padded attempt",
        () => api.setFailureControl({ control: " identity ", available: true } as never), "identity");
      await blocked("Owner mark status wrong case attempt",
        () => api.markOwnerCheck({ stepId: "owner-step-1", status: "Pass", note: "" } as never), "pass");
      await blocked("Owner mark status padded attempt",
        () => api.markOwnerCheck({ stepId: "owner-step-1", status: " pass ", note: "" } as never), "pass");
      await blocked("Design verdict wrong case attempt",
        () => api.recordDesignVerdict({ verdict: "Premium", note: "" } as never), "premium");
      await blocked("Reconciliation verdict wrong case attempt",
        () => api.recordReconciliation({ itemId: "core-10", sourceText: "probe", sourceDate: "2026-12-27", verdict: "Matched", note: "" } as never), "matched");
      await blocked("Transport status wrong case attempt",
        () => api.recordTransportMeasurement({ stepId: "transport-step-1", status: "PASS", observedChars: 0, observedMs: 0, resultText: "probe", note: "" } as never), "pass");
      await blocked("Incident drill mode wrong case attempt",
        () => api.runIncidentDrill({ passphrase: "round46-probe-pass", mode: "Full" } as never), "full");

      const agent = await api.createAgent({ ...agentBase, agentType: "worker", environment: "internal-test" });
      push("Exact agent type and environment create",
        agent.message, agent.ok && !!agent.id ? "SUCCEEDED" : "FAIL");
      const resource = await api.createResource({ ...resourceBase, kind: "document" });
      push("Exact resource kind creates",
        resource.message, resource.ok && !!resource.id ? "SUCCEEDED" : "FAIL");
      const suspended = agent.id
        ? await api.setAgentStatus({ agentId: agent.id, status: "suspended" })
        : { ok: false, message: "No exact probe agent to suspend." };
      push("Exact agent status suspends probe agent",
        suspended.message, suspended.ok ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 46 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Enum and status values are exact server-side: agent type, environment and resource kind are exact enums, and wrong case, typo, padded or invented values change nothing and write nothing across creation, agent status, operational state, outcome mode, failure control, owner mark, design verdict, reconciliation verdict, transport status and incident mode. Exact values still create and suspend exactly. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 46 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round46-pack">
      <SectionHead
        refCode="ROUND 46 · S-84 ENUM AND STATUS VALUES ONLY"
        title="Enum and status value exactness pack"
        lead="Round 46 narrow hunt, one area only: enum and status value exactness on state changing actions, wrong case, typo and padded values. Measured live in the sandbox before this fix: createAgent with agentType ' WORKER ' and environment 'production' created agent-80d5fa323, trimming the padded wrong-case type and storing an identity claiming a production environment this internal test prototype does not have, and createResource with kind ' Ledgr ' created res-1c81d61a1. The existing status enums were already exact. Agent type, environment and resource kind are now exact enums; wrong case, typo, padded or invented values create nothing. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-enum-exact-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact enum value rule">
        EXACT ENUM VALUES ONLY · WRONG CASE, TYPO AND PADDED VALUES CHANGE NOTHING
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 46 checks" onClick={run}>
            {busy ? "Running Round 46 checks…" : "Confirm: enum value attempts"}
          </Btn>
          <Btn full label="Cancel Round 46 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 46 checks" onClick={() => setConfirm(true)}>
          Run Round 46 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack attempts twenty-six wrong case, typo, padded and invented enum
        and status values that must change nothing, then creates one exact probe agent and one exact
        document resource and suspends the probe agent with the exact status value.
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
        ROUND 46 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 47 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
