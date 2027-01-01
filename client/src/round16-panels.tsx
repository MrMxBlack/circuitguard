import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { Badge, Btn, Card, Field, SectionHead, fmtTime } from "./ui";

const FIELDS = actionFields<typeof Actions>();

/* Round 16: owner real-phone transport measurement pack for open
   shortcoming S-50, plus the S-51 input bound checks. Exact-limit
   files are prepared server-side (real export and real encrypted
   backup, padded with trailing JSON whitespace to the exact limit and
   labelled as padding). The owner downloads each file to his phone
   and loads it back through the real verifier and restore actions,
   recording exact observed size, time and result per step. Loaded
   file text is counted and held in memory only, never rendered into
   a textarea, so an exact-limit file cannot freeze the phone screen.
   Until every step is marked pass from the real phone, phone
   transport at the exact limit stays NOT VERIFIED and S-50 stays
   open. Release state remains NOT READY. */

type TransportState = ApiResponse<typeof api, "getTransportPackState">;
type Step = TransportState["steps"][number];
type BoundResult = ApiResponse<typeof api, "runInputBoundChecks">;

type StepForm = { chars: string; ms: string; result: string; note: string };
const emptyForm = (): StepForm => ({ chars: "", ms: "", result: "", note: "" });

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  /* Round 16: an exact-limit file can take longer than a few seconds
     to save on a phone, so the blob URL stays alive for a minute. */
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function Round16TransportPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const stateQ = useQuery({ queryKey: ["round16-transport"], queryFn: () => api.getTransportPackState({}) });
  const [forms, setForms] = useState<Record<string, StepForm>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [info, setInfo] = useState<Record<string, string>>({});
  const [busyStep, setBusyStep] = useState("");
  const [backupPass, setBackupPass] = useState("");
  const [backupPassConfirm, setBackupPassConfirm] = useState("");
  const [restorePass, setRestorePass] = useState("");
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [boundResult, setBoundResult] = useState<BoundResult | null>(null);
  const bundleTextRef = useRef("");
  const backupTextRef = useRef("");
  const timerRef = useRef<Record<string, number>>({});
  const [timerRunning, setTimerRunning] = useState<Record<string, boolean>>({});

  const formOf = (id: string): StepForm => forms[id] ?? emptyForm();
  const setForm = (id: string, patch: Partial<StepForm>) =>
    setForms((prev) => ({ ...prev, [id]: { ...(prev[id] ?? emptyForm()), ...patch } }));
  const setError = (id: string, text: string) =>
    setErrors((prev) => ({ ...prev, [id]: text }));
  const setStepInfo = (id: string, text: string) =>
    setInfo((prev) => ({ ...prev, [id]: text }));

  const recordM = useMutation({
    mutationFn: (args: { stepId: string; status: "pass" | "fail"; observedChars: number; observedMs: number; resultText: string; note: string }) =>
      api.recordTransportMeasurement(args),
    onSuccess: (r) => {
      notify(r.message, r.ok);
      qc.invalidateQueries({ queryKey: ["round16-transport"] });
    },
    onError: (e: Error) => notify(`Recording the measurement failed: ${e.message}`, false),
  });

  const mark = (step: Step, status: "pass" | "fail") => {
    const f = formOf(step.id);
    const chars = Number.parseInt(f.chars, 10);
    const ms = Number.parseInt(f.ms, 10);
    if (!f.result.trim()) {
      setError(step.id, "Write the observed result first, exactly as it happened on the phone. A mark without a result is not a measurement.");
      return;
    }
    if (status === "pass" && (!Number.isInteger(chars) || chars <= 0)) {
      setError(step.id, "Enter the exact observed character count before marking pass. The expected size is shown above; record what the phone actually received.");
      return;
    }
    if (status === "pass" && (!Number.isInteger(ms) || ms <= 0)) {
      setError(step.id, "Enter the observed time in milliseconds before marking pass. Use the timer or the measured call time shown in this step.");
      return;
    }
    setError(step.id, "");
    recordM.mutate({
      stepId: step.id, status,
      observedChars: Number.isInteger(chars) && chars > 0 ? chars : 0,
      observedMs: Number.isInteger(ms) && ms > 0 ? ms : 0,
      resultText: f.result.trim().slice(0, 300),
      note: f.note.trim().slice(0, 500),
    });
  };

  const startTimer = (id: string) => {
    timerRef.current[id] = performance.now();
    setTimerRunning((prev) => ({ ...prev, [id]: true }));
  };
  const stopTimer = (id: string) => {
    const started = timerRef.current[id];
    if (!started) { setError(id, "Timer was not started. Tap Start timer, run the step, then tap Stop timer."); return; }
    const ms = Math.max(1, Math.round(performance.now() - started));
    setForm(id, { ms: String(ms) });
    setTimerRunning((prev) => ({ ...prev, [id]: false }));
    setError(id, "");
  };

  const downloadBundle = async () => {
    const id = "bundle-download-exact";
    setBusyStep(id); setError(id, ""); startTimer(id);
    try {
      const r = await api.prepareTransportBundleFile({});
      if (!r.ok) { setError(id, r.message); return; }
      downloadText(r.filename, r.fileText);
      setForm(id, {
        chars: String(r.fileText.length),
        result: `File sent to phone: ${r.filename}, expected load-back verdict ${r.expectedVerdict}`,
      });
      setStepInfo(id, `${r.message} Timer is running: tap Stop timer when the file is saved on the phone, then mark pass or fail.`);
      notify(r.message, true);
    } catch (e) {
      setError(id, `Exact-limit bundle download failed to run: ${e instanceof Error ? e.message : String(e)} Record this as a fail with the observed time if it happened on the real phone.`);
    } finally { setBusyStep(""); }
  };

  const loadFile = async (
    id: string, file: File, maxBytes: number, limitChars: number,
    store: (text: string) => void,
  ) => {
    setError(id, "");
    if (file.size > maxBytes) {
      setError(id, `File ${file.name} is ${file.size.toLocaleString()} bytes, beyond the ${maxBytes.toLocaleString()} byte pre-read guard, so it was not read into phone memory. Pick the exact-limit file from the download step.`);
      return;
    }
    const text = await file.text();
    store(text);
    setForm(id, { chars: String(text.length) });
    setStepInfo(id, text.length > limitChars
      ? `Loaded ${file.name}: exactly ${text.length.toLocaleString()} characters, beyond the exact ${limitChars.toLocaleString()} character limit. Sending it will be rejected before any verdict or state change; that rejection is itself a measured result to record. The text is held in memory only and is not rendered.`
      : `Loaded ${file.name}: exactly ${text.length.toLocaleString()} characters. The text is held in memory only and is not rendered, so the phone screen cannot freeze on it.`);
  };

  const verifyLoadedBundle = async () => {
    const id = "bundle-load-verify-exact";
    if (!bundleTextRef.current) { setError(id, "Load the exact-limit bundle file first. Nothing is loaded yet."); return; }
    setBusyStep(id); setError(id, "");
    const started = performance.now();
    try {
      const r = await api.verifyExportedBundle({ bundleText: bundleTextRef.current });
      const ms = Math.max(1, Math.round(performance.now() - started));
      setForm(id, {
        chars: String(bundleTextRef.current.length), ms: String(ms),
        result: `Verifier returned ${r.result} over ${r.evidenceRecords} evidence records`,
      });
      setStepInfo(id, `${r.message} Measured on this phone: ${bundleTextRef.current.length.toLocaleString()} characters sent and verdict returned in ${ms.toLocaleString()} ms. Mark pass only if the verdict matches the expected verdict from step 1.`);
      notify(r.message, r.ok);
    } catch (e) {
      const ms = Math.max(1, Math.round(performance.now() - started));
      setForm(id, { ms: String(ms), result: `Verify call failed after ${ms.toLocaleString()} ms: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300) });
      setError(id, `Verify call failed: ${e instanceof Error ? e.message : String(e)} The observed time and failure are filled in; mark fail to record the measurement.`);
    } finally { setBusyStep(""); }
  };

  const downloadBackup = async () => {
    const id = "backup-download-exact";
    if (backupPass.length < 8) { setError(id, "Set a transport passphrase of at least 8 characters. It is never stored and step 4 needs the same one."); return; }
    if (backupPass !== backupPassConfirm) { setError(id, "Passphrases do not match. Type the same passphrase twice; it will not be shown back."); return; }
    setBusyStep(id); setError(id, ""); startTimer(id);
    try {
      const r = await api.prepareTransportBackupFile({ passphrase: backupPass });
      if (!r.ok) { setError(id, r.message); return; }
      downloadText(r.filename, r.fileText);
      setForm(id, {
        chars: String(r.fileText.length),
        result: `File sent to phone: ${r.filename}, manifest ${r.manifestEvidence} evidence and ${r.manifestAudit} audit`,
      });
      setStepInfo(id, `${r.message} Timer is running: tap Stop timer when the file is saved on the phone, then mark pass or fail. Keep the passphrase for step 4.`);
      notify(r.message, true);
      qc.invalidateQueries();
    } catch (e) {
      setError(id, `Exact-limit backup download failed to run: ${e instanceof Error ? e.message : String(e)} Record this as a fail with the observed time if it happened on the real phone.`);
    } finally { setBusyStep(""); setBackupPassConfirm(""); }
  };

  const restoreLoadedBackup = async () => {
    const id = "backup-load-restore-exact";
    if (!backupTextRef.current) { setError(id, "Load the exact-limit backup file first. Nothing is loaded yet."); return; }
    if (restorePass.length < 8) { setError(id, "Enter the transport passphrase from step 3 (at least 8 characters). A wrong passphrase is rejected before any state change."); return; }
    setBusyStep(id); setError(id, ""); setConfirmRestore(false);
    const started = performance.now();
    try {
      const r = await api.restoreEncryptedBackup({ backupText: backupTextRef.current, passphrase: restorePass, confirm: true });
      const ms = Math.max(1, Math.round(performance.now() - started));
      setForm(id, {
        chars: String(backupTextRef.current.length), ms: String(ms),
        result: `Restore returned ${r.code}, Proof ${r.proofResult}, operational state ${r.operationalState}`,
      });
      setStepInfo(id, `${r.message} Measured on this phone: ${backupTextRef.current.length.toLocaleString()} characters sent and restore finished in ${ms.toLocaleString()} ms. Transport measurements are preserved across restore, so this step can still be marked.`);
      notify(r.message, r.ok);
      if (r.ok) qc.invalidateQueries();
    } catch (e) {
      const ms = Math.max(1, Math.round(performance.now() - started));
      setForm(id, { ms: String(ms), result: `Restore call failed after ${ms.toLocaleString()} ms: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300) });
      setError(id, `Restore call failed: ${e instanceof Error ? e.message : String(e)} The observed time and failure are filled in; mark fail to record the measurement.`);
    } finally { setBusyStep(""); setRestorePass(""); }
  };

  const runBoundChecks = async () => {
    setBusyStep("bound-checks");
    try {
      const r = await api.runInputBoundChecks({});
      setBoundResult(r);
      notify(r.message, r.ok);
    } catch (e) {
      notify(`Input bound checks failed to run: ${e instanceof Error ? e.message : String(e)}`, false);
    } finally { setBusyStep(""); }
  };

  const d = stateQ.data;
  const stepActions = (step: Step) => {
    if (step.id === "bundle-download-exact") {
      return (
        <Btn primary full busy={busyStep === step.id} label="Download exact-limit bundle file" onClick={downloadBundle}>
          {busyStep === step.id ? "Preparing and sending 4,000,000 characters…" : "Download exact-limit bundle file (4,000,000 characters)"}
        </Btn>
      );
    }
    if (step.id === "bundle-load-verify-exact") {
      return (
        <div className="grid grid-cols-1 gap-3">
          <label className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 font-extrabold text-base cursor-pointer"
            style={{ background: "linear-gradient(180deg, #122036 0%, #0c1626 100%)", color: "var(--text)", border: "1px solid var(--border-bright)" }}>
            Load bundle file
            <input type="file" aria-label="Load exact-limit bundle file" accept=".json,.txt,application/json,text/plain" className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) await loadFile(step.id, file, 16000000, 4000000, (t) => { bundleTextRef.current = t; });
                e.target.value = "";
              }} />
          </label>
          <Btn primary full busy={busyStep === step.id} label="Verify loaded exact-limit bundle" onClick={verifyLoadedBundle}>
            {busyStep === step.id ? "Sending 4,000,000 characters to the verifier…" : "Verify loaded bundle"}
          </Btn>
        </div>
      );
    }
    if (step.id === "backup-download-exact") {
      return (
        <div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Transport passphrase">
              <input {...FIELDS.prepareTransportBackupFile.passphrase} type="password"
                aria-label="Transport passphrase" autoComplete="new-password"
                value={backupPass} placeholder="At least 8 characters"
                onChange={(e) => { setBackupPass(e.target.value); setError(step.id, ""); }} />
            </Field>
            <Field label="Repeat transport passphrase">
              <input type="password" aria-label="Repeat transport passphrase" autoComplete="new-password"
                value={backupPassConfirm} placeholder="Same passphrase again"
                onChange={(e) => { setBackupPassConfirm(e.target.value); setError(step.id, ""); }} />
            </Field>
          </div>
          <Btn primary full busy={busyStep === step.id} label="Download exact-limit backup file" onClick={downloadBackup}>
            {busyStep === step.id ? "Encrypting and sending 8,000,000 characters…" : "Download exact-limit backup file (8,000,000 characters)"}
          </Btn>
        </div>
      );
    }
    return (
      <div>
        <label className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 font-extrabold text-base cursor-pointer mb-3"
          style={{ background: "linear-gradient(180deg, #122036 0%, #0c1626 100%)", color: "var(--text)", border: "1px solid var(--border-bright)" }}>
          Load backup file
          <input type="file" aria-label="Load exact-limit backup file" accept=".json,application/json" className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) await loadFile(step.id, file, 32000000, 8000000, (t) => { backupTextRef.current = t; });
              e.target.value = "";
            }} />
        </label>
        <Field label="Restore passphrase (same as step 3)">
          <input {...FIELDS.restoreEncryptedBackup.passphrase} type="password"
            aria-label="Transport restore passphrase" autoComplete="current-password"
            value={restorePass} placeholder="Passphrase set in step 3"
            onChange={(e) => { setRestorePass(e.target.value); setError(step.id, ""); }} />
        </Field>
        {confirmRestore ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Btn danger full busy={busyStep === step.id} label="Confirm restore exact-limit backup" onClick={restoreLoadedBackup}>
              {busyStep === step.id ? "Sending 8,000,000 characters and restoring…" : "Confirm restore: replace state with step 3 snapshot"}
            </Btn>
            <Btn full label="Cancel restore exact-limit backup" onClick={() => setConfirmRestore(false)}>Cancel</Btn>
          </div>
        ) : (
          <Btn full label="Restore loaded exact-limit backup" onClick={() => {
            if (!backupTextRef.current) { setError(step.id, "Load the exact-limit backup file first. Nothing is loaded yet."); return; }
            if (restorePass.length < 8) { setError(step.id, "Enter the transport passphrase from step 3 (at least 8 characters). A wrong passphrase is rejected before any state change."); return; }
            setError(step.id, "");
            setConfirmRestore(true);
          }}>
            Restore loaded backup (all or nothing)
          </Btn>
        )}
      </div>
    );
  };

  return (
    <Card id="round16-transport-pack">
      <SectionHead refCode="ROUND 16 · OWNER PHONE TRANSPORT MEASUREMENT · S-50"
        title="Exact-limit phone transport measurement pack"
        lead="Four steps the owner runs on his real phone to measure transporting exact-limit bodies: download a 4,000,000 character bundle file and load it back into the verifier, then download an 8,000,000 character encrypted backup file and load it back into restore. Files are real exports padded with trailing JSON whitespace to the exact limit, labelled as padding, because transport size is what is measured. Exact observed size, time and result are recorded per step and persisted append-only. Until every step is marked pass from the real phone, phone transport at the exact limit is NOT VERIFIED and shortcoming S-50 stays open. Release state remains NOT READY."
        badge={<Badge value={d?.overallStatus === "ALL_STEPS_PASSED_ON_OWNER_PHONE" ? "VERIFIED" : "NOT_VERIFIED"} big />} />
      {stateQ.isPending && <p className="text-base font-semibold" role="status" style={{ color: "var(--dim)" }}>Loading transport pack state…</p>}
      {stateQ.error && (
        <div>
          <p className="text-base font-bold" role="alert" style={{ color: "var(--red)" }}>
            Failed to load transport pack state: {stateQ.error.message}
          </p>
          <div className="mt-3"><Btn full label="Retry loading transport pack state" onClick={() => stateQ.refetch()}>Retry</Btn></div>
        </div>
      )}
      {d && (
        <>
          <div className="cg-inset p-4 mb-5">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold flex-1">Transport measurement status</span>
              <Badge value={d.overallStatus} />
            </p>
            <p className="mono text-sm font-bold leading-relaxed mt-2 break-words" style={{ color: "var(--dim)" }}>
              {d.passedSteps} of {d.steps.length} steps latest-marked pass · {d.failedSteps} failed ·{" "}
              {d.unmarkedSteps} unmarked · {d.totalMeasurements} recorded attempts · verifier limit{" "}
              {d.verifierInputLimit.toLocaleString()} characters · restore limit{" "}
              {d.backupRestoreLimit.toLocaleString()} characters · page-set total limit{" "}
              {d.pageSetTotalLimit.toLocaleString()} characters
            </p>
            <p className="text-base leading-relaxed mt-2" style={{ color: d.overallStatus === "ALL_STEPS_PASSED_ON_OWNER_PHONE" ? "var(--green)" : "var(--amber)" }}>
              {d.overallStatus === "ALL_STEPS_PASSED_ON_OWNER_PHONE"
                ? "All four steps are latest-marked pass from recorded owner phone measurements. S-50 is ready to close in the register review; release state stays NOT READY."
                : d.overallStatus === "FAILED_MEASURED"
                  ? "A transport step is latest-marked fail from a recorded measurement. S-50 stays open; the failed size, time and result below are the evidence for resizing the limit or fixing the transport path."
                  : "NOT VERIFIED: no complete exact-limit transport measurement from the owner phone is recorded yet. S-50 stays open and no phone transport claim is made."}
            </p>
          </div>

          {d.steps.map((step, index) => {
            const f = formOf(step.id);
            const charsNum = Number.parseInt(f.chars, 10);
            return (
              <div key={step.id} className="rounded-2xl p-5 mb-4"
                style={{ background: "var(--surface2)", border: "1.5px solid var(--border-bright)" }}>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="mono font-extrabold" style={{ color: "var(--accent)" }}>STEP {index + 1}</span>
                  <span className="font-extrabold text-lg flex-1">{step.title}</span>
                  <Badge value={step.latestStatus === "pass" ? "PASS" : step.latestStatus === "fail" ? "FAIL" : "NOT_VERIFIED"} />
                </p>
                <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>{step.instruction}</p>
                <div className="cg-inset p-4 mt-3">
                  <p className="mono text-sm font-bold leading-relaxed break-words" style={{ color: "var(--dim)" }}>
                    Expected size: exactly {step.expectedChars.toLocaleString()} characters
                  </p>
                  <p className="text-base leading-relaxed mt-1"><b>Expected result:</b> {step.expectedResult}</p>
                  <p className="text-base leading-relaxed mt-1"><b>Expected time:</b> {step.expectedTime}</p>
                  {step.attempts > 0 && (
                    <p className="mono text-xs font-bold leading-relaxed mt-2 break-words" style={{ color: "var(--faint)" }} role="status">
                      Latest recorded: {step.latestStatus.toUpperCase()} · {step.latestObservedChars.toLocaleString()} characters ·{" "}
                      {step.latestObservedMs.toLocaleString()} ms · {step.latestResultText}
                      {step.latestNote ? ` · note: ${step.latestNote}` : ""} · {fmtTime(step.latestAt)} · {step.attempts} attempt{step.attempts === 1 ? "" : "s"}
                    </p>
                  )}
                </div>
                <div className="mt-4">{stepActions(step)}</div>
                {(step.id === "bundle-download-exact" || step.id === "backup-download-exact") && (
                  <div className="grid grid-cols-2 gap-3 mt-3">
                    <Btn full label={`Start timer for ${step.title}`} onClick={() => startTimer(step.id)}>
                      {timerRunning[step.id] ? "Timer running…" : "Start timer"}
                    </Btn>
                    <Btn full label={`Stop timer for ${step.title}`} onClick={() => stopTimer(step.id)}>Stop timer</Btn>
                  </div>
                )}
                {info[step.id] && (
                  <p className="text-base leading-relaxed mt-3 break-words" role="status" style={{ color: "var(--dim)" }}>{info[step.id]}</p>
                )}
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <Field label="Observed size (characters)">
                    <input type="number" inputMode="numeric" min={0} aria-label={`Observed size for ${step.title}`}
                      value={f.chars} placeholder={String(step.expectedChars)}
                      onChange={(e) => { setForm(step.id, { chars: e.target.value }); setError(step.id, ""); }} />
                  </Field>
                  <Field label="Observed time (milliseconds)">
                    <input type="number" inputMode="numeric" min={0} aria-label={`Observed time for ${step.title}`}
                      value={f.ms} placeholder="Measured ms"
                      onChange={(e) => { setForm(step.id, { ms: e.target.value }); setError(step.id, ""); }} />
                  </Field>
                </div>
                {Number.isInteger(charsNum) && charsNum > 0 && charsNum !== step.expectedChars && (
                  <p className="text-sm font-bold mb-3" role="status" style={{ color: "var(--amber)" }}>
                    Observed size {charsNum.toLocaleString()} characters differs from the expected exact {step.expectedChars.toLocaleString()}.
                    Record the exact observed size; mark pass only if the transport still completed as expected, and say why in the note.
                  </p>
                )}
                <Field label="Observed result">
                  <input type="text" maxLength={300} aria-label={`Observed result for ${step.title}`}
                    value={f.result} placeholder="Exactly what happened on the phone"
                    onChange={(e) => { setForm(step.id, { result: e.target.value }); setError(step.id, ""); }} />
                </Field>
                <Field label="Note (optional)">
                  <input type="text" maxLength={500} aria-label={`Note for ${step.title}`}
                    value={f.note} placeholder="Network, error text, anything exact"
                    onChange={(e) => setForm(step.id, { note: e.target.value })} />
                </Field>
                {errors[step.id] && <p className="text-sm font-bold mb-3" role="alert" style={{ color: "var(--red)" }}>{errors[step.id]}</p>}
                <div className="grid grid-cols-2 gap-3">
                  <Btn primary full busy={recordM.isPending} label={`Mark transport step pass: ${step.title}`}
                    onClick={() => mark(step, "pass")}>Mark pass</Btn>
                  <Btn danger full busy={recordM.isPending} label={`Mark transport step fail: ${step.title}`}
                    onClick={() => mark(step, "fail")}>Mark fail</Btn>
                </div>
              </div>
            );
          })}

          {d.history.length > 0 && (
            <div className="mb-5">
              <h3 className="font-extrabold text-lg mb-2">Recorded transport attempts (latest {d.history.length} of {d.totalMeasurements})</h3>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                {d.history.map((h, i) => (
                  <div key={h.id} className="px-4 py-3"
                    style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="mono text-sm font-extrabold" style={{ color: "var(--accent)" }}>{h.stepId}</span>
                      <Badge value={h.status === "pass" ? "PASS" : "FAIL"} />
                      <span className="mono text-xs font-bold" style={{ color: "var(--dim)" }}>
                        {h.observedChars.toLocaleString()} characters · {h.observedMs.toLocaleString()} ms · {fmtTime(h.createdAt)}
                      </span>
                    </p>
                    <p className="text-sm leading-relaxed mt-1 break-words" style={{ color: "var(--dim)" }}>
                      {h.resultText}{h.note ? ` · ${h.note}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <h3 className="font-extrabold text-lg">Input bound checks (S-51, server-side)</h3>
          <p className="text-base leading-relaxed mt-1 mb-4" style={{ color: "var(--dim)" }}>
            The Round 16 hunt found the second verifier accepted up to 20 page texts of
            4,000,000 characters each with no total bound. The page set is now capped at
            exactly {d.pageSetTotalLimit.toLocaleString()} characters total, rejected before
            any verdict. These checks exercise the same bound and schema code server-side;
            they measure the bound, not phone transport.
          </p>
          <Btn full busy={busyStep === "bound-checks"} label="Run input bound checks" onClick={runBoundChecks}>
            {busyStep === "bound-checks" ? "Running bound checks…" : "Run input bound checks"}
          </Btn>
          {boundResult && (
            <div className="rounded-2xl p-5 mt-4" role="status"
              style={{ background: "var(--surface2)", border: "1.5px solid var(--border-bright)" }}>
              <p className="mono text-sm font-extrabold" style={{ color: boundResult.ok ? "var(--green)" : "var(--red)" }}>
                {boundResult.attempted} attempted · {boundResult.succeeded} succeeded · {boundResult.blocked} blocked · {boundResult.failed} failed
              </p>
              <ul className="mt-3 space-y-2">
                {boundResult.checks.map((c) => (
                  <li key={c} className="text-base leading-relaxed break-words"
                    style={{ color: c.startsWith("FAIL") ? "var(--red)" : "var(--text)" }}>{c}</li>
                ))}
              </ul>
              <p className="text-base leading-relaxed mt-3" style={{ color: "var(--dim)" }}>{boundResult.message}</p>
            </div>
          )}

          <p className="text-base leading-relaxed mt-5" style={{ color: "var(--dim)" }}>
            Round 17 recommendation: record the owner phone transport results from this pack
            and close or resize S-50 from that evidence, record owner phone pack results if
            the owner has run it, Phase 0 source reconciliation when source text arrives, and
            a fresh shortcomings hunt worst first with the full regression re-run at the
            accumulated state. Release state remains NOT READY.
          </p>
        </>
      )}
    </Card>
  );
}
