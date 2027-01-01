import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { Badge, Btn, Card, Field, SectionHead, fmtTime, statusColor } from "./ui";

/* Round 6 panels: owner phone check pack, Phase 0 source reconciliation
   preparation, and the prototype signing key lifecycle. All state is
   server-persisted; nothing here upgrades the release state. */

const FIELDS = actionFields<typeof Actions>();
type Round6 = ApiResponse<typeof api, "getRound6State">;
type OwnerStep = Round6["ownerSteps"][number];
type ReconItem = Round6["reconItems"][number];
type SigningKey = Round6["signingKeys"][number];

function useRound6() {
  return useQuery({ queryKey: ["round6"], queryFn: () => api.getRound6State({}) });
}
function PanelState({ q, label }: { q: ReturnType<typeof useRound6>; label: string }) {
  if (q.isPending) return <p className="text-base font-semibold" role="status" style={{ color: "var(--dim)" }}>Loading {label}…</p>;
  if (q.error) return (
    <div>
      <p className="text-base font-bold" role="alert" style={{ color: "var(--red)" }}>Failed to load {label}: {q.error.message}</p>
      <div className="mt-3"><Btn full label={`Retry loading ${label}`} onClick={() => q.refetch()}>Retry</Btn></div>
    </div>
  );
  return null;
}

/* Owner phone check pack: numbered steps for the real phone, expected
   result per step, pass or fail marking persisted. Honest label: owner
   check is NOT DONE until the owner marks every step pass himself. */
function OwnerStepCard({ step, index, notify }: {
  step: OwnerStep; index: number; notify: (text: string, ok: boolean) => void;
}) {
  const qc = useQueryClient();
  const [note, setNote] = useState(step.note);
  const markM = useMutation({
    mutationFn: (status: "pass" | "fail" | "unmarked") =>
      api.markOwnerCheck({ stepId: step.id, status, note: status === "unmarked" ? "" : note }),
    onSuccess: (r) => { notify(r.message, r.ok !== false); qc.invalidateQueries({ queryKey: ["round6"] }); },
    onError: (e: Error) => notify(`Marking failed: ${e.message}`, false),
  });
  const statusLabel = step.status === "pass" ? "PASS" : step.status === "fail" ? "FAIL" : "NOT MARKED";
  return (
    <div className="py-5" style={{ borderBottom: "1px solid var(--border)" }}>
      <div className="flex items-start gap-3">
        <span className="mono flex h-10 w-10 flex-none items-center justify-center rounded-2xl font-extrabold"
          style={{ background: "rgba(34,211,238,0.10)", color: "var(--accent)", border: "1px solid rgba(34,211,238,0.45)" }}>
          {index + 1}
        </span>
        <div className="flex-1 min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-extrabold text-lg flex-1">{step.title}</span>
            <Badge value={statusLabel} />
          </p>
          <p className="text-base leading-relaxed mt-2">{step.instruction}</p>
          <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>
            <b style={{ color: "var(--text)" }}>Expected:</b> {step.expected}
          </p>
          {step.updatedAt > 0 && (
            <p className="mono text-xs font-bold mt-2" style={{ color: "var(--faint)" }}>
              Marked {fmtTime(step.updatedAt)}{step.note ? ` · note: ${step.note}` : ""}
            </p>
          )}
          <div className="mt-3">
            <Field label={`Note for step ${index + 1} (optional)`}>
              <input {...FIELDS.markOwnerCheck.note} aria-label={`Note for step ${index + 1}`}
                value={note} placeholder="What actually happened on the phone"
                onChange={(e) => setNote(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Btn primary busy={markM.isPending} label={`Mark step ${index + 1} pass`}
              onClick={() => markM.mutate("pass")}>Pass</Btn>
            <Btn danger busy={markM.isPending} label={`Mark step ${index + 1} fail`}
              onClick={() => markM.mutate("fail")}>Fail</Btn>
            <Btn busy={markM.isPending} label={`Clear step ${index + 1} mark`}
              onClick={() => markM.mutate("unmarked")}>Clear</Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

export function OwnerPhoneCheckPack({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const q = useRound6();
  const qc = useQueryClient();
  const [confirmReset, setConfirmReset] = useState(false);
  const resetM = useMutation({
    mutationFn: () => api.resetOwnerChecks({ confirm: true }),
    onSuccess: (r) => { notify(r.message, true); setConfirmReset(false); qc.invalidateQueries({ queryKey: ["round6"] }); },
    onError: (e: Error) => notify(`Reset failed: ${e.message}`, false),
  });
  const d = q.data;
  return (
    <Card id="owner-phone-check">
      <SectionHead refCode="ROUND 6 TO 12 · OWNER PHONE CHECK PACK" title="Owner phone check pack"
        lead="Short checks to run on the real phone, in order, including the abuse, concurrency, load and growth packs. Mark each step pass or fail after you run it; marks persist here and survive prototype reset. A sandbox probe pass is not an owner phone pass."
        badge={d ? <Badge value={d.ownerCheckDone ? "PASS" : "NOT_VERIFIED"} big /> : undefined} />
      <PanelState q={q} label="owner phone check pack" />
      {d && (
        <>
          <div className="cg-inset p-4 mb-2">
            <p className="text-lg font-extrabold" style={{ color: d.ownerCheckDone ? "var(--green)" : "var(--amber)" }}>
              {d.ownerCheckDone
                ? "Owner check DONE: every step marked pass on the real phone."
                : "Owner check NOT DONE until the owner marks every step pass on his real phone."}
            </p>
            <p className="mono text-sm font-bold mt-1.5" style={{ color: "var(--dim)" }}>
              {d.ownerPassed} pass · {d.ownerFailed} fail · {d.ownerSteps.length - d.ownerMarked} not marked · of {d.ownerSteps.length} steps
            </p>
            <p className="mono text-sm font-bold mt-1.5" style={{ color: "var(--dim)" }}>
              Append-only mark history: {d.ownerHistoryTotal} recorded mark change(s). A fail overwritten
              by a pass, and marks cleared by a confirmed reset, stay in history instead of vanishing.
            </p>
            {d.ownerHistory.length > 0 && (
              <p className="text-sm leading-relaxed mt-1.5" style={{ color: "var(--faint)" }}>
                Latest: {d.ownerHistory[0]?.stepId} {d.ownerHistory[0]?.previousStatus} to {d.ownerHistory[0]?.status}
                {d.ownerHistory[0]?.note ? ` · ${d.ownerHistory[0].note}` : ""}
              </p>
            )}
          </div>
          {d.ownerSteps.map((step, i) => (
            <OwnerStepCard key={`${step.id}-${step.updatedAt}`} step={step} index={i} notify={notify} />
          ))}
          <div className="mt-5">
            {confirmReset ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Btn danger full busy={resetM.isPending} label="Confirm clear owner phone check pack"
                  onClick={() => resetM.mutate()}>Confirm clear all marks</Btn>
                <Btn full label="Cancel clear owner phone check pack" onClick={() => setConfirmReset(false)}>Cancel</Btn>
              </div>
            ) : (
              <Btn full label="Clear owner phone check pack" onClick={() => setConfirmReset(true)}>
                Clear all marks and run the pack again
              </Btn>
            )}
          </div>
        </>
      )}
    </Card>
  );
}

/* Phase 0 source reconciliation preparation: per item, the source needed,
   what the blueprint already states, what is missing, open conflicts, and
   an append-only slot to record received source text with date and
   verdict. Empty slots stay NOT VERIFIED. */
const VERDICT_LABEL: Record<string, string> = {
  not_recorded: "NOT VERIFIED",
  matched: "SOURCE RECORDED: MATCHED",
  conflict: "SOURCE RECORDED: CONFLICT",
  still_missing: "SOURCE RECORDED: STILL MISSING",
};
function ReconItemCard({ item, notify }: { item: ReconItem; notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [sourceText, setSourceText] = useState("");
  const [sourceDate, setSourceDate] = useState("");
  const [verdict, setVerdict] = useState<"matched" | "conflict" | "still_missing">("matched");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const recordM = useMutation({
    mutationFn: () => api.recordReconciliation({ itemId: item.id, sourceText, sourceDate, verdict, note }),
    onSuccess: (r) => {
      notify(r.message, r.ok !== false);
      if (r.ok !== false) { setSourceText(""); setNote(""); setError(""); }
      qc.invalidateQueries({ queryKey: ["round6"] });
    },
    onError: (e: Error) => setError(`Recording failed: ${e.message}`),
  });
  const submit = () => {
    if (!sourceText.trim()) { setError("Paste the received source text first. Empty slots stay NOT VERIFIED; no source is invented."); return; }
    if (!sourceDate) { setError("Set the source date: the date on the received document."); return; }
    setError("");
    recordM.mutate();
  };
  return (
    <details className="py-4" style={{ borderBottom: "1px solid var(--border)" }}>
      <summary aria-label={`Open reconciliation item ${item.title}`} className="flex flex-wrap items-center gap-2 py-1">
        <span className="font-extrabold text-lg flex-1">{item.title}</span>
        <Badge value={VERDICT_LABEL[item.latestVerdict] ?? item.latestVerdict} />
      </summary>
      <div className="mt-3 space-y-3 text-base leading-relaxed">
        <p><b>Source document needed:</b> <span style={{ color: "var(--dim)" }}>{item.needed}</span></p>
        <p><b>Blueprint already states:</b> <span style={{ color: "var(--dim)" }}>{item.blueprint}</span></p>
        <p><b>Still missing:</b> <span style={{ color: "var(--dim)" }}>{item.missing}</span></p>
        {item.conflict && (
          <p className="rounded-2xl px-4 py-3 font-semibold"
            style={{ color: "var(--amber)", background: "rgba(251,191,36,0.07)", border: "1px solid rgba(251,191,36,0.45)" }}>
            {item.conflict}
          </p>
        )}
      </div>
      {item.records.length > 0 && (
        <div className="mt-4">
          <h3 className="font-extrabold mb-2">Recorded source slots ({item.recordCount}, append-only)</h3>
          {item.records.map((r) => (
            <div key={r.id} className="cg-inset p-4 mb-2">
              <p className="flex flex-wrap items-center gap-2">
                <Badge value={VERDICT_LABEL[r.verdict] ?? r.verdict} />
                <span className="mono text-xs font-bold" style={{ color: "var(--faint)" }}>
                  source date {r.sourceDate} · recorded {fmtTime(r.createdAt)}
                </span>
              </p>
              <p className="mono text-xs leading-relaxed mt-2 whitespace-pre-wrap break-words" style={{ color: "var(--dim)" }}>
                {r.sourceText.length > 600 ? `${r.sourceText.slice(0, 600)}… (${r.sourceText.length} characters stored)` : r.sourceText}
              </p>
              {r.note && <p className="text-sm mt-2" style={{ color: "var(--dim)" }}>Note: {r.note}</p>}
            </div>
          ))}
        </div>
      )}
      <div className="mt-4">
        <Field label={`Received source text for ${item.title}`}>
          <textarea {...FIELDS.recordReconciliation.sourceText} aria-label={`Received source text for ${item.title}`}
            value={sourceText} rows={4} placeholder="Paste the exact received source text here. Nothing is invented for you."
            onChange={(e) => { setSourceText(e.target.value); setError(""); }}
            className="mono w-full rounded-xl px-3 py-3 text-sm leading-relaxed"
            style={{ background: "#0b1422", color: "var(--text)", border: "1px solid var(--border)" }} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label={`Source date for ${item.title}`}>
            <input type="date" aria-label={`Source date for ${item.title}`} value={sourceDate}
              onChange={(e) => { setSourceDate(e.target.value); setError(""); }} />
          </Field>
          <Field label={`Verdict for ${item.title}`}>
            <select aria-label={`Verdict for ${item.title}`} value={verdict}
              onChange={(e) => setVerdict(e.target.value as typeof verdict)}>
              <option value="matched">Matched: source confirms the blueprint</option>
              <option value="conflict">Conflict: source disagrees with the blueprint</option>
              <option value="still_missing">Still missing: source does not cover this</option>
            </select>
          </Field>
        </div>
        <Field label={`Reconciliation note for ${item.title} (optional)`}>
          <input {...FIELDS.recordReconciliation.note} aria-label={`Reconciliation note for ${item.title}`}
            value={note} placeholder="Where the source came from, what to check next"
            onChange={(e) => setNote(e.target.value)} />
        </Field>
        {error && <p className="text-sm font-bold mb-3" role="alert" style={{ color: "var(--red)" }}>{error}</p>}
        <Btn primary full busy={recordM.isPending} label={`Record source for ${item.title}`} onClick={submit}>
          Record source and verdict
        </Btn>
        <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
          Records are append-only; a correction is a new record. Recording a matched verdict is the
          owner record, not independent verification, and never upgrades the release state.
        </p>
      </div>
    </details>
  );
}

export function Phase0Reconciliation({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const q = useRound6();
  const d = q.data;
  return (
    <Card id="phase0-reconciliation">
      <SectionHead refCode="ROUND 6 · PHASE 0 SOURCE RECONCILIATION PREPARATION" title="Phase 0 reconciliation slots"
        lead="Every pending Phase 0 item with the source document needed, what the consolidated blueprint already states, and what is missing. When a source document arrives, record its exact text, date and verdict in the slot. Empty slots stay NOT VERIFIED and no source is invented."
        badge={<Badge value="NOT_READY" big />} />
      <PanelState q={q} label="Phase 0 reconciliation" />
      {d && (
        <>
          <div className="cg-inset p-4 mb-2">
            <p className="mono text-sm font-bold" style={{ color: "var(--dim)" }}>
              {d.reconRecorded} of {d.reconTotal} items have a recorded source slot ·{" "}
              {d.reconTotal - d.reconRecorded} still NOT VERIFIED · release state NOT READY
            </p>
            <p className="text-base leading-relaxed mt-2" style={{ color: "var(--amber)" }}>
              Open conflicts needing source: Candidate 153 dual status, and tokenomics unspecified.
              Neither is resolved by this product.
            </p>
          </div>
          {d.reconItems.map((item) => <ReconItemCard key={item.id} item={item} notify={notify} />)}
        </>
      )}
    </Card>
  );
}

/* Prototype signing key lifecycle: versioned keys, rotation, revocation,
   expiry, measured live exercise. Honest label: prototype keys only, not
   KMS or HSM, AT-15 and AT-16 stay NOT VERIFIED for production. */
function KeyRow({ k, notify }: { k: SigningKey; notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const revokeM = useMutation({
    mutationFn: () => api.revokePrototypeKey({ version: k.version }),
    onSuccess: (r) => { notify(r.message, r.ok !== false); setConfirmRevoke(false); qc.invalidateQueries(); },
    onError: (e: Error) => notify(`Revocation failed: ${e.message}`, false),
  });
  const statusLabel = k.status === "active" ? (k.expired ? "ACTIVE · EXPIRED" : "ACTIVE")
    : k.status === "retired" ? (k.expired ? "RETIRED · EXPIRED" : "RETIRED") : "REVOKED";
  return (
    <div className="py-4" style={{ borderBottom: "1px solid var(--border)" }}>
      <p className="flex flex-wrap items-center gap-2">
        <span className="mono font-extrabold" style={{ color: "var(--accent)" }}>v{k.version}</span>
        <span className="font-extrabold flex-1 break-all">{k.keyId}</span>
        <span className="mono inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap"
          style={{ color: statusColor(k.status), border: `1px solid color-mix(in srgb, ${statusColor(k.status)} 55%, transparent)`, background: `color-mix(in srgb, ${statusColor(k.status)} 13%, transparent)` }}>
          {statusLabel}
        </span>
      </p>
      <p className="mono text-xs font-bold leading-relaxed mt-1.5" style={{ color: "var(--faint)" }}>
        created {fmtTime(k.createdAt)} · expires {fmtTime(k.expiresAt)}
        {k.retiredAt > 0 ? ` · retired ${fmtTime(k.retiredAt)}` : ""}
        {k.revokedAt > 0 ? ` · revoked ${fmtTime(k.revokedAt)}` : ""}
        {" "}· {k.evidenceRecords} evidence records signed
      </p>
      <p className="text-sm leading-relaxed mt-1.5" style={{ color: "var(--dim)" }}>{k.note}</p>
      {k.status === "retired" && (
        <div className="mt-3">
          {confirmRevoke ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Btn danger full busy={revokeM.isPending} label={`Confirm revoke prototype key v${k.version}`}
                onClick={() => revokeM.mutate()}>Confirm revoke v{k.version}</Btn>
              <Btn full label={`Cancel revoke prototype key v${k.version}`} onClick={() => setConfirmRevoke(false)}>Cancel</Btn>
            </div>
          ) : (
            <Btn danger full label={`Revoke prototype key v${k.version}`} onClick={() => setConfirmRevoke(true)}>
              Revoke v{k.version} (compromise isolation)
            </Btn>
          )}
          <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
            Signatures dated at or after revocation are rejected. Historical signatures before
            revocation still verify, with the revocation named.
          </p>
        </div>
      )}
      {k.status === "active" && (
        <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
          Active key signs new evidence. Rotate to retire it; an active key cannot be revoked directly.
          {k.expired ? " This key is expired: the next evidence append rotates first, audited, because an expired key must never sign." : ""}
        </p>
      )}
    </div>
  );
}

export function KeyLifecyclePanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const q = useRound6();
  const qc = useQueryClient();
  const [checks, setChecks] = useState<string[]>([]);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const exerciseM = useMutation({
    mutationFn: () => api.exerciseKeyLifecycle({}),
    onSuccess: (r) => { setChecks(r.checks); notify(r.message, r.ok !== false); qc.invalidateQueries(); },
    onError: (e: Error) => notify(`Key lifecycle exercise failed to run: ${e.message}`, false),
  });
  const rotateM = useMutation({
    mutationFn: () => api.rotatePrototypeKey({}),
    onSuccess: (r) => { setChecks(r.checks); notify(r.message, r.ok !== false); setConfirmRotate(false); qc.invalidateQueries(); },
    onError: (e: Error) => notify(`Rotation failed: ${e.message}`, false),
  });
  const d = q.data;
  return (
    <Card id="key-lifecycle">
      <SectionHead refCode="ROUND 6 · PROTOTYPE KEY LIFECYCLE · AT-15 AND AT-16 PREPARATION" title="Signing key lifecycle (prototype)"
        lead="Versioned prototype signing keys with rotation, retirement, revocation and expiry, exercised live against real evidence. Honest label: these are prototype keys only. No key material exists, there is no KMS or HSM, and production AT-15 and AT-16 stay NOT VERIFIED."
        badge={<Badge value="NOT_VERIFIED" big />} />
      <PanelState q={q} label="signing key lifecycle" />
      {d && (
        <>
          <div className="cg-inset p-4 mb-4">
            <p className="mono text-sm font-bold" style={{ color: "var(--dim)" }}>
              active prototype key v{d.activeKeyVersion} · {d.signingKeys.length} key versions in the registry ·
              exported bundles carry this registry so the independent verifier rechecks rotation,
              revocation and expiry from the bundle alone
            </p>
          </div>
          <Btn primary full busy={exerciseM.isPending} label="Run key lifecycle exercise"
            onClick={() => exerciseM.mutate()}>
            {exerciseM.isPending ? "Exercising rotation, revocation and expiry…" : "Run key lifecycle exercise (rotation, revoked, expired)"}
          </Btn>
          <div className="mt-3">
            {confirmRotate ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Btn danger full busy={rotateM.isPending} label="Confirm rotate prototype signing key"
                  onClick={() => rotateM.mutate()}>Confirm rotate active key</Btn>
                <Btn full label="Cancel rotate prototype signing key" onClick={() => setConfirmRotate(false)}>Cancel</Btn>
              </div>
            ) : (
              <Btn full label="Rotate prototype signing key" onClick={() => setConfirmRotate(true)}>
                Rotate active prototype key
              </Btn>
            )}
          </div>
          {checks.length > 0 && (
            <div className="rounded-2xl p-5 mt-4" role="status"
              style={{ background: "var(--surface2)", border: "1.5px solid var(--border-bright)" }}>
              <h3 className="font-extrabold text-lg mb-2">Measured key lifecycle checks</h3>
              <ul className="space-y-2">
                {checks.map((c) => (
                  <li key={c} className="text-base leading-relaxed"
                    style={{ color: c.startsWith("FAIL") ? "var(--red)" : "var(--text)" }}>{c}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-2">
            {[...d.signingKeys].reverse().map((k) => <KeyRow key={k.id} k={k} notify={notify} />)}
          </div>
        </>
      )}
    </Card>
  );
}
