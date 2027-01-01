import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import { Badge, Btn, Card, Field, SectionHead } from "./ui";

const FIELDS = actionFields<typeof Actions>();

/* Round 42 narrow hunt (S-80): free-text reason and note exactness on
   approval, authorization revocation and incident records, one area
   only. Measured live in the sandbox before the fix: a padded
   approval decision note was silently dropped while approval
   appr-4a8985272 was rejected and audit search for the note returned
   total 0; a padded context claim on auth-e000c4268 returned ALLOW
   and was stored trimmed in audit; a padded revocation reason over
   300 raw characters revoked auth-e000c4268 and audit search for the
   reason returned total 0; padded governance approver and reason
   activated weaker policy pol-2977ec2ad and were stored trimmed; and
   a tab and newline padded incident close note closed INC-0001
   (inc-ac80558517) while incident search for the note returned
   total 0. Reason and note text is now exact on those record
   boundaries: empty still means no text where optional, otherwise
   1 to 300 raw characters with single spaces between words and no
   leading, trailing, tab, newline or consecutive whitespace. The
   governance approver label is exact at 1 to 80 raw characters when
   present. A rejected text decides, revokes, closes, activates and
   creates nothing; exact text is recorded in the approval,
   revocation, governance, context-claim or incident record.
   Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Approval note silently dropped", "Before: a padded approval decision note was silently dropped while approval appr-4a8985272 was rejected, and audit search for the note returned total 0. The decision record carried no operator note at all.", "After: decideApproval carries an exact optional note, empty for none or 1 to 300 raw characters with single spaces only and no padding. Padded, tab and newline, double-space and overlong notes are rejected naming the rule and decide nothing; an exact note is recorded in the decision audit and authorization reason."],
  ["Context claim trimmed before the record", "Before: a padded context claim on auth-e000c4268 returned ALLOW and audit stored the trimmed claim, so whitespace decided the untrusted text bound into the authorization record silently.", "After: contextClaim is exact, empty for no claim or 1 to 300 raw characters with single spaces only and no padding. Padded, whitespace-only and overlong claims are rejected naming the rule and create nothing; an exact claim is recorded exactly and still grants no authority."],
  ["Revocation reason silently dropped", "Before: a padded revocation reason over 300 raw characters revoked auth-e000c4268, and audit search for the reason returned total 0. The revocation record carried only the generic reason.", "After: revokeAuthorization carries an exact optional reason, empty for none or 1 to 300 raw characters with single spaces only and no padding. Padded, whitespace-only, double-space and overlong reasons are rejected naming the rule and revoke nothing; an exact reason is recorded in the authorization reason and audit."],
  ["Governance approver and reason trimmed", "Before: padded governance approver and reason activated weaker policy pol-2977ec2ad and audit stored both trimmed, so the governance approval record did not carry the exact text sent.", "After: governance approver is an exact label of 1 to 80 raw characters when present and governance reason is exact text of 1 to 300 raw characters when present, single spaces only and no padding. Padded, whitespace-only and overlong governance text activates nothing; exact governance activation and rollback record the exact text."],
  ["Incident close note silently dropped", "Before: a tab and newline padded incident close note closed INC-0001 (inc-ac80558517), and incident search for the note returned total 0. The close verdict carried no operator note.", "After: closeIncident carries an exact optional note, empty for none or 1 to 300 raw characters with single spaces only and no padding. Padded, tab and newline, double-space, whitespace-only and overlong notes are rejected naming the rule and close nothing; an exact note is recorded in the close verdict, timeline and audit."],
  ["Registry completeness", "Before: 79 shortcomings, 71 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-80 did not exist, and the register count line and filter row ended at Round 41.", "After: 80 shortcomings, 72 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-80 with measured before and after proof, and Round 42 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that approval, revocation and incident reason and note text is exact server-side; padded text looked like exact text and could vanish from the record. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass twenty-three: the exact record text rule sits in a lit strip above the run button, blocked record text rows carry the red lit edge, and the approval, revocation, governance and incident close forms name the exact text format before acting. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round42PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round42-owner-records"],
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
    if (passphrase.length < 8) {
      setSummary("Set a pack passphrase of at least 8 characters first. It encrypts the incident drill backup this pack restores seconds later and is never stored. Nothing was attempted.");
      return;
    }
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
        push(title, `Attempt was accepted instead of rejected: ${JSON.stringify(r).slice(0, 220)} This is the S-80 defect.`, "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        push(title, message, message.toLowerCase().includes(expect.toLowerCase()) ? "BLOCKED" : "FAIL");
      }
    };
    const auditHas = async (text: string) => {
      const found = await api.searchAudit({
        query: text, actor: "", event: "", tenantId: "",
        dateFrom: 0, dateTo: 0, page: 1, pageSize: 5,
      });
      return found.items.some((item) => item.detail.includes(text));
    };
    const stamp = Date.now().toString(36);
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const drill = await api.runIncidentDrill({ passphrase, mode: "full" });
      const recovered = drill.incidentId
        ? await api.searchIncidents({ query: drill.incidentCode, status: "RECOVERED", page: 1, pageSize: 5 })
        : null;
      const incident = recovered?.items.find((item) => item.id === drill.incidentId);
      push("Incident drill recovered with verification evidence",
        `${drill.code}: ${drill.message} Incident ${drill.incidentCode || "none"} status ${incident?.status ?? "not found"}, operational state ${drill.operationalState}.`,
        drill.ok && incident?.status === "RECOVERED" && drill.operationalState === "NORMAL" ? "SUCCEEDED" : "FAIL");
      if (!drill.ok || !incident) throw new Error("Incident drill did not leave a recovered incident to close.");

      const incidentNote = `Round 42 exact incident note ${stamp}`;
      await blocked("Padded incident close note attempt",
        () => api.closeIncident({ incidentId: incident.id, note: `  ${incidentNote}  ` }), "whitespace");
      await blocked("Tab and newline incident close note attempt",
        () => api.closeIncident({ incidentId: incident.id, note: `\t${incidentNote}\n` }), "whitespace");
      await blocked("Double-space incident close note attempt",
        () => api.closeIncident({ incidentId: incident.id, note: `Round 42  exact incident note ${stamp}` }), "whitespace");
      await blocked("Whitespace-only incident close note attempt",
        () => api.closeIncident({ incidentId: incident.id, note: "   " }), "whitespace");
      await blocked("Overlong incident close note attempt",
        () => api.closeIncident({ incidentId: incident.id, note: "x".repeat(301) }), "300");
      const closed = await api.closeIncident({ incidentId: incident.id, note: incidentNote });
      const incidentFound = await api.searchIncidents({ query: incidentNote, status: "CLOSED", page: 1, pageSize: 5 });
      const closedIncident = incidentFound.items.find((item) => item.id === incident.id);
      push("Exact incident close note closes and records",
        `${closed.code}: ${closed.message} Close verdict carries the exact note: ${closedIncident?.closeVerdict.includes(incidentNote) ? "yes" : "NO"}.`,
        closed.ok && closedIncident?.closeVerdict.includes(incidentNote) ? "SUCCEEDED" : "FAIL");

      const contextClaim = `Round 42 exact context claim ${stamp}`;
      const held = await api.requestAuthorization({
        agentId: "agent-parent", delegationId: "", actionType: "transfer_value",
        resourceId: "res-ledger", amount: 600, audience: "internal-api",
        contextVerified: true, idempotencyKey: `round42-approval-${stamp}`,
        claimedPrincipalId: "", contextClaim, authExpirySeconds: 300, approvalExpirySeconds: 180,
      });
      const stateAfterHeld = await api.getState({});
      const approval = stateAfterHeld.state.approvals.find((item) => item.authorizationId === held.id);
      const contextRecorded = await auditHas(contextClaim);
      push("Exact context claim held for approval and recorded",
        `${held.decision}: ${held.message} Authorization ${held.id || "none"}, approval ${approval?.id ?? "none"}, exact claim in audit: ${contextRecorded ? "yes" : "NO"}.`,
        held.decision === "REQUIRE_APPROVAL" && approval?.status === "pending" && contextRecorded ? "SUCCEEDED" : "FAIL");
      if (!approval) throw new Error("Exact context claim did not leave a pending approval.");

      const requestWithClaim = (claim: string, suffix: string) => api.requestAuthorization({
        agentId: "agent-parent", delegationId: "", actionType: "read_record",
        resourceId: "res-ledger", amount: 0, audience: "internal-api",
        contextVerified: true, idempotencyKey: `round42-claim-${suffix}-${stamp}`,
        claimedPrincipalId: "", contextClaim: claim, authExpirySeconds: 300, approvalExpirySeconds: 180,
      });
      await blocked("Padded context claim attempt", () => requestWithClaim(`  ${contextClaim}  `, "padded"), "whitespace");
      await blocked("Whitespace-only context claim attempt", () => requestWithClaim("   ", "blank"), "whitespace");
      await blocked("Overlong context claim attempt", () => requestWithClaim("x".repeat(301), "overlong"), "300");

      const approvalNote = `Round 42 exact approval note ${stamp}`;
      await blocked("Padded approval note attempt",
        () => api.decideApproval({ approvalId: approval.id, approve: false, note: `  ${approvalNote}  ` }), "whitespace");
      await blocked("Tab and newline approval note attempt",
        () => api.decideApproval({ approvalId: approval.id, approve: false, note: `\t${approvalNote}\n` }), "whitespace");
      await blocked("Double-space approval note attempt",
        () => api.decideApproval({ approvalId: approval.id, approve: false, note: `Round 42  exact approval note ${stamp}` }), "whitespace");
      await blocked("Overlong approval note attempt",
        () => api.decideApproval({ approvalId: approval.id, approve: false, note: "x".repeat(301) }), "300");
      const decided = await api.decideApproval({ approvalId: approval.id, approve: false, note: approvalNote });
      const approvalRecorded = await auditHas(approvalNote);
      push("Exact approval note rejects and records",
        `${decided.message} Exact note in decision audit: ${approvalRecorded ? "yes" : "NO"}.`,
        decided.ok && approvalRecorded ? "SUCCEEDED" : "FAIL");

      const revocationTarget = await api.requestAuthorization({
        agentId: "agent-parent", delegationId: "", actionType: "read_record",
        resourceId: "res-ledger", amount: 0, audience: "internal-api",
        contextVerified: true, idempotencyKey: `round42-revocation-${stamp}`,
        claimedPrincipalId: "", contextClaim: "", authExpirySeconds: 300, approvalExpirySeconds: 180,
      });
      push("Exact revocation target authorization created",
        `${revocationTarget.decision}: ${revocationTarget.message} Authorization ${revocationTarget.id || "none"}.`,
        revocationTarget.decision === "ALLOW" && revocationTarget.id !== "" ? "SUCCEEDED" : "FAIL");
      if (!revocationTarget.id) throw new Error("Revocation target authorization was not created.");

      const revocationReason = `Round 42 exact revocation reason ${stamp}`;
      await blocked("Padded revocation reason attempt",
        () => api.revokeAuthorization({ authorizationId: revocationTarget.id, reason: `  ${revocationReason}  ` }), "whitespace");
      await blocked("Whitespace-only revocation reason attempt",
        () => api.revokeAuthorization({ authorizationId: revocationTarget.id, reason: "   " }), "whitespace");
      await blocked("Double-space revocation reason attempt",
        () => api.revokeAuthorization({ authorizationId: revocationTarget.id, reason: `Round 42  exact revocation reason ${stamp}` }), "whitespace");
      await blocked("Overlong revocation reason attempt",
        () => api.revokeAuthorization({ authorizationId: revocationTarget.id, reason: "x".repeat(301) }), "300");
      const revoked = await api.revokeAuthorization({ authorizationId: revocationTarget.id, reason: revocationReason });
      const revocationRecorded = await auditHas(revocationReason);
      push("Exact revocation reason revokes and records",
        `${revoked.message} Exact reason in revocation audit: ${revocationRecorded ? "yes" : "NO"}.`,
        revoked.ok && revocationRecorded ? "SUCCEEDED" : "FAIL");

      const stateBeforePolicy = await api.getState({});
      const activeBefore = stateBeforePolicy.state.policies.find(
        (policy) => policy.tenantId === "tenant-alpha" && policy.status === "active");
      const draft = await api.createPolicyVersion({
        tenantId: "tenant-alpha", approvalAmountThreshold: 1000, maxAmount: 10000,
        approvalActions: "transfer_value,delete_record,export_data",
      });
      push("Weaker policy draft compiled for governance text",
        `${draft.message} Draft ${draft.id || "none"}, active before ${activeBefore?.id ?? "none"}.`,
        draft.ok && draft.id !== "" && activeBefore ? "SUCCEEDED" : "FAIL");
      if (!draft.id || !activeBefore) throw new Error("Governance draft or active policy was not found.");

      const governanceReason = `Round 42 exact governance reason ${stamp}`;
      await blocked("Padded governance approver attempt",
        () => api.activatePolicy({
          policyId: draft.id, governanceApprover: "  Round 42 Approver  ",
          governanceReason, expectedActiveId: activeBefore.id,
        }), "whitespace");
      await blocked("Padded governance reason attempt",
        () => api.activatePolicy({
          policyId: draft.id, governanceApprover: "Round 42 Approver",
          governanceReason: `  ${governanceReason}  `, expectedActiveId: activeBefore.id,
        }), "whitespace");
      await blocked("Whitespace-only governance reason attempt",
        () => api.activatePolicy({
          policyId: draft.id, governanceApprover: "Round 42 Approver",
          governanceReason: "   ", expectedActiveId: activeBefore.id,
        }), "whitespace");
      await blocked("Overlong governance reason attempt",
        () => api.activatePolicy({
          policyId: draft.id, governanceApprover: "Round 42 Approver",
          governanceReason: "x".repeat(301), expectedActiveId: activeBefore.id,
        }), "300");
      const activated = await api.activatePolicy({
        policyId: draft.id, governanceApprover: "Round 42 Approver",
        governanceReason, expectedActiveId: activeBefore.id,
      });
      const governanceRecorded = await auditHas(governanceReason);
      push("Exact governance text activates weaker policy and records",
        `${activated.message} Exact reason in governance audit: ${governanceRecorded ? "yes" : "NO"}.`,
        activated.ok && governanceRecorded ? "SUCCEEDED" : "FAIL");

      const rollbackReason = `Round 42 exact rollback reason ${stamp}`;
      const rolledBack = await api.activatePolicy({
        policyId: activeBefore.id, governanceApprover: "round42-pack (internal test)",
        governanceReason: rollbackReason, expectedActiveId: draft.id,
      });
      const rollbackRecorded = await auditHas(rollbackReason);
      push("Exact governance text rolls back and records",
        `${rolledBack.message} Exact rollback reason in audit: ${rollbackRecorded ? "yes" : "NO"}.`,
        rolledBack.ok && rollbackRecorded ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 42 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Approval, context-claim, revocation, governance and incident close reason and note text is exact server-side: empty for no text where optional, otherwise 1 to 300 raw characters with single spaces only and no padding, governance approver 1 to 80 raw characters when present. A rejected text decides, revokes, closes, activates and creates nothing. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 42 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
      setSummary(text);
      notify(text, false);
      await qc.invalidateQueries();
    } finally {
      setBusy(false);
      setConfirm(false);
      setPassphrase("");
    }
  };

  const attempted = rows.length;
  const succeeded = rows.filter((r) => r.verdict === "SUCCEEDED").length;
  const blockedCount = rows.filter((r) => r.verdict === "BLOCKED").length;
  const failed = rows.filter((r) => r.verdict === "FAIL").length;

  return (
    <Card id="round42-pack">
      <SectionHead
        refCode="ROUND 42 · S-80 EXACT RECORD TEXT ONLY"
        title="Approval, revocation and incident record text exactness pack"
        lead="Round 42 narrow hunt, one area only: free-text reason and note exactness on approval, authorization revocation and incident records. Measured live in the sandbox before the fix: a padded approval decision note was silently dropped while the approval was rejected, a padded context claim was stored trimmed, a padded revocation reason over 300 raw characters revoked with no reason in audit, padded governance approver and reason activated a weaker policy and were stored trimmed, and a tab and newline padded incident close note closed the incident with no note in the register. Reason and note text is now exact: empty for no text where optional, otherwise 1 to 300 raw characters with single spaces between words and no leading, trailing, tab, newline or consecutive whitespace; governance approver is 1 to 80 raw characters when present. A rejected text decides, revokes, closes, activates and creates nothing. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-record-text-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact record text rule">
        EXACT RECORD TEXT · 1 TO 300 RAW CHARACTERS · SINGLE SPACES ONLY · NO PADDING
      </div>
      <Field label="Pack passphrase (at least 8 characters, never stored)">
        <input {...FIELDS.runIncidentDrill.passphrase} aria-label="Round 42 pack passphrase" type="password" value={passphrase}
          autoComplete="new-password" placeholder="Encrypts the incident drill backup"
          onChange={(e) => setPassphrase(e.target.value)} />
      </Field>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 42 checks" onClick={run}>
            {busy ? "Running Round 42 checks…" : "Confirm: drill, decide, revoke, govern"}
          </Btn>
          <Btn full label="Cancel Round 42 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 42 checks" onClick={() => setConfirm(true)}>
          Run Round 42 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack first runs the full incident drill, which restores the encrypted
        backup taken seconds earlier in the same pack and returns replaced tables to that snapshot
        while the incident register and owner records are preserved. It then closes that recovered
        incident, creates and rejects one approval, revokes one authorization, activates one weaker
        policy draft with governance and rolls back to the previous active version. Invalid reason
        and note shapes must be rejected before any of those records move.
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
        ROUND 42 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 43 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
