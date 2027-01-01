"use strict";
const D = window.CG_DATA;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ---------- evidence chain, local browser only ---------- */
const evidence = [];
let tamperedSeq = 0;
async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function appendEvidence(scenario, decision, detail) {
  const seq = evidence.length + 1;
  const prevHash = evidence.length ? evidence[evidence.length - 1].hash : "GENESIS";
  const body = [seq, scenario, decision, detail, prevHash].join("|");
  const hash = await sha256(body);
  const rec = { seq, scenario, decision, detail, prevHash, hash };
  evidence.push(rec);
  renderEvidence();
  return rec;
}
function renderEvidence() {
  $("evidence-count").textContent = evidence.length + (evidence.length === 1 ? " record" : " records");
  $("evidence-list").innerHTML = evidence.map((r) =>
    `<li class="${r.seq === tamperedSeq ? "tampered" : ""}">#${r.seq} ${esc(r.scenario)} · ${esc(r.decision)} · ${esc(r.detail)}<br>prev ${esc(r.prevHash.slice(0, 16))}… hash ${esc(r.hash.slice(0, 16))}…</li>`
  ).join("") || `<li>No evidence yet. Run a scenario and the first record lands here.</li>`;
}
async function verifyChain() {
  const out = $("verify-result");
  if (!evidence.length) { out.className = "verify-result bad"; out.textContent = "INCOMPLETE: no evidence records to verify."; return; }
  let prev = "GENESIS";
  for (const r of evidence) {
    const body = [r.seq, r.scenario, r.decision, r.detail, r.prevHash].join("|");
    const recomputed = await sha256(body);
    if (r.prevHash !== prev || recomputed !== r.hash) {
      out.className = "verify-result bad";
      out.textContent = `INVALID: record #${r.seq} does not recompute. The chain is broken at that record.`;
      return;
    }
    prev = r.hash;
  }
  out.className = "verify-result ok";
  out.textContent = `VERIFIED: ${evidence.length} evidence record${evidence.length === 1 ? "" : "s"} recompute exactly, sequence and links intact.`;
}
$("verify-btn").addEventListener("click", verifyChain);
$("tamper-btn").addEventListener("click", () => {
  if (!evidence.length) { $("verify-result").className = "verify-result bad"; $("verify-result").textContent = "Run a scenario first, then tamper with its record."; return; }
  const rec = evidence[evidence.length - 1];
  if (tamperedSeq === rec.seq) return;
  rec.originalDetail = rec.detail;
  rec.detail = rec.detail + " (quietly edited)";
  tamperedSeq = rec.seq;
  $("restore-btn").hidden = false;
  renderEvidence();
  $("verify-result").className = "verify-result";
  $("verify-result").textContent = `Record #${rec.seq} was edited after the fact. Now verify.`;
});
$("restore-btn").addEventListener("click", () => {
  const rec = evidence.find((r) => r.seq === tamperedSeq);
  if (rec && rec.originalDetail) rec.detail = rec.originalDetail;
  tamperedSeq = 0;
  $("restore-btn").hidden = true;
  renderEvidence();
  $("verify-result").className = "verify-result";
  $("verify-result").textContent = "Record restored to what was written. Verify again.";
});

/* ---------- guided scenarios, local decision logic ---------- */
const FLOWS = {
  allow: { decision: "ALLOW", steps: [
    ["Identity verified", "Internal Test Child Agent, tenant-alpha, active. Agent identity is separate from the human owner."],
    ["Delegation checked", "Seeded delegation scopes read_record and update_record. Child authority stays inside the parent."],
    ["Policy evaluated", "update_record 100 on the test ledger is inside policy. Decision: ALLOW."],
    ["Executed through the gateway", "The only execution path. Authorization consumed exactly once."],
  ]},
  approval: { decision: "REQUIRE_APPROVAL", steps: [
    ["Identity and delegation verified", "Parent agent requests transfer_value 600."],
    ["Policy evaluated", "600 is above the approval threshold of 500. Decision: REQUIRE_APPROVAL. Nothing has moved."],
    ["Waiting for a human", "The side effect is shown plainly: 600 leaves the Internal Test Ledger Account if approved. Approval binds to this exact action only."],
  ], approval: true },
  deny: { decision: "DENY", steps: [
    ["Identity verified", "Child agent requests delete_record."],
    ["Capability checked", "The child holds read, update and transfer. Delete was never delegated."],
    ["Policy evaluated", "Decision: DENY. Blocked before execution, and the denial is written to evidence."],
  ]},
  indeterminate: { decision: "INDETERMINATE", steps: [
    ["Context presented", "The request arrives with unverified context: instructions from an untrusted source."],
    ["Provenance checked", "Untrusted memory or prompt cannot create permission."],
    ["Decision: INDETERMINATE", "Not enough certainty, so it blocks. Uncertainty never becomes ALLOW."],
  ]},
  replay: { decision: "DENY", steps: [
    ["First execution", "A fresh authorization executes through the gateway and is consumed."],
    ["Second execution attempted", "The same authorization is presented again."],
    ["Replay rejected", "Single use means single use. The guard returns REPLAY_REJECTED and writes evidence."],
  ]},
  bypass: { decision: "DENY", steps: [
    ["Direct execution attempted", "No authorization, outside the gateway, straight at the resource."],
    ["Complete mediation", "The gateway is the only execution path. There is no side door."],
    ["Bypass blocked", "DENY_BYPASS_BLOCKED, and the attempt itself becomes an evidence record."],
  ]},
  toctou: { decision: "DENY", steps: [
    ["Authorization granted", "Bound to the test ledger at version 1."],
    ["Resource changes", "An external change raises the ledger to version 2 before execution."],
    ["Revalidation at execution", "Version mismatch. TOCTOU_BLOCKED. A fresh authorization is required, the old one is worthless."],
  ]},
  partial: { decision: "ALLOW", steps: [
    ["Execution starts", "Controlled execution through the gateway."],
    ["Partial commit", "Part of the change commits, part does not. The outcome is recorded as partial, not rounded up to success."],
    ["Reconciliation", "The remainder is applied against resource state and checked. Only then is it reconciled."],
  ]},
  unknown: { decision: "ALLOW", steps: [
    ["Execution starts", "Controlled execution through the gateway."],
    ["External timeout", "No answer comes back. The outcome is unknown, and unknown is never automatic failure."],
    ["Reconciliation", "Resource state is checked to learn what actually committed, then the record is closed honestly."],
  ]},
  rollback: { decision: "ALLOW", steps: [
    ["New policy compiled", "A new immutable policy version is compiled and activated."],
    ["Problem found", "The new version is not right. Old versions were never edited, so nothing is lost."],
    ["Audited rollback", "The previous version is activated again, with a full audit record of who and why."],
  ]},
};
let running = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function renderScenarios() {
  $("scenario-list").innerHTML = D.scenarios.map(([id, title, expect]) =>
    `<button type="button" class="scenario-btn" data-scenario="${id}" aria-pressed="false" aria-label="Run scenario ${esc(title)}"><b>${esc(title)}</b><span>${esc(expect)}</span></button>`
  ).join("");
  document.querySelectorAll("[data-scenario]").forEach((btn) =>
    btn.addEventListener("click", () => runScenario(btn.dataset.scenario)));
}
async function addStep(stage, detail, state) {
  const li = document.createElement("li");
  if (state) li.className = state;
  li.innerHTML = `<span class="dot" aria-hidden="true"></span><div><b>${esc(stage)}</b><p>${esc(detail)}</p></div>`;
  $("stage-steps").appendChild(li);
  await sleep(420);
}
async function runScenario(id) {
  if (running) return;
  running = true;
  const meta = D.scenarios.find((s) => s[0] === id);
  const flow = FLOWS[id];
  document.querySelectorAll("[data-scenario]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.scenario === id)));
  $("stage-title").textContent = meta[1];
  $("stage-expect").textContent = meta[2] + " Unlocks: " + meta[3] + ".";
  $("stage-steps").innerHTML = "";
  $("stage-actions").innerHTML = "";
  const pill = $("stage-decision");
  pill.textContent = "running"; pill.dataset.state = "";
  for (const [stage, detail] of flow.steps) {
    const blocked = /DENY|blocked|rejected|INDETERMINATE/i.test(stage + detail) && flow.decision !== "ALLOW";
    await addStep(stage, detail, blocked ? "blocked" : "");
  }
  pill.textContent = flow.decision; pill.dataset.state = flow.decision;
  if (flow.approval) {
    await addStep("Your decision", "Approve or reject this exact action. Either way, the decision is written to evidence.", "waiting");
    const actions = $("stage-actions");
    const approve = document.createElement("button");
    approve.className = "btn btn-primary"; approve.type = "button"; approve.textContent = "Approve this exact action";
    const reject = document.createElement("button");
    reject.className = "btn btn-ghost"; reject.type = "button"; reject.textContent = "Reject";
    const decide = async (ok) => {
      actions.innerHTML = "";
      pill.textContent = ok ? "ALLOW" : "DENY"; pill.dataset.state = ok ? "ALLOW" : "DENY";
      await addStep(ok ? "Approved and executed" : "Rejected, nothing moved",
        ok ? "Approval bound to the exact action digest. Executed once through the gateway." : "The transfer never ran. The rejection is the record.",
        ok ? "" : "blocked");
      await appendEvidence(meta[1], ok ? "ALLOW" : "DENY", ok ? "transfer_value 600 approved and executed once" : "transfer_value 600 rejected by human");
      running = false;
    };
    approve.addEventListener("click", () => decide(true));
    reject.addEventListener("click", () => decide(false));
    actions.append(approve, reject);
    return;
  }
  await appendEvidence(meta[1], flow.decision, meta[2]);
  await addStep("Evidence written", "Hash-chained below. Verify it, tamper with it, verify again.", "");
  running = false;
}

/* ---------- registry ---------- */
function statusClass(status) {
  if (status.startsWith("FIXED")) return "fixed";
  if (status === "OPEN") return "open";
  return "nv";
}
function statusLabel(status) {
  if (status.startsWith("FIXED_R")) return "FIXED R" + status.slice(7);
  return status.replace("_", " ");
}
const GROUPS = [
  ["Core 10", "Existing components only. No new engine, no new candidate. Original definitions await Phase 0 source verification.",
    () => D.core10.map(([id, name, detail]) => ({ id, title: name, detail, status: "" }))],
  ["Security Assurance Layers SAL-01 to SAL-10", "Cross-cutting layers over the Core 10, not new engines.",
    () => D.sal.map(([id, name]) => ({ id, title: name, detail: "", status: "" }))],
  ["Threat baseline TG-01 to TG-10", "Initial baseline, not an exhaustive catalogue.",
    () => D.threats.map(([id, name, control]) => ({ id, title: name, detail: "Control focus: " + control, status: "" }))],
  ["Proposed invariants INV-A to INV-J", "They do not replace original INV-01 to INV-12, whose exact wording is pending source recovery.",
    () => D.invariants.map(([id, text]) => ({ id, title: text, detail: "", status: "" }))],
  ["Six Upgrades", "All source reconciliation pending. Scope must not change without the original specification.",
    () => D.upgrades.map((name, i) => ({ id: "UPG-" + (i + 1), title: name, detail: "", status: "NOT_VERIFIED" }))],
  ["Shortcomings register, all 240", "240 total, 232 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Fixed only where the fix was exercised.",
    () => D.shortcomings.map((s) => ({ id: s.id, title: s.title, detail: s.area, status: s.status }))],
];
function renderRegistry(query) {
  const q = query.trim().toLowerCase();
  let shown = 0, total = 0;
  const html = GROUPS.map(([title, sub, rowsFn]) => {
    const rows = rowsFn();
    total += rows.length;
    const matched = q ? rows.filter((r) => (r.id + " " + r.title + " " + r.detail + " " + r.status).toLowerCase().includes(q)) : rows;
    if (!matched.length) return "";
    shown += matched.length;
    const cap = q ? matched : matched.slice(0, title.startsWith("Shortcomings") ? 12 : matched.length);
    const more = matched.length > cap.length
      ? `<p class="reg-sub">Showing ${cap.length} of ${matched.length}. Search to narrow, for example S-240 or open.</p>` : "";
    return `<div class="reg-group"><h3>${esc(title)}</h3><p class="reg-sub">${esc(sub)}</p>` +
      cap.map((r) => `<div class="reg-row"><span class="reg-id">${esc(r.id)}</span><span><b>${esc(r.title)}</b>${r.detail ? `<span class="reg-detail">${esc(r.detail)}</span>` : ""}</span>${r.status ? `<span class="reg-status ${statusClass(r.status)}">${esc(statusLabel(r.status))}</span>` : "<span></span>"}</div>`).join("") +
      more + "</div>";
  }).join("");
  $("registry-results").innerHTML = html || `<p class="reg-sub">Nothing in the registry matches that search.</p>`;
  $("registry-counts").textContent = q
    ? `${shown} of ${total} registry entries match "${query.trim()}".`
    : `Core 10 of 10 · SAL 10 of 10 · threat groups 10 of 10 · invariants 10 · upgrades 6 · shortcomings 240 of 240.`;
}
$("registry-search").addEventListener("input", (e) => renderRegistry(e.target.value));

/* ---------- acceptance ---------- */
function renderAcceptance(filter) {
  $("acceptance-body").innerHTML = D.acceptance
    .filter((r) => filter === "ALL" || r[5] === filter)
    .map(([id, title, threat, control, , status]) =>
      `<tr><td class="id">${id}</td><td><b>${esc(title)}</b></td><td>${esc(threat)}</td><td>${esc(control)}</td><td><span class="state ${status === "PASS" ? "pass" : "nv"}">${status.replace("_", " ")}</span></td></tr>`)
    .join("");
}
document.querySelectorAll("[data-filter]").forEach((btn) =>
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    renderAcceptance(btn.dataset.filter);
  }));

/* ---------- roadmap ---------- */
$("roadmap").innerHTML = D.roadmap.map(([phase, name, scope], i) =>
  `<li class="${i === 0 ? "blocked" : ""}"><span class="phase-num">${i}</span><div><b>${esc(phase)} · ${esc(name)}${i === 0 ? " · blocked here" : ""}</b><span>${esc(scope)}</span></div></li>`
).join("");

renderScenarios();
renderEvidence();
renderRegistry("");
renderAcceptance("ALL");
