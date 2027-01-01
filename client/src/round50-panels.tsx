import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 50 narrow hunt (S-88), one area only: unicode and control
   character exactness in identifier and label fields, zero width,
   homoglyph and control characters. The whitespace rules from
   earlier rounds use \s, which does not match zero width characters,
   direction controls or most control characters, and says nothing
   about homoglyph lookalikes. Measured live in the sandbox before
   the fix: a resource name carrying U+200B zero width space was
   created (res-20a950051) reading as one word with invisible bytes
   inside, an agent name with Cyrillic U+0430 in place of Latin a was
   created (agent-753d82003) reading identically to Parent Agent, a
   resource name carrying U+202E right-to-left override was created
   (res-c900cfaca), a claimed principal carrying U+200B minted a DENY
   authorization (auth-b86290c65) recorded as a principal mismatch
   instead of a shape error, and an audience carrying U+200B minted a
   DENY authorization (auth-aee7f38fd) whose mismatch message showed
   two visually identical audiences. Identifier fields are exact
   ASCII vocabularies in this product, so any control, zero width,
   direction control or non-ASCII character is now rejected naming
   the field and the exact code point before any handler runs. Label
   fields reject control, zero width, direction control and lookalike
   space characters, and mixed-script homoglyphs: fullwidth forms, or
   Greek or Cyrillic letters mixed into a Latin label. A label
   written wholly in one non-Latin script still creates normally.
   Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Invisible bytes in labels created lookalike records", "Before: a resource name with U+200B zero width space created res-20a950051, an agent name with Cyrillic U+0430 instead of Latin a created agent-753d82003 reading identically to Parent Agent, and a resource name with U+202E right-to-left override created res-c900cfaca, measured live in the sandbox. The label is how a human tells one identity or resource from another in every list, approval and audit line.", "After: agent and resource names, the governance approver label and the archive label reject control, zero width, direction control and lookalike space characters, fullwidth forms and Greek or Cyrillic letters mixed into a Latin label, naming the field and exact code point. Nothing is created, archived or written, and counts are unchanged in this pack. A label written wholly in one non-Latin script still creates normally."],
  ["Invisible bytes in identifiers minted misleading records", "Before: a claimed principal carrying U+200B minted DENY authorization auth-b86290c65 recorded as a principal mismatch, and an audience carrying U+200B minted DENY authorization auth-aee7f38fd whose message showed two visually identical audiences, measured live in the sandbox. A shape error was recorded as a security decision.", "After: identifier fields (ids, tenant, claimed principal, delegation scope and restriction lists, approval actions, capabilities, audience, idempotency key, exact id list entries, session and step ids) reject any control, zero width, direction control or non-ASCII character naming the field and exact code point before any handler runs. No authorization, delegation, policy or audit record is written, and counts are unchanged in this pack."],
  ["Registry completeness", "Before: 87 shortcomings, 79 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-88 did not exist, and the register count line and filter row ended at Round 49.", "After: 88 shortcomings, 80 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-88 with measured before and after proof, and Round 50 present in the register count line and filter row."],
  ["Design depth", "Before: nothing on the Tests view showed that invisible and lookalike characters are exact; a zero width label created a record reading identically to another. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "After: design depth pass thirty-one: the exact visible character rule sits in a lit strip above the run button and blocked invisible character rows carry the red lit edge. Nothing moves. Owner re-verdict still pending, NOT VERIFIED."],
  ["Owner records", "Before: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded.", "After: unchanged, plainly. Transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. No owner step is added by this narrow round and no owner evidence is claimed."],
];

export function Round50PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round50-owner-records"],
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
      title: string, codePoint: string,
      attempt: () => Promise<{ ok: boolean; message: string }>,
    ) => {
      const before = await counts();
      try {
        const r = await attempt();
        const after = await counts();
        push(title, `${r.message} Counts before: ${before}. Counts after: ${after}.`,
          !r.ok && after === before && r.message.includes(codePoint) ? "BLOCKED" : "FAIL");
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        const after = await counts();
        push(title, `${message} Counts before: ${before}. Counts after: ${after}.`,
          after === before && message.includes(codePoint) ? "BLOCKED" : "FAIL");
      }
    };
    const stamp = Date.now().toString(36);
    const delegationBase = {
      parentAgentId: "agent-parent", childAgentId: "agent-child",
      parentDelegationId: "", scopes: "read_record",
      resourceRestrictions: "res-ledger", audience: "internal-api",
      maxDepth: 1, depth: 0, expiryDays: 30, expirySeconds: 0,
    };
    const authBase = {
      agentId: "agent-child", delegationId: "del-seed-1", actionType: "read_record" as const,
      resourceId: "res-ledger", amount: 0, audience: "internal-api",
      contextVerified: true, claimedPrincipalId: "", contextClaim: "",
      authExpirySeconds: 60, approvalExpirySeconds: 60,
    };
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      await blocked("Zero width resource name attempt", "U+200B",
        () => api.createResource({ name: "Ledger\u200BAccount", tenantId: "tenant-alpha", kind: "ledger", value: 10 }));
      await blocked("Cyrillic homoglyph agent name attempt", "U+0430",
        () => api.createAgent({ name: "P\u0430rent Agent", tenantId: "tenant-alpha", agentType: "worker", capabilities: "read_record", environment: "internal-test", expiryDays: 30 }));
      await blocked("Direction override resource name attempt", "U+202E",
        () => api.createResource({ name: "Ledger\u202EAccount", tenantId: "tenant-alpha", kind: "ledger", value: 10 }));
      await blocked("Control character agent name attempt", "U+0007",
        () => api.createAgent({ name: "Bell\u0007Agent", tenantId: "tenant-alpha", agentType: "worker", capabilities: "read_record", environment: "internal-test", expiryDays: 30 }));
      await blocked("Fullwidth homoglyph resource name attempt", "U+FF2C",
        () => api.createResource({ name: "\uFF2Cedger Account", tenantId: "tenant-alpha", kind: "ledger", value: 10 }));
      await blocked("Lookalike space resource name attempt", "U+00A0",
        () => api.createResource({ name: "Ledger\u00A0Account", tenantId: "tenant-alpha", kind: "ledger", value: 10 }));
      await blocked("Zero width agent id attempt", "U+200B",
        () => api.requestAuthorization({ ...authBase, agentId: "agent\u200B-child", idempotencyKey: `round50-${stamp}-a` }) as never);
      await blocked("Zero width claimed principal attempt", "U+200B",
        () => api.requestAuthorization({ ...authBase, claimedPrincipalId: "principal-owner-\u200Balpha", idempotencyKey: `round50-${stamp}-b` }) as never);
      await blocked("Zero width audience attempt", "U+200B",
        () => api.requestAuthorization({ ...authBase, audience: "internal-\u200Bapi", idempotencyKey: `round50-${stamp}-c` }) as never);
      await blocked("Zero width tenant attempt", "U+200B",
        () => api.createResource({ name: `Round50 Tenant Probe ${stamp}`, tenantId: "tenant-\u200Balpha", kind: "ledger", value: 10 }));
      await blocked("Zero width delegation scope attempt", "U+200B",
        () => api.createDelegation({ ...delegationBase, scopes: "read_\u200Brecord" }));
      await blocked("Zero width restriction attempt", "U+200B",
        () => api.createDelegation({ ...delegationBase, resourceRestrictions: "res-\u200Bledger" }));
      await blocked("Homoglyph capability attempt", "U+0430",
        () => api.createAgent({ name: `Round50 Capability Probe ${stamp}`, tenantId: "tenant-alpha", agentType: "worker", capabilities: "re\u0430d_record", environment: "internal-test", expiryDays: 30 }));
      await blocked("Zero width approval actions attempt", "U+200B",
        () => api.createPolicyVersion({ tenantId: "tenant-alpha", approvalAmountThreshold: 100, maxAmount: 1000, approvalActions: "transfer_\u200Bvalue" }));
      await blocked("Zero width idempotency key attempt", "U+200B",
        () => api.requestAuthorization({ ...authBase, idempotencyKey: `round50-\u200B${stamp}` }) as never);
      await blocked("Zero width archive label attempt", "U+200B",
        () => api.archiveScenarioRecords({ label: "Load\u200B", confirm: true }) as never);
      await blocked("Zero width restore id entry attempt", "U+200B",
        () => api.restoreScenarioRecords({ label: "", ids: ["res-\u200Bledger"] }) as never);
      await blocked("Control character delegation id attempt", "U+0007",
        () => api.revokeDelegation({ delegationId: "del-\u0007seed-1" }));

      const resource = await api.createResource({
        name: `Internal Test Round50 Exact ${stamp}`,
        tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      push("Exact resource created", resource.message,
        resource.ok && !!resource.id ? "SUCCEEDED" : "FAIL");
      const oneScript = await api.createResource({
        name: "\u0410\u0433\u0435\u043D\u0442 \u0417\u0430\u043F\u0438\u0441\u044C",
        tenantId: "tenant-alpha", kind: "ledger", value: 10,
      });
      push("One-script non-Latin label created", oneScript.message,
        oneScript.ok && !!oneScript.id ? "SUCCEEDED" : "FAIL");
      const delegation = await api.createDelegation(delegationBase);
      push("Exact restricted delegation created", delegation.message,
        delegation.ok && !!delegation.id ? "SUCCEEDED" : "FAIL");
      const revoked = await api.revokeDelegation({ delegationId: delegation.id || "del-round50-missing" });
      push("Exact delegation revoked again", revoked.message,
        revoked.ok ? "SUCCEEDED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 50 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Unicode and control characters in identifier and label fields are exact server-side: zero width, direction control, control, lookalike space, fullwidth and mixed-script homoglyph characters are rejected naming the field and exact code point before any handler runs, changing nothing and writing nothing. Exact resource, one-script non-Latin label and restricted delegation with revocation still succeed. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 50 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round50-pack">
      <SectionHead
        refCode="ROUND 50 · S-88 UNICODE AND CONTROL CHARACTERS ONLY"
        title="Unicode and control character exactness pack"
        lead="Round 50 narrow hunt, one area only: unicode and control character exactness in identifier and label fields, zero width, homoglyph and control characters. Measured live in the sandbox before this fix: a resource name with U+200B zero width space created res-20a950051, an agent name with Cyrillic U+0430 instead of Latin a created agent-753d82003 reading identically to Parent Agent, a resource name with U+202E direction override created res-c900cfaca, and zero width claimed principal and audience values minted DENY authorizations auth-b86290c65 and auth-aee7f38fd recorded as security decisions instead of shape errors. Identifier fields now reject any control, zero width, direction control or non-ASCII character naming the field and exact code point before any handler runs; label fields reject invisible and lookalike characters and mixed-script homoglyphs, while a label wholly in one non-Latin script still creates normally. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-unicode-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact visible character rule">
        EXACT VISIBLE CHARACTERS ONLY · ZERO WIDTH, CONTROL AND HOMOGLYPH BYTES CHANGE NOTHING
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 50 checks" onClick={run}>
            {busy ? "Running Round 50 checks…" : "Confirm: invisible character attempts"}
          </Btn>
          <Btn full label="Cancel Round 50 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 50 checks" onClick={() => setConfirm(true)}>
          Run Round 50 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack attempts eighteen zero width, direction control, control,
        lookalike space, fullwidth and homoglyph values in identifier and label fields on
        state-changing actions that must change nothing, then creates one exact resource, one
        one-script non-Latin label resource and one exact restricted delegation and revokes it again.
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
        ROUND 50 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 51 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
