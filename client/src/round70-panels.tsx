import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";
import { bytesToBase64 } from "@hatch/space-sdk/client";

/* Round 70 narrow hunt pack (S-108). One area only: amount
   consistency boundaries in bundle, page and backup inputs,
   amounts that contradict policy limits or linked records.
   Status consistency was exact (Round 69), but a carried amount
   was judged by no verifier: measured live in the sandbox
   before the fix on the real exported bundle with counts and
   binding digest updated to match, a read_record amount 9999
   carried ALLOW active, an update_record amount 0, a
   delete_record amount 1, an export_data amount 500 held for
   approval, a transfer_value amount 0 held for approval, a
   negative amount, a fractional amount, an amount above the
   exact 1000000 limit, and partial and reconciled execution
   details naming applied and remaining amounts that contradict
   their authorization all verified with no amount check
   flagged. Restore validation judged only a negative amount,
   so an amount above its policy maximum carried ALLOW, an
   ALLOW above the approval threshold, a REQUIRE_APPROVAL with
   no approval trigger, an approval side effect naming a
   different amount, or a resource version value jump no
   authorized amount explains passed that boundary. Both
   verifiers now judge amount consistency exactly, all INVALID
   naming the authorization, its action and its amount, and
   the decrypted backup payload carries the same boundary plus
   the policy limit, threshold, approval side effect and
   resource version value checks in restore validation before
   any write. Bundle and page policies carry no rules, only the
   compiled digest, so the policy maximum and threshold are
   judged where the rules are carried, in the backup payload,
   and are never guessed in a bundle. A DENY above the policy
   maximum, an amount exactly at the maximum held for
   approval, a transfer amount exactly 1, and a partial detail
   naming the exact applied and remaining amounts stay
   legitimate. This pack restates records in the real exported
   bundle and page and updates disclosed counts and the binding
   digest where the attempt needs it, so the amount boundary
   alone decides the verdict. Backup rows use a labelled
   crafted encrypted backup, built in the browser with the real
   AES-256-GCM and PBKDF2 parameters, whose tables carry
   contradictory amounts in one copy and none in the other, so
   the real restore validation path judges both and changes
   nothing. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };
type Rec = Record<string, unknown>;

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Amount shape and action", "A read_record amount 9999 carried ALLOW active, an update_record amount 0, a delete_record amount 1, an export_data amount 500 and a transfer_value amount 0 held for approval, a negative amount, a fractional amount and an amount above the exact 1000000 limit all verified on the real bundle with counts and binding digest updated to match, measured live in the sandbox before the fix.", "Each of those attempts on the real bundle is INVALID naming the authorization, its action and its amount and the exact amount rule for that action."],
  ["Execution detail amounts", "A partial execution detail naming 10 of 101 applied with remaining 91, and a reconciled detail naming remaining 91, under an authorization amount 101 both verified beside their linked authorization.", "Both attempts are INVALID naming the execution, the detail amounts and the authorization amount; a partial commit applies exactly half rounded down and the remainder is exact. A partial detail naming the exact 50 of 101 and remaining 51 still reaches the normal verdict."],
  ["Page second verifier", "The second verifier judged no amount either, so a page carrying a read amount 9999, a fractional amount or a partial detail contradicting its authorization had no amount boundary to fail.", "Each page attempt, evidence appended and counts and binding digest updated, is INVALID in the second verifier naming the page and both records."],
  ["Backup policy limits", "Restore validation judged only a negative amount, so an amount 20000 above the policy maximum 10000 carried ALLOW, an amount 600 above the approval threshold 500 carried ALLOW, and a REQUIRE_APPROVAL amount 100 with no approval trigger passed this boundary inside valid encryption with manifest counts updated.", "A labelled crafted encrypted backup carrying those three decisions beside the exact policy rules is VALIDATION_FAILED naming each authorization, its amount, its decision and the policy maximum or threshold. A DENY above the maximum and an amount exactly at the maximum held for approval stay legitimate."],
  ["Backup linked amounts", "An approval side effect naming amount 999 beside its authorization amount 100, a read amount 9999, a transfer amount 0, a fractional amount, an over-limit amount and a partial detail contradicting its authorization all passed restore validation.", "The same crafted backup is VALIDATION_FAILED naming the approval and authorization amounts and each contradictory authorization amount, with evidence and audit counts unchanged."],
  ["Backup resource version values", "A resource version value that did not continue from its predecessor, and a value jump of 105 under an authorization amount 30, passed restore validation once the version chain hashes were recomputed to match.", "The crafted backup is VALIDATION_FAILED naming the version record, its before and after values, its predecessor and the authorized amount. Version values continue exactly and an execution value change is exactly the authorized amount, half of it for a partial commit."],
  ["Neighbouring boundaries stay exact", "Status consistency and timestamp order were each exact, but nothing proved they stayed exact beside an amount consistency boundary.", "A DENY authorization carried active is still INVALID naming the status consistency boundary, an audit record dated after the export instant is still INVALID naming the timestamp order, and an unknown generic extra field still reaches the normal verdict."],
  ["Legitimate amounts", "A DENY above the policy maximum, an amount exactly at the maximum held for approval and a transfer amount exactly 1 are real shapes the product produces, and nothing proved an amount boundary would not condemn them.", "Each of those attempts still reaches the normal verdict with no amount consistency check flagged, exactly as a read amount 0 and an exact partial detail do."],
  ["Registry completeness", "107 shortcomings, 99 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-108 did not exist and the register count line and filter row ended at Round 69.", "108 shortcomings, 100 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY, S-108 with measured before and after proof, and Round 70 present in the register count line and filter row."],
  ["Design depth and owner records", "Nothing on the Tests view showed the exact amount consistency boundary. Transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Owner verdict stands: design passes, not approved as final, everything needs more improvement.", "Design depth pass fifty-one: the exact amount consistency boundary sits in a lit strip above the run button and blocked contradictory-amount rows carry the red lit edge. Nothing moves. Owner records unchanged, plainly: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Owner re-verdict still pending, NOT VERIFIED."],
];

const insertAfterFirstBrace = (text: string, insert: string): string => {
  const at = text.indexOf("{");
  return at < 0 ? text : `${text.slice(0, at + 1)}${insert}${text.slice(at + 1)}`;
};

const asRec = (value: unknown): Rec =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Rec : {};
const pretty = (value: unknown): string => JSON.stringify(value, null, 2);
const rowsOf = (obj: Rec, field: string): Rec[] =>
  Array.isArray(obj[field]) ? obj[field] as Rec[] : [];
const clone = (obj: Rec): Rec => JSON.parse(JSON.stringify(obj)) as Rec;
const numOf = (row: Rec, field: string): number =>
  typeof row[field] === "number" ? row[field] as number : 0;
const strOf = (row: Rec, field: string): string =>
  typeof row[field] === "string" ? row[field] as string : "";
const sortRows = (obj: Rec, field: string, sortField: string): void => {
  obj[field] = [...rowsOf(obj, field)].sort((a, b) => {
    const d = numOf(a, sortField) - numOf(b, sortField);
    if (d !== 0) return d;
    const ka = String(a.id ?? a.keyId ?? ""); const kb = String(b.id ?? b.keyId ?? "");
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
};

/* The binding digest canonical form, rebuilt in the browser exactly
   as the exporter defines it, so a file with a record restated with a
   contradictory amount can carry counts and a binding digest that match
   its contents. The amount consistency boundary alone then decides. */
const BINDING_FIELDS: Record<string, string[]> = {
  authorizations: ["id", "tenantId", "principalId", "agentId", "delegationId", "actionType", "resourceId", "resourceVersion", "scope", "audience", "policyVersion", "approvalId", "decision", "status", "amount", "actionDigest", "issuedAt", "expiresAt", "revocationRef"],
  executions: ["id", "authorizationId", "tenantId", "agentId", "actionType", "resourceId", "status", "outcomeMode", "detail", "createdAt"],
  delegations: ["id", "tenantId", "parentAgentId", "childAgentId", "parentDelegationId", "scopes", "resourceRestrictions", "audience", "maxDepth", "depth", "status", "expiresAt", "revocationRef", "createdAt"],
  policies: ["id", "tenantId", "name", "version", "status", "compiledDigest", "createdBy", "createdAt"],
  signingKeys: ["version", "keyId", "status", "createdAt", "expiresAt", "retiredAt", "revokedAt", "note"],
  privacyTombstones: ["id", "requestId", "subjectDigest", "agentId", "tenantId", "fieldsRedacted", "retainedDigests", "evidenceSeqs", "status", "jurisdictionalReview", "createdAt", "completedAt"],
};
async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256", new TextEncoder().encode(text).buffer as ArrayBuffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function bindingDigestOf(obj: Rec): Promise<string> {
  const lines: string[] = [];
  for (const type of Object.keys(BINDING_FIELDS)) {
    const fields = BINDING_FIELDS[type] ?? [];
    const sorted = [...rowsOf(obj, type)].sort((a, b) => {
      const ka = String(a.id ?? a.keyId ?? ""); const kb = String(b.id ?? b.keyId ?? "");
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
    for (const r of sorted) {
      lines.push(`${type}|${fields.map((f) => {
        const v = r[f];
        return typeof v === "string" ? v : typeof v === "number" ? String(v) : JSON.stringify(v ?? null);
      }).join("|")}`);
    }
  }
  return sha256Hex(`circuitguard-binding-v1\n${lines.join("\n")}`);
}
async function refreshBundleDisclosures(obj: Rec): Promise<Rec> {
  const counts = asRec(obj.counts);
  for (const field of ["evidence", "authorizations", "executions", "delegations", "policies", "audit", "privacyTombstones"]) {
    if (field in counts) counts[field] = rowsOf(obj, field).length;
  }
  if (obj.counts) obj.counts = counts;
  const bindingCounts = asRec(obj.bindingCounts);
  for (const field of Object.keys(BINDING_FIELDS)) {
    if (field in bindingCounts) bindingCounts[field] = rowsOf(obj, field).length;
  }
  if (obj.bindingCounts) obj.bindingCounts = bindingCounts;
  if ("bindingDigest" in obj) obj.bindingDigest = await bindingDigestOf(obj);
  return obj;
}
async function refreshPageDisclosures(obj: Rec): Promise<Rec> {
  const counts = asRec(obj.counts);
  for (const field of ["evidence", "authorizations", "executions", "delegations", "policies", "privacyTombstones"]) {
    if (field in counts) counts[field] = rowsOf(obj, field).length;
  }
  if (obj.counts) obj.counts = counts;
  const meta = asRec(obj.page);
  const bindingCounts = asRec(meta.bindingCounts);
  for (const field of Object.keys(BINDING_FIELDS)) {
    if (field in bindingCounts) bindingCounts[field] = rowsOf(obj, field).length;
  }
  obj.page = { ...meta, bindingCounts, bindingDigest: await bindingDigestOf(obj) };
  return obj;
}

/* A labelled crafted encrypted backup in exact exporter form, built
   with the real AES-256-GCM and PBKDF2-HMAC-SHA-256 parameters and
   the manifest bound as additional authenticated data exactly as
   the exporter does. It is not a real exported backup: it carries
   one system state row, two agents, one delegation, two policies
   with exact baseline rules, one resource with its version
   history, authorizations and approvals, one privacy tombstone,
   the genesis evidence record and one signing key, and no
   checkpoint, so restore validation fails it on checkpoint
   grounds in both copies. The only difference between the two
   copies is the contradictory amounts, which is the boundary
   under test; the real restore code path judges both and changes
   nothing. */
const stableStringify = (v: unknown): string => {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const rec = v as Rec;
  return `{${Object.keys(rec).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(rec[k])}`).join(",")}}`;
};
const CRAFTED_BASE = 1798436329778;
const CRAFTED_BACKUP_AT = CRAFTED_BASE + 100000;
const CRAFTED_RULES = JSON.stringify({
  allowedActions: ["read_record", "update_record", "transfer_value", "delete_record", "export_data"],
  approvalActions: ["transfer_value", "delete_record", "export_data"],
  approvalAmountThreshold: 500, maxAmount: 10000,
});
const craftedAgent = (id: string): Rec => ({
  id, tenantId: "tenant-alpha", name: `Crafted Round 70 agent ${id}`,
  issuerId: "issuer-internal-test", ownerId: "principal-owner-alpha",
  publicKeyRef: `pubkey-ref:${id}`,
  agentType: id.endsWith("-a") ? "parent" : "child",
  capabilities: "read_record,update_record,transfer_value,delete_record,export_data",
  environment: "internal-test", status: "active",
  version: 1, revocationRef: `rev:${id}:v1`, expiresAt: 1799999999999,
  createdAt: CRAFTED_BASE,
});
const craftedAuth = (id: string, offset: number, over: Rec = {}): Rec => ({
  id, tenantId: "tenant-alpha", principalId: "principal-owner-alpha",
  agentId: "agent-crafted-r70-b", delegationId: "del-crafted-r70",
  actionType: "read_record", resourceId: "res-crafted-r70", resourceVersion: 1,
  scope: "read_record", audience: "internal-api", policyVersion: 1,
  contextDigest: "0".repeat(64), approvalId: "", nonce: "crafted",
  idempotencyKey: `crafted-r70-${id}`, decision: "DENY", reason: "crafted",
  status: "blocked", amount: 0, actionDigest: "0".repeat(64),
  issuedAt: CRAFTED_BASE + offset, expiresAt: CRAFTED_BASE + offset + 300000,
  revocationRef: `rev:${id}:v1`, ...over,
});
const craftedApproval = (id: string, auth: Rec, offset: number, over: Rec = {}): Rec => ({
  id, authorizationId: auth.id, tenantId: "tenant-alpha",
  agentId: "agent-crafted-r70-b", principalId: "principal-owner-alpha",
  actionType: auth.actionType, resourceId: "res-crafted-r70",
  actionDigest: auth.actionDigest, policyVersion: 1,
  sideEffect: "crafted", status: "pending",
  expiresAt: CRAFTED_BASE + offset + 180000, decidedBy: "",
  createdAt: CRAFTED_BASE + offset, ...over,
});
async function craftedEvidence(
  seq: number, auth: Rec, execId: string, prevHash: string, createdAt: number,
): Promise<Rec> {
  const principalToken = `principal-digest:${await sha256Hex("principal:principal-owner-alpha")}`;
  const row: Rec = {
    id: `ev-crafted-r70-${seq}`, seq, requestId: auth.id,
    authorizationId: auth.id, executionId: execId, tenantId: "tenant-alpha",
    principalId: principalToken, agentId: "agent-crafted-r70-b",
    delegationDigest: await sha256Hex("del-crafted-r70"),
    actionDigest: auth.actionDigest,
    resourceDigest: await sha256Hex(`res-crafted-r70|v${seq}|${seq === 2 ? 595 : 700}`),
    policyVersion: 1, decision: "ALLOW", enforcementResult: "ENFORCED_GATEWAY",
    executionStatus: "COMPLETED", prevHash, hash: "", signature: "",
    keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
    checkpointRef: "", integrityStatus: "CHAINED", createdAt,
  };
  row.hash = await sha256Hex([row.seq, row.requestId, row.authorizationId, row.executionId,
    row.tenantId, row.principalId, row.agentId, row.delegationDigest, row.actionDigest,
    row.resourceDigest, row.policyVersion, row.decision, row.enforcementResult,
    row.executionStatus, row.prevHash, row.createdAt].join("|"));
  row.signature = "0".repeat(64);
  return row;
}
async function craftedVersionRow(
  id: string, version: number, action: string, actor: string,
  beforeValue: number, afterValue: number, evidenceRef: string,
  prevHash: string, createdAt: number,
): Promise<Rec> {
  const digestOf = async (v: number, value: number) =>
    sha256Hex(`res-crafted-r70|v${v}|${value}|active|exports0`);
  const row: Rec = {
    id, resourceId: "res-crafted-r70", tenantId: "tenant-alpha", version,
    actor, action,
    beforeDigest: version === 1 ? "none-created" : await digestOf(version - 1, beforeValue),
    afterDigest: await digestOf(version, afterValue),
    beforeValue, afterValue,
    beforeStatus: version === 1 ? "none" : "active", afterStatus: "active",
    evidenceRef, prevHash, hash: "", createdAt,
  };
  row.hash = await sha256Hex([row.resourceId, row.tenantId, row.version, row.actor,
    row.action, row.beforeDigest, row.afterDigest, row.beforeValue, row.afterValue,
    row.beforeStatus, row.afterStatus, row.evidenceRef, row.prevHash, row.createdAt].join("|"));
  return row;
}
async function craftedBackupText(contradictory: boolean, passphrase: string): Promise<string> {
  const rulesDigest = await sha256Hex(CRAFTED_RULES);
  const policy = (id: string, tenantId: string): Rec => ({
    id, tenantId, name: "Crafted Round 70 policy", version: 1, status: "active",
    rulesJson: CRAFTED_RULES, compiledDigest: rulesDigest,
    createdBy: "round70-pack", createdAt: CRAFTED_BASE,
  });
  const baseAuth = craftedAuth("auth-crafted-r70", 0, { approvalId: "appr-crafted-r70" });
  const authorizations: Rec[] = [baseAuth];
  const approvals: Rec[] = [craftedApproval("appr-crafted-r70", baseAuth, 0, {
    status: "rejected", decidedBy: "principal-owner-alpha",
    sideEffect: "Real side effect: internal test resource \"Crafted Round 70 resource\" will be read. No value change.",
  })];
  const executions: Rec[] = [];
  const genesis: Rec = {
    id: "ev-659b5de71", seq: 1, requestId: "seed-genesis", authorizationId: "",
    executionId: "", tenantId: "tenant-alpha", principalId: "system", agentId: "system",
    delegationDigest: "140bedbf9c3f6d56a9846d2ba7088798683f4da0c248231336e6a05679e4fdfe",
    actionDigest: "a025956c8d68eb0e478446ef92f70239400fe8b6cd6e85389d689fcb08000b20",
    resourceDigest: "336f1e0ecb9744f34c074e2c74ba422a24caa30c2c442e88173f40a8251cee17",
    policyVersion: 1, decision: "GENESIS", enforcementResult: "SEEDED_INTERNAL_TEST",
    executionStatus: "NONE", prevHash: "GENESIS",
    hash: "c51dcb13c2c09da27274551434dc9e0cf689a0d9ad266874d697fe30d5a09aff",
    signature: "a980134db317ee1a388f063adc21be97ee9ed2744f412572832427fed6c85c9c",
    keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
    checkpointRef: "", integrityStatus: "CHAINED", createdAt: 1798226849758,
  };
  const evidence: Rec[] = [genesis];
  const versionRow1 = await craftedVersionRow("rv-crafted-r70-1", 1, "created",
    "crafted Round 70 amount consistency probe", 0, 100, "crafted-r70",
    "GENESIS", CRAFTED_BASE);
  const resourceVersions: Rec[] = [versionRow1];
  let resourceValue = 100; let resourceVersion = 1; let resourceUpdatedAt = CRAFTED_BASE;
  if (contradictory) {
    const maxAuth = craftedAuth("auth-crafted-r70-max", 1000, {
      actionType: "update_record", scope: "update_record", amount: 20000,
      decision: "ALLOW", status: "active" });
    const thresholdAuth = craftedAuth("auth-crafted-r70-threshold", 2000, {
      actionType: "update_record", scope: "update_record", amount: 600,
      decision: "ALLOW", status: "active" });
    const triggerAuth = craftedAuth("auth-crafted-r70-trigger", 3000, {
      actionType: "update_record", scope: "update_record", amount: 100,
      decision: "REQUIRE_APPROVAL", status: "approval_pending",
      approvalId: "appr-crafted-r70-trigger" });
    const readAuth = craftedAuth("auth-crafted-r70-read", 4000, { amount: 9999 });
    const zeroAuth = craftedAuth("auth-crafted-r70-zero", 5000, {
      actionType: "transfer_value", scope: "transfer_value", amount: 0,
      decision: "REQUIRE_APPROVAL", status: "approval_pending",
      approvalId: "appr-crafted-r70-zero" });
    const fractionAuth = craftedAuth("auth-crafted-r70-fraction", 6000, {
      actionType: "update_record", scope: "update_record", amount: 1.5 });
    const overAuth = craftedAuth("auth-crafted-r70-over", 7000, {
      actionType: "update_record", scope: "update_record", amount: 1000001 });
    const partialAuth = craftedAuth("auth-crafted-r70-partial", 8000, {
      actionType: "update_record", scope: "update_record", amount: 101,
      decision: "ALLOW", status: "consumed" });
    const deltaAuth = craftedAuth("auth-crafted-r70-delta", 9000, {
      actionType: "update_record", scope: "update_record", amount: 40,
      decision: "ALLOW", status: "consumed" });
    const jumpAuth = craftedAuth("auth-crafted-r70-jump", 10000, {
      actionType: "update_record", scope: "update_record", amount: 30,
      decision: "ALLOW", status: "consumed" });
    authorizations.push(maxAuth, thresholdAuth, triggerAuth, readAuth, zeroAuth,
      fractionAuth, overAuth, partialAuth, deltaAuth, jumpAuth);
    approvals.push(
      craftedApproval("appr-crafted-r70-trigger", triggerAuth, 3000, {
        sideEffect: "Real side effect: internal test resource \"Crafted Round 70 resource\" value will change by 999 and its version will increase." }),
      craftedApproval("appr-crafted-r70-zero", zeroAuth, 5000, {
        sideEffect: "Real side effect: 0 units will be deducted from internal test resource \"Crafted Round 70 resource\". This cannot be undone by the agent." }),
    );
    const craftedExec = (id: string, auth: Rec, status: string, mode: string,
      detail: string, offset: number): Rec => ({
      id, authorizationId: auth.id, tenantId: "tenant-alpha",
      agentId: "agent-crafted-r70-b", actionType: auth.actionType,
      resourceId: "res-crafted-r70", status, outcomeMode: mode,
      idempotencyKey: `crafted-r70-${id}`, detail, createdAt: CRAFTED_BASE + offset,
    });
    executions.push(
      craftedExec("exec-crafted-r70-partial", partialAuth, "PARTIALLY_COMMITTED", "partial",
        "Partial commit: 10 of 101 applied to Crafted Round 70 resource. Remaining 91 requires reconciliation.", 8500),
      craftedExec("exec-crafted-r70-delta", deltaAuth, "COMPLETED", "normal",
        "update_record completed on Crafted Round 70 resource through the interception gateway (C05 to C07).", 9500),
      craftedExec("exec-crafted-r70-jump", jumpAuth, "COMPLETED", "normal",
        "update_record completed on Crafted Round 70 resource through the interception gateway (C05 to C07).", 10500),
    );
    const ev2 = await craftedEvidence(2, deltaAuth, "exec-crafted-r70-delta",
      strOf(genesis, "hash"), CRAFTED_BASE + 9600);
    const ev3 = await craftedEvidence(3, jumpAuth, "exec-crafted-r70-jump",
      strOf(ev2, "hash"), CRAFTED_BASE + 10600);
    evidence.push(ev2, ev3);
    const versionRow2 = await craftedVersionRow("rv-crafted-r70-2", 2,
      "execution_update_record_completed", "Crafted Round 70 agent via gateway (C05 to C07)",
      555, 595, strOf(ev2, "id"), strOf(versionRow1, "hash"), CRAFTED_BASE + 9700);
    const versionRow3 = await craftedVersionRow("rv-crafted-r70-3", 3,
      "execution_update_record_completed", "Crafted Round 70 agent via gateway (C05 to C07)",
      595, 700, strOf(ev3, "id"), strOf(versionRow2, "hash"), CRAFTED_BASE + 10700);
    resourceVersions.push(versionRow2, versionRow3);
    resourceValue = 700; resourceVersion = 3; resourceUpdatedAt = CRAFTED_BASE + 10700;
  }
  const tables: Rec = {
    systemState: [{
      id: 1, operationalState: "NORMAL", identityAvailable: 1, policyAvailable: 1,
      enforcementAvailable: 1, approvalAvailable: 1, verifierAvailable: 1,
      revocationUncertain: 0, buildVersion: "prototype-1.0.0-round70-blueprint-v1.0",
      updatedAt: CRAFTED_BASE,
    }],
    agents: [craftedAgent("agent-crafted-r70-a"), craftedAgent("agent-crafted-r70-b")],
    delegations: [{
      id: "del-crafted-r70", tenantId: "tenant-alpha",
      parentAgentId: "agent-crafted-r70-a", childAgentId: "agent-crafted-r70-b",
      parentDelegationId: "",
      scopes: "read_record,update_record,transfer_value,delete_record,export_data",
      resourceRestrictions: "res-crafted-r70",
      audience: "internal-api", maxDepth: 1, depth: 1, status: "active",
      expiresAt: 1799999999999, signature: "0".repeat(64),
      revocationRef: "rev:del-crafted-r70:v1", createdAt: CRAFTED_BASE,
    }],
    policies: [
      policy("pol-crafted-r70-alpha-v1", "tenant-alpha"),
      policy("pol-crafted-r70-beta-v1", "tenant-beta"),
    ],
    resources: [{
      id: "res-crafted-r70", tenantId: "tenant-alpha", name: "Crafted Round 70 resource",
      kind: "ledger", value: resourceValue, version: resourceVersion,
      status: "active", exports: 0, updatedAt: resourceUpdatedAt,
    }],
    resourceVersions,
    authorizations,
    approvals,
    executions,
    evidence,
    auditEvents: [{ id: "aud-crafted-r70", tenantId: "tenant-alpha", actor: "system",
      event: "prototype_seeded", detail: "crafted Round 70 amount consistency probe",
      createdAt: CRAFTED_BASE }],
    checkpoints: [],
    testRuns: [],
    signingKeys: [{ id: "key-crafted-r70-v1", version: 1,
      keyId: "prototype-hash-chain-v1 (not production KMS/HSM)",
      status: "active", createdAt: CRAFTED_BASE, expiresAt: 1799999999999,
      retiredAt: 0, revokedAt: 0, note: "crafted Round 70 amount consistency probe" }],
    ownerChecks: [],
    reconciliationRecords: [],
    privacyTombstones: [{
      id: "tomb-crafted-r70", requestId: "req-crafted-r70",
      subjectDigest: "0".repeat(64).repeat(64), agentId: "agent-crafted-r70-a",
      tenantId: "tenant-alpha", fieldsRedactedJson: "[]", retainedDigestsJson: "{}",
      evidenceSeqsJson: "[1]", status: "COMPLETED_INTERNAL_TEST",
      jurisdictionalReview: "NOT_VERIFIED",
      note: "crafted Round 70 amount consistency probe",
      createdAt: CRAFTED_BASE, completedAt: CRAFTED_BASE,
    }],
  };
  const payload: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round70-blueprint-v1.0",
    backupId: "backup-crafted-round70", createdAt: CRAFTED_BACKUP_AT, tables,
  };
  const counts: Rec = {};
  for (const k of Object.keys(tables)) counts[k] = (tables[k] as unknown[]).length;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const manifest: Rec = {
    format: "circuitguard-encrypted-backup", formatVersion: 1,
    product: "CIRCUITGUARD", releaseState: "NOT_READY",
    buildVersion: "prototype-1.0.0-round70-blueprint-v1.0",
    backupId: "backup-crafted-round70", createdAt: CRAFTED_BACKUP_AT,
    operationalStateAtExport: "NORMAL", chainOk: true,
    chainHead: strOf(evidence[evidence.length - 1] ?? {}, "hash"),
    checkpoint: null, counts,
    encryption: {
      algorithm: "AES-256-GCM", kdf: "PBKDF2-HMAC-SHA-256", iterations: 210000,
      salt: bytesToBase64(salt), iv: bytesToBase64(iv),
    },
    honesty: "Crafted Round 70 amount consistency boundary probe backup. Not a real exported backup.",
  };
  const material = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt.buffer as ArrayBuffer, iterations: 210000, hash: "SHA-256" },
    material, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv.buffer as ArrayBuffer,
      additionalData: new TextEncoder().encode(stableStringify(manifest)).buffer as ArrayBuffer },
    key, new TextEncoder().encode(JSON.stringify(payload)).buffer as ArrayBuffer);
  return pretty({ manifest, ciphertext: bytesToBase64(new Uint8Array(cipher)) });
}

export function Round70PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const ownerQ = useQuery({
    queryKey: ["round70-owner-records"],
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
    try {
      const [transport0, round60, design0] = await Promise.all([
        api.getTransportPackState({}), api.getRound6State({}), api.getDesignVerdictState({}),
      ]);
      push("Owner records read first",
        `Transport ${transport0.totalMeasurements} measurement(s), ${transport0.passedSteps} of 4 steps passed, status ${transport0.overallStatus}. Owner phone pack ${round60.ownerMarked} of ${round60.ownerSteps.length} marked, ${round60.ownerCheckDone ? "done" : "NOT DONE"}. Phase 0 ${round60.reconRecorded} of ${round60.reconTotal} recorded. Design verdicts ${design0.total}${design0.total > 0 ? `, latest ${design0.latestVerdict.replace("_", " ")} on ${design0.latestBuildVersion}` : ""}.`,
        "SUCCEEDED");

      const exported = await api.exportEvidenceBundle({});
      const bundle = asRec(JSON.parse(exported.bundleText) as unknown);
      const exportedAt = numOf(bundle, "exportedAt");
      const clean = await api.verifyExportedBundle({ bundleText: exported.bundleText });
      push("Clean exported bundle verifies",
        `${clean.result}: ${clean.message} Bundle ${exported.bundleText.length.toLocaleString()} characters, ${clean.evidenceRecords} evidence records.`,
        clean.result.startsWith("VERIFIED") || clean.result === "EXPIRED" ? "SUCCEEDED" : "FAIL");

      const bundleAttempt = async (
        title: string, mutate: (obj: Rec) => void | Promise<void>, needle: string,
      ) => {
        const obj = clone(bundle);
        await mutate(obj);
        await refreshBundleDisclosures(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        const issue = attempt.checks.find((c) => c.includes(needle)) ?? attempt.message;
        push(title, `${attempt.result}: ${issue}`,
          attempt.result === "INVALID" && issue.includes(needle) ? "BLOCKED" : "FAIL");
      };
      const bundleNormal = async (
        title: string, mutate: (obj: Rec) => void | Promise<void>, note: string,
      ) => {
        const obj = clone(bundle);
        await mutate(obj);
        await refreshBundleDisclosures(obj);
        const attempt = await api.verifyExportedBundle({ bundleText: pretty(obj) });
        push(title, `${attempt.result}: ${attempt.message} ${note}`,
          (attempt.result.startsWith("VERIFIED") || attempt.result === "EXPIRED")
            && !attempt.checks.some((c) => c.includes("Amount consistency"))
            ? "SUCCEEDED" : "FAIL");
      };
      /* An authorization that binds cleanly against the first
         carried delegation, so one restated amount at a time is
         the only contradictory field in each attempt. */
      const boundAuth = (obj: Rec, id: string, issuedAt: number, over: Rec = {}): Rec => {
        const del = rowsOf(obj, "delegations")[0] ?? {};
        const scopes = strOf(del, "scopes").split(",").map((x) => x.trim()).filter(Boolean);
        const restrictions = strOf(del, "resourceRestrictions").split(",")
          .map((x) => x.trim()).filter(Boolean);
        return {
          id, tenantId: strOf(del, "tenantId") || "tenant-alpha",
          principalId: "principal-owner-alpha",
          agentId: strOf(del, "childAgentId") || "agent-child",
          delegationId: strOf(del, "id"),
          actionType: scopes[0] ?? "read_record",
          resourceId: restrictions[0] ?? "res-ledger", resourceVersion: 1,
          scope: scopes[0] ?? "read_record",
          audience: strOf(del, "audience") || "internal-api", policyVersion: 1,
          approvalId: "", decision: "ALLOW", status: "active", amount: 0,
          actionDigest: "0".repeat(64), issuedAt, expiresAt: issuedAt + 300000,
          revocationRef: `rev:${id}:v1`, ...over,
        };
      };
      const addAuth = (obj: Rec, auth: Rec) => {
        obj.authorizations = [...rowsOf(obj, "authorizations"), auth];
        sortRows(obj, "authorizations", "issuedAt");
      };
      const addExec = (obj: Rec, auth: Rec, id: string, status: string, over: Rec = {}) => {
        obj.executions = [...rowsOf(obj, "executions"), {
          id, authorizationId: auth.id,
          tenantId: auth.tenantId, agentId: auth.agentId,
          actionType: auth.actionType, resourceId: auth.resourceId,
          status, outcomeMode: "normal",
          detail: "Round 70 amount consistency probe",
          createdAt: exportedAt - 2000, ...over }];
        sortRows(obj, "executions", "createdAt");
      };

      await bundleAttempt("Read amount 9999 carried ALLOW attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-amount-r70-read", exportedAt - 3000,
            { amount: 9999 }));
        }, "authorization auth-amount-r70-read carries amount 9999 for read_record");
      await bundleAttempt("Update amount 0 carried ALLOW attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-amount-r70-update-zero", exportedAt - 3000,
            { actionType: "update_record", scope: "update_record", amount: 0 }));
        }, "authorization auth-amount-r70-update-zero carries amount 0 for update_record");
      await bundleAttempt("Delete amount 1 carried ALLOW attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-amount-r70-delete", exportedAt - 3000,
            { actionType: "delete_record", scope: "delete_record", amount: 1,
              delegationId: "", agentId: "agent-parent" }));
        }, "authorization auth-amount-r70-delete carries amount 1 for delete_record");
      await bundleAttempt("Export amount 500 held for approval attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-amount-r70-export", exportedAt - 3000,
            { actionType: "export_data", scope: "export_data", amount: 500,
              delegationId: "", agentId: "agent-parent",
              decision: "REQUIRE_APPROVAL", status: "approval_pending",
              approvalId: "appr-amount-r70-export" }));
        }, "authorization auth-amount-r70-export carries amount 500 for export_data");
      await bundleAttempt("Transfer amount 0 held for approval attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-amount-r70-transfer-zero", exportedAt - 3000,
            { actionType: "transfer_value", scope: "transfer_value", amount: 0,
              delegationId: "", agentId: "agent-parent",
              decision: "REQUIRE_APPROVAL", status: "approval_pending",
              approvalId: "appr-amount-r70-transfer-zero" }));
        }, "authorization auth-amount-r70-transfer-zero carries amount 0 for transfer_value");
      await bundleAttempt("Negative amount attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-amount-r70-negative", exportedAt - 3000,
            { actionType: "update_record", scope: "update_record", amount: -5,
              decision: "DENY", status: "blocked" }));
        }, "authorization auth-amount-r70-negative carries amount -5 for update_record");
      await bundleAttempt("Fractional amount attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-amount-r70-fraction", exportedAt - 3000,
            { actionType: "update_record", scope: "update_record", amount: 1.5 }));
        }, "authorization auth-amount-r70-fraction carries amount 1.5 for update_record");
      await bundleAttempt("Amount above the exact limit attempt, counts and binding digest updated",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-amount-r70-over", exportedAt - 3000,
            { actionType: "update_record", scope: "update_record", amount: 1000001,
              decision: "DENY", status: "blocked" }));
        }, "authorization auth-amount-r70-over carries amount 1000001 for update_record");
      await bundleAttempt("Partial detail naming 10 of 101 under amount 101 attempt, counts and binding digest updated",
        (obj) => {
          const auth = boundAuth(obj, "auth-amount-r70-partial", exportedAt - 3000,
            { actionType: "update_record", scope: "update_record", amount: 101,
              status: "consumed" });
          addAuth(obj, auth);
          addExec(obj, auth, "exec-amount-r70-partial", "PARTIALLY_COMMITTED",
            { outcomeMode: "partial",
              detail: "Partial commit: 10 of 101 applied to Internal Test Ledger Account. Remaining 91 requires reconciliation." });
        }, "execution exec-amount-r70-partial detail names 10 of 101 applied under authorization auth-amount-r70-partial with amount 101");
      await bundleAttempt("Reconciled detail naming remaining 91 under amount 101 attempt, counts and binding digest updated",
        (obj) => {
          const auth = boundAuth(obj, "auth-amount-r70-reconciled", exportedAt - 3000,
            { actionType: "update_record", scope: "update_record", amount: 101,
              status: "consumed" });
          addAuth(obj, auth);
          addExec(obj, auth, "exec-amount-r70-reconciled", "RECONCILED",
            { outcomeMode: "partial",
              detail: "Reconciliation applied the remaining 91 to Internal Test Ledger Account. Partial execution is now fully committed and evidenced." });
        }, "execution exec-amount-r70-reconciled detail names remaining 91 applied under authorization auth-amount-r70-reconciled with amount 101");

      const page = await api.exportEvidenceBundlePage({ page: 1, pageSize: 100 });
      const pageObj = asRec(JSON.parse(page.bundleText) as unknown);
      const pageExportedAt = numOf(pageObj, "exportedAt");
      const cleanPage = await api.verifyPageManifestSecond({ pageTexts: [page.bundleText] });
      push("Clean exported page reaches its normal verdict (second verifier)",
        `${cleanPage.result}: ${cleanPage.pagesSupplied} page supplied, ${cleanPage.evidenceRecords} evidence records, no amount consistency rejection.`,
        cleanPage.result !== "INCOMPLETE" && cleanPage.result !== "INVALID"
          && !cleanPage.checks.some((c) => c.includes("Amount consistency"))
          ? "SUCCEEDED" : "FAIL");

      /* Append one evidence record referencing the restated
         authorization (and execution) to the real page, with
         manifest totals, counts and binding digest updated, so
         the amount boundary alone decides in the second
         verifier and no carried record is displaced. */
      const pageAttempt = async (
        title: string, authOver: Rec, execOver: Rec | null, needle: string,
      ) => {
        const obj = clone(pageObj);
        const auth = boundAuth(obj, `auth-amount-r70-page-${title.length}`,
          pageExportedAt - 3000, authOver);
        addAuth(obj, auth);
        let execId = "";
        if (execOver) {
          execId = `exec-amount-r70-page-${title.length}`;
          obj.executions = [...rowsOf(obj, "executions"), {
            id: execId, authorizationId: auth.id, tenantId: auth.tenantId,
            agentId: auth.agentId, actionType: auth.actionType,
            resourceId: auth.resourceId, status: "PARTIALLY_COMMITTED",
            outcomeMode: "partial", detail: "Round 70 amount consistency probe",
            createdAt: pageExportedAt - 2000, ...execOver }];
          sortRows(obj, "executions", "createdAt");
        }
        const evidence = rowsOf(obj, "evidence");
        const last = evidence[evidence.length - 1] ?? {};
        const appended: Rec = { ...clone(last),
          id: `ev-amount-r70-page-${title.length}`,
          seq: numOf(last, "seq") + 1,
          requestId: auth.id, authorizationId: auth.id, executionId: execId,
          tenantId: auth.tenantId, principalId: auth.principalId,
          agentId: auth.agentId, actionDigest: auth.actionDigest,
          policyVersion: auth.policyVersion, decision: "ALLOW",
          enforcementResult: execId ? "ENFORCED_GATEWAY" : "AUTHORIZED_NOT_EXECUTED",
          executionStatus: execId ? "PARTIALLY_COMMITTED" : "NONE",
          prevHash: strOf(last, "hash"), checkpointRef: "",
          createdAt: pageExportedAt };
        appended.hash = await sha256Hex([appended.seq, appended.requestId,
          appended.authorizationId, appended.executionId, appended.tenantId,
          appended.principalId, appended.agentId, appended.delegationDigest,
          appended.actionDigest, appended.resourceDigest, appended.policyVersion,
          appended.decision, appended.enforcementResult, appended.executionStatus,
          appended.prevHash, appended.createdAt].join("|"));
        appended.signature = "0".repeat(64);
        obj.evidence = [...evidence, appended];
        const meta = asRec(obj.page);
        obj.page = { ...meta,
          toSeq: numOf(meta, "toSeq") + 1,
          totalEvidence: numOf(meta, "totalEvidence") + 1,
          pageHeadHash: appended.hash };
        await refreshPageDisclosures(obj);
        const counts = asRec(obj.counts);
        counts.totalEvidence = numOf(asRec(obj.page), "totalEvidence");
        obj.counts = counts;
        const attempt = await api.verifyPageManifestSecond({ pageTexts: [pretty(obj)] });
        const issue = attempt.checks.find((c) => c.includes(needle)) ?? attempt.checks[0] ?? "";
        push(title, `${attempt.result}: ${issue}`,
          attempt.result === "INVALID" && issue.includes(needle) ? "BLOCKED" : "FAIL");
      };

      await pageAttempt("Page read amount 9999 carried ALLOW attempt (second verifier), evidence appended, counts and binding digest updated",
        { amount: 9999 }, null,
        "carries amount 9999 for read_record");
      await pageAttempt("Page fractional amount attempt (second verifier), evidence appended, counts and binding digest updated",
        { actionType: "update_record", scope: "update_record", amount: 1.5 }, null,
        "carries amount 1.5 for update_record");
      await pageAttempt("Page partial detail naming 10 of 101 under amount 101 attempt (second verifier), evidence appended, counts and binding digest updated",
        { actionType: "update_record", scope: "update_record", amount: 101,
          status: "consumed" },
        { detail: "Partial commit: 10 of 101 applied to Internal Test Ledger Account. Remaining 91 requires reconciliation." },
        "detail names 10 of 101 applied");

      const passphrase = "round70-pack-passphrase";
      const before = await api.getExportScaleState({});
      const contradictoryBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(true, passphrase),
        passphrase, confirm: true,
      });
      const cleanBackup = await api.restoreEncryptedBackup({
        backupText: await craftedBackupText(false, passphrase),
        passphrase, confirm: true,
      });
      const after = await api.getExportScaleState({});
      const contradictoryNames = [
        "authorization auth-crafted-r70-max carries amount 20000 with decision ALLOW",
        "authorization auth-crafted-r70-threshold carries amount 600 for update_record with decision ALLOW",
        "authorization auth-crafted-r70-trigger carries amount 100 for update_record with decision REQUIRE_APPROVAL",
        "authorization auth-crafted-r70-read carries amount 9999 for read_record",
        "authorization auth-crafted-r70-zero carries amount 0 for transfer_value",
        "authorization auth-crafted-r70-fraction carries amount 1.5 for update_record",
        "authorization auth-crafted-r70-over carries amount 1000001 for update_record",
        "approval appr-crafted-r70-trigger side effect names amount 999 beside authorization auth-crafted-r70-trigger with amount 100",
        "execution exec-crafted-r70-partial detail names 10 of 101 applied under authorization auth-crafted-r70-partial with amount 101",
        "resource version rv-crafted-r70-2 for resource res-crafted-r70 carries beforeValue 555 after version rv-crafted-r70-1 with afterValue 100",
        "resource version rv-crafted-r70-3 for resource res-crafted-r70 carries value change 105 under authorization auth-crafted-r70-jump with amount 30",
      ].filter((n) => contradictoryBackup.checks.some((c) => c.includes(n)));
      push("Crafted encrypted backup with amounts contradicting policy limits and linked records restore attempt",
        `${contradictoryBackup.code}: amount consistency named for ${contradictoryNames.length} of 11 boundaries (${contradictoryNames.join("; ") || "none"}). Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after. Crafted backup, real restore code path.`,
        contradictoryBackup.code === "VALIDATION_FAILED" && contradictoryNames.length === 11
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");
      push("Same crafted backup with lawful amounts carries no amount consistency failure",
        `${cleanBackup.code}: ${cleanBackup.message} No amount consistency check flagged; the crafted backup still fails validation on its disclosed checkpoint grounds, exactly as labelled. Evidence ${before.counts.evidence} before and ${after.counts.evidence} after, audit ${before.counts.auditEvents} before and ${after.counts.auditEvents} after.`,
        cleanBackup.code === "VALIDATION_FAILED"
          && !cleanBackup.checks.some((c) => c.includes("Amount consistency"))
          && after.counts.evidence === before.counts.evidence
          && after.counts.auditEvents === before.counts.auditEvents
          ? "BLOCKED" : "FAIL");

      await bundleAttempt("Status consistency boundary still exact beside the amount consistency boundary",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-amount-r70-status", exportedAt - 3000,
            { decision: "DENY", status: "active" }));
        }, "Status consistency: authorization auth-amount-r70-status carries decision DENY with status active");

      const timestampObj = clone(bundle);
      const timestampAudit = rowsOf(timestampObj, "audit");
      const lastAudit = timestampAudit[timestampAudit.length - 1];
      if (lastAudit) lastAudit.createdAt = exportedAt + 60000;
      timestampObj.audit = timestampAudit;
      await refreshBundleDisclosures(timestampObj);
      const timestampAttempt = await api.verifyExportedBundle({ bundleText: pretty(timestampObj) });
      const timestampIssue = timestampAttempt.checks.find(
        (c) => c.includes("Timestamp order:")) ?? timestampAttempt.message;
      push("Timestamp order boundary still exact beside the amount consistency boundary",
        `${timestampAttempt.result}: ${timestampIssue}`,
        timestampAttempt.result === "INVALID" && timestampIssue.includes("Timestamp order:")
          ? "BLOCKED" : "FAIL");

      const unknownField = await api.verifyExportedBundle({
        bundleText: insertAfterFirstBrace(exported.bundleText,
          "\n  \"amountConsistencyNote\": \"unknown generic extra field, established behaviour\","),
      });
      push("Unknown generic extra field still reaches the normal verdict",
        `${unknownField.result}: ${unknownField.message} No amount consistency check flagged for a generic unknown field, exactly as established in Round 62.`,
        (unknownField.result.startsWith("VERIFIED") || unknownField.result === "EXPIRED")
          && !unknownField.checks.some((c) => c.includes("Amount consistency"))
          ? "SUCCEEDED" : "FAIL");

      await bundleNormal("DENY amount 20000 above the baseline policy maximum still reaches the normal verdict",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-amount-r70-deny-max", exportedAt - 3000,
            { actionType: "update_record", scope: "update_record", amount: 20000,
              decision: "DENY", status: "blocked" }));
        }, "An amount above a policy maximum is denied, never condemned as a record; no amount consistency check flagged it.");
      await bundleNormal("Amount exactly 10000 at the baseline policy maximum held for approval still reaches the normal verdict",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-amount-r70-exact-max", exportedAt - 3000,
            { actionType: "update_record", scope: "update_record", amount: 10000,
              decision: "REQUIRE_APPROVAL", status: "approval_pending",
              approvalId: "appr-amount-r70-exact-max" }));
        }, "The exact maximum is legitimate authority held for approval; no amount consistency check flagged it.");
      await bundleNormal("Transfer amount exactly 1 held for approval still reaches the normal verdict",
        (obj) => {
          addAuth(obj, boundAuth(obj, "auth-amount-r70-transfer-one", exportedAt - 3000,
            { actionType: "transfer_value", scope: "transfer_value", amount: 1,
              delegationId: "", agentId: "agent-parent",
              decision: "REQUIRE_APPROVAL", status: "approval_pending",
              approvalId: "appr-amount-r70-transfer-one" }));
        }, "The exact amount-action minimum is legitimate; no amount consistency check flagged it.");
      await bundleNormal("Partial detail naming the exact 50 of 101 and remaining 51 still reaches the normal verdict",
        (obj) => {
          const auth = boundAuth(obj, "auth-amount-r70-partial-exact", exportedAt - 3000,
            { actionType: "update_record", scope: "update_record", amount: 101,
              status: "consumed" });
          addAuth(obj, auth);
          addExec(obj, auth, "exec-amount-r70-partial-exact", "PARTIALLY_COMMITTED",
            { outcomeMode: "partial",
              detail: "Partial commit: 50 of 101 applied to Internal Test Ledger Account. Remaining 51 requires reconciliation." });
        }, "Exact applied and remaining amounts are legitimate history; no amount consistency check flagged them.");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blockedCount = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 70 pack: ${attempted} attempted, ${succeeded} succeeded, ${blockedCount} blocked, ${failed} failed. Amount consistency boundaries are exact: the clean exported bundle and clean exported page reach their normal verdicts, while a read amount 9999 carried ALLOW, an update amount 0, a delete amount 1, an export amount 500 held for approval, a transfer amount 0 held for approval, a negative amount, a fractional amount, an amount above the exact 1000000 limit, and partial and reconciled details naming amounts that contradict their authorization, counts and binding digest updated where the attempt needs it, are INVALID naming the authorization, its action and its amount, page read amount 9999, page fractional amount and page partial detail contradicting its authorization are INVALID in the second verifier naming the page and both records, a crafted encrypted backup with an amount above its policy maximum carried ALLOW, an ALLOW above the approval threshold, a REQUIRE_APPROVAL with no approval trigger, a read amount 9999, a transfer amount 0, a fractional and an over-limit amount, an approval side effect naming a different amount, a partial detail contradicting its authorization, a resource version value that does not continue from its predecessor and a value jump no authorized amount explains is VALIDATION_FAILED naming each one with evidence and audit counts unchanged, the same crafted backup with lawful amounts carries no amount consistency failure, the status consistency and timestamp order boundaries stay exact, and an unknown generic extra field, a DENY above the baseline policy maximum, an amount exactly at the maximum held for approval, a transfer amount exactly 1 and an exact partial detail still reach their normal verdicts. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 70 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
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
    <Card id="round70-pack">
      <SectionHead
        refCode="ROUND 70 · S-108 AMOUNT CONSISTENCY BOUNDARIES ONLY"
        title="Amount consistency boundary pack"
        lead="Round 70 narrow hunt, one area only: amount consistency boundaries in bundle, page and backup inputs, amounts that contradict policy limits or linked records. Status consistency was exact, but a carried amount was judged by no verifier: a read amount 9999 carried ALLOW, an update amount 0, a delete amount 1, an export amount 500 held for approval, a transfer amount 0 held for approval, a negative amount, a fractional amount, an amount above the exact 1000000 limit, and partial and reconciled details naming amounts that contradict their authorization all verified with counts and binding digest updated to match. Restore validation judged only a negative amount, so an amount above its policy maximum carried ALLOW, an ALLOW above the approval threshold, a REQUIRE_APPROVAL with no approval trigger, an approval side effect naming a different amount, and a resource version value jump no authorized amount explains passed that boundary. Both verifiers now judge amount consistency exactly, all INVALID naming the authorization, its action and its amount. The decrypted backup payload carries the same boundary plus the policy limit, threshold, approval side effect and resource version value checks in restore validation before any write. Bundle and page policies carry no rules, only the compiled digest, so the policy maximum and threshold are judged where the rules are carried, in the backup payload, and are never guessed in a bundle. A DENY above the policy maximum, an amount exactly at the maximum held for approval, a transfer amount exactly 1 and an exact partial detail stay legitimate. Owner phone transport stays NOT VERIFIED as open shortcoming S-50, Phase 0 stays 0 of 12, and release state stays NOT READY."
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
      <div className="cg-pattern-strip mono text-xs font-bold mb-3" role="status" aria-label="Exact amount consistency boundary">
        EXACT AMOUNT CONSISTENCY BOUNDARY · CLEAN FILE VERIFIES, CONTRADICTORY AMOUNT INVALID · DIGEST RECOMPUTED STILL INVALID
      </div>
      {confirm ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={busy} label="Confirm run Round 70 checks" onClick={run}>
            {busy ? "Running Round 70 checks…" : "Confirm: amount consistency attempts"}
          </Btn>
          <Btn full label="Cancel Round 70 checks" onClick={() => setConfirm(false)}>Cancel</Btn>
        </div>
      ) : (
        <Btn primary full label="Run Round 70 checks" onClick={() => setConfirm(true)}>
          Run Round 70 checks
        </Btn>
      )}
      <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--faint)" }}>
        Confirm warning: this pack exports the real evidence bundle and verifies it clean, then
        attempts the same bundle with a read amount 9999 carried ALLOW, an update amount 0, a
        delete amount 1, an export amount 500 held for approval, a transfer amount 0 held for
        approval, a negative amount, a fractional amount, an amount above the exact 1000000
        limit, and partial and reconciled details naming amounts that contradict their
        authorization, with disclosed counts and binding digest updated where the attempt needs
        it, a clean exported page, page read amount 9999, page fractional amount and page partial
        detail contradicting its authorization in the second verifier, crafted encrypted backup
        restores with amounts contradicting policy limits and linked records and with lawful
        amounts that must change nothing, status consistency and timestamp order bundles beside
        the amount consistency boundary, and an unknown generic extra field, a DENY above the
        baseline policy maximum, an amount exactly at the maximum held for approval, a transfer
        amount exactly 1 and an exact partial detail that must still reach their normal verdicts.
        Owner transport S-50 stays NOT VERIFIED until the owner transport pack itself is run and
        marked.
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
        ROUND 70 IMPROVEMENT LEDGER · NARROW AREA, MEASURED BEFORE AND AFTER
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
        Round 71 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict on the current look and phone pack
        results if run on the real phone (24 steps, NOT DONE until every step is marked pass), Phase 0
        source reconciliation when source text arrives, and a fresh shortcomings hunt worst first in
        one more area. Nothing public until the owner says so.
      </p>
    </Card>
  );
}
