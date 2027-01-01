import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { Badge, Btn, Card, EmptyState, Field, SectionHead, fmtTime } from "./ui";

/* Round 8 panel: incident response and recovery assurance drill plus the
   searchable incident register. The drill runs through the real pipeline
   server-side: tamper detection, quarantine, blocked protected action,
   failed recovery staying quarantined, encrypted backup restore with
   quarantine held, verification, NORMAL only after every check passes.
   Passphrases live only in these inputs until submit and are cleared
   after every attempt. The register survives backup restore and reset;
   no incident closes without verification evidence. */

const FIELDS = actionFields<typeof Actions>();
type DrillResult = ApiResponse<typeof api, "runIncidentDrill">;
type Incident = ApiResponse<typeof api, "searchIncidents">["items"][number];

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function StepsList({ title, steps }: { title: string; steps: string[] }) {
  if (!steps.length) return null;
  return (
    <div className="rounded-2xl p-5 mt-4" role="status"
      style={{ background: "var(--surface2)", border: "1.5px solid var(--border-bright)" }}>
      <h3 className="font-extrabold text-lg mb-2">{title}</h3>
      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={`${i}-${s.slice(0, 40)}`} className="text-base leading-relaxed break-words"
            style={{ color: s.includes("FAIL") || s.includes("DEFECT") ? "var(--red)" : "var(--text)" }}>{s}</li>
        ))}
      </ol>
    </div>
  );
}

function CompleteRecoveryForm({ incident, drillBackup, notify }: {
  incident: Incident;
  drillBackup: { incidentId: string; backupText: string; filename: string } | null;
  notify: (text: string, ok: boolean) => void;
}) {
  const qc = useQueryClient();
  const held = drillBackup && drillBackup.incidentId === incident.id ? drillBackup : null;
  const [backupText, setBackupText] = useState(held?.backupText ?? "");
  const [fileName, setFileName] = useState(held ? `${held.filename} (held from the drill)` : "");
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState<DrillResult | null>(null);
  const completeM = useMutation({
    mutationFn: () => api.completeIncidentRecovery({ incidentId: incident.id, backupText, passphrase }),
    onSuccess: (r) => {
      setResult(r);
      setConfirm(false);
      notify(r.message, r.ok);
      qc.invalidateQueries();
    },
    onError: (e: Error) => setError(`Recovery completion failed to run: ${e.message}`),
    onSettled: () => setPassphrase(""),
  });
  const validate = () => {
    if (!backupText.trim()) { setError("Load the encrypted drill backup file first, or run the failed recovery drill above so the backup is held here. Empty input cannot recover the incident."); return false; }
    if (passphrase.length < 8) { setError("Enter the backup passphrase (at least 8 characters). A wrong passphrase is rejected and the system stays QUARANTINED."); return false; }
    setError("");
    return true;
  };
  return (
    <div className="mt-4">
      <h4 className="font-extrabold">Complete recovery for {incident.code}</h4>
      <p className="text-base leading-relaxed mt-1 mb-3" style={{ color: "var(--dim)" }}>
        Restore the encrypted drill backup (or any last-known-good encrypted backup) with
        quarantine held. Chain, checkpoint, Proof and recovery assurance are verified before
        NORMAL is granted; any failure stays QUARANTINED and is recorded on the timeline.
      </p>
      <label className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 font-extrabold text-base cursor-pointer mb-3"
        style={{ background: "linear-gradient(180deg, #122036 0%, #0c1626 100%)", color: "var(--text)", border: "1px solid var(--border-bright)" }}>
        {`Load recovery backup file for ${incident.code}`}
        <input type="file" aria-label={`Load recovery backup file for ${incident.code}`}
          accept=".json,application/json" className="sr-only"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setBackupText(await file.text());
            setFileName(file.name);
            setResult(null);
            setError("");
            setConfirm(false);
            notify(`Recovery backup file ${file.name} loaded for ${incident.code}. Enter its passphrase and confirm recovery.`, true);
          }} />
      </label>
      {fileName && (
        <p className="mono text-xs font-bold mb-3 break-all" style={{ color: "var(--dim)" }} role="status">
          Loaded: {fileName} · {backupText.length.toLocaleString()} characters
        </p>
      )}
      <Field label={`Recovery backup JSON for ${incident.code} (or paste it)`}>
        <textarea {...FIELDS.completeIncidentRecovery.backupText}
          aria-label={`Recovery backup JSON for ${incident.code}`}
          value={backupText} rows={3} placeholder="Paste the encrypted backup file content here"
          onChange={(e) => { setBackupText(e.target.value); setError(""); setConfirm(false); }}
          className="mono w-full rounded-xl px-3 py-3 text-xs leading-relaxed"
          style={{ background: "#0b1422", color: "var(--text)", border: "1px solid var(--border)" }} />
      </Field>
      <Field label={`Recovery passphrase for ${incident.code}`}>
        <input {...FIELDS.completeIncidentRecovery.passphrase} type="password"
          aria-label={`Recovery passphrase for ${incident.code}`} autoComplete="current-password"
          value={passphrase} placeholder="Passphrase set when the backup was made"
          onChange={(e) => { setPassphrase(e.target.value); setError(""); }} />
      </Field>
      {error && <p className="text-sm font-bold mb-3" role="alert" style={{ color: "var(--red)" }}>{error}</p>}
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn danger full busy={completeM.isPending} label={`Confirm complete recovery ${incident.code}`}
            onClick={() => { if (validate()) completeM.mutate(); }}>
            {completeM.isPending ? "Restoring and verifying…" : `Confirm recovery: restore and verify ${incident.code}`}
          </Btn>
          <Btn full label={`Cancel complete recovery ${incident.code}`} onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label={`Complete recovery ${incident.code}`}
          onClick={() => { if (validate()) setConfirm(true); }}>
          Complete recovery with encrypted backup
        </Btn>
      )}
      {result && (
        <>
          <p className="text-base font-bold leading-relaxed mt-4" role="status"
            style={{ color: result.ok ? "var(--green)" : "var(--red)" }}>
            {result.code}: {result.message}
          </p>
          <StepsList title={`Recovery steps for ${incident.code}`} steps={result.steps} />
        </>
      )}
    </div>
  );
}

function IncidentCard({ incident, drillBackup, notify }: {
  incident: Incident;
  drillBackup: { incidentId: string; backupText: string; filename: string } | null;
  notify: (text: string, ok: boolean) => void;
}) {
  const qc = useQueryClient();
  const [closeResult, setCloseResult] = useState<{ ok: boolean; code: string; message: string; checks: string[] } | null>(null);
  const [closeNote, setCloseNote] = useState("");
  const closeM = useMutation({
    mutationFn: () => api.closeIncident({ incidentId: incident.id, note: closeNote }),
    onSuccess: (r) => {
      setCloseResult(r);
      notify(r.message, r.ok);
      qc.invalidateQueries();
    },
    onError: (e: Error) => notify(`Close failed to run: ${e.message}`, false),
  });
  const open = incident.status === "OPEN" || incident.status === "QUARANTINED" || incident.status === "RECOVERING";
  return (
    <div className="cg-inset p-4 mb-4">
      <p className="flex flex-wrap items-center gap-2">
        <span className="mono font-extrabold text-lg" style={{ color: "var(--accent)" }}>{incident.code}</span>
        <Badge value={incident.status} big />
        <span className="mono text-xs font-bold" style={{ color: "var(--faint)" }}>
          opened {fmtTime(incident.openedAt)}{incident.closedAt ? ` · closed ${fmtTime(incident.closedAt)}` : ""}
        </span>
      </p>
      <p className="text-base leading-relaxed mt-2"><b>Trigger:</b> <span style={{ color: "var(--dim)" }}>{incident.trigger}</span></p>
      {incident.detectionEvidence && (
        <p className="text-base leading-relaxed mt-2"><b>Detection evidence:</b> <span style={{ color: "var(--dim)" }}>{incident.detectionEvidence}</span></p>
      )}
      <p className="text-base leading-relaxed mt-2"><b>Recovery path:</b> <span style={{ color: "var(--dim)" }}>{incident.recoveryPath}</span></p>
      <p className="mono text-xs font-bold leading-relaxed mt-2 break-all" style={{ color: "var(--faint)" }}>
        backup {incident.backupId || "none"} · checkpoint {incident.checkpointRef || "none"} · tampered seq {incident.tamperedSeq || "none"} · blocked authorization {incident.blockedAuthorizationId || "none"}
      </p>
      {incident.transitions.length > 0 && (
        <div className="mt-3">
          <h4 className="font-extrabold mb-1">State transitions</h4>
          {incident.transitions.map((t, i) => (
            <p key={`${i}-${t.at}`} className="text-sm leading-relaxed" style={{ color: "var(--dim)" }}>
              <span className="mono font-bold" style={{ color: "var(--text)" }}>{t.from} to {t.to}</span>
              {" · "}{fmtTime(t.at)} · {t.reason}
            </p>
          ))}
        </div>
      )}
      <details className="mt-3">
        <summary aria-label={`Open timeline for ${incident.code}`}
          className="inline-flex items-center gap-1 font-bold" style={{ color: "var(--accent)", minHeight: "2.75rem" }}>
          Timeline ({incident.timeline.length} entries)
        </summary>
        <ol className="space-y-2 mt-2">
          {incident.timeline.map((t, i) => (
            <li key={`${i}-${t.at}-${t.event}`} className="text-sm leading-relaxed break-words" style={{ color: "var(--dim)" }}>
              <span className="mono font-bold" style={{ color: "var(--text)" }}>{t.event}</span>
              {" · "}{fmtTime(t.at)} · state {t.state} · {t.detail}
            </li>
          ))}
        </ol>
      </details>
      {incident.verification.length > 0 && (
        <details className="mt-1">
          <summary aria-label={`Open verification results for ${incident.code}`}
            className="inline-flex items-center gap-1 font-bold" style={{ color: "var(--accent)", minHeight: "2.75rem" }}>
            Verification results ({incident.verification.filter((c) => c.startsWith("PASS")).length} PASS, {incident.verification.filter((c) => c.startsWith("FAIL")).length} FAIL)
          </summary>
          <ul className="space-y-2 mt-2">
            {incident.verification.map((c, i) => (
              <li key={`${i}-${c.slice(0, 40)}`} className="text-sm leading-relaxed break-words"
                style={{ color: c.startsWith("FAIL") ? "var(--red)" : "var(--dim)" }}>{c}</li>
            ))}
          </ul>
        </details>
      )}
      {incident.closeVerdict && (
        <p className="text-base leading-relaxed mt-3" style={{ color: "var(--green)" }}>
          <b>Close verdict:</b> {incident.closeVerdict}
        </p>
      )}
      {open && (
        <CompleteRecoveryForm incident={incident} drillBackup={drillBackup} notify={notify} />
      )}
      {incident.status !== "CLOSED" && (
        <div className="mt-4">
          <Field label={`Close note for ${incident.code} (optional, exact text)`}>
            <input {...FIELDS.closeIncident.note} aria-label={`Close note for ${incident.code}`}
              value={closeNote} placeholder="Exact note, single spaces only, no padding"
              onChange={(e) => setCloseNote(e.target.value)} />
          </Field>
          <Btn full busy={closeM.isPending} label={`Close incident ${incident.code}`}
            onClick={() => closeM.mutate()}>
            {closeM.isPending ? "Re-verifying before close…" : `Close incident ${incident.code} (verification evidence required)`}
          </Btn>
          {incident.status !== "RECOVERED" && (
            <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--amber)" }}>
              This incident is {incident.status}, not RECOVERED. Closing now will be rejected:
              no incident can be closed without verification evidence, and the rejection is recorded.
            </p>
          )}
        </div>
      )}
      {closeResult && (
        <>
          <p className="text-base font-bold leading-relaxed mt-3" role="status"
            style={{ color: closeResult.ok ? "var(--green)" : "var(--red)" }}>
            {closeResult.code}: {closeResult.message}
          </p>
          <StepsList title={`Close verification for ${incident.code}`} steps={closeResult.checks} />
        </>
      )}
    </div>
  );
}

export function IncidentPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState("");
  const [confirmMode, setConfirmMode] = useState<"" | "full" | "failed_recovery">("");
  const [drillResult, setDrillResult] = useState<DrillResult | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const registerQ = useQuery({
    queryKey: ["incidents", query, status, page],
    queryFn: () => api.searchIncidents({ query, status, page, pageSize: 5 }),
  });
  const drillM = useMutation({
    mutationFn: (mode: "full" | "failed_recovery") => api.runIncidentDrill({ passphrase, mode }),
    onSuccess: (r) => {
      setDrillResult(r);
      setConfirmMode("");
      notify(r.message, r.ok);
      qc.invalidateQueries();
    },
    onError: (e: Error) => setError(`Incident drill failed to run: ${e.message}`),
    onSettled: () => setPassphrase(""),
  });
  const validate = () => {
    if (passphrase.length < 8) {
      setError("Set a drill passphrase of at least 8 characters. It encrypts the last-known-good backup and is never stored.");
      return false;
    }
    setError("");
    return true;
  };
  const d = registerQ.data;
  const drillBackup = drillResult && drillResult.backupText
    ? { incidentId: drillResult.incidentId, backupText: drillResult.backupText, filename: drillResult.filename }
    : null;
  return (
    <Card id="incident-response">
      <SectionHead refCode="ROUND 8 · INCIDENT RESPONSE AND RECOVERY ASSURANCE"
        title="Incident drill and register"
        lead="One measured incident through the real pipeline: last-known-good encrypted backup, evidence tamper detected by CIRCUITGUARD Proof, system QUARANTINED, protected action blocked, failed recovery staying quarantined, then encrypted backup restore with quarantine held and chain, checkpoint, Proof and recovery assurance verified before NORMAL. Any failed check stays QUARANTINED and is shown, never silently NORMAL. The register is append-only and survives backup restore and prototype reset; no incident closes without verification evidence. Release state remains NOT READY."
        badge={d ? <Badge value={d.operationalState} big /> : undefined} />
      {d && (
        <div className="cg-inset p-4 mb-5">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-extrabold flex-1">Operational state and register</span>
            <Badge value={d.operationalState} />
          </p>
          <p className="mono text-sm font-bold leading-relaxed mt-2" style={{ color: "var(--dim)" }}>
            {d.counts.total} incidents · {d.counts.open} open · {d.counts.quarantined} quarantined · {d.counts.recovered} recovered awaiting close · {d.counts.closed} closed
          </p>
          {d.operationalState === "QUARANTINED" && (
            <p className="text-base leading-relaxed mt-2" style={{ color: "var(--red)" }}>
              System is QUARANTINED: protected actions are blocked. Complete recovery from the
              register below with the encrypted backup and its passphrase.
            </p>
          )}
        </div>
      )}

      <h3 className="font-extrabold text-lg">Run the incident drill</h3>
      <p className="text-base leading-relaxed mt-1 mb-4" style={{ color: "var(--dim)" }}>
        The full drill recovers to NORMAL only after every verification check passes. The failed
        recovery drill stops after a wrong-passphrase restore is rejected: the system stays
        QUARANTINED with the incident open, so you can complete recovery from the register and
        prove closure without verification evidence is rejected. Both drills tamper with internal
        test evidence through the labelled test control and restore from the encrypted backup, so
        no state is lost. Download the drill backup file after either run.
      </p>
      <Field label="Incident drill passphrase">
        <input {...FIELDS.runIncidentDrill.passphrase} type="password"
          aria-label="Incident drill passphrase" autoComplete="new-password"
          value={passphrase} placeholder="At least 8 characters, never stored"
          onChange={(e) => { setPassphrase(e.target.value); setError(""); }} />
      </Field>
      {error && <p className="text-sm font-bold mb-3" role="alert" style={{ color: "var(--red)" }}>{error}</p>}
      {confirmMode ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn danger full busy={drillM.isPending}
            label={confirmMode === "full" ? "Confirm run incident drill" : "Confirm run failed recovery drill"}
            onClick={() => { if (validate()) drillM.mutate(confirmMode); }}>
            {drillM.isPending
              ? "Running tamper, quarantine, block and recovery…"
              : confirmMode === "full"
                ? "Confirm run incident drill"
                : "Confirm run failed recovery drill (stays QUARANTINED)"}
          </Btn>
          <Btn full label="Cancel incident drill" onClick={() => setConfirmMode("")}>Cancel</Btn>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full label="Run incident drill"
            onClick={() => { if (validate()) setConfirmMode("full"); }}>
            Run incident drill (recover to NORMAL)
          </Btn>
          <Btn full label="Run failed recovery drill"
            onClick={() => { if (validate()) setConfirmMode("failed_recovery"); }}>
            Run failed recovery drill (stays QUARANTINED)
          </Btn>
        </div>
      )}
      {drillResult && (
        <>
          <p className="text-base font-bold leading-relaxed mt-4" role="status"
            style={{ color: drillResult.ok ? "var(--green)" : "var(--red)" }}>
            {drillResult.code}: {drillResult.message}
          </p>
          <p className="mono text-xs font-bold leading-relaxed mt-2 break-words" style={{ color: "var(--dim)" }}>
            incident {drillResult.incidentCode || "none"} · operational state {drillResult.operationalState}
            {drillResult.blockedDecision ? ` · protected action during quarantine: ${drillResult.blockedDecision}` : ""}
          </p>
          <StepsList title="Measured incident drill steps" steps={drillResult.steps} />
          {drillResult.backupText && (
            <div className="mt-4">
              <Btn full label="Download incident drill backup file"
                onClick={() => downloadText(drillResult.filename, drillResult.backupText)}>
                Download incident drill backup file ({drillResult.filename})
              </Btn>
              <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
                Keep this file with the drill passphrase kept separately. It is the recovery path
                for completing recovery from the register.
              </p>
            </div>
          )}
        </>
      )}

      <h3 className="font-extrabold text-lg mt-8">Incident register</h3>
      <p className="text-base leading-relaxed mt-1 mb-4" style={{ color: "var(--dim)" }}>
        Every incident with trigger, detection evidence, state transitions, timeline, recovery
        path, verification results and close verdict. Search runs on the server with real totals.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Search incidents">
          <input {...FIELDS.searchIncidents.query} aria-label="Search incidents" value={query}
            placeholder="Code, trigger, detection, verdict…"
            onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
        </Field>
        <Field label="Incident status filter">
          <select aria-label="Incident status filter" value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="OPEN">OPEN</option>
            <option value="QUARANTINED">QUARANTINED</option>
            <option value="RECOVERING">RECOVERING</option>
            <option value="RECOVERED">RECOVERED</option>
            <option value="CLOSED">CLOSED</option>
          </select>
        </Field>
      </div>
      {registerQ.isPending && (
        <p className="text-base font-semibold" role="status" style={{ color: "var(--dim)" }}>Loading incident register…</p>
      )}
      {registerQ.error && (
        <div>
          <p className="text-base font-bold" role="alert" style={{ color: "var(--red)" }}>
            Failed to load incident register: {registerQ.error.message}
          </p>
          <div className="mt-3"><Btn full label="Retry loading incident register" onClick={() => registerQ.refetch()}>Retry</Btn></div>
        </div>
      )}
      {d && d.items.length === 0 && (
        <EmptyState text={d.counts.total === 0
          ? "No incidents recorded yet. Run the incident drill above: detection, quarantine, blocked action, failed recovery, verified restore and closure will be recorded here."
          : "No incidents match this search. Clear the search or status filter to see the full register."} />
      )}
      {d && d.items.map((incident) => (
        <IncidentCard key={`${incident.id}-${incident.updatedAt}`} incident={incident}
          drillBackup={drillBackup} notify={notify} />
      ))}
      {d && d.total > 0 && (
        <div className="flex flex-wrap items-center gap-3 mt-2">
          <Btn label="Previous incidents page" disabled={page <= 1}
            onClick={() => setPage(Math.max(1, page - 1))}>Previous</Btn>
          <p className="mono text-sm font-bold flex-1 text-center" style={{ color: "var(--dim)" }}>
            Page {d.page} of {d.totalPages} · {d.total} matching incidents
          </p>
          <Btn label="Next incidents page" disabled={page >= d.totalPages}
            onClick={() => setPage(Math.min(d.totalPages, page + 1))}>Next</Btn>
        </div>
      )}
    </Card>
  );
}
