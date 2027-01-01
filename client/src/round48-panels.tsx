import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 48 narrow hunt (S-86), one area only: unknown extra field
   exactness on state-changing actions. Request objects stripped
   unknown keys silently, so a typo key was dropped and the handler ran
   on defaults. Measured live in the sandbox before the fix:
   createDelegation with resourceRestriction (singular) set to
   res-ledger created del-2e92e0831 with resourceRestrictions stored
   empty, an unrestricted delegation; createPolicyVersion with
   approvalAction (singular) set to empty compiled pol-88bd1bc55 with
   the default approval list; createResource with extra valu and
   confirmDelete keys created res-2caecf663 ignoring both. Every action
   request is now a strict object (the ten paginated and search
   requests already were since Round 29), so an unknown or typo extra
   field is rejected naming the key before any handler runs; nothing
   changes and nothing is written. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Typo restriction key widened delegation authority", "Before: createDelegation accepted resourceRestriction (singular) set to res-ledger, stripped the unknown key and stored resourceRestrictions empty. Measured live, del-2e92e0831 was created unrestricted, wider authority than the caller named, with no warning in the result.", "After: the request is a strict object. The typo key is rejected naming the key before any handler runs; no delegation is created and no audit record is written. The exact resourceRestrictions field still creates a restricted delegation, revoked again inside this pack."],
  ["Typo approval key replaced the sent policy list", "Before: createPolicyVersion accepted approvalAction (singular) set to empty, stripped it and compiled pol-88bd1bc55 with the default approval list transfer_value, delete_record, export_data, a different policy than the one sent.", "After: the typo key is rejected naming the key and no version is minted. The exact approvalActions field, including the disclosed exact empty shape, still compiles as a draft."],
  ["Extra keys ignored on creation and control actions", "Before: createResource with extra valu and confirmDelete keys created res-2caecf663 ignoring both, and the same silent stripping applied across the state-changing actions, so a misspelled confirm, expectedActiveId, approved or force key could vanish while the handler ran on defaults.", "After: every action request is a strict object, all 80 of them, the ten paginated and search requests already strict since Round 29 included. An unknown or typo extra field on creation, activation, archive, restore, authorization, approval, execution, checkpoint, status, operational state, reset or acceptance actions is rejected naming the key, changing nothing and writing nothing."],
  ["Registry completeness", "Before: 85 shortcomings, 77 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-86 did not exist, and the register count line and filter row ended at Round 47.", "After: 86 shortcomings, 78 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-86 with measured before and after proof, and Round 48 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that unknown extra fields are exact; a typo key was silently dropped while the handler ran on defaults. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass twenty-nine: the exact field rule sits in a lit strip above the run button and blocked unknown-field rows carry the red lit edge. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round48PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round48-owner-records"],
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
      const s = (await api.getState({})).state;
      const c = s.counts;
      return `agents ${c.agents}, delegations ${c.delegations}, policies ${c.policies}, resources ${c.resources}, archived ${c.archivedScenarioResources}, evidence ${c.evidence}, audit ${c.audit}, authorizations ${c.authorizations}, checkpoints ${s.checkpoints.length}`;
    };
    const blocked = async (
      title: string, attempt: () => Promise<{ ok: boolean; message: string }>,
    ) => {
      const before = await counts();
      try {
        const r = await attempt();
        const after = await counts();
        push(title, `${r.message} Counts before: ${before}. Counts after: ${after}.`,
          !r.ok && after === before && r.message.includes("Unrecognized key")
            ? "BLOCKED" : "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        const after = await counts();
        push(title, `${message} Counts before: ${before}. Counts after: ${after}.`,
          after === before && message.includes("Unrecognized key")
            ? "BLOCKED" : "FAIL");
      }
    };
    const stamp = Date.now().toString(36);
    const delegationBase = {
      parentAgentId: "agent-parent", childAgentId: "agent-child",
      parentDelegationId: "", scopes: "read_record",
      audience: "internal-api", maxDepth: 1, depth: 0,
      expiryDays: 30, expirySeconds: 0,
    };
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      await blocked("Typo restriction key attempt",
        () => api.createDelegation({ ...delegationBase, resourceRestriction: "res-ledger" } as never));
      await blocked("Typo approval actions key attempt",
        () => api.createPolicyVersion({ tenantId: "tenant-alpha", approvalAmountThreshold: 100, maxAmount: 1000, approvalAction: "" } as never));
      await blocked("Extra resource keys attempt",
        () => api.createResource({ name: `Internal Test Round48 Probe ${stamp}`, tenantId: "tenant-alpha", kind: "ledger", value: 10, valu: 999999, confirmDelete: true } as never));
      await blocked("Typo capabilities key attempt",
        () => api.createAgent({ name: `Round48 Field Probe ${stamp}`, tenantId: "tenant-alpha", agentType: "worker", capabilities: "read_record", capabilites: "transfer_value", environment: "internal-test", expiryDays: 30 } as never));
      await blocked("Typo expected active id key attempt",
        () => api.activatePolicy({ policyId: "pol-alpha-v1", governanceApprover: "", governanceReason: "", expectedActiveID: "pol-alpha-v1" } as never));
      await blocked("Typo confirm key archive attempt",
        () => api.archiveScenarioRecords({ label: "Load", confirn: true } as never));
      await blocked("Extra force key restore attempt",
        () => api.restoreEncryptedBackup({ backupText: "x", passphrase: "round48-pass", confirm: false, force: true } as never) as never);
      await blocked("Extra approved key authorization attempt",
        () => api.requestAuthorization({
          agentId: "agent-child", delegationId: "del-seed-1", actionType: "read_record",
          resourceId: "res-ledger", amount: 1, audience: "internal-api",
          contextVerified: true, idempotencyKey: `round48-${stamp}`,
          claimedPrincipalId: "", contextClaim: "",
          authExpirySeconds: 60, approvalExpirySeconds: 60, approved: true,
        } as never));
      await blocked("Extra force key operational state attempt",
        () => api.setOperationalState({ state: "NORMAL", force: true } as never));
      await blocked("Extra force key reset attempt",
        () => api.resetPrototype({ confirm: false, force: true } as never));
      await blocked("Extra approved by key approval attempt",
        () => api.decideApproval({ approvalId: "appr-round48-missing", approve: true, note: "", approvedBy: "round48" } as never));
      await blocked("Extra force key execution attempt",
        () => api.executeAuthorization({ authorizationId: "auth-round48-missing", outcomeMode: "normal", force: true } as never));
      await blocked("Extra force key checkpoint attempt",
        () => api.createCheckpoint({ force: true } as never));
      await blocked("Extra force key acceptance attempt",
        () => api.runAcceptanceTests({ force: true } as never));
      await blocked("Extra force key agent status attempt",
        () => api.setAgentStatus({ agentId: "agent-child", status: "active", force: true } as never));
      await blocked("Extra confirm key labelled archive attempt",
        () => api.archiveLabelledSetsExact({ labels: ["Load"], confirm: true } as never));

      const delegation = await api.createDelegation({ ...delegationBase, resourceRestrictions: "res-ledger" });
      push("Exact restricted delegation created", delegation.message,
        delegation.ok && !!delegation.id ? "SUCCEEDED" : "FAIL");
      const revoked = await api.revokeDelegation({ delegationId: delegation.id || "del-round48-missing" });
      push("Exact delegation revoked again", revoked.message,
        revoked.ok ? "SUCCEEDED" : "FAIL");
      const resource = await api.createResource({
        name: `Internal Test Round48 Exact ${stamp}`,
        tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      push("Exact resource created", resource.message,
        resource.ok && !!resource.id ? "SUCCEEDED" : "FAIL");
      const policy = await api.createPolicyVersion({
        tenantId: "tenant-alpha", approvalAmountThreshold: 100, maxAmount: 1000, approvalActions: "",
      });
      push("Exact empty approval list compiles", policy.message,
        policy.ok && !!policy.id ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 48 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Unknown extra fields on state-changing actions are exact server-side: a typo restriction, approval, capabilities, expected-active-id or confirm key, and extra valu, approved, approvedBy or force keys, are rejected naming the key before any handler runs, changing nothing and writing nothing. Exact restricted delegation, revocation, resource and empty approval list policy still succeed. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 48 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round48-pack">
      <SectionHead
        refCode="ROUND 48 · S-86 UNKNOWN EXTRA FIELDS ONLY"
        title="Unknown extra field exactness pack"
        lead="Round 48 narrow hunt, one area only: unknown extra field exactness on state-changing actions, typo keys silently ignored. Measured live in the sandbox before this fix: createDelegation with resourceRestriction (singular) set to res-ledger created del-2e92e0831 with restrictions stored empty, an unrestricted delegation; createPolicyVersion with approvalAction (singular) set to empty compiled pol-88bd1bc55 with the default approval list; createResource with extra valu and confirmDelete keys created res-2caecf663 ignoring both. Every action request is now a strict object, so an unknown or typo extra field is rejected naming the key before any handler runs; nothing changes and nothing is written. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-unknown-field-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact field rule">
        EXACT FIELDS ONLY · UNKNOWN OR TYPO KEYS CHANGE NOTHING
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 48 checks" onClick={run}>
            {busy ? "Running Round 48 checks…" : "Confirm: unknown field attempts"}
          </Btn>
          <Btn full label="Cancel Round 48 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 48 checks" onClick={() => setConfirm(true)}>
          Run Round 48 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack attempts sixteen unknown or typo extra fields on
        state-changing actions that must change nothing, then creates one exact restricted
        delegation and revokes it again, one exact resource, and one exact empty approval
        list policy draft.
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
        ROUND 48 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 49 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
