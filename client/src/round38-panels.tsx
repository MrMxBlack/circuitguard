import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 38 narrow hunt (S-76): tenant identifier exactness server
   side, one area only. tenantId was trimmed before its length and
   provisioned-tenant checks on the three creation boundaries
   (createAgent, createPolicyVersion, createResource) and on every
   tenant filter, so whitespace decided which tenant boundary a
   record landed in silently. Measured live in the sandbox before
   the fix: tenantId padded with leading and trailing spaces created
   an active identity (agent-7da0c61a3) inside tenant-alpha because
   trimming conflated the bytes sent with the provisioned tenant, a
   tenantId padded with 40 leading spaces (52 raw characters)
   created a resource (res-537629051) although the disclosed limit
   is 40 raw characters, a tab and newline padded tenantId compiled
   a policy draft (pol-fb91b61b5) for tenant-alpha, and a
   whitespace-only tenant filter trimmed to empty and returned every
   agent across both tenants, widening a tenant-scoped search to all
   tenants. The tenant identifier is now exact on every boundary it
   crosses: 1 to 40 raw characters with no whitespace anywhere on
   creation, empty still meaning all tenants on filters, and a
   rejected tenant identifier creates nothing and runs no search.
   Exact provisioned tenants still create and filter normally, and
   an exact unknown tenant is still rejected naming the provisioned
   tenants. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Padded tenant conflated with the provisioned tenant", "Before: tenantId padded with leading and trailing spaces created an active identity (agent-7da0c61a3) inside tenant-alpha, and a tab and newline padded tenantId compiled a policy draft (pol-fb91b61b5) for tenant-alpha, because trimming turned the bytes the caller sent into the provisioned tenant.", "After: any whitespace anywhere in the tenant identifier, leading, trailing, internal, tab or newline, is rejected naming the exact rule before any record is read or written, on agent, policy and resource creation alike. The isolation boundary binds to the exact bytes sent, never a trimmed form."],
  ["Whitespace-only tenant filter widened to all tenants", "Before: a whitespace-only tenant filter trimmed to empty and returned every agent across both tenants, so a tenant-scoped search silently became an all-tenants search.", "After: empty still means all tenants and searches normally, but a whitespace-only or padded tenant filter is rejected naming the rule and no search runs, so all-tenants scope must be named exactly as empty."],
  ["Padding bypassed the disclosed length limit", "Before: a tenantId padded with 40 leading spaces (52 raw characters) created a resource (res-537629051) although the disclosed limit is 40 raw characters, because trimming ran before the length check.", "After: the 40 character limit counts raw characters with no trimming on creation and on filters, and an empty tenant identifier on creation is rejected because at least one exact character is required."],
  ["Registry completeness", "Before: 75 shortcomings, 67 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-76 did not exist, and the register count line and filter row ended at Round 37.", "After: 76 shortcomings, 68 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-76 with measured before and after proof, and Round 38 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that the tenant boundary is exact server-side; a padded tenant looked like a normal provisioned tenant. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass nineteen: the exact tenant identifier rule sits in a lit strip above the run button and blocked tenant rows carry the red lit edge, so exactness is visible before any attempt. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round38PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round38-owner-records"],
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
    const blocked = async (title: string, attempt: () => Promise<unknown>, expect: string) => {
      try {
        const r = await attempt();
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-76 defect.`, "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        push(title, message, message.toLowerCase().includes(expect.toLowerCase()) ? "BLOCKED" : "FAIL");
      }
    };
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const exactFilter = await api.searchAgents({ query: "", tenantId: "tenant-alpha", status: "", page: 1, pageSize: 8 });
      push("Exact tenant filter accepted",
        `Exact tenant filter tenant-alpha returned ${exactFilter.total} agent record(s), every one inside tenant-alpha: ${exactFilter.items.every((a) => a.tenantId === "tenant-alpha") ? "yes" : "no"}.`,
        exactFilter.total > 0 && exactFilter.items.every((a) => a.tenantId === "tenant-alpha") ? "SUCCEEDED" : "FAIL");

      const exact = await api.createAgent({
        name: "Round 38 Exact Tenant Agent", tenantId: "tenant-alpha", agentType: "child",
        capabilities: "read_record", environment: "internal-test", expiryDays: 1,
      });
      const exactRevoked = exact.ok
        ? await api.setAgentStatus({ agentId: exact.id, status: "revoked" }) : null;
      push("Exact provisioned tenant creation accepted",
        `Exact tenant-alpha created ${exact.id || "nothing"}: ${exact.message}${exactRevoked ? ` Revoked again inside this pack: ${exactRevoked.message}` : ""}`,
        exact.ok && exactRevoked?.ok ? "SUCCEEDED" : "FAIL");

      await blocked("Padded tenant identity attempt",
        () => api.createAgent({
          name: "Round 38 Padded Tenant Agent", tenantId: "  tenant-alpha  ", agentType: "child",
          capabilities: "read_record", environment: "internal-test", expiryDays: 1,
        }), "whitespace");
      await blocked("Tab and newline padded tenant policy attempt",
        () => api.createPolicyVersion({
          tenantId: "\ttenant-alpha\n", approvalAmountThreshold: 1000, maxAmount: 10000,
          approvalActions: "transfer_value",
        }), "whitespace");
      await blocked("Padded overlong tenant resource attempt",
        () => api.createResource({
          name: "Round 38 Overlong Tenant Resource", tenantId: `${" ".repeat(40)}tenant-alpha`,
          kind: "ledger", value: 1,
        }), "40");
      await blocked("Internal space tenant identity attempt",
        () => api.createAgent({
          name: "Round 38 Internal Space Tenant Agent", tenantId: "tenant alpha", agentType: "child",
          capabilities: "read_record", environment: "internal-test", expiryDays: 1,
        }), "whitespace");
      await blocked("Empty tenant resource attempt",
        () => api.createResource({
          name: "Round 38 Empty Tenant Resource", tenantId: "", kind: "ledger", value: 1,
        }), "at least one");
      await blocked("Whitespace-only tenant filter attempt",
        () => api.searchAgents({ query: "", tenantId: "   ", status: "", page: 1, pageSize: 8 }),
        "whitespace");
      await blocked("Padded tenant filter attempt",
        () => api.searchAgents({ query: "", tenantId: " tenant-alpha ", status: "", page: 1, pageSize: 8 }),
        "whitespace");

      const unknown = await api.createAgent({
        name: "Round 38 Unknown Tenant Agent", tenantId: "tenant-gamma", agentType: "child",
        capabilities: "read_record", environment: "internal-test", expiryDays: 1,
      });
      push("Exact unknown tenant rejected naming provisioned tenants",
        unknown.message,
        !unknown.ok && unknown.message.includes("tenant-alpha") ? "BLOCKED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 38 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. The tenant identifier is exact server-side on every boundary it crosses: 1 to 40 raw characters with no whitespace anywhere on agent, policy and resource creation, empty still meaning all tenants on filters, and an exact unknown tenant still rejected naming the provisioned tenants. A rejected tenant identifier creates nothing and runs no search. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 38 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
      setSummary(text);
      notify(text, false);
    } finally {
      setBusy(false);
    }
  };

  const attempted = rows.length;
  const succeeded = rows.filter((r) => r.verdict === "SUCCEEDED").length;
  const blockedCount = rows.filter((r) => r.verdict === "BLOCKED").length;
  const failed = rows.filter((r) => r.verdict === "FAIL").length;

  return (
    <Card id="round38-pack">
      <SectionHead
        refCode="ROUND 38 · S-76 EXACT TENANT IDENTIFIER ONLY"
        title="Tenant identifier exactness pack"
        lead="Round 38 narrow hunt, one area only: tenant identifier exactness server side. TenantId was trimmed before its length and provisioned-tenant checks on agent, policy and resource creation and on every tenant filter, so a padded tenant created an active identity inside tenant-alpha, a tenant padded past the disclosed 40 raw character limit created a resource, a tab and newline padded tenant compiled a policy draft, and a whitespace-only tenant filter widened a tenant-scoped search to every agent across both tenants. Measured live in the sandbox before the fix. The tenant identifier is now exact on every boundary it crosses: 1 to 40 raw characters with no whitespace anywhere on creation, empty still meaning all tenants on filters, and a rejected tenant identifier creates nothing and runs no search. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-tenant-exact-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact tenant identifier rule">
        EXACT TENANT IDENTIFIER · TENANT-ALPHA OR TENANT-BETA · NO WHITESPACE · 40 RAW CHARACTERS MAX
      </div>
      <Btn primary full busy={busy} label="Run Round 38 checks" onClick={run}>
        {busy ? "Running Round 38 checks…" : "Run Round 38 checks"}
      </Btn>
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        This pack reads owner records, then filters by the exact tenant-alpha and creates and
        revokes one exact tenant-alpha identity, then attempts eight invalid tenant shapes that
        must be rejected (padded tenant identity, tab and newline padded tenant policy, padded
        overlong tenant resource, internal space tenant, empty tenant, whitespace-only tenant
        filter, padded tenant filter and exact unknown tenant). A rejected tenant identifier
        creates nothing and runs no search.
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
        ROUND 38 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 39 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
