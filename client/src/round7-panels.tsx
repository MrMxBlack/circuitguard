import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { Badge, Btn, Card, Field, SectionHead } from "./ui";

/* Round 7 panel: encrypted backup, all-or-nothing restore and the guided
   AT-18 restore drill. Passphrases live only in these inputs until submit,
   are cleared after every attempt, and are never shown back or stored. */

const FIELDS = actionFields<typeof Actions>();
type BackupState = ApiResponse<typeof api, "getBackupState">;
type RestoreResult = ApiResponse<typeof api, "restoreEncryptedBackup">;
type DrillResult = ApiResponse<typeof api, "runBackupRestoreDrill">;

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  /* Round 16: exact-limit files can take longer than a few seconds to
     save on a phone, so the blob URL stays alive for a minute. */
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function countsLine(c: BackupState["counts"]): string {
  return `${c.agents} agents · ${c.delegations} delegations · ${c.policies} policies · ${c.resources} resources · ${c.resourceVersions} resource versions · ${c.authorizations} authorizations · ${c.approvals} approvals · ${c.executions} executions · ${c.evidence} evidence · ${c.auditEvents} audit · ${c.checkpoints} checkpoints · ${c.signingKeys} key versions · ${c.ownerChecks} owner checks · ${c.reconciliationRecords} reconciliation records`;
}
function ChecksList({ title, checks }: { title: string; checks: string[] }) {
  if (!checks.length) return null;
  return (
    <div className="rounded-2xl p-5 mt-4" role="status"
      style={{ background: "var(--surface2)", border: "1.5px solid var(--border-bright)" }}>
      <h3 className="font-extrabold text-lg mb-2">{title}</h3>
      <ul className="space-y-2">
        {checks.map((c) => (
          <li key={c} className="text-base leading-relaxed break-words"
            style={{ color: c.startsWith("FAIL") ? "var(--red)" : "var(--text)" }}>{c}</li>
        ))}
      </ul>
    </div>
  );
}

export function BackupRestorePanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const stateQ = useQuery({ queryKey: ["backup-state"], queryFn: () => api.getBackupState({}) });
  const [exportPass, setExportPass] = useState("");
  const [exportConfirm, setExportConfirm] = useState("");
  const [exportError, setExportError] = useState("");
  const [restoreText, setRestoreText] = useState("");
  const [restoreFileName, setRestoreFileName] = useState("");
  /* Round 16 (S-51): loaded backup text is held in memory and counted,
     never rendered into the textarea. Rendering up to 8,000,000
     characters into a textarea can freeze the phone on the exact
     transport path S-50 measures. Paste mode stays editable. */
  const [restoreLoadedSource, setRestoreLoadedSource] = useState("");
  const [restorePass, setRestorePass] = useState("");
  const [restoreError, setRestoreError] = useState("");
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [restoreResult, setRestoreResult] = useState<RestoreResult | null>(null);
  const [drillPass, setDrillPass] = useState("");
  const [drillError, setDrillError] = useState("");
  const [confirmDrill, setConfirmDrill] = useState(false);
  const [drillResult, setDrillResult] = useState<DrillResult | null>(null);

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["backup-state"] });
    qc.invalidateQueries({ queryKey: ["round6"] });
    qc.invalidateQueries();
  };
  const exportM = useMutation({
    mutationFn: (passphrase: string) => api.exportEncryptedBackup({ passphrase }),
    onSuccess: (r) => {
      downloadText(r.filename, r.backupText);
      notify(r.message, r.chainOk);
      invalidateAll();
    },
    onError: (e: Error) => setExportError(`Backup export failed: ${e.message}`),
    onSettled: () => { setExportPass(""); setExportConfirm(""); },
  });
  const restoreM = useMutation({
    mutationFn: (args: { backupText: string; passphrase: string }) => api.restoreEncryptedBackup({ ...args, confirm: true }),
    onSuccess: (r) => {
      setRestoreResult(r);
      setConfirmRestore(false);
      notify(r.message, r.ok);
      if (r.ok) invalidateAll();
    },
    onError: (e: Error) => setRestoreError(`Restore failed to run: ${e.message}`),
    onSettled: () => setRestorePass(""),
  });
  const drillM = useMutation({
    mutationFn: (passphrase: string) => api.runBackupRestoreDrill({ passphrase }),
    onSuccess: (r) => {
      setDrillResult(r);
      setConfirmDrill(false);
      notify(r.message, r.ok);
      invalidateAll();
    },
    onError: (e: Error) => setDrillError(`Restore drill failed to run: ${e.message}`),
    onSettled: () => setDrillPass(""),
  });

  const submitExport = () => {
    if (exportPass.length < 8) { setExportError("Set a backup passphrase of at least 8 characters. It is never stored and cannot be recovered."); return; }
    if (exportPass !== exportConfirm) { setExportError("Passphrases do not match. Type the same passphrase twice; it will not be shown back."); return; }
    setExportError("");
    exportM.mutate(exportPass);
  };
  const submitRestore = () => {
    if (!restoreText.trim()) { setRestoreError("Load the encrypted backup file first. Empty input cannot be restored."); return; }
    if (restorePass.length < 8) { setRestoreError("Enter the backup passphrase (at least 8 characters). A wrong passphrase is rejected before any state change."); return; }
    setRestoreError("");
    setRestoreResult(null);
    restoreM.mutate({ backupText: restoreText, passphrase: restorePass });
  };
  const submitDrill = () => {
    if (drillPass.length < 8) { setDrillError("Set a drill passphrase of at least 8 characters. It encrypts the drill backup and is never stored."); return; }
    setDrillError("");
    setDrillResult(null);
    drillM.mutate(drillPass);
  };

  const d = stateQ.data;
  return (
    <Card id="backup-restore">
      <SectionHead refCode="ROUND 7 · ENCRYPTED BACKUP AND RESTORE · AT-18 PREPARATION"
        title="Encrypted backup and restore drill"
        lead="Full prototype state encrypted with AES-256-GCM under a passphrase you set at export time: agents, delegations, policies, resources and version history, authorizations, approvals, executions, evidence chain, checkpoints, audit, signing key registry metadata (no secret key material exists), owner phone check marks and Phase 0 reconciliation records. Restore is all or nothing. Honest label: production backup infrastructure does not exist, so AT-18 stays NOT VERIFIED."
        badge={<Badge value="NOT_VERIFIED" big />} />
      {stateQ.isPending && <p className="text-base font-semibold" role="status" style={{ color: "var(--dim)" }}>Loading backup state…</p>}
      {stateQ.error && (
        <div>
          <p className="text-base font-bold" role="alert" style={{ color: "var(--red)" }}>
            Failed to load backup state: {stateQ.error.message}
          </p>
          <div className="mt-3"><Btn full label="Retry loading backup state" onClick={() => stateQ.refetch()}>Retry</Btn></div>
        </div>
      )}
      {d && (
        <div className="cg-inset p-4 mb-5">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-extrabold flex-1">Current state ready to back up</span>
            <Badge value={d.operationalState} />
            <Badge value={d.chainOk ? "VERIFIED" : "INVALID"} />
          </p>
          <p className="mono text-sm font-bold leading-relaxed mt-2 break-words" style={{ color: "var(--dim)" }}>
            {countsLine(d.counts)}
          </p>
          <p className="mono text-xs font-bold leading-relaxed mt-2 break-all" style={{ color: "var(--faint)" }}>
            chain head {d.chainHead.slice(0, 24)}… · checkpoint {d.checkpointRef || "none yet, created at export"}
            {d.checkpointSeq ? ` at seq ${d.checkpointSeq}` : ""} · {d.buildVersion}
          </p>
          <p className="text-base leading-relaxed mt-2" style={{ color: d.chainOk ? "var(--dim)" : "var(--red)" }}>
            {d.chainOk ? d.chainReason : `Chain broken: ${d.chainReason} A backup of a broken chain will be rejected at restore.`}
          </p>
          <p className="text-base leading-relaxed mt-2" style={{ color: d.drillMeasured ? "var(--green)" : "var(--amber)" }}>
            {d.drillMeasured
              ? "Measured restore drill exists in audit. AT-18 detail in Tests is measured from it; production backup stays NOT VERIFIED."
              : "Restore drill NOT RUN in this state yet. Run the guided drill below to measure AT-18 honestly."}
          </p>
        </div>
      )}

      <h3 className="font-extrabold text-lg">Export encrypted backup</h3>
      <p className="text-base leading-relaxed mt-1 mb-4" style={{ color: "var(--dim)" }}>
        The downloaded file carries a plaintext manifest (counts, chain head, checkpoint reference,
        created time, build version, NOT READY) bound to the ciphertext, so altering the manifest
        fails decryption. The passphrase is never stored, never shown, and cannot be recovered.
        Keep it separately from the file.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Backup passphrase">
          <input {...FIELDS.exportEncryptedBackup.passphrase} type="password"
            aria-label="Backup passphrase" autoComplete="new-password"
            value={exportPass} placeholder="At least 8 characters"
            onChange={(e) => { setExportPass(e.target.value); setExportError(""); }} />
        </Field>
        <Field label="Repeat backup passphrase">
          <input type="password" aria-label="Repeat backup passphrase" autoComplete="new-password"
            value={exportConfirm} placeholder="Same passphrase again"
            onChange={(e) => { setExportConfirm(e.target.value); setExportError(""); }} />
        </Field>
      </div>
      {exportError && <p className="text-sm font-bold mb-3" role="alert" style={{ color: "var(--red)" }}>{exportError}</p>}
      <Btn primary full busy={exportM.isPending} label="Download encrypted backup" onClick={submitExport}>
        {exportM.isPending ? "Encrypting backup…" : "Download encrypted backup"}
      </Btn>

      <h3 className="font-extrabold text-lg mt-8">Restore encrypted backup</h3>
      <p className="text-base leading-relaxed mt-1 mb-4" style={{ color: "var(--dim)" }}>
        Restore replaces every backed-up table, including owner phone check marks and reconciliation
        records, with the backup versions, in one batch. The incident register is preserved across
        restore, because an incident must survive its own recovery path. Wrong passphrase or a corrupted or tampered file is
        rejected before any state change, never partially restored. Failure-simulation flags reset
        healthy and operational state returns NORMAL after a verified restore.
      </p>
      <label className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 font-extrabold text-base cursor-pointer mb-3"
        style={{ background: "linear-gradient(180deg, #122036 0%, #0c1626 100%)", color: "var(--text)", border: "1px solid var(--border-bright)" }}>
        Load encrypted backup file
        <input type="file" aria-label="Load encrypted backup file" accept=".json,application/json" className="sr-only"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            /* Round 16 (S-51): byte-size guard before reading the file
               into phone memory; exact character limit is enforced by
               the restore request schema before any state change. */
            if (file.size > 32000000) {
              setRestoreError(`Encrypted backup file ${file.name} is ${file.size.toLocaleString()} bytes, beyond the 32,000,000 byte pre-read guard, so it was not read into phone memory. The restore limit is exactly 8,000,000 characters.`);
              return;
            }
            const text = await file.text();
            setRestoreText(text);
            setRestoreFileName(file.name);
            setRestoreLoadedSource(`Encrypted backup file ${file.name} loaded (${text.length.toLocaleString()} characters, held in memory, not rendered)`);
            setRestoreResult(null);
            setRestoreError("");
            setConfirmRestore(false);
            notify(`Encrypted backup file ${file.name} loaded: ${text.length.toLocaleString()} characters. Enter its passphrase and confirm restore.`, true);
          }} />
      </label>
      {restoreFileName && (
        <p className="mono text-xs font-bold mb-3 break-all" style={{ color: "var(--dim)" }} role="status">
          Loaded: {restoreFileName} · {restoreText.length.toLocaleString()} characters
        </p>
      )}
      {restoreLoadedSource ? (
        <div className="cg-inset p-4 mb-4">
          <p className="mono text-sm font-bold leading-relaxed break-words" role="status" style={{ color: "var(--dim)" }}>
            {restoreLoadedSource}
          </p>
          <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--faint)" }}>
            Loaded text is never rendered into an editor, so an exact-limit file cannot freeze
            the phone screen. Enter the passphrase below, or clear it to paste instead.
          </p>
          <div className="mt-3">
            <Btn full label="Clear loaded backup input" onClick={() => {
              setRestoreText(""); setRestoreFileName(""); setRestoreLoadedSource("");
              setRestoreResult(null); setRestoreError(""); setConfirmRestore(false);
            }}>Clear loaded backup and paste instead</Btn>
          </div>
        </div>
      ) : (
        <Field label="Encrypted backup JSON (or paste it)">
          <textarea {...FIELDS.restoreEncryptedBackup.backupText} aria-label="Encrypted backup JSON"
            value={restoreText} rows={4} placeholder="Paste the encrypted backup file content here"
            onChange={(e) => {
              const text = e.target.value;
              setRestoreText(text); setRestoreError(""); setConfirmRestore(false);
              if (text.length > 200000) {
                setRestoreLoadedSource(`Pasted backup held in memory (${text.length.toLocaleString()} characters, not rendered)`);
              }
            }}
            className="mono w-full rounded-xl px-3 py-3 text-xs leading-relaxed"
            style={{ background: "#0b1422", color: "var(--text)", border: "1px solid var(--border)" }} />
        </Field>
      )}
      <Field label="Restore passphrase">
        <input {...FIELDS.restoreEncryptedBackup.passphrase} type="password"
          aria-label="Restore passphrase" autoComplete="current-password"
          value={restorePass} placeholder="Passphrase set at export time"
          onChange={(e) => { setRestorePass(e.target.value); setRestoreError(""); }} />
      </Field>
      {restoreError && <p className="text-sm font-bold mb-3" role="alert" style={{ color: "var(--red)" }}>{restoreError}</p>}
      {confirmRestore ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn danger full busy={restoreM.isPending} label="Confirm restore encrypted backup" onClick={submitRestore}>
            {restoreM.isPending ? "Validating and restoring…" : "Confirm restore: replace all state"}
          </Btn>
          <Btn full label="Cancel restore encrypted backup" onClick={() => setConfirmRestore(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn full label="Restore encrypted backup" onClick={() => {
          if (!restoreText.trim()) { setRestoreError("Load the encrypted backup file first. Empty input cannot be restored."); return; }
          if (restorePass.length < 8) { setRestoreError("Enter the backup passphrase (at least 8 characters). A wrong passphrase is rejected before any state change."); return; }
          setRestoreError("");
          setConfirmRestore(true);
        }}>
          Restore encrypted backup (all or nothing)
        </Btn>
      )}
      {restoreResult && (
        <>
          <p className="text-base font-bold leading-relaxed mt-4" role="status"
            style={{ color: restoreResult.ok ? "var(--green)" : "var(--red)" }}>
            {restoreResult.code}: {restoreResult.message}
          </p>
          {restoreResult.counts && (
            <p className="mono text-xs font-bold leading-relaxed mt-2 break-words" style={{ color: "var(--dim)" }}>
              {countsLine(restoreResult.counts)} · Proof {restoreResult.proofResult} ·{" "}
              {restoreResult.operationalState} · checkpoint {restoreResult.checkpointRef}
            </p>
          )}
          <ChecksList title="Restore verification checks" checks={restoreResult.checks} />
        </>
      )}

      <h3 className="font-extrabold text-lg mt-8">Guided restore drill (AT-18)</h3>
      <p className="text-base leading-relaxed mt-1 mb-4" style={{ color: "var(--dim)" }}>
        One measured run: checkpoint, encrypted export, wrong passphrase rejection, corrupted
        ciphertext rejection, clean restore over a marker record, then count, chain, checkpoint,
        Proof, resource chain and NORMAL verification. The drill restores the state it exported,
        then evidences itself, so nothing is lost. The drill backup file can be downloaded after.
      </p>
      <Field label="Drill passphrase">
        <input {...FIELDS.runBackupRestoreDrill.passphrase} type="password"
          aria-label="Drill passphrase" autoComplete="new-password"
          value={drillPass} placeholder="At least 8 characters, never stored"
          onChange={(e) => { setDrillPass(e.target.value); setDrillError(""); }} />
      </Field>
      {drillError && <p className="text-sm font-bold mb-3" role="alert" style={{ color: "var(--red)" }}>{drillError}</p>}
      {confirmDrill ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn danger full busy={drillM.isPending} label="Confirm run backup restore drill" onClick={submitDrill}>
            {drillM.isPending ? "Running export, rejection and restore…" : "Confirm run restore drill"}
          </Btn>
          <Btn full label="Cancel run backup restore drill" onClick={() => setConfirmDrill(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run backup restore drill" onClick={() => {
          if (drillPass.length < 8) { setDrillError("Set a drill passphrase of at least 8 characters. It encrypts the drill backup and is never stored."); return; }
          setDrillError("");
          setConfirmDrill(true);
        }}>
          Run guided restore drill
        </Btn>
      )}
      {drillResult && (
        <>
          <p className="text-base font-bold leading-relaxed mt-4" role="status"
            style={{ color: drillResult.ok ? "var(--green)" : "var(--red)" }}>
            {drillResult.code}: {drillResult.message}
          </p>
          {drillResult.counts && (
            <p className="mono text-xs font-bold leading-relaxed mt-2 break-words" style={{ color: "var(--dim)" }}>
              {countsLine(drillResult.counts)} · Proof {drillResult.proofResult} ·{" "}
              {drillResult.operationalState} · checkpoint {drillResult.checkpointRef} ·{" "}
              {drillResult.bytes.toLocaleString()} bytes
            </p>
          )}
          <ChecksList title="Measured drill steps" checks={drillResult.steps} />
          {drillResult.backupText && (
            <div className="mt-4">
              <Btn full label="Download drill backup file"
                onClick={() => downloadText(drillResult.filename, drillResult.backupText)}>
                Download drill backup file ({drillResult.filename})
              </Btn>
              <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
                Restore it above with the drill passphrase to repeat the restore by hand.
              </p>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
