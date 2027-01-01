import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { AuthorityGate, Badge, Btn, Card, CircuitMark, EmptyState, Field, HeroTraces, Icon, ICONS, PlaneHead, PLANE_SCOPE, SectionHead, TechDetails, fmtTime, scrollToId, short, statusColor } from "./ui";

/* Round 5 (S-34): registry panels load on demand through a dynamic import.
   Whether the platform bundler emits a separate chunk is measured from the
   build output, never claimed without evidence. */
const RegistryPanels = lazy(() => import("./registry-panels"));
import { LazyPanel } from "./tests-lazy";
import { Round201PackPanel } from "./round201-panels";
import { Round202PackPanel } from "./round202-panels";
import { KeyLifecyclePanel, OwnerPhoneCheckPack, Phase0Reconciliation } from "./round6-panels";
import { BackupRestorePanel } from "./round7-panels";
import { IncidentPanel } from "./round8-panels";
const AbusePackPanel = lazy(() => import("./round9-panels").then((mod) => ({ default: mod.AbusePackPanel })));
const ConcurrencyPackPanel = lazy(() => import("./round10-panels").then((mod) => ({ default: mod.ConcurrencyPackPanel })));
const LoadSoakPackPanel = lazy(() => import("./round11-panels").then((mod) => ({ default: mod.LoadSoakPackPanel })));
const GrowthRetentionPackPanel = lazy(() => import("./round12-panels").then((mod) => ({ default: mod.GrowthRetentionPackPanel })));
const ExportScalePackPanel = lazy(() => import("./round13-panels").then((mod) => ({ default: mod.ExportScalePackPanel })));
const Round14PackPanel = lazy(() => import("./round14-panels").then((mod) => ({ default: mod.Round14PackPanel })));
const Round15PackPanel = lazy(() => import("./round15-panels").then((mod) => ({ default: mod.Round15PackPanel })));
const Round16TransportPanel = lazy(() => import("./round16-panels").then((mod) => ({ default: mod.Round16TransportPanel })));
const Round17PackPanel = lazy(() => import("./round17-panels").then((mod) => ({ default: mod.Round17PackPanel })));
const Round18PackPanel = lazy(() => import("./round18-panels").then((mod) => ({ default: mod.Round18PackPanel })));
const Round19PackPanel = lazy(() => import("./round19-panels").then((mod) => ({ default: mod.Round19PackPanel })));
const Round20PackPanel = lazy(() => import("./round20-panels").then((mod) => ({ default: mod.Round20PackPanel })));
const Round21PackPanel = lazy(() => import("./round21-panels").then((mod) => ({ default: mod.Round21PackPanel })));
const Round22PackPanel = lazy(() => import("./round22-panels").then((mod) => ({ default: mod.Round22PackPanel })));
const Round23PackPanel = lazy(() => import("./round23-panels").then((mod) => ({ default: mod.Round23PackPanel })));
const Round24PackPanel = lazy(() => import("./round24-panels").then((mod) => ({ default: mod.Round24PackPanel })));
const Round25PackPanel = lazy(() => import("./round25-panels").then((mod) => ({ default: mod.Round25PackPanel })));
const Round26OpeningPanel = lazy(() => import("./round26-panels").then((mod) => ({ default: mod.Round26OpeningPanel })));
const Round26PackPanel = lazy(() => import("./round26-panels").then((mod) => ({ default: mod.Round26PackPanel })));
const Round27OpeningPanel = lazy(() => import("./round27-panels").then((mod) => ({ default: mod.Round27OpeningPanel })));
const Round28PackPanel = lazy(() => import("./round28-panels").then((mod) => ({ default: mod.Round28PackPanel })));
const Round29OpeningPanel = lazy(() => import("./round29-panels").then((mod) => ({ default: mod.Round29OpeningPanel })));
const Round29PackPanel = lazy(() => import("./round29-panels").then((mod) => ({ default: mod.Round29PackPanel })));
const Round30OpeningPanel = lazy(() => import("./round30-panels").then((mod) => ({ default: mod.Round30OpeningPanel })));
const Round30PackPanel = lazy(() => import("./round30-panels").then((mod) => ({ default: mod.Round30PackPanel })));
const Round31OpeningPanel = lazy(() => import("./round31-panels").then((mod) => ({ default: mod.Round31OpeningPanel })));
const Round31PackPanel = lazy(() => import("./round31-panels").then((mod) => ({ default: mod.Round31PackPanel })));
const Round32OpeningPanel = lazy(() => import("./round32-panels").then((mod) => ({ default: mod.Round32OpeningPanel })));
const Round32PackPanel = lazy(() => import("./round32-panels").then((mod) => ({ default: mod.Round32PackPanel })));
const Round33PackPanel = lazy(() => import("./round33-panels").then((mod) => ({ default: mod.Round33PackPanel })));
const Round34PackPanel = lazy(() => import("./round34-panels").then((mod) => ({ default: mod.Round34PackPanel })));
const Round35PackPanel = lazy(() => import("./round35-panels").then((mod) => ({ default: mod.Round35PackPanel })));
const Round36PackPanel = lazy(() => import("./round36-panels").then((mod) => ({ default: mod.Round36PackPanel })));
const Round37PackPanel = lazy(() => import("./round37-panels").then((mod) => ({ default: mod.Round37PackPanel })));
const Round38PackPanel = lazy(() => import("./round38-panels").then((mod) => ({ default: mod.Round38PackPanel })));
const Round39PackPanel = lazy(() => import("./round39-panels").then((mod) => ({ default: mod.Round39PackPanel })));
const Round40PackPanel = lazy(() => import("./round40-panels").then((mod) => ({ default: mod.Round40PackPanel })));
const Round41OpeningPanel = lazy(() => import("./round41-panels").then((mod) => ({ default: mod.Round41OpeningPanel })));
const Round41PackPanel = lazy(() => import("./round41-panels").then((mod) => ({ default: mod.Round41PackPanel })));
const Round42PackPanel = lazy(() => import("./round42-panels").then((mod) => ({ default: mod.Round42PackPanel })));
const Round43PackPanel = lazy(() => import("./round43-panels").then((mod) => ({ default: mod.Round43PackPanel })));
const Round44PackPanel = lazy(() => import("./round44-panels").then((mod) => ({ default: mod.Round44PackPanel })));
const Round45OpeningPanel = lazy(() => import("./round45-panels").then((mod) => ({ default: mod.Round45OpeningPanel })));
const Round45PackPanel = lazy(() => import("./round45-panels").then((mod) => ({ default: mod.Round45PackPanel })));
const Round46PackPanel = lazy(() => import("./round46-panels").then((mod) => ({ default: mod.Round46PackPanel })));
const Round47PackPanel = lazy(() => import("./round47-panels").then((mod) => ({ default: mod.Round47PackPanel })));
const Round48PackPanel = lazy(() => import("./round48-panels").then((mod) => ({ default: mod.Round48PackPanel })));
const Round49OpeningPanel = lazy(() => import("./round49-panels").then((mod) => ({ default: mod.Round49OpeningPanel })));
const Round49PackPanel = lazy(() => import("./round49-panels").then((mod) => ({ default: mod.Round49PackPanel })));
const Round50PackPanel = lazy(() => import("./round50-panels").then((mod) => ({ default: mod.Round50PackPanel })));
const Round51PackPanel = lazy(() => import("./round51-panels").then((mod) => ({ default: mod.Round51PackPanel })));
const Round52PackPanel = lazy(() => import("./round52-panels").then((mod) => ({ default: mod.Round52PackPanel })));
const Round53OpeningPanel = lazy(() => import("./round53-panels").then((mod) => ({ default: mod.Round53OpeningPanel })));
const Round53PackPanel = lazy(() => import("./round53-panels").then((mod) => ({ default: mod.Round53PackPanel })));
const Round54PackPanel = lazy(() => import("./round54-panels").then((mod) => ({ default: mod.Round54PackPanel })));
const Round55PackPanel = lazy(() => import("./round55-panels").then((mod) => ({ default: mod.Round55PackPanel })));
const Round56PackPanel = lazy(() => import("./round56-panels").then((mod) => ({ default: mod.Round56PackPanel })));
const Round57PackPanel = lazy(() => import("./round57-panels").then((mod) => ({ default: mod.Round57PackPanel })));
const Round58OpeningPanel = lazy(() => import("./round58-panels").then((mod) => ({ default: mod.Round58OpeningPanel })));
const Round58PackPanel = lazy(() => import("./round58-panels").then((mod) => ({ default: mod.Round58PackPanel })));
const Round59PackPanel = lazy(() => import("./round59-panels").then((mod) => ({ default: mod.Round59PackPanel })));
const Round60PackPanel = lazy(() => import("./round60-panels").then((mod) => ({ default: mod.Round60PackPanel })));
const Round61PackPanel = lazy(() => import("./round61-panels").then((mod) => ({ default: mod.Round61PackPanel })));
const Round62PackPanel = lazy(() => import("./round62-panels").then((mod) => ({ default: mod.Round62PackPanel })));
const Round63PackPanel = lazy(() => import("./round63-panels").then((mod) => ({ default: mod.Round63PackPanel })));
const Round64PackPanel = lazy(() => import("./round64-panels").then((mod) => ({ default: mod.Round64PackPanel })));
const Round65PackPanel = lazy(() => import("./round65-panels").then((mod) => ({ default: mod.Round65PackPanel })));
const Round66PackPanel = lazy(() => import("./round66-panels").then((mod) => ({ default: mod.Round66PackPanel })));
const Round67PackPanel = lazy(() => import("./round67-panels").then((mod) => ({ default: mod.Round67PackPanel })));
const Round68PackPanel = lazy(() => import("./round68-panels").then((mod) => ({ default: mod.Round68PackPanel })));
const Round69PackPanel = lazy(() => import("./round69-panels").then((mod) => ({ default: mod.Round69PackPanel })));
const Round70PackPanel = lazy(() => import("./round70-panels").then((mod) => ({ default: mod.Round70PackPanel })));
const Round71PackPanel = lazy(() => import("./round71-panels").then((mod) => ({ default: mod.Round71PackPanel })));
const Round72PackPanel = lazy(() => import("./round72-panels").then((mod) => ({ default: mod.Round72PackPanel })));
const Round73PackPanel = lazy(() => import("./round73-panels").then((mod) => ({ default: mod.Round73PackPanel })));
const Round74FailureLedgerPanel = lazy(() => import("./round74-panels").then((mod) => ({ default: mod.Round74FailureLedgerPanel })));
const Round74PackPanel = lazy(() => import("./round74-panels").then((mod) => ({ default: mod.Round74PackPanel })));
const Round75FailureLedgerPanel = lazy(() => import("./round75-panels").then((mod) => ({ default: mod.Round75FailureLedgerPanel })));
const Round75PackPanel = lazy(() => import("./round75-panels").then((mod) => ({ default: mod.Round75PackPanel })));
const Round76PackPanel = lazy(() => import("./round76-panels").then((mod) => ({ default: mod.Round76PackPanel })));
const Round77PackPanel = lazy(() => import("./round77-panels").then((mod) => ({ default: mod.Round77PackPanel })));
const Round78PackPanel = lazy(() => import("./round78-panels").then((mod) => ({ default: mod.Round78PackPanel })));
const Round79PackPanel = lazy(() => import("./round79-panels").then((mod) => ({ default: mod.Round79PackPanel })));
const Round80PackPanel = lazy(() => import("./round80-panels").then((mod) => ({ default: mod.Round80PackPanel })));
const Round81PackPanel = lazy(() => import("./round81-panels").then((mod) => ({ default: mod.Round81PackPanel })));
const Round82PackPanel = lazy(() => import("./round82-panels").then((mod) => ({ default: mod.Round82PackPanel })));
const Round83PackPanel = lazy(() => import("./round83-panels").then((mod) => ({ default: mod.Round83PackPanel })));
const Round84PackPanel = lazy(() => import("./round84-panels").then((mod) => ({ default: mod.Round84PackPanel })));
const Round85PackPanel = lazy(() => import("./round85-panels").then((mod) => ({ default: mod.Round85PackPanel })));
const Round86PackPanel = lazy(() => import("./round86-panels").then((mod) => ({ default: mod.Round86PackPanel })));
const Round87PackPanel = lazy(() => import("./round87-panels").then((mod) => ({ default: mod.Round87PackPanel })));
const Round88PackPanel = lazy(() => import("./round88-panels").then((mod) => ({ default: mod.Round88PackPanel })));
const Round89PackPanel = lazy(() => import("./round89-panels").then((mod) => ({ default: mod.Round89PackPanel })));
const Round90PackPanel = lazy(() => import("./round90-panels").then((mod) => ({ default: mod.Round90PackPanel })));
const Round91PackPanel = lazy(() => import("./round91-panels").then((mod) => ({ default: mod.Round91PackPanel })));
const Round92PackPanel = lazy(() => import("./round92-panels").then((mod) => ({ default: mod.Round92PackPanel })));
const Round93PackPanel = lazy(() => import("./round93-panels").then((mod) => ({ default: mod.Round93PackPanel })));
const Round94PackPanel = lazy(() => import("./round94-panels").then((mod) => ({ default: mod.Round94PackPanel })));
const Round95FailureLedgerPanel = lazy(() => import("./round95-panels").then((mod) => ({ default: mod.Round95FailureLedgerPanel })));
const Round95PackPanel = lazy(() => import("./round95-panels").then((mod) => ({ default: mod.Round95PackPanel })));
const Round96PackPanel = lazy(() => import("./round96-panels").then((mod) => ({ default: mod.Round96PackPanel })));
const Round97FailureLedgerPanel = lazy(() => import("./round97-panels").then((mod) => ({ default: mod.Round97FailureLedgerPanel })));
const Round97PackPanel = lazy(() => import("./round97-panels").then((mod) => ({ default: mod.Round97PackPanel })));
const Round98PackPanel = lazy(() => import("./round98-panels").then((mod) => ({ default: mod.Round98PackPanel })));
const Round99PackPanel = lazy(() => import("./round99-panels").then((mod) => ({ default: mod.Round99PackPanel })));
const Round100PackPanel = lazy(() => import("./round100-panels").then((mod) => ({ default: mod.Round100PackPanel })));
const Round101PackPanel = lazy(() => import("./round101-panels").then((mod) => ({ default: mod.Round101PackPanel })));
const Round102PackPanel = lazy(() => import("./round102-panels").then((mod) => ({ default: mod.Round102PackPanel })));
const Round103PackPanel = lazy(() => import("./round103-panels").then((mod) => ({ default: mod.Round103PackPanel })));
const Round104PackPanel = lazy(() => import("./round104-panels").then((mod) => ({ default: mod.Round104PackPanel })));
const Round105PackPanel = lazy(() => import("./round105-panels").then((mod) => ({ default: mod.Round105PackPanel })));
const Round106PackPanel = lazy(() => import("./round106-panels").then((mod) => ({ default: mod.Round106PackPanel })));
const Round107PackPanel = lazy(() => import("./round107-panels").then((mod) => ({ default: mod.Round107PackPanel })));
const Round128PackPanel = lazy(() => import("./round128-panels").then((mod) => ({ default: mod.Round128PackPanel })));
const Round131PackPanel = lazy(() => import("./round131-panels").then((mod) => ({ default: mod.Round131PackPanel })));
const Round195PackPanel = lazy(() => import("./round195-panels").then((mod) => ({ default: mod.Round195PackPanel })));
const Round196PackPanel = lazy(() => import("./round196-panels").then((mod) => ({ default: mod.Round196PackPanel })));
const Round197PackPanel = lazy(() => import("./round197-panels").then((mod) => ({ default: mod.Round197PackPanel })));
const Round198PackPanel = lazy(() => import("./round198-panels").then((mod) => ({ default: mod.Round198PackPanel })));
const Round199PackPanel = lazy(() => import("./round199-panels").then((mod) => ({ default: mod.Round199PackPanel })));
import { Round200PackPanel } from "./round200-panels";
const Round194PackPanel = lazy(() => import("./round194-panels").then((mod) => ({ default: mod.Round194PackPanel })));
const Round193PackPanel = lazy(() => import("./round193-panels").then((mod) => ({ default: mod.Round193PackPanel })));
const Round192PackPanel = lazy(() => import("./round192-panels").then((mod) => ({ default: mod.Round192PackPanel })));
const Round191PackPanel = lazy(() => import("./round191-panels").then((mod) => ({ default: mod.Round191PackPanel })));
const Round190PackPanel = lazy(() => import("./round190-panels").then((mod) => ({ default: mod.Round190PackPanel })));
const Round189PackPanel = lazy(() => import("./round189-panels").then((mod) => ({ default: mod.Round189PackPanel })));
const Round188PackPanel = lazy(() => import("./round188-panels").then((mod) => ({ default: mod.Round188PackPanel })));
const Round187PackPanel = lazy(() => import("./round187-panels").then((mod) => ({ default: mod.Round187PackPanel })));
const Round186PackPanel = lazy(() => import("./round186-panels").then((mod) => ({ default: mod.Round186PackPanel })));
const Round185PackPanel = lazy(() => import("./round185-panels").then((mod) => ({ default: mod.Round185PackPanel })));
const Round184PackPanel = lazy(() => import("./round184-panels").then((mod) => ({ default: mod.Round184PackPanel })));
const Round183PackPanel = lazy(() => import("./round183-panels").then((mod) => ({ default: mod.Round183PackPanel })));
const Round182PackPanel = lazy(() => import("./round182-panels").then((mod) => ({ default: mod.Round182PackPanel })));
const Round181PackPanel = lazy(() => import("./round181-panels").then((mod) => ({ default: mod.Round181PackPanel })));
const Round180PackPanel = lazy(() => import("./round180-panels").then((mod) => ({ default: mod.Round180PackPanel })));
const Round179PackPanel = lazy(() => import("./round179-panels").then((mod) => ({ default: mod.Round179PackPanel })));
const Round178PackPanel = lazy(() => import("./round178-panels").then((mod) => ({ default: mod.Round178PackPanel })));
const Round177PackPanel = lazy(() => import("./round177-panels").then((mod) => ({ default: mod.Round177PackPanel })));
const Round176PackPanel = lazy(() => import("./round176-panels").then((mod) => ({ default: mod.Round176PackPanel })));
const Round175PackPanel = lazy(() => import("./round175-panels").then((mod) => ({ default: mod.Round175PackPanel })));
const Round174PackPanel = lazy(() => import("./round174-panels").then((mod) => ({ default: mod.Round174PackPanel })));
const Round173PackPanel = lazy(() => import("./round173-panels").then((mod) => ({ default: mod.Round173PackPanel })));
const Round172PackPanel = lazy(() => import("./round172-panels").then((mod) => ({ default: mod.Round172PackPanel })));
const Round171PackPanel = lazy(() => import("./round171-panels").then((mod) => ({ default: mod.Round171PackPanel })));
const Round170PackPanel = lazy(() => import("./round170-panels").then((mod) => ({ default: mod.Round170PackPanel })));
const Round169PackPanel = lazy(() => import("./round169-panels").then((mod) => ({ default: mod.Round169PackPanel })));
const Round168PackPanel = lazy(() => import("./round168-panels").then((mod) => ({ default: mod.Round168PackPanel })));
const Round167PackPanel = lazy(() => import("./round167-panels").then((mod) => ({ default: mod.Round167PackPanel })));
const Round166PackPanel = lazy(() => import("./round166-panels").then((mod) => ({ default: mod.Round166PackPanel })));
const Round165PackPanel = lazy(() => import("./round165-panels").then((mod) => ({ default: mod.Round165PackPanel })));
const Round164PackPanel = lazy(() => import("./round164-panels").then((mod) => ({ default: mod.Round164PackPanel })));
const Round163PackPanel = lazy(() => import("./round163-panels").then((mod) => ({ default: mod.Round163PackPanel })));
const Round162PackPanel = lazy(() => import("./round162-panels").then((mod) => ({ default: mod.Round162PackPanel })));
const Round161PackPanel = lazy(() => import("./round161-panels").then((mod) => ({ default: mod.Round161PackPanel })));
const Round160PackPanel = lazy(() => import("./round160-panels").then((mod) => ({ default: mod.Round160PackPanel })));
const Round159PackPanel = lazy(() => import("./round159-panels").then((mod) => ({ default: mod.Round159PackPanel })));
const Round158PackPanel = lazy(() => import("./round158-panels").then((mod) => ({ default: mod.Round158PackPanel })));
const Round157PackPanel = lazy(() => import("./round157-panels").then((mod) => ({ default: mod.Round157PackPanel })));
const Round156PackPanel = lazy(() => import("./round156-panels").then((mod) => ({ default: mod.Round156PackPanel })));
const Round155PackPanel = lazy(() => import("./round155-panels").then((mod) => ({ default: mod.Round155PackPanel })));
const Round154PackPanel = lazy(() => import("./round154-panels").then((mod) => ({ default: mod.Round154PackPanel })));
const Round153PackPanel = lazy(() => import("./round153-panels").then((mod) => ({ default: mod.Round153PackPanel })));
const Round152PackPanel = lazy(() => import("./round152-panels").then((mod) => ({ default: mod.Round152PackPanel })));
const Round151PackPanel = lazy(() => import("./round151-panels").then((mod) => ({ default: mod.Round151PackPanel })));
const Round150PackPanel = lazy(() => import("./round150-panels").then((mod) => ({ default: mod.Round150PackPanel })));
const Round149PackPanel = lazy(() => import("./round149-panels").then((mod) => ({ default: mod.Round149PackPanel })));
const Round148PackPanel = lazy(() => import("./round148-panels").then((mod) => ({ default: mod.Round148PackPanel })));
const Round147PackPanel = lazy(() => import("./round147-panels").then((mod) => ({ default: mod.Round147PackPanel })));
const Round146PackPanel = lazy(() => import("./round146-panels").then((mod) => ({ default: mod.Round146PackPanel })));
const Round145PackPanel = lazy(() => import("./round145-panels").then((mod) => ({ default: mod.Round145PackPanel })));
const Round144PackPanel = lazy(() => import("./round144-panels").then((mod) => ({ default: mod.Round144PackPanel })));
const Round143PackPanel = lazy(() => import("./round143-panels").then((mod) => ({ default: mod.Round143PackPanel })));
const Round142PackPanel = lazy(() => import("./round142-panels").then((mod) => ({ default: mod.Round142PackPanel })));
const Round141PackPanel = lazy(() => import("./round141-panels").then((mod) => ({ default: mod.Round141PackPanel })));
const Round140PackPanel = lazy(() => import("./round140-panels").then((mod) => ({ default: mod.Round140PackPanel })));
const Round139PackPanel = lazy(() => import("./round139-panels").then((mod) => ({ default: mod.Round139PackPanel })));
const Round138PackPanel = lazy(() => import("./round138-panels").then((mod) => ({ default: mod.Round138PackPanel })));
const Round137PackPanel = lazy(() => import("./round137-panels").then((mod) => ({ default: mod.Round137PackPanel })));
const Round136PackPanel = lazy(() => import("./round136-panels").then((mod) => ({ default: mod.Round136PackPanel })));
const Round135PackPanel = lazy(() => import("./round135-panels").then((mod) => ({ default: mod.Round135PackPanel })));
const Round134PackPanel = lazy(() => import("./round134-panels").then((mod) => ({ default: mod.Round134PackPanel })));
const Round133PackPanel = lazy(() => import("./round133-panels").then((mod) => ({ default: mod.Round133PackPanel })));
const Round132PackPanel = lazy(() => import("./round132-panels").then((mod) => ({ default: mod.Round132PackPanel })));
const Round130PackPanel = lazy(() => import("./round130-panels").then((mod) => ({ default: mod.Round130PackPanel })));
const Round129PackPanel = lazy(() => import("./round129-panels").then((mod) => ({ default: mod.Round129PackPanel })));
const Round127PackPanel = lazy(() => import("./round127-panels").then((mod) => ({ default: mod.Round127PackPanel })));
const Round126PackPanel = lazy(() => import("./round126-panels").then((mod) => ({ default: mod.Round126PackPanel })));
const Round125PackPanel = lazy(() => import("./round125-panels").then((mod) => ({ default: mod.Round125PackPanel })));
const Round124PackPanel = lazy(() => import("./round124-panels").then((mod) => ({ default: mod.Round124PackPanel })));
const Round123PackPanel = lazy(() => import("./round123-panels").then((mod) => ({ default: mod.Round123PackPanel })));
const Round122PackPanel = lazy(() => import("./round122-panels").then((mod) => ({ default: mod.Round122PackPanel })));
const Round121PackPanel = lazy(() => import("./round121-panels").then((mod) => ({ default: mod.Round121PackPanel })));
const Round120PackPanel = lazy(() => import("./round120-panels").then((mod) => ({ default: mod.Round120PackPanel })));
const Round119PackPanel = lazy(() => import("./round119-panels").then((mod) => ({ default: mod.Round119PackPanel })));
const Round118PackPanel = lazy(() => import("./round118-panels").then((mod) => ({ default: mod.Round118PackPanel })));
const Round117PackPanel = lazy(() => import("./round117-panels").then((mod) => ({ default: mod.Round117PackPanel })));
const Round116PackPanel = lazy(() => import("./round116-panels").then((mod) => ({ default: mod.Round116PackPanel })));
const Round115PackPanel = lazy(() => import("./round115-panels").then((mod) => ({ default: mod.Round115PackPanel })));
const Round114PackPanel = lazy(() => import("./round114-panels").then((mod) => ({ default: mod.Round114PackPanel })));
const Round113PackPanel = lazy(() => import("./round113-panels").then((mod) => ({ default: mod.Round113PackPanel })));
const Round112PackPanel = lazy(() => import("./round112-panels").then((mod) => ({ default: mod.Round112PackPanel })));
const Round111PackPanel = lazy(() => import("./round111-panels").then((mod) => ({ default: mod.Round111PackPanel })));
const Round110PackPanel = lazy(() => import("./round110-panels").then((mod) => ({ default: mod.Round110PackPanel })));
const Round109PackPanel = lazy(() => import("./round109-panels").then((mod) => ({ default: mod.Round109PackPanel })));
const Round108PackPanel = lazy(() => import("./round108-panels").then((mod) => ({ default: mod.Round108PackPanel })));

type StateT = ApiResponse<typeof api, "getState">["state"];
type EvidenceRow = StateT["evidence"][number];
type ProofResult = ApiResponse<typeof api, "verifyEvidence">;

const FIELDS = actionFields<typeof Actions>();

/* CIRCUITGUARD public prototype demo, Master Blueprint v1.0 proposed
   design baseline. Release state NOT READY. Not source verified, not
   production approved, not independently audited. */

const STR = {
  slogan: "Trust Nothing. Verify Everything.",
  brand: "Where Every Action Must Earn Its Authority.",
  category: "The Verifiable Security Infrastructure",
  notReadyShort: "NOT READY · public prototype demo · Phase 0 source reconciliation pending",
  honestyTitle: "Honest status: why NOT READY",
  honesty: "Public prototype demo with seeded test records and a shared demo boundary. Destructive admin actions are owner only and enforced on the server. Not source verified. Not production approved. Not independently audited. Original Core 10 definitions, Candidate Registry 1–153, original INV-01–INV-12 and Six Upgrade specifications are missing and pending Phase 0 source reconciliation. Records inside are internal test records created by the system, not real customers or real agent traffic. No wallet, seed phrase, private key or token purchase. TapeOut integration is optional and removable; BEM dependency is none; token ownership is never security authority.",
  heroLead: "CIRCUITGUARD checks whether an AI agent is allowed to take a consequential action, controls how that action runs, and keeps evidence that can be verified independently.",
  startAction: "Start a guided scenario",
  viewProof: "Verify evidence",
  operational: "Operational state",
  evidenceChain: "Evidence chain",
  chainIntact: "intact",
  chainBroken: "BROKEN",
  pendingApprovals: "Pending approvals",
  acceptance: "Acceptance AT-01–35",
  notRunYet: "not run yet",
  tabExecution: "Execution",
  tabControl: "Control",
  tabAssurance: "Assurance",
  tabTests: "Tests",
  tabRegistry: "Registry",
  execTitle: "Execution Plane",
  execLead: "Pick one protected action on the seeded demo records. Authorization is granted only after identity, delegation and policy checks pass, and execution is impossible outside the gateway.",
  requestAuth: "Request authorization",
  requesting: "Verifying…",
  working: "Working…",
  agent: "Agent performing the action",
  delegation: "Delegation (optional)",
  noDelegation: "None, direct agent authority",
  action: "Action",
  resource: "Internal test resource",
  amount: "Amount",
  audience: "Audience",
  contextVerified: "Context verified",
  contextNote: "Off means untrusted context: no authority can be granted and the request blocks as INDETERMINATE.",
  bypass: "Try a gateway bypass",
  bypassNote: "Direct execution with no authorization. Complete mediation must block it and write evidence.",
  tryTitle: "Try these yourself",
  try1: "Child agent + seeded delegation + update_record 100 returns ALLOW.",
  try2: "Parent agent, no delegation, transfer_value 600 requires human approval.",
  try3: "Turn Context verified off and the request blocks as INDETERMINATE.",
  try4: "An alpha agent on a beta resource is denied by tenant isolation.",
  approvals: "Human approvals",
  approvalsLead: "High-risk actions need a human decision. Approval binds to this exact action only and can never be reused.",
  noPendingApproval: "No approval is waiting. Request transfer_value 600 above and it will appear here.",
  approve: "Approve this exact action",
  reject: "Reject",
  authorizations: "Authorizations",
  authLead: "Each authorization is bound to one action and one resource version, expires in 5 minutes, and can be used exactly once.",
  noAuth: "No authorizations yet. Request the first one from the form above.",
  execute: "Execute via gateway",
  executing: "Executing…",
  replayTest: "Test replay (must reject)",
  revokeAuth: "Revoke authorization",
  outcome: "Execution outcome simulation",
  outcomeNormal: "Normal: controlled execution completes",
  outcomePartial: "Partial: partially committed, reconciliation required",
  outcomeUnknown: "Unknown: external timeout, outcome unknown (not automatic failure)",
  resources: "Internal test resources",
  resourcesLead: "These are system-created test records. Simulate an external change to raise the version; an older authorization then fails TOCTOU revalidation.",
  externalChange: "Simulate external change",
  executions: "Executions",
  noExec: "No executions yet. Execute an ALLOW authorization and the result lands here.",
  reconcile: "Reconcile",
  details: "Technical detail",
  controlTitle: "Control Plane",
  controlLead: "Identity, delegation and policy for the seeded demo records are created and governed here. No component may exceed its own authority boundary.",
  subIdentity: "Identity",
  subDelegation: "Delegation",
  subPolicy: "Policy",
  subResource: "Resource",
  agents: "Agent identity registry",
  agentsLead: "Agent identity is separate from human identity. Zero standing privilege: authority is earned per action.",
  delegations: "Delegations",
  delegationsLead: "Human or Organization to Parent Agent to Child Agent. Child authority can never exceed the parent.",
  policies: "Versioned policies",
  policiesLead: "Policy versions are immutable. Compile and activate a new version, or roll back with a full audit record.",
  assuranceTitle: "Assurance Plane",
  assuranceLead: "Evidence, CIRCUITGUARD Proof verification, failure controls and recovery. Verification is open to visitors; the verifier is separate from execution and can never authorize.",
  subProof: "Proof",
  subFailure: "Failure & Recovery",
  subAudit: "Audit",
  evidence: "Evidence and CIRCUITGUARD Proof",
  verify: "Verify independently",
  failure: "Failure controls and recovery",
  testsTitle: "Acceptance test center",
  testsLead: "AT-01 to AT-35 run as executable checks against this public prototype demo logic and seeded state. Where external infrastructure, production keys, backup systems or independent review are required, the result is an honest NOT VERIFIED, never a fake pass.",
  runTests: "Run AT-01 to AT-35",
  runningTests: "Running tests…",
  releaseGate: "Release gate",
  registryTitle: "Blueprint registry",
  registryLead: "Core 10, assurance layers, threat baseline, candidate registry, shortcomings register and roadmap for this public prototype demo. Anything not yet source-verified is shown as pending, and release state stays NOT READY.",
  loading: "Loading CIRCUITGUARD state…",
  retry: "Retry",
  reset: "Reset seeded demo data (owner only)",
  passed: "passed",
  failed: "failed",
  notVerified: "not verified",
  whyNotVerified: "Why some tests are NOT VERIFIED",
  filterAll: "All 35",
} as const;
type StrKey = keyof typeof STR;
const t = (k: StrKey) => STR[k];

const ACTION_META: Record<string, { label: string; risk: string }> = {
  read_record: { label: "Read record", risk: "low" },
  update_record: { label: "Update record", risk: "medium" },
  transfer_value: { label: "Transfer value", risk: "high" },
  delete_record: { label: "Delete record", risk: "high" },
  export_data: { label: "Export data", risk: "high" },
};

const CORE10: Array<[string, string, string]> = [
  ["C01", "Policy Compiler", "Compiles policy. Cannot grant permission."],
  ["C02", "Circuit Identity", "Verifies identity. Cannot create permission."],
  ["C03", "Deterministic Execution", "Runs controlled execution."],
  ["C04", "Stateful Policy", "Context-aware policy evaluation."],
  ["C05", "Agent Interception Gateway", "Intercepts every action. The only execution path."],
  ["C06", "Human Approval", "Action-bound human approval."],
  ["C07", "Execution Enforcement", "Allow and block enforcement."],
  ["C08", "Evidence / Receipt", "Generates evidence. Cannot be its own sole verifier."],
  ["C09", "Replay / Verification", "Verifies evidence. Cannot authorize execution."],
  ["C10", "Policy Lifecycle", "Policy version and lifecycle."],
];
const SAL: Array<[string, string]> = [
  ["SAL-01", "Complete Mediation"], ["SAL-02", "Confused Deputy Protection"], ["SAL-03", "TOCTOU Protection"],
  ["SAL-04", "Security Degradation Detection"], ["SAL-05", "Identity & Delegation Assurance"],
  ["SAL-06", "Context & Memory Integrity"], ["SAL-07", "Execution Isolation"], ["SAL-08", "Evidence Integrity"],
  ["SAL-09", "Independent Verification"], ["SAL-10", "Failure & Recovery Assurance"],
];
const THREATS: Array<[string, string, string]> = [
  ["TG-01", "Goal Hijacking", "Context provenance"], ["TG-02", "Tool Misuse", "Tool scope enforcement"],
  ["TG-03", "Identity Abuse", "Delegation binding"], ["TG-04", "Supply Chain", "Artifact provenance"],
  ["TG-05", "Unexpected Execution", "Execution isolation"], ["TG-06", "Memory Poisoning", "Context integrity"],
  ["TG-07", "Inter-Agent Attack", "Message authentication"], ["TG-08", "Cascading Failure", "Limits and containment"],
  ["TG-09", "Human Trust Exploitation", "Action-bound approval"], ["TG-10", "Rogue Agent", "Revocation and quarantine"],
];
const INVARIANTS: Array<[string, string]> = [
  ["INV-A", "Protected action never runs without enforcement"],
  ["INV-B", "Agent identity stays separate"],
  ["INV-C", "Delegation cannot increase authority"],
  ["INV-D", "Authorization is action and resource bound"],
  ["INV-E", "Expired, revoked or replayed authorization is rejected"],
  ["INV-F", "Execution-time revalidation is mandatory"],
  ["INV-G", "Untrusted context creates no authority"],
  ["INV-H", "Execution and verification stay separate"],
  ["INV-I", "Critical dependency failure blocks protected action"],
  ["INV-J", "Incomplete evidence is never called verified"],
];
const UPGRADES = ["Enforcement Coverage Proof", "Structured Decision Evidence", "Continuous Re-certification", "Independent Execution-Boundary Assurance", "Cross-Organization Trust Anchor", "Cross-Threat Evaluation"];
const ROADMAP: Array<[string, string, string]> = [
  ["Phase 0", "Source Reconciliation", "Verify Core 10, Candidate 1–153, INV-01–12, Six Upgrades and pending merges. Source documents pending."],
  ["Phase 1", "Security Foundation", "Identity, delegation, policy, tenant isolation, key management."],
  ["Phase 2", "Enforcement", "Interception, authorization, approval, execution, TOCTOU protection."],
  ["Phase 3", "Evidence", "Signed receipts, integrity checkpoints, independent verifier."],
  ["Phase 4", "Recovery", "Reconciliation, quarantine, backup, restore, incident handling."],
  ["Phase 5", "Developer Network", "SDK, APIs, adapters, sandbox, conformance suite."],
  ["Phase 6", "Independent Assurance", "Security review, penetration testing, acceptance tests, release gates."],
  ["Phase 7", "Optional Ecosystem Integration", "Optional TapeOut proof anchoring and optional BEM workflows."],
];
const API_SURFACE = ["/v1/agents", "/v1/delegations", "/v1/policies", "/v1/authorize", "/v1/approvals", "/v1/executions", "/v1/revocations", "/v1/evidence", "/v1/verify", "/v1/recovery", "/v1/health"];
const BLOCKERS: string[] = [
  "Original Core 10 definitions and contracts: exact source verification pending",
  "Candidate Registry 1–153: full registry reconciliation pending",
  "INV-01–INV-12: exact wording recovery pending",
  "Six Upgrades: original specifications pending",
  "Candidate 101/103/153 merge resolution, including Candidate 153 dual status",
  "Cryptographic profile selection after implementation threat model",
  "Performance targets and benchmarking method",
  "Privacy, retention and jurisdictional review",
  "Deployment topology and mandatory enforcement point",
  "TapeOut adapter compatibility assessment",
  "Trademark and domain availability and legal review",
  "Independent security review and AT-35 release review: NOT VERIFIED",
];

type Tab = "pipeline" | "control" | "assurance" | "tests" | "registry";

/* Blueprint structure constants. Every entry traces to a blueprint section:
   pillars 01, planes 03, decision model 06, lifecycle 07, Proof results 10,
   operational states 15, release states 25. */
const PILLARS: Array<{ pillar: string; scope: string; plane: string; planeName: string; tab: Tab }> = [
  { pillar: "Authority", scope: "Identity, policy, delegation", plane: "A", planeName: "Control Plane", tab: "control" },
  { pillar: "Enforcement", scope: "Controlled execution", plane: "B", planeName: "Execution Plane", tab: "pipeline" },
  { pillar: "Proof", scope: "Evidence and verification", plane: "C", planeName: "Assurance Plane", tab: "assurance" },
];
const DECISIONS: Array<[string, string, string]> = [
  ["ALLOW", "All conditions pass", "Controlled execution"],
  ["DENY", "Policy violation", "Block"],
  ["REQUIRE_APPROVAL", "Human approval needed", "Hold"],
  ["INDETERMINATE", "Insufficient certainty", "Block"],
];
const LIFECYCLE = ["REQUESTED", "IDENTITY_VERIFIED", "POLICY_EVALUATED", "APPROVAL_PENDING", "AUTHORIZED",
  "PRE_EXECUTION_REVALIDATION", "EXECUTING", "COMPLETED / PARTIALLY_COMMITTED", "RECONCILIATION",
  "EVIDENCE_FINALIZED", "VERIFICATION"];
const TERMINAL_STATES = ["DENIED", "FAILED", "QUARANTINED", "RECOVERED", "VERIFIED"];
const PROOF_RESULTS = ["VERIFIED", "VERIFIED_WITH_REDACTION", "INVALID", "INCOMPLETE", "EXPIRED", "INDETERMINATE"];
const OPERATIONAL_STATES: Array<[string, string]> = [
  ["NORMAL", "All critical controls healthy"],
  ["DEGRADED", "Some assurance weakened"],
  ["RESTRICTED", "High-risk actions disabled"],
  ["QUARANTINED", "Suspected compromise"],
  ["RECOVERY", "Reconciliation and restoration"],
];
const RELEASE_STATES = ["NOT_READY", "INTERNAL_TEST", "SECURITY_REVIEW", "RELEASE_CANDIDATE", "PRODUCTION_APPROVED"];

/* Guided internal test scenarios (Round 1). Every scenario calls the real
   server actions and persists real internal test records; stages appear only
   after the corresponding action returns. Proof VERIFIED means the evidence
   record is intact, not that the action was allowed. */
type ScenarioStep = { stage: string; detail: string; state: "done" | "blocked" | "waiting" | "info" };
type ScenarioRun = {
  status: "idle" | "running" | "waiting" | "done" | "failed";
  steps: ScenarioStep[];
  evidence?: EvidenceRow; proof?: ProofResult; summary?: string;
  approvalSideEffect?: string;
};
const SCENARIOS: Array<{ id: string; title: string; expect: string; unlocks: string }> = [
  { id: "allow", title: "ALLOW path", expect: "Child agent with attenuated delegation updates a fresh test resource through the gateway.", unlocks: "Evidence for AT-22, AT-24, AT-33" },
  { id: "approval", title: "REQUIRE_APPROVAL path", expect: "Transfer 600 holds for human approval. The real side effect is shown; you approve or reject here.", unlocks: "Action-bound approval evidence" },
  { id: "deny", title: "DENY path", expect: "Child agent attempts delete_record without that capability. Policy must deny.", unlocks: "Denied-decision evidence" },
  { id: "indeterminate", title: "INDETERMINATE path", expect: "Untrusted context cannot grant authority. The request blocks, never allows.", unlocks: "SAL-06 context integrity evidence" },
  { id: "replay", title: "Replay rejection", expect: "A consumed authorization is executed a second time and must be rejected.", unlocks: "Persisted REPLAY_REJECTED record for AT-05" },
  { id: "bypass", title: "Direct bypass blocked", expect: "Execution attempted with no authorization, outside the gateway. Complete mediation must block it.", unlocks: "Persisted BYPASS_BLOCKED record for AT-13" },
  { id: "toctou", title: "TOCTOU mismatch", expect: "Resource changes between authorization and execution. Revalidation must block and force reauthorization.", unlocks: "Persisted TOCTOU_BLOCKED record for AT-08 and AT-32" },
  { id: "partial", title: "Partial commit reconciliation", expect: "Execution partially commits, then reconciliation applies the remainder against resource state.", unlocks: "Makes AT-17 verifiable" },
  { id: "unknown", title: "Unknown timeout reconciliation", expect: "External timeout leaves the outcome unknown, never automatic failure. Reconciliation verifies what committed.", unlocks: "Makes AT-28 verifiable" },
  { id: "rollback", title: "Policy rollback", expect: "Compile and activate a new immutable policy version, then activate the previous version as an audited rollback.", unlocks: "Makes AT-27 verifiable" },
];

function ScenarioRunner({ refresh }: { refresh: () => void }) {
  const [runs, setRuns] = useState<Record<string, ScenarioRun>>({});
  const [busy, setBusy] = useState<string>("");
  const approvalResolver = useRef<((approve: boolean) => void) | null>(null);
  const pace = () => new Promise((r) => window.setTimeout(r, 320));

  const patch = (id: string, fn: (run: ScenarioRun) => ScenarioRun) =>
    setRuns((prev) => ({ ...prev, [id]: fn(prev[id] ?? { status: "idle", steps: [] }) }));
  const step = async (id: string, stage: string, detail: string, state: ScenarioStep["state"] = "done") => {
    patch(id, (run) => ({ ...run, steps: [...run.steps, { stage, detail, state }] }));
    await pace();
  };
  const latestEvidence = async (authId: string, execId: string, decision = "") => {
    const found = await api.searchEvidence({
      query: execId || authId, agentId: "", decision, executionStatus: "", tenantId: "", page: 1, pageSize: 10,
    });
    return found.items.find((e) =>
      (execId && e.executionId === execId) || (authId && e.authorizationId === authId) || (decision && e.decision === decision));
  };
  const finishWithProof = async (id: string, authId: string, execId: string, summary: string, decision = "") => {
    const evidence = await latestEvidence(authId, execId, decision);
    if (!evidence) throw new Error("No evidence record found for this scenario. That itself is a defect.");
    await step(id, "EVIDENCE_FINALIZED", `Evidence #${evidence.seq} · decision ${evidence.decision} · execution ${evidence.executionStatus} · hash ${short(evidence.hash, 18)}`);
    const proof = await api.verifyEvidence({ evidenceId: evidence.id });
    await step(id, "VERIFICATION", `CIRCUITGUARD Proof: ${proof.result}. ${proof.message}`,
      proof.result === "VERIFIED" ? "done" : "blocked");
    patch(id, (run) => ({ ...run, status: "done", evidence, proof, summary }));
    refresh();
  };
  const freshResource = async (label: string, value: number) => {
    const r = await api.createResource({
      name: `Internal Test Scenario ${label}`, tenantId: "tenant-alpha", kind: "ledger", value,
    });
    if (!r.ok) throw new Error(r.message);
    return r.id as string;
  };
  const request = async (id: string, args: {
    agentId: string; actionType: "read_record" | "update_record" | "transfer_value" | "delete_record" | "export_data";
    resourceId: string; amount: number; delegationId?: string; contextVerified?: boolean;
  }, label: string) => {
    await step(id, "REQUESTED", label, "info");
    const r = await api.requestAuthorization({
      idempotencyKey: "", audience: "internal-api", contextVerified: true, delegationId: "",
      authExpirySeconds: 300, approvalExpirySeconds: 180, ...args,
    });
    if (r.decision === "ALLOW") {
      await step(id, "IDENTITY_VERIFIED", "Agent identity and delegation verified (C02).");
      await step(id, "POLICY_EVALUATED", `Stateful policy evaluated (C04): ${r.message}`);
      await step(id, "AUTHORIZED", `Action-bound authorization ${r.id} issued, single use, 5 minute expiry.`);
    } else if (r.decision === "REQUIRE_APPROVAL") {
      await step(id, "IDENTITY_VERIFIED", "Agent identity verified (C02).");
      await step(id, "POLICY_EVALUATED", `Stateful policy evaluated (C04): ${r.message}`);
    } else {
      await step(id, "POLICY_EVALUATED", r.message, "blocked");
      await step(id, "DENIED", "Terminal state DENIED. No execution path opens from a blocked decision.", "blocked");
    }
    refresh();
    return r;
  };
  const execute = async (id: string, authId: string, outcomeMode: "normal" | "partial" | "unknown") => {
    await step(id, "PRE_EXECUTION_REVALIDATION", "Freshness, revocation, approval binding and resource version rechecked at the gateway (C05 to C07).", "info");
    const r = await api.executeAuthorization({ authorizationId: authId, outcomeMode });
    await step(id, r.ok ? "EXECUTING" : "BLOCKED_AT_GATEWAY", r.message, r.ok ? "done" : "blocked");
    refresh();
    return r;
  };

  const runScenario = async (id: string) => {
    setBusy(id);
    patch(id, () => ({ status: "running", steps: [] }));
    try {
      if (id === "allow") {
        const resId = await freshResource("ALLOW", 1000);
        const del = await api.createDelegation({
          parentAgentId: "agent-parent", childAgentId: "agent-child", scopes: "update_record",
          resourceRestrictions: resId, audience: "internal-api", maxDepth: 2, depth: 1, expiryDays: 30,
        });
        if (!del.ok) throw new Error(del.message);
        await step(id, "DELEGATION", `Attenuated delegation ${del.id} created: update_record only, one resource only.`, "info");
        const auth = await request(id, { agentId: "agent-child", delegationId: del.id, actionType: "update_record", resourceId: resId, amount: 100 },
          "Child agent requests update_record 100 under delegation.");
        if (auth.decision !== "ALLOW") { await finishWithProof(id, auth.id, "", `Unexpected decision ${auth.decision}. Check failure controls and operational state, then rerun.`); return; }
        const exec = await execute(id, auth.id, "normal");
        await step(id, "COMPLETED", exec.ok ? "Controlled execution completed exactly once; authorization consumed." : "Execution did not complete.", exec.ok ? "done" : "blocked");
        await finishWithProof(id, auth.id, exec.id, "ALLOW path complete: authority earned, execution controlled, evidence independently verified.");
      } else if (id === "approval") {
        const resId = await freshResource("Approval", 10000);
        const auth = await request(id, { agentId: "agent-parent", actionType: "transfer_value", resourceId: resId, amount: 600 },
          "Parent agent requests transfer_value 600, above the approval threshold.");
        if (auth.decision !== "REQUIRE_APPROVAL") { await finishWithProof(id, auth.id, "", `Unexpected decision ${auth.decision}. Check policy threshold and failure controls, then rerun.`); return; }
        const st = (await api.getState({})).state;
        const appr = st.approvals.find((a) => a.authorizationId === auth.id && a.status === "pending");
        if (!appr) throw new Error("Approval record not found in state.");
        await step(id, "APPROVAL_PENDING", `Held for human approval (C06). Real side effect: ${appr.sideEffect}`, "waiting");
        patch(id, (run) => ({ ...run, status: "waiting", approvalSideEffect: appr.sideEffect }));
        scrollToId(`scenario-${id}`);
        const approved = await new Promise<boolean>((resolve) => { approvalResolver.current = resolve; });
        patch(id, (run) => ({ ...run, status: "running", approvalSideEffect: undefined }));
        const decided = await api.decideApproval({ approvalId: appr.id, approve: approved });
        await step(id, approved ? "AUTHORIZED" : "DENIED", decided.message, approved ? "done" : "blocked");
        refresh();
        if (!approved) { await finishWithProof(id, auth.id, "", "Human rejected the exact action. Authorization blocked and evidenced; approval can never be reused."); return; }
        const exec = await execute(id, auth.id, "normal");
        await step(id, "COMPLETED", exec.ok ? "Approved transfer executed once through the gateway." : "Execution did not complete.", exec.ok ? "done" : "blocked");
        await finishWithProof(id, auth.id, exec.id, "REQUIRE_APPROVAL path complete: side effect shown, approval bound to the exact action, evidence verified.");
      } else if (id === "deny") {
        const auth = await request(id, { agentId: "agent-child", actionType: "delete_record", resourceId: "res-ledger", amount: 0 },
          "Child agent requests delete_record, which is outside its capability profile.");
        await finishWithProof(id, auth.id, "", auth.decision === "DENY"
          ? "DENY path complete: capability boundary held and the denial itself is evidenced."
          : `Unexpected decision ${auth.decision}. Check the child agent capability profile, then rerun.`);
      } else if (id === "indeterminate") {
        const auth = await request(id, { agentId: "agent-child", delegationId: "del-seed-1", actionType: "update_record", resourceId: "res-ledger", amount: 100, contextVerified: false },
          "Child agent requests update_record 100 with unverified, untrusted context.");
        await finishWithProof(id, auth.id, "", auth.decision === "INDETERMINATE"
          ? "INDETERMINATE path complete: untrusted context created no authority and the request blocked."
          : `Unexpected decision ${auth.decision}. Check failure controls, then rerun.`);
      } else if (id === "replay") {
        const resId = await freshResource("Replay", 1000);
        const auth = await request(id, { agentId: "agent-parent", actionType: "update_record", resourceId: resId, amount: 50 },
          "Parent agent requests update_record 50.");
        if (auth.decision !== "ALLOW") { await finishWithProof(id, auth.id, "", `Unexpected decision ${auth.decision}. Check failure controls, then rerun.`); return; }
        const first = await execute(id, auth.id, "normal");
        await step(id, "COMPLETED", "First execution consumed the authorization.", first.ok ? "done" : "blocked");
        const second = await execute(id, auth.id, "normal");
        await finishWithProof(id, auth.id, second.id, second.ok
          ? "DEFECT: replay was not rejected."
          : "Replay rejected: a consumed authorization can never execute twice, and the attempt is evidenced.");
      } else if (id === "bypass") {
        await step(id, "REQUESTED", "Direct execution attempted with no authorization, bypassing the C05 gateway.", "info");
        const r = await api.attemptDirectExecution({ agentId: "agent-parent", actionType: "transfer_value", resourceId: "res-ledger", amount: 10 });
        await step(id, "DENIED", r.message, "blocked");
        refresh();
        await finishWithProof(id, "", r.id, "Bypass blocked by complete mediation (SAL-01). The gateway is the only execution path.");
      } else if (id === "toctou") {
        const resId = await freshResource("TOCTOU", 1000);
        const auth = await request(id, { agentId: "agent-parent", actionType: "update_record", resourceId: resId, amount: 50 },
          "Parent agent requests update_record 50; authorization binds the current resource version.");
        if (auth.decision !== "ALLOW") { await finishWithProof(id, auth.id, "", `Unexpected decision ${auth.decision}. Check failure controls, then rerun.`); return; }
        const changed = await api.externalResourceChange({ resourceId: resId });
        await step(id, "RESOURCE_CHANGED", changed.message, "info");
        refresh();
        const exec = await execute(id, auth.id, "normal");
        await finishWithProof(id, auth.id, exec.id, exec.ok
          ? "DEFECT: TOCTOU mismatch was not blocked."
          : "TOCTOU mismatch detected at revalidation. Execution blocked; reauthorization required.");
      } else if (id === "partial" || id === "unknown") {
        const resId = await freshResource(id === "partial" ? "Partial" : "Unknown", 1000);
        const auth = await request(id, { agentId: "agent-parent", actionType: "update_record", resourceId: resId, amount: 100 },
          `Parent agent requests update_record 100; execution outcome will be ${id === "partial" ? "partially committed" : "unknown after external timeout"}.`);
        if (auth.decision !== "ALLOW") { await finishWithProof(id, auth.id, "", `Unexpected decision ${auth.decision}. Check failure controls, then rerun.`); return; }
        const exec = await execute(id, auth.id, id as "partial" | "unknown");
        await step(id, id === "partial" ? "PARTIALLY_COMMITTED" : "RECONCILIATION_PENDING",
          id === "partial" ? "Only part of the effect committed. The remainder must be reconciled, not retried blindly."
            : "Outcome unknown. Timeout is never automatic failure; reconciliation is mandatory before any retry.", "waiting");
        const rec = await api.reconcileExecution({ executionId: exec.id });
        await step(id, "RECONCILIATION", rec.message, rec.ok ? "done" : "blocked");
        refresh();
        await finishWithProof(id, auth.id, exec.id, id === "partial"
          ? "Partial commit reconciled against resource state. AT-17 is now verifiable; rerun acceptance in Tests."
          : "Unknown outcome reconciled against resource state with no blind retry. AT-28 is now verifiable; rerun acceptance in Tests.");
      } else if (id === "rollback") {
        const activeSearch = await api.searchPolicies({ query: "", tenantId: "tenant-alpha", status: "active", page: 1, pageSize: 8 });
        const activeBefore = activeSearch.items[0];
        if (!activeBefore) throw new Error("No active tenant-alpha policy found to roll back to.");
        await step(id, "POLICY_ACTIVE", `Active policy is v${activeBefore.version} for tenant-alpha. Versions are immutable (C10).`, "info");
        const compiled = await api.createPolicyVersion({
          tenantId: "tenant-alpha", approvalAmountThreshold: 500, maxAmount: 10000,
          approvalActions: "transfer_value,delete_record,export_data",
        });
        if (!compiled.ok) throw new Error(compiled.message);
        await step(id, "POLICY_COMPILED", compiled.message);
        const activated = await api.activatePolicy({ policyId: compiled.id, governanceApprover: "", governanceReason: "" });
        await step(id, "POLICY_ACTIVATED", activated.message, activated.ok ? "done" : "blocked");
        const rolled = await api.activatePolicy({
          policyId: activeBefore.id,
          governanceApprover: "policy-governance (internal test)",
          governanceReason: "Guided rollback scenario: restore the previous immutable policy version with a recorded governance decision.",
        });
        await step(id, "POLICY_ROLLBACK", rolled.message, rolled.ok ? "done" : "blocked");
        refresh();
        await finishWithProof(id, "", "", rolled.ok
          ? "Policy rollback complete: new version compiled and activated, previous version restored, rollback in audit and evidence. AT-27 is now verifiable; rerun acceptance in Tests."
          : "Policy rollback did not complete.", "POLICY_ROLLBACK");
      }
    } catch (e) {
      patch(id, (run) => ({ ...run, status: "failed", summary: `Scenario failed: ${e instanceof Error ? e.message : String(e)}` }));
      refresh();
    } finally {
      setBusy("");
    }
  };
  const runAll = async () => {
    for (const s of SCENARIOS) {
      await runScenario(s.id);
    }
    scrollToId("scenario-summary");
  };
  const completed = SCENARIOS.filter((s) => runs[s.id]?.status === "done").length;
  const proofVerified = SCENARIOS.filter((s) => runs[s.id]?.proof?.result === "VERIFIED").length;

  return (
    <Card id="scenarios">
      <SectionHead refCode="SECTION 07 · GUIDED DEMO SCENARIOS" title="Guided scenario runner"
        lead="Ten guided demo scenarios walk the real pipeline through the real actions and persisted shared demo state. Stages appear as each action returns, and every scenario ends with its evidence record and CIRCUITGUARD Proof result. Proof VERIFIED means the evidence is intact, not that the action was allowed. Scenarios create labelled seeded test records that other visitors can see; destructive reset in the footer is owner only." />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <Btn primary full busy={busy !== ""} label={`Run all ${SCENARIOS.length} scenarios`} onClick={runAll}>
          {busy ? "Running scenarios…" : `Run all ${SCENARIOS.length} scenarios`}
        </Btn>
        <div className="cg-inset px-4 py-3 flex items-center" id="scenario-summary">
          <p className="mono text-sm font-bold">
            {completed}/{SCENARIOS.length} completed · {proofVerified} Proof VERIFIED
          </p>
        </div>
      </div>
      <p className="text-sm mb-4" style={{ color: "var(--dim)" }}>
        The approval scenario pauses for your decision, including inside Run all. After all ten, open Tests and rerun
        AT-01 to AT-35: AT-17, AT-22, AT-24, AT-27, AT-28 and AT-33 become verifiable from the records these scenarios persist.
      </p>
      {SCENARIOS.map((s, idx) => {
        const run = runs[s.id];
        return (
          <div key={s.id} className="cg-inset cg-rail p-5 pl-6 mb-3 scroll-mt-32" id={`scenario-${s.id}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono font-extrabold" style={{ color: "var(--accent)" }}>{idx + 1}</span>
              <p className="font-extrabold text-lg flex-1">{s.title}</p>
              {run?.status === "done" && run.proof && <Badge value={run.proof.result} big />}
              {run?.status === "waiting" && <Badge value="REQUIRE_APPROVAL" big />}
              {run?.status === "failed" && <Badge value="FAIL" big />}
            </div>
            <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>{s.expect}</p>
            <p className="mono text-xs font-bold mt-2" style={{ color: "var(--accent)" }}>{s.unlocks}</p>
            {run && run.steps.length > 0 && (
              <ol className="mt-4 space-y-0">
                {run.steps.map((st, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="flex flex-col items-center flex-none">
                      <span className="mt-1 inline-block h-3 w-3 rounded-full flex-none"
                        style={{
                          background: st.state === "blocked" ? "var(--red)" : st.state === "waiting" ? "var(--amber)" : st.state === "info" ? "var(--surface3)" : "var(--green)",
                          border: `1.5px solid ${st.state === "info" ? "var(--accent)" : "transparent"}`,
                          boxShadow: st.state === "done" ? "0 0 8px rgba(52,211,153,0.6)" : "none",
                        }} />
                      {i < run.steps.length - 1 && <span className="w-px flex-1" style={{ background: "var(--border-bright)", minHeight: 18 }} />}
                    </span>
                    <span className="pb-4 min-w-0">
                      <span className="mono block text-xs font-extrabold tracking-wide"
                        style={{ color: st.state === "blocked" ? "var(--red)" : st.state === "waiting" ? "var(--amber)" : "var(--accent)" }}>
                        {st.stage}
                      </span>
                      <span className="block text-sm leading-relaxed mt-0.5">{st.detail}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {run?.status === "waiting" && (
              <div className="rounded-2xl p-4 mb-3" style={{ background: "rgba(251,191,36,0.06)", border: "1.5px solid rgba(251,191,36,0.6)" }}>
                <p className="font-extrabold">Human approval required</p>
                <p className="text-base leading-relaxed mt-1">{run.approvalSideEffect}</p>
                <p className="text-sm mt-1" style={{ color: "var(--dim)" }}>Approval binds to this exact action only. Blanket and reusable approval are impossible.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <Btn primary full label="Approve scenario action" onClick={() => approvalResolver.current?.(true)}>Approve this exact action</Btn>
                  <Btn danger full label="Reject scenario action" onClick={() => approvalResolver.current?.(false)}>Reject</Btn>
                </div>
              </div>
            )}
            {run?.evidence && (
              <p className="mono text-xs leading-relaxed break-all" style={{ color: "var(--faint)" }}>
                evidence {run.evidence.id} · seq {run.evidence.seq} · hash {run.evidence.hash}
              </p>
            )}
            {run?.summary && (
              <p className="text-base font-semibold leading-relaxed mt-2"
                style={{ color: run.status === "failed" ? "var(--red)" : "var(--text)" }}>{run.summary}</p>
            )}
            <div className="mt-4">
              <Btn full busy={busy === s.id} disabled={busy !== "" && busy !== s.id}
                label={`Run scenario ${s.title}`} onClick={() => runScenario(s.id)}>
                {busy === s.id ? "Running…" : run?.status === "done" || run?.status === "failed" ? `Run again: ${s.title}` : `Run: ${s.title}`}
              </Btn>
            </div>
          </div>
        );
      })}
    </Card>
  );
}

/* Round 4 proof panels: paging test set and measured payload audit.
   Counts and bytes come from the server on current data. */
function PagingProofPanel({ counts, notify }: {
  counts: StateT["counts"]; notify: (text: string, ok: boolean) => void;
}) {
  const qc = useQueryClient();
  const createM = useMutation({
    mutationFn: () => api.createPagingTestSet({}),
    onSuccess: (r) => { notify(r.message, r.ok); qc.invalidateQueries(); },
    onError: (e: Error) => notify(`Error: ${e.message}`, false),
  });
  const archiveM = useMutation({
    mutationFn: () => api.archivePagingTestSet({ confirm: true }),
    onSuccess: (r) => { notify(r.message, r.ok); qc.invalidateQueries(); },
    onError: (e: Error) => notify(`Error: ${e.message}`, false),
  });
  return (
    <Card id="paging-proof">
      <SectionHead refCode="ROUND 5 · S-29 AND S-33 SERVER PAGING AND SELECTOR PROOF" title="Control lists and selectors page on the server"
        lead="Agents, delegations, policies and resources search and page server-side, 8 records at a time with real totals, in Control lists and in every selector. Create the enlarged labelled test set so each total exceeds the old 60 cap, then search a selector for a record beyond it, such as Paging Agent 75. Archive leaves evidence and version history untouched." />
      <p className="mono text-sm font-bold leading-relaxed mb-4" style={{ color: "var(--dim)" }}>
        Live totals: {counts.agents} agents · {counts.delegations} delegations · {counts.policies} policies ·{" "}
        {counts.resources} resources · {counts.resourceVersions} immutable version records
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Btn primary full busy={createM.isPending} label="Create paging and selector test set"
          onClick={() => createM.mutate()}>Create selector test set (75 + 75 + 65)</Btn>
        <Btn full busy={archiveM.isPending} label="Archive paging and selector test set"
          onClick={() => archiveM.mutate()}>Archive selector test set</Btn>
      </div>
    </Card>
  );
}

/* Evidence explorer (Round 2): server-side search and pagination. Only one
   page of 10 crosses to the phone; totals come from real data. */
function Pager({ page, totalPages, total, pageSize, onPage, label }: {
  page: number; totalPages: number; total: number; pageSize: number;
  onPage: (p: number) => void; label: string;
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center gap-2 mt-4">
      <Btn label={`Previous ${label} page`} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Btn>
      <p className="mono text-sm font-bold flex-1 text-center">
        {from}-{to} of {total} · page {page}/{totalPages}
      </p>
      <Btn label={`Next ${label} page`} disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</Btn>
    </div>
  );
}
/* Round 5 (S-33): searchable selector. Options search on the server with
   paging and real totals; there is no 60-option cap. The selected record
   stays visible even when it is not on the current search page. */
type SelectorKind = "agent" | "delegation" | "resource" | "policy";
function SearchableSelector({ kind, label, value, initialLabel, allowEmpty, emptyLabel, onChange }: {
  kind: SelectorKind; label: string; value: string; initialLabel: string;
  allowEmpty?: boolean; emptyLabel?: string;
  onChange: (id: string, label: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selectedLabel, setSelectedLabel] = useState(initialLabel);
  const q = useQuery({
    queryKey: ["selector", kind, query, page],
    queryFn: () => api.searchSelectorOptions({ kind, query, tenantId: "", includeArchived: false, page, pageSize: 8 }),
  });
  const items = q.data?.items ?? [];
  const total = q.data?.total ?? 0;
  const totalPages = q.data?.totalPages ?? 1;
  const currentPage = q.data?.page ?? page;
  const selectedInPage = items.some((i) => i.id === value);
  return (
    <div className="mb-4">
      <span className="block text-sm font-bold mb-1.5" style={{ color: "var(--dim)" }}>{label}</span>
      <input {...FIELDS.searchSelectorOptions.query} aria-label={`Search ${label}`} value={query} placeholder={`Search ${label.toLowerCase()} on the server`}
        onChange={(e) => { setQuery(e.target.value); setPage(1); }} className="mb-2" />
      <select aria-label={label} value={value}
        onChange={(e) => {
          const id = e.target.value;
          const found = items.find((i) => i.id === id);
          const nextLabel = id === "" ? (emptyLabel ?? "") : (found?.label ?? selectedLabel);
          setSelectedLabel(nextLabel);
          onChange(id, nextLabel);
        }}>
        {allowEmpty && <option value="">{emptyLabel ?? "None"}</option>}
        {value && !selectedInPage && <option value={value}>{selectedLabel || value}</option>}
        {items.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
      </select>
      <div className="flex items-center gap-2 mt-2">
        <button type="button" aria-label={`Previous ${label} options page`} disabled={currentPage <= 1}
          onClick={() => setPage(Math.max(1, currentPage - 1))}
          className="flex-none rounded-xl px-3 font-extrabold text-sm"
          style={{ minHeight: "2.75rem", background: "linear-gradient(180deg, #122036 0%, #0c1626 100%)", color: "var(--text)", border: "1px solid var(--border-bright)", opacity: currentPage <= 1 ? 0.5 : 1 }}>Previous</button>
        <p className="mono text-xs font-bold flex-1 text-center" style={{ color: "var(--dim)" }} role="status">
          {q.isPending ? "Searching server…" : q.error ? `Search failed: ${q.error.message}` :
            `${total} matching · page ${currentPage}/${totalPages} · no option cap`}
        </p>
        <button type="button" aria-label={`Next ${label} options page`} disabled={currentPage >= totalPages}
          onClick={() => setPage(currentPage + 1)}
          className="flex-none rounded-xl px-3 font-extrabold text-sm"
          style={{ minHeight: "2.75rem", background: "linear-gradient(180deg, #122036 0%, #0c1626 100%)", color: "var(--text)", border: "1px solid var(--border-bright)", opacity: currentPage >= totalPages ? 0.5 : 1 }}>Next</button>
      </div>
    </div>
  );
}

/* Round 5 (Section 10): export and second independent verifier surface.
   Export downloads real records; the verifier rechecks pasted or loaded
   input from the input alone, read-only, without the execution path. */
type BundleVerdict = ApiResponse<typeof api, "verifyExportedBundle">;
type ExportResult = ApiResponse<typeof api, "exportEvidenceBundle">;
function downloadText(filename: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  /* Round 16: exact-limit files can take longer than a few seconds to
     save on a phone, so the blob URL stays alive for a minute. */
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function ExportVerifierPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const [bundleText, setBundleText] = useState("");
  /* Round 16 (S-51): loaded bundle text is held in memory and counted,
     never rendered into the textarea. Rendering up to 4,000,000
     characters into a textarea can freeze the phone on the exact
     transport path S-50 measures. Paste mode stays editable. */
  const [loadedSource, setLoadedSource] = useState("");
  const [verdict, setVerdict] = useState<BundleVerdict | null>(null);
  const [exported, setExported] = useState<ExportResult | null>(null);
  const [exportPage, setExportPage] = useState("1");
  const [pageInfo, setPageInfo] = useState("");
  const [inputError, setInputError] = useState("");
  const exportM = useMutation({
    mutationFn: () => api.exportEvidenceBundle({}),
    onError: (e: Error) => notify(`Export failed: ${e.message}`, false),
  });
  const verifyM = useMutation({
    mutationFn: (text: string) => api.verifyExportedBundle({ bundleText: text }),
    onSuccess: (r) => { setVerdict(r); scrollToId("bundle-verdict"); },
    onError: (e: Error) => notify(`Verification failed to run: ${e.message}`, false),
  });
  const runExport = async (mode: "bundle" | "report" | "load") => {
    const r = await exportM.mutateAsync();
    setExported(r);
    if (mode === "bundle") {
      downloadText(r.bundleFilename, r.bundleText, "application/json");
      notify(`Evidence bundle downloaded: ${r.evidenceRecords} evidence and ${r.auditRecords} audit records, checkpoint ${r.checkpointRef || "none"}, Proof ${r.proofResult}, labelled NOT READY, no secrets.`, r.chainOk);
    } else if (mode === "report") {
      downloadText(r.reportFilename, r.reportText, "text/plain");
      notify(`Verification report downloaded: chain ${r.chainOk ? "intact" : "BROKEN"}, checkpoint ${r.checkpointRef || "none"}, Proof ${r.proofResult}, labelled NOT READY.`, r.chainOk);
    } else {
      setBundleText(r.bundleText); setVerdict(null); setInputError("");
      setLoadedSource(`Fresh bundle loaded into the verifier (${r.bundleText.length.toLocaleString()} characters, held in memory, not rendered)`);
      notify(`Fresh bundle loaded into the independent verifier: ${r.evidenceRecords} evidence records, checkpoint ${r.checkpointRef || "none"}. Run verification to recheck it from the input alone.`, true);
    }
  };
  /* Round 13: paged export is the implemented path beyond the exact
     4,000,000 character verifier limit. One page carries 100 evidence
     records with its anchor manifest; the verdict covers that slice. */
  const runPageExport = async (mode: "download" | "load") => {
    const page = Number.parseInt(exportPage, 10);
    if (!Number.isInteger(page) || page < 1) { setInputError("Enter a page number of 1 or more for paged export."); return; }
    try {
      const r = await api.exportEvidenceBundlePage({ page, pageSize: 100 });
      setPageInfo(`Page ${r.page} of ${r.pages}: seq ${r.fromSeq} to ${r.toSeq} of ${r.totalEvidence} evidence, ${r.bytes.toLocaleString()} bytes (${r.chars.toLocaleString()} characters), anchor ${r.anchorPrevHash.slice(0, 16)}…, page Proof ${r.proofResult}. Audit history is not carried in a page.`);
      if (mode === "download") {
        downloadText(r.filename, r.bundleText, "application/json");
        notify(`Evidence bundle page ${r.page} of ${r.pages} downloaded: seq ${r.fromSeq} to ${r.toSeq}, ${r.bytes.toLocaleString()} bytes, page Proof ${r.proofResult}, labelled NOT READY.`, true);
      } else {
        setBundleText(r.bundleText); setVerdict(null); setInputError("");
        setLoadedSource(`Bundle page ${r.page} of ${r.pages} loaded into the verifier (${r.bundleText.length.toLocaleString()} characters, held in memory, not rendered)`);
        notify(`Evidence bundle page ${r.page} of ${r.pages} loaded into the verifier: seq ${r.fromSeq} to ${r.toSeq}. Run verification to recheck the slice from its anchor.`, true);
      }
    } catch (e) {
      notify(`Paged export failed: ${e instanceof Error ? e.message : String(e)}`, false);
    }
  };
  const mutateInput = (mode: "tamper" | "incomplete") => {
    try {
      const parsed = JSON.parse(bundleText) as { evidence?: Array<Record<string, unknown>> };
      const first = parsed.evidence?.find((e) => e.decision === "ALLOW") ?? parsed.evidence?.[1] ?? parsed.evidence?.[0];
      if (!first) { setInputError("Load a bundle first, then apply the test change."); return; }
      if (mode === "tamper") first.decision = first.decision === "ALLOW" ? "DENY" : "ALLOW";
      else delete first.hash;
      const mutated = JSON.stringify(parsed, null, 2);
      setBundleText(mutated);
      if (loadedSource) setLoadedSource(`Test change applied to the loaded input (${mutated.length.toLocaleString()} characters, held in memory, not rendered)`);
      setVerdict(null); setInputError("");
      notify(mode === "tamper"
        ? "Test change applied to the pasted input only: one evidence decision was altered after chaining. Verification must now return INVALID."
        : "Test change applied to the pasted input only: one evidence hash was removed. Verification must now return INCOMPLETE, never VERIFIED.", false);
    } catch {
      setInputError("The verifier input is not valid JSON yet. Load a fresh bundle first.");
    }
  };
  return (
    <div className="mt-6">
      <div className="rounded-2xl p-5 mb-4" style={{ background: "rgba(34,211,238,0.05)", border: "1.5px solid rgba(34,211,238,0.5)" }}>
        <h3 className="font-extrabold text-lg">Export evidence and verification report</h3>
        <p className="text-sm leading-relaxed mt-1 mb-4" style={{ color: "var(--dim)" }}>
          Downloads are built from the real records at export time: evidence, authorization and execution
          binding, delegations, policy versions, audit, checkpoint reference, chain status and Proof
          results, labelled NOT READY. No private keys, seed phrases, passwords or other secrets are
          included. Export is read-only and writes nothing, so the bundle matches the records it came
          from. Create an integrity checkpoint above first for checkpoint coverage.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn primary full busy={exportM.isPending} label="Download evidence bundle JSON"
            onClick={() => runExport("bundle")}>Download evidence bundle (JSON)</Btn>
          <Btn full busy={exportM.isPending} label="Download verification report"
            onClick={() => runExport("report")}>Download verification report</Btn>
        </div>
        <div className="mt-4">
          <Field label="Paged export page (100 evidence records per page)"
            hint="The independent verifier accepts at most 4,000,000 characters. Beyond that the full bundle is rejected before any verdict; export and verify page by page instead. A page verdict covers its slice only, never the whole chain.">
            <input type="number" inputMode="numeric" min={1} aria-label="Paged export page number"
              value={exportPage} onChange={(e) => setExportPage(e.target.value)} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Btn full label="Download evidence bundle page" onClick={() => runPageExport("download")}>
              Download bundle page
            </Btn>
            <Btn full label="Load evidence bundle page into verifier" onClick={() => runPageExport("load")}>
              Load bundle page into verifier
            </Btn>
          </div>
          {pageInfo && (
            <p className="mono text-xs font-bold leading-relaxed mt-3 break-words" style={{ color: "var(--dim)" }} role="status">{pageInfo}</p>
          )}
        </div>
        {exported && (
          <p className="mono text-xs font-bold leading-relaxed mt-4 break-words" style={{ color: "var(--dim)" }} role="status">
            Last export: {exported.evidenceRecords} evidence · {exported.auditRecords} audit · chain{" "}
            {exported.chainOk ? "INTACT" : "BROKEN"} · checkpoint {exported.checkpointRef || "none"}
            {exported.checkpointSeq ? ` at seq ${exported.checkpointSeq}` : ""} · Proof {exported.proofResult}{" "}
            ({exported.proofVerified} verified, {exported.proofInvalid} invalid, {exported.proofIncomplete} incomplete)
          </p>
        )}
      </div>

      <div className="rounded-2xl p-5" style={{ background: "var(--surface2)", border: "1.5px solid var(--border-bright)" }}>
        <h3 className="font-extrabold text-lg">Independent verifier (second surface)</h3>
        <p className="text-sm leading-relaxed mt-1 mb-4" style={{ color: "var(--dim)" }}>
          Paste or load an exported bundle, or one evidence record. This verifier is separate from
          execution, read-only, and rechecks chain, authorization to execution binding, policy version,
          delegation, revocation and completeness from the input alone. Tampered input returns INVALID,
          incomplete input returns INCOMPLETE, and incomplete evidence never returns VERIFIED.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          <Btn full busy={exportM.isPending} label="Load fresh bundle into verifier"
            onClick={() => runExport("load")}>Load fresh bundle into verifier</Btn>
          <label className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 font-extrabold text-base cursor-pointer"
            style={{ background: "linear-gradient(180deg, #122036 0%, #0c1626 100%)", color: "var(--text)", border: "1px solid var(--border-bright)" }}>
            Load bundle file
            <input type="file" aria-label="Load bundle file" accept=".json,.txt,application/json,text/plain" className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                /* Round 16 (S-51): byte-size guard before reading the
                   file into phone memory; exact character limit is
                   checked after the read, before sending. */
                if (file.size > 16000000) {
                  setInputError(`Bundle file ${file.name} is ${file.size.toLocaleString()} bytes, beyond the 16,000,000 byte pre-read guard, so it was not read into phone memory. The verifier limit is exactly 4,000,000 characters; export and verify page by page instead.`);
                  return;
                }
                const text = await file.text();
                setBundleText(text); setVerdict(null); setInputError("");
                setLoadedSource(`Bundle file ${file.name} loaded (${text.length.toLocaleString()} characters, held in memory, not rendered)`);
                notify(`Bundle file ${file.name} loaded into the verifier: ${text.length.toLocaleString()} characters. Run verification to recheck it.`, true);
              }} />
          </label>
        </div>
        {loadedSource ? (
          <div className="cg-inset p-4 mb-4">
            <p className="mono text-sm font-bold leading-relaxed break-words" role="status" style={{ color: "var(--dim)" }}>
              {loadedSource}
            </p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--faint)" }}>
              Loaded text is never rendered into an editor, so an exact-limit file cannot freeze
              the phone screen. Verify it below, apply a test change, or clear it to paste instead.
            </p>
            <div className="mt-3">
              <Btn full label="Clear loaded verifier input" onClick={() => {
                setBundleText(""); setLoadedSource(""); setVerdict(null); setInputError("");
              }}>Clear loaded input and paste instead</Btn>
            </div>
          </div>
        ) : (
          <Field label="Bundle or evidence record JSON">
            <textarea {...FIELDS.verifyExportedBundle.bundleText} aria-label="Bundle or evidence record JSON" value={bundleText} rows={7}
              placeholder="Paste an exported evidence bundle JSON here"
              onChange={(e) => {
                const text = e.target.value;
                setBundleText(text); setInputError("");
                if (text.length > 200000) {
                  setLoadedSource(`Pasted input held in memory (${text.length.toLocaleString()} characters, not rendered)`);
                }
              }}
              className="mono w-full rounded-xl px-3 py-3 text-xs leading-relaxed"
              style={{ background: "#0b1422", color: "var(--text)", border: "1px solid var(--border)" }} />
          </Field>
        )}
        {inputError && <p className="text-sm font-bold mb-3" style={{ color: "var(--red)" }} role="alert">{inputError}</p>}
        <Btn primary full busy={verifyM.isPending} label="Verify bundle independently"
          onClick={() => {
            if (!bundleText.trim()) { setInputError("Paste or load a bundle first. Empty input cannot be verified."); return; }
            if (bundleText.length > 4000000) {
              setInputError(`Input is ${bundleText.length.toLocaleString()} characters, beyond the exact 4,000,000 character verifier limit. It would be rejected before any verdict and nothing would be verified. Export and verify page by page above (100 records per page) instead.`);
              return;
            }
            verifyM.mutate(bundleText);
          }}>
          {verifyM.isPending ? "Verifying…" : "Verify independently"}
        </Btn>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
          <Btn danger full label="Tamper verifier input test" onClick={() => mutateInput("tamper")}>
            Tamper input (test, must be INVALID)
          </Btn>
          <Btn full label="Make verifier input incomplete test" onClick={() => mutateInput("incomplete")}>
            Remove a hash (test, must be INCOMPLETE)
          </Btn>
        </div>
        {verdict && (
          <div id="bundle-verdict" className="rounded-2xl p-5 mt-4 scroll-mt-28"
            style={{ background: "var(--surface)", border: `1.5px solid ${statusColor(verdict.result)}` }}>
            <div className="flex flex-wrap gap-2 items-center">
              <span className="font-extrabold text-lg">Independent verifier</span>
              <Badge value={verdict.result} big />
            </div>
            <p className="text-base leading-relaxed mt-3">{verdict.message}</p>
            <p className="mono text-xs font-bold mt-2" style={{ color: "var(--dim)" }}>
              {verdict.evidenceRecords} evidence records · chain {verdict.chainOk ? "ok" : "not ok"} ·
              checkpoint {verdict.checkpointRef || "none"} · {verdict.proofVerified} verified ·{" "}
              {verdict.proofInvalid} invalid · {verdict.proofIncomplete} incomplete
            </p>
            <ul className="mt-3 space-y-2">
              {verdict.checks.map((c) => (
                <li key={c} className="flex gap-2 text-sm leading-relaxed">
                  <span style={{ color: "var(--accent)" }} className="flex-none mt-0.5"><Icon d={ICONS.tests} size={16} /></span>
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function EvidenceExplorer({ onVerify, onTamper, busy }: {
  onVerify: (id: string) => void; onTamper: (id: string) => void; busy: boolean;
}) {
  const [query, setQuery] = useState("");
  const [agentId, setAgentId] = useState("");
  const [decision, setDecision] = useState("");
  const [executionStatus, setExecutionStatus] = useState("");
  const [tenantId, setTenantId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };
  const q = useQuery({
    queryKey: ["evidence-search", query, agentId, decision, executionStatus, tenantId, dateFrom, dateTo, page],
    queryFn: () => api.searchEvidence({
      query, agentId, decision, executionStatus, tenantId,
      dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : 0,
      dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : 0,
      page, pageSize: 10,
    }),
  });
  return (
    <div className="mt-5">
      <h3 className="font-extrabold text-lg mb-1">Evidence explorer</h3>
      <p className="text-sm leading-relaxed mb-4" style={{ color: "var(--dim)" }}>
        Search runs server-side over every evidence record. Only this page of 10 is loaded on the phone.
      </p>
      <Field label="Search text (id, agent, decision, hash)">
        <input {...FIELDS.searchEvidence.query} aria-label="Evidence search text" value={query} placeholder="e.g. REPLAY or auth id"
          onChange={(e) => resetPage(setQuery)(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <SearchableSelector kind="agent" label="Evidence agent filter" value={agentId}
          initialLabel="All agents" allowEmpty emptyLabel="All agents"
          onChange={(id) => resetPage(setAgentId)(id)} />
        <Field label="Tenant">
          <select aria-label="Evidence tenant filter" value={tenantId} onChange={(e) => resetPage(setTenantId)(e.target.value)}>
            <option value="">All tenants</option>
            <option value="tenant-alpha">tenant-alpha</option>
            <option value="tenant-beta">tenant-beta</option>
          </select>
        </Field>
        <Field label="Decision">
          <select aria-label="Evidence decision filter" value={decision} onChange={(e) => resetPage(setDecision)(e.target.value)}>
            <option value="">All decisions</option>
            {["ALLOW", "DENY", "REQUIRE_APPROVAL", "INDETERMINATE", "APPROVED", "RECONCILED", "POLICY_ROLLBACK", "POLICY_ACTIVATED", "GENESIS"].map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </Field>
        <Field label="Execution status">
          <select aria-label="Evidence execution status filter" value={executionStatus} onChange={(e) => resetPage(setExecutionStatus)(e.target.value)}>
            <option value="">All statuses</option>
            {["NONE", "COMPLETED", "PARTIALLY_COMMITTED", "RECONCILIATION_PENDING", "RECONCILED", "BLOCKED", "REPLAY_REJECTED", "BYPASS_BLOCKED", "TOCTOU_BLOCKED"].map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Evidence from date">
          <input type="date" aria-label="Evidence from date" value={dateFrom}
            onChange={(e) => resetPage(setDateFrom)(e.target.value)} />
        </Field>
        <Field label="Evidence to date">
          <input type="date" aria-label="Evidence to date" value={dateTo}
            onChange={(e) => resetPage(setDateTo)(e.target.value)} />
        </Field>
      </div>
      {(dateFrom || dateTo) && (
        <p className="mono text-xs font-bold mb-3" style={{ color: "var(--accent)" }}>
          Date range active: {dateFrom || "earliest"} to {dateTo || "latest"} (your local dates, enforced server-side)
        </p>
      )}
      {q.isPending && <p className="text-base font-semibold" style={{ color: "var(--dim)" }}>Searching evidence…</p>}
      {q.error && <p className="text-base font-bold" style={{ color: "var(--red)" }}>Search failed: {q.error.message}</p>}
      {q.data && q.data.total === 0 && <EmptyState text="No evidence records match these filters." />}
      {q.data?.items.map((e) => (
        <div key={e.id} className="cg-inset p-5 mb-3">
          <div className="flex flex-wrap gap-2 items-center">
            <span className="mono font-extrabold text-lg">#{e.seq}</span>
            <Badge value={e.decision} big /><Badge value={e.executionStatus} />
          </div>
          <p className="text-sm mt-2.5" style={{ color: "var(--dim)" }}>
            {e.agentId} · {e.tenantId} · policy v{e.policyVersion} · {e.enforcementResult} · {fmtTime(e.createdAt)}
          </p>
          <TechDetails>
            {e.id} · hash {e.hash} · prev {e.prevHash} · action digest {e.actionDigest} · {e.keyId}
          </TechDetails>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
            <Btn primary full busy={busy} label={`${t("verify")} evidence ${e.seq}`}
              onClick={() => onVerify(e.id)}>{t("verify")}</Btn>
            <Btn danger full busy={busy} label={`Simulate tamper on evidence ${e.seq}`}
              onClick={() => onTamper(e.id)}>Simulate tamper (test)</Btn>
          </div>
        </div>
      ))}
      {q.data && q.data.total > 0 && (
        <Pager page={q.data.page} totalPages={q.data.totalPages} total={q.data.total}
          pageSize={q.data.pageSize} onPage={setPage} label="evidence" />
      )}
    </div>
  );
}
function AuditExplorer() {
  const [query, setQuery] = useState("");
  const [actor, setActor] = useState("");
  const [event, setEvent] = useState("");
  const [tenantId, setTenantId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };
  const q = useQuery({
    queryKey: ["audit-search", query, actor, event, tenantId, dateFrom, dateTo, page],
    queryFn: () => api.searchAudit({
      query, actor, event, tenantId,
      dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : 0,
      dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : 0,
      page, pageSize: 15,
    }),
  });
  return (
    <div>
      <Field label="Search text (detail, event, actor)">
        <input {...FIELDS.searchAudit.query} aria-label="Audit search text" value={query} placeholder="e.g. rollback or revoked"
          onChange={(e) => resetPage(setQuery)(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Actor (agent or role)">
          <input {...FIELDS.searchAudit.actor} aria-label="Audit actor filter" value={actor} placeholder="e.g. policy-administrator"
            onChange={(e) => resetPage(setActor)(e.target.value)} />
        </Field>
        <Field label="Tenant">
          <select aria-label="Audit tenant filter" value={tenantId} onChange={(e) => resetPage(setTenantId)(e.target.value)}>
            <option value="">All tenants</option>
            <option value="tenant-alpha">tenant-alpha</option>
            <option value="tenant-beta">tenant-beta</option>
          </select>
        </Field>
      </div>
      <Field label="Event">
        <select aria-label="Audit event filter" value={event} onChange={(e) => resetPage(setEvent)(e.target.value)}>
          <option value="">All events</option>
          {["authorization_decided", "execution_completed", "execution_blocked", "approval_approved", "approval_rejected", "approval_expired", "policy_compiled", "policy_activated", "policy_rollback", "delegation_created", "delegation_revoked", "agent_revoked", "bypass_blocked", "evidence_verified", "checkpoint_created", "scenario_records_archived", "scenario_records_restored", "acceptance_run", "recovery_completed", "recovery_failed_escalated", "tamper_simulated", "tamper_restored_test_control", "failure_control_changed", "operational_state_changed", "evidence_invalid_quarantine", "checkpoint_tamper_detected", "incident_opened", "incident_protected_action_blocked", "incident_recovery_failed", "incident_recovered", "incident_closed", "incident_close_rejected", "incident_drill_backup_prepared", "backup_restored", "backup_restore_drill", "policy_governance_blocked", "delegation_rejected"].map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Audit from date">
          <input type="date" aria-label="Audit from date" value={dateFrom}
            onChange={(e) => resetPage(setDateFrom)(e.target.value)} />
        </Field>
        <Field label="Audit to date">
          <input type="date" aria-label="Audit to date" value={dateTo}
            onChange={(e) => resetPage(setDateTo)(e.target.value)} />
        </Field>
      </div>
      {(dateFrom || dateTo) && (
        <p className="mono text-xs font-bold mb-3" style={{ color: "var(--accent)" }}>
          Date range active: {dateFrom || "earliest"} to {dateTo || "latest"} (your local dates, enforced server-side)
        </p>
      )}
      {q.isPending && <p className="text-base font-semibold" style={{ color: "var(--dim)" }}>Searching audit events…</p>}
      {q.error && <p className="text-base font-bold" style={{ color: "var(--red)" }}>Search failed: {q.error.message}</p>}
      {q.data && q.data.total === 0 && <EmptyState text="No audit events match these filters." />}
      {q.data?.items.map((a) => (
        <div key={a.id} className="py-3.5" style={{ borderBottom: "1px solid var(--border)" }}>
          <p className="flex flex-wrap items-center gap-2">
            <span className="mono font-bold text-sm" style={{ color: "var(--accent)" }}>{a.event}</span>
            <span className="text-xs" style={{ color: "var(--faint)" }}>{a.actor} · {a.tenantId} · {fmtTime(a.createdAt)}</span>
          </p>
          <p className="text-base leading-relaxed mt-1">{a.detail}</p>
        </div>
      ))}
      {q.data && q.data.total > 0 && (
        <Pager page={q.data.page} totalPages={q.data.totalPages} total={q.data.total}
          pageSize={q.data.pageSize} onPage={setPage} label="audit" />
      )}
    </div>
  );
}

/* Scenario archive (Round 2): selective cleanup without deleting history. */
function ArchivePanel({ counts, refresh, notify }: {
  counts: StateT["counts"]; refresh: () => void; notify: (text: string, ok: boolean) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<{ message: string; ok: boolean }>) => {
    setBusy(true);
    try {
      const r = await fn();
      notify(r.message, r.ok);
      refresh();
    } catch (e) {
      notify(`Error: ${e instanceof Error ? e.message : String(e)}`, false);
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };
  return (
    <Card id="scenario-archive">
      <SectionHead refCode="SECTION 13 · DATA GOVERNANCE" title="Scenario record archive"
        lead="Archive labelled internal test scenario resources and their delegations to clear the working lists without a full reset. Evidence, audit and revocation history are never deleted: chain records cannot be removed without breaking integrity, so they stay, labelled, and archived records can be restored." />
      <p className="mono text-sm font-bold mb-4" style={{ color: "var(--dim)" }}>
        {counts.scenarioResources} active scenario resources · {counts.archivedScenarioResources} archived · {counts.archivedDelegations} archived delegations · {counts.evidence} evidence records kept
      </p>
      {confirming ? (
        <>
          <p className="text-base font-bold leading-relaxed mb-3" style={{ color: "var(--amber)" }}>
            Archive {counts.scenarioResources} scenario resources and their active delegations? Nothing is deleted.
            Evidence and audit history stay exactly as they are, and you can restore the archive afterwards.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Btn primary full busy={busy} label="Confirm archive scenario records"
              onClick={() => run(() => api.archiveScenarioRecords({ confirm: true, all: true }))}>Confirm archive</Btn>
            <Btn full label="Cancel archive" onClick={() => setConfirming(false)}>Cancel</Btn>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Btn full busy={busy} disabled={counts.scenarioResources === 0} label="Archive scenario records"
            onClick={() => setConfirming(true)}>Archive scenario records</Btn>
          <Btn full busy={busy} disabled={counts.archivedScenarioResources === 0 && counts.archivedDelegations === 0}
            label="Restore archived scenario records"
            onClick={() => run(() => api.restoreScenarioRecords({ all: true }))}>Restore archived records</Btn>
        </div>
      )}
    </Card>
  );
}

/* Live expiry exercise (Round 2): short internal test expiry, real countdown,
   then the expired authorization and approval must be rejected and evidenced. */
function ExpiryExercise({ refresh }: { refresh: () => void }) {
  const [steps, setSteps] = useState<ScenarioStep[]>([]);
  const [countdown, setCountdown] = useState(0);
  const [busy, setBusy] = useState("");
  const [summary, setSummary] = useState("");
  const add = (stage: string, detail: string, state: ScenarioStep["state"] = "done") =>
    setSteps((prev) => [...prev, { stage, detail, state }]);
  const waitSeconds = async (seconds: number) => {
    for (let left = seconds; left > 0; left -= 1) {
      setCountdown(left);
      await new Promise((r) => window.setTimeout(r, 1000));
    }
    setCountdown(0);
  };
  const proofFor = async (authId: string) => {
    const found = await api.searchEvidence({
      query: authId, agentId: "", decision: "", executionStatus: "", tenantId: "", page: 1, pageSize: 10,
    });
    const evidence = found.items[0];
    if (!evidence) throw new Error("No evidence record found for the expiry exercise.");
    add("EVIDENCE_FINALIZED", `Evidence #${evidence.seq} · decision ${evidence.decision} · ${evidence.enforcementResult}`);
    const proof = await api.verifyEvidence({ evidenceId: evidence.id });
    add("VERIFICATION", `CIRCUITGUARD Proof: ${proof.result}. ${proof.message}`, proof.result === "VERIFIED" ? "done" : "blocked");
    return proof;
  };
  const runAuthExpiry = async () => {
    setBusy("auth"); setSteps([]); setSummary("");
    try {
      const res = await api.createResource({ name: "Internal Test Scenario Auth Expiry", tenantId: "tenant-alpha", kind: "ledger", value: 1000 });
      if (!res.ok) throw new Error(res.message);
      const auth = await api.requestAuthorization({
        agentId: "agent-parent", delegationId: "", actionType: "update_record", resourceId: res.id,
        amount: 10, audience: "internal-api", contextVerified: true, idempotencyKey: "",
        authExpirySeconds: 6, approvalExpirySeconds: 6,
      });
      add("AUTHORIZED", `${auth.message} Internal test expiry: 6 seconds instead of the normal 5 minutes.`);
      refresh();
      add("WAITING", "Counting down in real time. Execution after expiry must be rejected.", "waiting");
      await waitSeconds(7);
      const exec = await api.executeAuthorization({ authorizationId: auth.id, outcomeMode: "normal" });
      add(exec.ok ? "DEFECT" : "EXPIRED_REJECTED", exec.message, exec.ok ? "blocked" : "done");
      refresh();
      await proofFor(auth.id);
      setSummary(exec.ok
        ? "DEFECT: expired authorization executed."
        : "Authorization expiry enforced live: the expired authorization was rejected at the gateway and the rejection is evidenced and verified.");
    } catch (e) {
      setSummary(`Expiry exercise failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy("");
      refresh();
    }
  };
  const runApprovalExpiry = async () => {
    setBusy("approval"); setSteps([]); setSummary("");
    try {
      const res = await api.createResource({ name: "Internal Test Scenario Approval Expiry", tenantId: "tenant-alpha", kind: "ledger", value: 10000 });
      if (!res.ok) throw new Error(res.message);
      const auth = await api.requestAuthorization({
        agentId: "agent-parent", delegationId: "", actionType: "transfer_value", resourceId: res.id,
        amount: 600, audience: "internal-api", contextVerified: true, idempotencyKey: "",
        authExpirySeconds: 300, approvalExpirySeconds: 6,
      });
      add("APPROVAL_PENDING", `${auth.message} Internal test approval expiry: 6 seconds instead of the normal 3 minutes.`, "waiting");
      const st = (await api.getState({})).state;
      const appr = st.approvals.find((a) => a.authorizationId === auth.id && a.status === "pending");
      if (!appr) throw new Error("Approval record not found.");
      add("SIDE_EFFECT_SHOWN", appr.sideEffect, "info");
      refresh();
      add("WAITING", "Counting down in real time. Approving after expiry must be rejected.", "waiting");
      await waitSeconds(7);
      const decided = await api.decideApproval({ approvalId: appr.id, approve: true });
      add(decided.ok ? "DEFECT" : "APPROVAL_EXPIRED", decided.message, decided.ok ? "blocked" : "done");
      refresh();
      await proofFor(auth.id);
      setSummary(decided.ok
        ? "DEFECT: expired approval was accepted."
        : "Approval expiry enforced live: the late approval was rejected, the authorization blocked, and the expiry is evidenced and verified.");
    } catch (e) {
      setSummary(`Expiry exercise failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy("");
      refresh();
    }
  };
  return (
    <Card id="expiry-exercise">
      <SectionHead refCode="SECTIONS 06-08 · LIVE EXPIRY" title="Live expiry exercise"
        lead="Normal expiry is 5 minutes for authorizations and 3 minutes for approvals. This exercise uses a 6-second internal test expiry and a real countdown, so expiry enforcement is exercised in real time, not only logic checked." />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Btn primary full busy={busy === "auth"} disabled={busy !== "" && busy !== "auth"}
          label="Run live authorization expiry" onClick={runAuthExpiry}>
          {busy === "auth" ? "Running authorization expiry…" : "Run authorization expiry"}
        </Btn>
        <Btn primary full busy={busy === "approval"} disabled={busy !== "" && busy !== "approval"}
          label="Run live approval expiry" onClick={runApprovalExpiry}>
          {busy === "approval" ? "Running approval expiry…" : "Run approval expiry"}
        </Btn>
      </div>
      {countdown > 0 && (
        <p className="mono text-center text-5xl font-extrabold my-5" style={{ color: "var(--amber)" }}
          role="status" aria-label={`Expiry countdown ${countdown} seconds`}>
          {countdown}s
        </p>
      )}
      {steps.length > 0 && (
        <ol className="mt-5">
          {steps.map((st, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex flex-col items-center flex-none">
                <span className="mt-1 inline-block h-3 w-3 rounded-full flex-none"
                  style={{
                    background: st.state === "blocked" ? "var(--red)" : st.state === "waiting" ? "var(--amber)" : st.state === "info" ? "var(--surface3)" : "var(--green)",
                    border: `1.5px solid ${st.state === "info" ? "var(--accent)" : "transparent"}`,
                  }} />
                {i < steps.length - 1 && <span className="w-px flex-1" style={{ background: "var(--border-bright)", minHeight: 18 }} />}
              </span>
              <span className="pb-4 min-w-0">
                <span className="mono block text-xs font-extrabold tracking-wide"
                  style={{ color: st.state === "blocked" ? "var(--red)" : st.state === "waiting" ? "var(--amber)" : "var(--accent)" }}>
                  {st.stage}
                </span>
                <span className="block text-sm leading-relaxed mt-0.5">{st.detail}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      {summary && <p className="text-base font-semibold leading-relaxed mt-2">{summary}</p>}
    </Card>
  );
}


/* Control Plane depth (Round 3): search and filter, agent detail with
   capability profile, expiry countdown and audit status history, delegation
   chain visualization with attenuation per hop, policy version compare, and
   resource management with derived version history. All data is the real
   persisted state; tenant isolation stays enforced server-side. */
type AgentRow = ApiResponse<typeof api, "searchAgents">["items"][number];
type DelegationRow = ApiResponse<typeof api, "searchDelegations">["items"][number];
type ResourceRow = ApiResponse<typeof api, "searchResources">["items"][number];

function ControlFilterBar({ searchLabel, query, setQuery, tenant, setTenant, status, setStatus, statuses, shown, total }: {
  searchLabel: string; query: string; setQuery: (v: string) => void;
  tenant: string; setTenant: (v: string) => void;
  status: string; setStatus: (v: string) => void; statuses: string[];
  shown: number; total: number;
}) {
  return (
    <div className="mb-4">
      <Field label={searchLabel}>
        <input aria-label={searchLabel} value={query} placeholder="Search text"
          onChange={(e) => setQuery(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tenant filter">
          <select aria-label={`${searchLabel} tenant filter`} value={tenant} onChange={(e) => setTenant(e.target.value)}>
            <option value="">All tenants</option>
            <option value="tenant-alpha">tenant-alpha</option>
            <option value="tenant-beta">tenant-beta</option>
          </select>
        </Field>
        <Field label="Status filter">
          <select aria-label={`${searchLabel} status filter`} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((st) => <option key={st} value={st}>{st}</option>)}
          </select>
        </Field>
      </div>
      <p className="mono text-xs font-bold" style={{ color: "var(--faint)" }}>
        Server page: showing {shown} of {total} matching records · search and paging run on the server, only this page is loaded · tenant isolation is enforced server-side on every action, not by this filter
      </p>
    </div>
  );
}
function expiryCountdown(expiresAt: number, nowMs: number): string {
  const diff = expiresAt - nowMs;
  const abs = Math.abs(diff);
  const d = Math.floor(abs / 86400000);
  const h = Math.floor((abs % 86400000) / 3600000);
  const m = Math.floor((abs % 3600000) / 60000);
  const sec = Math.floor((abs % 60000) / 1000);
  const body = d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m ${sec}s` : `${m}m ${sec}s`;
  return diff >= 0 ? `expires in ${body}` : `expired ${body} ago`;
}
function AgentDetail({ agent, authorizations }: {
  agent: AgentRow; authorizations: StateT["authorizations"];
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const history = useQuery({
    queryKey: ["agent-history", agent.id],
    queryFn: () => api.searchAudit({
      query: agent.id, actor: "", event: "", tenantId: agent.tenantId,
      dateFrom: 0, dateTo: 0, page: 1, pageSize: 15,
    }),
  });
  const caps = agent.capabilities.split(",").map((c) => c.trim()).filter(Boolean);
  const delegationSearch = useQuery({
    queryKey: ["agent-delegations", agent.id],
    queryFn: () => api.searchDelegations({ query: agent.id, tenantId: "", status: "", page: 1, pageSize: 8 }),
  });
  const myAuths = authorizations.filter((a) => a.agentId === agent.id);
  return (
    <div className="rounded-2xl p-5 mb-4 scroll-mt-32" style={{ background: "rgba(34,211,238,0.05)", border: "1.5px solid rgba(34,211,238,0.5)" }}
      id="agent-detail">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-extrabold text-lg flex-1">Agent detail: {agent.name}</p>
        <Badge value={agent.status} big />
      </div>
      <p className="mono text-sm font-bold mt-2" style={{ color: agent.expiresAt >= nowMs ? "var(--green)" : "var(--red)" }}>
        Identity {expiryCountdown(agent.expiresAt, nowMs)} · {fmtTime(agent.expiresAt)}
      </p>
      <h4 className="font-extrabold mt-4 mb-2">Capability profile</h4>
      <div className="flex flex-wrap gap-2">
        {Object.keys(ACTION_META).map((a) => {
          const granted = caps.includes(a);
          return (
            <span key={a} className="mono text-xs font-bold rounded-full px-3 py-1.5"
              style={granted
                ? { color: "var(--green)", border: "1px solid rgba(52,211,153,0.55)", background: "rgba(52,211,153,0.10)" }
                : { color: "var(--faint)", border: "1px solid var(--border)", background: "var(--surface2)", textDecoration: "line-through" }}>
              {a}{granted ? "" : " · not granted"}
            </span>
          );
        })}
      </div>
      <p className="text-sm leading-relaxed mt-4" style={{ color: "var(--dim)" }}>
        {agent.tenantId} · {agent.agentType} · {agent.environment} · identity v{agent.version} · created {fmtTime(agent.createdAt)}<br />
        Issuer {agent.issuerId} · owner/sponsor {agent.ownerId}<br />
        {agent.publicKeyRef} · revocation reference {agent.revocationRef}
      </p>
      <p className="text-sm mt-2" style={{ color: "var(--dim)" }}>
        Delegations involving this agent: {delegationSearch.data?.total ?? "…"} (server count) · authorizations in loaded history: {myAuths.length}
      </p>
      <h4 className="font-extrabold mt-4 mb-2">Status history (audit)</h4>
      {history.isPending && <p className="text-sm" style={{ color: "var(--dim)" }}>Loading audit history…</p>}
      {history.error && <p className="text-sm font-bold" style={{ color: "var(--red)" }}>History search failed: {history.error.message}</p>}
      {history.data && history.data.total === 0 && (
        <p className="text-sm leading-relaxed" style={{ color: "var(--dim)" }}>
          No audit status history recorded for this identity yet. Seeded baseline identities start without status
          changes; suspend, expire or revoke and the change appears here from the audit trail.
        </p>
      )}
      {history.data?.items.map((a) => (
        <p key={a.id} className="py-2 text-sm leading-relaxed" style={{ borderBottom: "1px solid var(--border)" }}>
          <span className="mono font-bold" style={{ color: "var(--accent)" }}>{a.event}</span>{" "}
          <span style={{ color: "var(--faint)" }}>{fmtTime(a.createdAt)} · {a.actor}</span><br />
          {a.detail}
        </p>
      ))}
    </div>
  );
}
function AgentManager({ authorizations, onStatus, busy, confirmRevokeId, setConfirmRevokeId }: {
  authorizations: StateT["authorizations"];
  onStatus: (agentId: string, status: "active" | "suspended" | "revoked" | "expired") => void;
  busy: boolean; confirmRevokeId: string; setConfirmRevokeId: (v: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [tenant, setTenant] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AgentRow | null>(null);
  const selectedId = selected?.id ?? "";
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };
  const search = useQuery({
    queryKey: ["agents-search", query, tenant, status, page],
    queryFn: () => api.searchAgents({ query, tenantId: tenant, status, page, pageSize: 8 }),
  });
  const visible = search.data?.items ?? [];
  return (
    <div>
      <ControlFilterBar searchLabel="Search agents" query={query} setQuery={resetPage(setQuery)}
        tenant={tenant} setTenant={resetPage(setTenant)} status={status} setStatus={resetPage(setStatus)}
        statuses={["active", "suspended", "revoked", "expired"]} shown={visible.length} total={search.data?.total ?? 0} />
      {selected && <AgentDetail agent={selected} authorizations={authorizations} />}
      {search.isPending && <p className="text-base font-semibold mb-3" style={{ color: "var(--dim)" }} role="status">Loading agent page from server…</p>}
      {search.error && <p className="text-base font-bold mb-3" style={{ color: "var(--red)" }} role="alert">Agent search failed: {search.error.message}</p>}
      {search.data && visible.length === 0 && <EmptyState text="No agent identities match these filters." />}
      {visible.map((a) => (
        <div key={a.id} className="cg-inset p-5 mb-3" style={{ borderColor: selectedId === a.id ? "var(--accent)" : "var(--border)" }}>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-extrabold text-lg flex-1">{a.name}</p><Badge value={a.status} big />
          </div>
          <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--dim)" }}>
            {a.tenantId} · {a.agentType} · {a.environment} · identity v{a.version}<br />
            Capabilities: <b className="break-words" style={{ color: "var(--text)" }}>{a.capabilities.split(",").join(", ")}</b><br />
            Expire: {fmtTime(a.expiresAt)} ({expiryCountdown(a.expiresAt, Date.now())})
          </p>
          <TechDetails>
            {a.id} · issuer {a.issuerId} · owner/sponsor {a.ownerId} · {a.publicKeyRef} · {a.revocationRef}
          </TechDetails>
          <div className="mt-4">
            <Btn full label={`View agent detail ${a.id}`}
              onClick={() => { setSelected(selectedId === a.id ? null : a); scrollToId("agent-detail"); }}>
              {selectedId === a.id ? "Hide agent detail" : "View agent detail"}
            </Btn>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-3">
            <Btn busy={busy} disabled={a.status === "suspended"} label={`Suspend ${a.id}`} onClick={() => onStatus(a.id, "suspended")}>Suspend</Btn>
            <Btn busy={busy} disabled={a.status === "expired"} label={`Expire ${a.id}`} onClick={() => onStatus(a.id, "expired")}>Expire</Btn>
            {confirmRevokeId === a.id ? (
              <Btn danger busy={busy} label={`Confirm revoke ${a.id}`}
                onClick={() => { setConfirmRevokeId(""); onStatus(a.id, "revoked"); }}>
                Confirm revoke
              </Btn>
            ) : (
              <Btn danger busy={busy} disabled={a.status === "revoked"} label={`Revoke ${a.id}`} onClick={() => setConfirmRevokeId(a.id)}>Revoke</Btn>
            )}
            <Btn busy={busy} disabled={a.status === "active" || a.status === "revoked" || a.status === "expired"} label={`Reactivate ${a.id}`} onClick={() => onStatus(a.id, "active")}>Reactivate</Btn>
          </div>
          {confirmRevokeId === a.id && (
            <p className="text-sm font-bold mt-2" style={{ color: "var(--red)" }}>
              Revocation is permanent. This identity can never be reactivated; tap Confirm revoke to proceed.
            </p>
          )}
          <p className="text-sm mt-2" style={{ color: "var(--faint)" }}>
            Suspend, revoke or expire blocks later protected actions. A revoked identity can never be reactivated.
          </p>
        </div>
      ))}
      {search.data && search.data.total > 0 && (
        <Pager page={search.data.page} totalPages={search.data.totalPages} total={search.data.total}
          pageSize={search.data.pageSize} onPage={setPage} label="agents" />
      )}
    </div>
  );
}
function DelegationChain({ del }: { del: DelegationRow }) {
  const parentCaps = del.parentCapabilities.split(",").map((c) => c.trim()).filter(Boolean);
  const scopes = del.scopes.split(",").map((c) => c.trim()).filter(Boolean);
  const withheld = parentCaps.filter((c) => !scopes.includes(c));
  const upstreamSearch = useQuery({
    queryKey: ["delegation-upstream", del.parentAgentId],
    queryFn: () => api.searchDelegations({ query: del.parentAgentId, tenantId: "", status: "", page: 1, pageSize: 8 }),
  });
  const upstream = (upstreamSearch.data?.items ?? []).filter((d) => d.childAgentId === del.parentAgentId && d.id !== del.id);
  const hops: Array<{ title: string; detail: string; tone: string }> = [
    { title: del.parentOwnerId, detail: "Principal: authority origin. Agent identity stays separate from human identity.", tone: "var(--dim)" },
    {
      title: `${del.parentName} (${del.parentAgentId})`,
      detail: `Parent authority: ${parentCaps.join(", ") || "none recorded"} · tenant ${del.tenantId} · status ${del.parentStatus}`,
      tone: "var(--accent)",
    },
    {
      title: `${del.childName} (${del.childAgentId}) · ${del.childStatus}`,
      detail: `Attenuated scope granted: ${scopes.join(", ")}. Withheld at this hop: ${withheld.join(", ") || "nothing"}. Child authority never exceeds the parent.`,
      tone: "var(--green)",
    },
    {
      title: `Audience: ${del.audience}`,
      detail: `Resource restrictions: ${del.resourceRestrictions || "any resource in tenant"} · depth ${del.depth} of max ${del.maxDepth} · expires ${fmtTime(del.expiresAt)}`,
      tone: "var(--amber)",
    },
  ];
  return (
    <div className="mt-4">
      <p className="mono text-xs font-bold tracking-widest mb-2" style={{ color: "var(--accent)" }}>
        DELEGATION CHAIN · ATTENUATION PER HOP
      </p>
      {del.id === "del-seed-1" && (
        <p className="text-sm mb-2" style={{ color: "var(--dim)" }}>
          Seeded internal test delegation (demo record), not a real delegation.
        </p>
      )}
      {upstream.length > 0 && (
        <p className="text-sm mb-2" style={{ color: "var(--dim)" }}>
          Upstream delegation into the parent: {upstream.map((d) => `${d.parentAgentId} → ${d.childAgentId} (${d.status})`).join("; ")}
        </p>
      )}
      <ol>
        {hops.map((hop, i) => (
          <li key={i} className="flex gap-3">
            <span className="flex flex-col items-center flex-none">
              <span className="mt-1 inline-block h-3 w-3 rounded-full flex-none"
                style={{ background: hop.tone, boxShadow: `0 0 8px ${hop.tone}` }} />
              {i < hops.length - 1 && <span className="w-px flex-1" style={{ background: "var(--border-bright)", minHeight: 18 }} />}
            </span>
            <span className="pb-4 min-w-0">
              <span className="block font-extrabold text-sm break-words">{hop.title}</span>
              <span className="block text-sm leading-relaxed mt-0.5" style={{ color: "var(--dim)" }}>{hop.detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
function DelegationManager({ onRevoke, busy }: {
  onRevoke: (delegationId: string) => void; busy: boolean;
}) {
  const [query, setQuery] = useState("");
  const [tenant, setTenant] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [chainId, setChainId] = useState("");
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };
  const search = useQuery({
    queryKey: ["delegations-search", query, tenant, status, page],
    queryFn: () => api.searchDelegations({ query, tenantId: tenant, status, page, pageSize: 8 }),
  });
  const visible = search.data?.items ?? [];
  return (
    <div>
      <ControlFilterBar searchLabel="Search delegations" query={query} setQuery={resetPage(setQuery)}
        tenant={tenant} setTenant={resetPage(setTenant)} status={status} setStatus={resetPage(setStatus)}
        statuses={["active", "revoked", "archived", "expired"]} shown={visible.length} total={search.data?.total ?? 0} />
      {search.isPending && <p className="text-base font-semibold mb-3" style={{ color: "var(--dim)" }} role="status">Loading delegation page from server…</p>}
      {search.error && <p className="text-base font-bold mb-3" style={{ color: "var(--red)" }} role="alert">Delegation search failed: {search.error.message}</p>}
      {search.data && visible.length === 0 && <EmptyState text="No delegations match these filters." />}
      {visible.map((d) => (
        <div key={d.id} className="cg-inset p-5 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-extrabold flex-1">{d.parentAgentId} → {d.childAgentId}</p><Badge value={d.status} big />
          </div>
          <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--dim)" }}>
            Scope: <b style={{ color: "var(--text)" }}>{d.scopes}</b> · {d.tenantId}<br />
            Resource: {d.resourceRestrictions || "any in tenant"} · audience {d.audience} · depth {d.depth}/{d.maxDepth}<br />
            Expire: {fmtTime(d.expiresAt)} ({expiryCountdown(d.expiresAt, Date.now())})
          </p>
          <TechDetails>{d.id} · signature {short(d.signature, 24)} · {d.revocationRef}</TechDetails>
          <div className="mt-4">
            <Btn full label={`View delegation chain ${d.id}`}
              onClick={() => setChainId(chainId === d.id ? "" : d.id)}>
              {chainId === d.id ? "Hide delegation chain" : "View delegation chain"}
            </Btn>
          </div>
          {chainId === d.id && <DelegationChain del={d} />}
          {d.status === "active" && (
            <div className="mt-3">
              <Btn danger full busy={busy} label={`Revoke delegation ${d.id}`}
                onClick={() => onRevoke(d.id)}>
                Revoke delegation
              </Btn>
            </div>
          )}
        </div>
      ))}
      {search.data && search.data.total > 0 && (
        <Pager page={search.data.page} totalPages={search.data.totalPages} total={search.data.total}
          pageSize={search.data.pageSize} onPage={setPage} label="delegations" />
      )}
    </div>
  );
}
function PolicyManager({ onActivate, busy }: {
  onActivate: (policyId: string, governanceApprover: string, governanceReason: string) => void; busy: boolean;
}) {
  const [governanceApprover, setGovernanceApprover] = useState("");
  const [governanceReason, setGovernanceReason] = useState("");
  const [query, setQuery] = useState("");
  const [tenant, setTenant] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [compareA, setCompareA] = useState("");
  const [compareB, setCompareB] = useState("");
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };
  const search = useQuery({
    queryKey: ["policies-search", query, tenant, status, page],
    queryFn: () => api.searchPolicies({ query, tenantId: tenant, status, page, pageSize: 8 }),
  });
  /* Round 5 (S-33): compare selectors search the server with paging; the
     chosen versions are fetched by id, never from a capped option list. */
  const activeSearch = useQuery({
    queryKey: ["policies-compare-defaults"],
    queryFn: () => api.searchPolicies({ query: "", tenantId: "", status: "active", page: 1, pageSize: 8 }),
  });
  const fetchById = (id: string) => api.searchPolicies({ query: id, tenantId: "", status: "", page: 1, pageSize: 8 });
  const compareAQuery = useQuery({ queryKey: ["policy-compare-a", compareA], queryFn: () => fetchById(compareA), enabled: compareA !== "" });
  const compareBQuery = useQuery({ queryKey: ["policy-compare-b", compareB], queryFn: () => fetchById(compareB), enabled: compareB !== "" });
  const defaults = activeSearch.data?.items ?? [];
  const visible = search.data?.items ?? [];
  const a = compareAQuery.data?.items.find((pol) => pol.id === compareA)
    ?? defaults.find((pol) => pol.tenantId === "tenant-alpha") ?? defaults[0];
  const b = compareBQuery.data?.items.find((pol) => pol.id === compareB)
    ?? defaults.find((pol) => a && pol.id !== a.id);
  const rows: Array<[string, string, string]> = a && b ? [
    ["Tenant", a.tenantId, b.tenantId],
    ["Version", `v${a.version}`, `v${b.version}`],
    ["Status", a.status, b.status],
    ["Allowed actions", a.rules.allowedActions.join(", "), b.rules.allowedActions.join(", ")],
    ["Approval actions", a.rules.approvalActions.join(", "), b.rules.approvalActions.join(", ")],
    ["Approval amount threshold", String(a.rules.approvalAmountThreshold), String(b.rules.approvalAmountThreshold)],
    ["Maximum amount", String(a.rules.maxAmount), String(b.rules.maxAmount)],
    ["Compiled digest", short(a.compiledDigest, 20), short(b.compiledDigest, 20)],
    ["Created by", a.createdBy, b.createdBy],
    ["Created at", fmtTime(a.createdAt), fmtTime(b.createdAt)],
  ] : [];
  const approvalAdded = a && b ? b.rules.approvalActions.filter((x) => !a.rules.approvalActions.includes(x)) : [];
  const approvalRemoved = a && b ? a.rules.approvalActions.filter((x) => !b.rules.approvalActions.includes(x)) : [];
  return (
    <div>
      <ControlFilterBar searchLabel="Search policies" query={query} setQuery={resetPage(setQuery)}
        tenant={tenant} setTenant={resetPage(setTenant)} status={status} setStatus={resetPage(setStatus)}
        statuses={["active", "draft", "superseded"]} shown={visible.length} total={search.data?.total ?? 0} />
      {search.isPending && <p className="text-base font-semibold mb-3" style={{ color: "var(--dim)" }} role="status">Loading policy page from server…</p>}
      {search.error && <p className="text-base font-bold mb-3" style={{ color: "var(--red)" }} role="alert">Policy search failed: {search.error.message}</p>}
      <div className="rounded-2xl p-5 mb-4" style={{ background: "rgba(34,211,238,0.05)", border: "1.5px solid rgba(34,211,238,0.5)" }}>
        <h4 className="font-extrabold text-lg">Compare policy versions</h4>
        <p className="text-sm leading-relaxed mt-1 mb-4" style={{ color: "var(--dim)" }}>
          Rule differences are highlighted. Versions are immutable: compare first, then activate or roll back with
          a full audit and evidence record. Rolling back to an older version or activating a weaker rule set
          requires a recorded governance decision below; without it the activation is blocked and evidenced.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Governance approver (rollback or weaker policy)">
            <input {...FIELDS.activatePolicy.governanceApprover} aria-label="Governance approver"
              value={governanceApprover} placeholder="Exact approver label, single spaces only"
              onChange={(e) => setGovernanceApprover(e.target.value)} />
          </Field>
          <Field label="Governance reason (rollback or weaker policy)">
            <input {...FIELDS.activatePolicy.governanceReason} aria-label="Governance reason"
              value={governanceReason} placeholder="Exact reason, single spaces only"
              onChange={(e) => setGovernanceReason(e.target.value)} />
          </Field>
        </div>
        <p className="text-sm leading-relaxed mb-3" style={{ color: "var(--faint)" }}>
          Governance text is exact server-side: approver 1 to 80 raw characters and reason 1 to 300
          raw characters when present, single spaces between words, no leading, trailing, tab,
          newline or consecutive whitespace. Padded text activates nothing.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SearchableSelector kind="policy" label="Compare policy version A" value={compareA || (a?.id ?? "")}
            initialLabel={a ? `${a.name} · ${a.tenantId} v${a.version} · ${a.status}` : "Search policy versions"}
            onChange={(id) => setCompareA(id)} />
          <SearchableSelector kind="policy" label="Compare policy version B" value={compareB || (b?.id ?? "")}
            initialLabel={b ? `${b.name} · ${b.tenantId} v${b.version} · ${b.status}` : "Search policy versions"}
            onChange={(id) => setCompareB(id)} />
        </div>
        {a && b && a.id === b.id && (
          <p className="text-sm font-bold" style={{ color: "var(--amber)" }}>
            Same version selected twice. Compile a new version below, then compare it against the active one.
          </p>
        )}
        {a && b && a.id !== b.id && (
          <>
            <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
              {rows.map(([label, va, vb], i) => {
                const differs = va !== vb;
                return (
                  <div key={label} className="px-4 py-3"
                    style={{
                      borderTop: i === 0 ? "none" : "1px solid var(--border)",
                      background: differs ? "rgba(251,191,36,0.07)" : "var(--surface)",
                    }}>
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold flex-1" style={{ color: "var(--dim)" }}>{label}</span>
                      {differs && <span className="mono text-xs font-extrabold" style={{ color: "var(--amber)" }}>DIFFERS</span>}
                    </p>
                    <p className="text-sm leading-relaxed mt-1 break-words">
                      <b>A:</b> {va}<br /><b>B:</b> {vb}
                    </p>
                  </div>
                );
              })}
            </div>
            <p className="text-sm leading-relaxed mt-3" style={{ color: "var(--dim)" }}>
              Approval actions added in B: <b style={{ color: "var(--text)" }}>{approvalAdded.join(", ") || "none"}</b> ·
              removed in B: <b style={{ color: "var(--text)" }}>{approvalRemoved.join(", ") || "none"}</b>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
              <Btn full busy={busy} disabled={a.status === "active"} label={`Activate compared policy A ${a.id}`}
                onClick={() => onActivate(a.id, governanceApprover, governanceReason)}>
                {a.status === "active" ? `A v${a.version} is active` : `Activate A v${a.version}`}
              </Btn>
              <Btn full busy={busy} disabled={b.status === "active"} label={`Activate compared policy B ${b.id}`}
                onClick={() => onActivate(b.id, governanceApprover, governanceReason)}>
                {b.status === "active" ? `B v${b.version} is active` : `Activate B v${b.version}`}
              </Btn>
            </div>
          </>
        )}
      </div>
      {search.data && visible.length === 0 && <EmptyState text="No policy versions match these filters." />}
      {visible.map((pol) => (
        <div key={pol.id} className="cg-inset p-5 mb-3" style={{ borderColor: pol.status === "active" ? "var(--green)" : "var(--border)" }}>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-extrabold text-lg flex-1">{pol.name} v{pol.version}</p><Badge value={pol.status} big />
          </div>
          <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--dim)" }}>
            {pol.tenantId} · approval for: <b style={{ color: "var(--text)" }}>{pol.rules.approvalActions.join(", ")}</b><br />
            Approval above {pol.rules.approvalAmountThreshold} · max {pol.rules.maxAmount}
          </p>
          <TechDetails>{pol.id} · compiled digest {short(pol.compiledDigest, 24)} · by {pol.createdBy}</TechDetails>
          {pol.status !== "active" && (
            <div className="mt-4">
              <Btn full busy={busy} label={`Activate policy ${pol.id}`}
                onClick={() => onActivate(pol.id, governanceApprover, governanceReason)}>
                {`Activate v${pol.version} (rollback if older)`}
              </Btn>
            </div>
          )}
        </div>
      ))}
      {search.data && search.data.total > 0 && (
        <Pager page={search.data.page} totalPages={search.data.totalPages} total={search.data.total}
          pageSize={search.data.pageSize} onPage={setPage} label="policies" />
      )}
    </div>
  );
}
function ResourceManager({ onExternal, busy, notify }: {
  onExternal: (resourceId: string) => void; busy: boolean;
  notify: (text: string, ok: boolean) => void;
}) {
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [tenant, setTenant] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [selected, setSelected] = useState<ResourceRow | null>(null);
  const selectedId = selected?.id ?? "";
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };
  const search = useQuery({
    queryKey: ["resources-search", query, tenant, status, page],
    queryFn: () => api.searchResources({ query, tenantId: tenant, status, page, pageSize: 8 }),
  });
  const visible = search.data?.items ?? [];
  /* Round 4 (S-30): dedicated immutable version history, paged server-side
     with hash-chain verification over every stored record. */
  const history = useQuery({
    queryKey: ["resource-history", selectedId, historyPage],
    queryFn: () => api.getResourceHistory({ resourceId: selectedId, page: historyPage, pageSize: 10 }),
    enabled: selectedId !== "",
  });
  const tamperM = useMutation({
    mutationFn: (resourceId: string) => api.simulateResourceHistoryTamper({ resourceId }),
    onSuccess: (r) => { notify(r.message, r.ok); qc.invalidateQueries(); },
    onError: (e: Error) => notify(`Error: ${e.message}`, false),
  });
  const restoreM = useMutation({
    mutationFn: (resourceId: string) => api.restoreResourceHistoryTamper({ resourceId }),
    onSuccess: (r) => { notify(r.message, r.ok); qc.invalidateQueries(); },
    onError: (e: Error) => notify(`Error: ${e.message}`, false),
  });
  return (
    <div>
      <ControlFilterBar searchLabel="Search resources" query={query} setQuery={resetPage(setQuery)}
        tenant={tenant} setTenant={resetPage(setTenant)} status={status} setStatus={resetPage(setStatus)}
        statuses={["active", "deleted", "archived"]} shown={visible.length} total={search.data?.total ?? 0} />
      {search.isPending && <p className="text-base font-semibold mb-3" style={{ color: "var(--dim)" }} role="status">Loading resource page from server…</p>}
      {search.error && <p className="text-base font-bold mb-3" style={{ color: "var(--red)" }} role="alert">Resource search failed: {search.error.message}</p>}
      {selected && (
        <div className="rounded-2xl p-5 mb-4 scroll-mt-32" style={{ background: "rgba(34,211,238,0.05)", border: "1.5px solid rgba(34,211,238,0.5)" }}
          id="resource-detail">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-extrabold text-lg flex-1">Resource detail: {selected.name}</p>
            <Badge value={selected.status} big />
          </div>
          <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--dim)" }}>
            {selected.id} · {selected.tenantId} · {selected.kind} · value <b style={{ color: "var(--text)" }}>{selected.value}</b> ·
            current version <b style={{ color: "var(--text)" }}>v{selected.version}</b> · exports {selected.exports} ·
            updated {fmtTime(selected.updatedAt)}
          </p>
          <h4 className="font-extrabold mt-4 mb-2">Immutable version history (dedicated append-only table)</h4>
          <p className="text-sm leading-relaxed mb-3" style={{ color: "var(--dim)" }}>
            Every change appends one hash-chained record with actor, action, before and after digest,
            timestamp and evidence reference. Records are never edited or deleted by the product.
            Changes before Round 4 are marked history-started; earlier history stays derived from audit records.
          </p>
          {history.isPending && <p className="text-sm font-semibold" style={{ color: "var(--dim)" }} role="status">Loading version history…</p>}
          {history.error && <p className="text-sm font-bold" style={{ color: "var(--red)" }} role="alert">History failed: {history.error.message}</p>}
          {history.data && (
            <>
              <p className="mono text-sm font-extrabold mb-3" role="status"
                style={{ color: history.data.chainOk ? "var(--green)" : "var(--red)" }}>
                {history.data.chainOk ? "CHAIN VERIFIED" : "CHAIN INVALID"} · {history.data.chainReason} · {history.data.total} records
              </p>
              {history.data.total === 0 && (
                <p className="text-sm leading-relaxed" style={{ color: "var(--dim)" }}>
                  No version history records yet for this resource.
                </p>
              )}
              {history.data.items.map((v) => (
                <div key={v.id} className="py-3" style={{ borderBottom: "1px solid var(--border)" }}>
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="mono font-extrabold" style={{ color: "var(--accent)" }}>v{v.version}</span>
                    <span className="font-extrabold flex-1">{v.action}</span>
                    <Badge value={v.afterStatus} />
                  </p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    {v.actor} · {fmtTime(v.createdAt)}<br />
                    Value {v.beforeValue} → {v.afterValue} · status {v.beforeStatus} → {v.afterStatus}<br />
                    Evidence reference: <span className="mono">{v.evidenceRef}</span>
                  </p>
                  <TechDetails>
                    {v.id} · before digest {short(v.beforeDigest, 20)} · after digest {short(v.afterDigest, 20)} ·
                    prev hash {short(v.prevHash, 20)} · hash {short(v.hash, 20)}
                  </TechDetails>
                </div>
              ))}
              {history.data.total > 0 && (
                <Pager page={history.data.page} totalPages={history.data.totalPages} total={history.data.total}
                  pageSize={history.data.pageSize} onPage={setHistoryPage} label="resource history" />
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                <Btn danger full busy={tamperM.isPending} label={`Simulate history tamper ${selected.id}`}
                  onClick={() => tamperM.mutate(selected.id)}>Simulate history tamper (test)</Btn>
                <Btn full busy={restoreM.isPending} label={`Restore history tamper ${selected.id}`}
                  onClick={() => restoreM.mutate(selected.id)}>Restore test tamper</Btn>
              </div>
            </>
          )}
        </div>
      )}
      {search.data && visible.length === 0 && <EmptyState text="No resources match these filters." />}
      {visible.map((r) => (
        <div key={r.id} className="cg-inset p-4 mb-3" style={{ borderColor: selectedId === r.id ? "var(--accent)" : "var(--border)" }}>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-extrabold flex-1">{r.name}</p><Badge value={r.status} />
          </div>
          <p className="text-sm mt-1.5" style={{ color: "var(--dim)" }}>
            {r.tenantId} · {r.kind} · value <b style={{ color: "var(--text)" }}>{r.value}</b> ·
            version <b style={{ color: "var(--text)" }}>{r.version}</b> · exports {r.exports}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
            <Btn full label={`View resource detail ${r.id}`}
              onClick={() => { setSelected(selectedId === r.id ? null : r); setHistoryPage(1); scrollToId("resource-detail"); }}>
              {selectedId === r.id ? "Hide resource detail" : "View version history"}
            </Btn>
            <Btn full busy={busy} label={`Simulate external change ${r.id}`}
              onClick={() => onExternal(r.id)}>Simulate external change</Btn>
          </div>
        </div>
      ))}
      {search.data && search.data.total > 0 && (
        <Pager page={search.data.page} totalPages={search.data.totalPages} total={search.data.total}
          pageSize={search.data.pageSize} onPage={setPage} label="resources" />
      )}
    </div>
  );
}


/* Guided failure and recovery scenarios (Round 3, Section 15). Every
   scenario drives the real failure controls and the real pipeline, shows
   operational state transitions as they happen, restores what it took down,
   and ends with evidence and a CIRCUITGUARD Proof result where applicable.
   Proof VERIFIED means the evidence is intact, not that the action allowed. */
type FailureStep = ScenarioStep & { opState?: string };
type FailureRun = {
  status: "idle" | "running" | "waiting" | "done" | "failed";
  steps: FailureStep[]; summary?: string; approvalSideEffect?: string;
  proofResult?: string;
};
const FAILURE_SCENARIOS: Array<{ id: string; title: string; expect: string }> = [
  { id: "identity-down", title: "Identity unavailable blocks", expect: "Identity service down: a new protected action must block as INDETERMINATE, never allow. Service restored, same request then succeeds." },
  { id: "policy-down", title: "Policy unavailable blocks", expect: "Policy service down: authorization must block. INDETERMINATE never becomes ALLOW." },
  { id: "enforcement-down", title: "Enforcement unavailable blocks", expect: "Authorize first, then enforcement goes down: execution at the gateway must block. Restored, the same authorization executes once." },
  { id: "approval-down", title: "Approval unavailable blocks approval-required action", expect: "Approval service down: a transfer above threshold must block instead of holding. Restored, it holds for your real approval decision here." },
  { id: "evidence-mismatch", title: "Evidence mismatch quarantines", expect: "A fresh evidence record is tampered by the internal test control, Proof must return INVALID and quarantine the system, then the test tamper is restored and recovery returns to NORMAL." },
  { id: "revocation-uncertainty", title: "Revocation uncertainty forces revalidation", expect: "Revocation certainty lost: execution must revalidate agent, delegation and authorization revocation references fresh before completing." },
  { id: "verifier-down", title: "Verifier unavailable leaves verification pending", expect: "Verifier down: Proof must return INDETERMINATE (pending), never VERIFIED. Restored, the same record verifies." },
  { id: "recovery-normal", title: "Recovery assurance returns to NORMAL", expect: "System quarantined, then recovery assurance checks identity, policy, enforcement, revocation, evidence chain and pending reconciliation before returning to NORMAL." },
  { id: "recovery-failure", title: "Recovery failure escalates", expect: "Recovery attempted while identity is down must fail and escalate to QUARANTINED. Identity restored, recovery then passes to NORMAL." },
];

function FailureScenarioRunner({ refresh }: { refresh: () => void }) {
  const [runs, setRuns] = useState<Record<string, FailureRun>>({});
  const [busy, setBusy] = useState("");
  const approvalResolver = useRef<((approve: boolean) => void) | null>(null);
  const pace = () => new Promise((r) => window.setTimeout(r, 300));

  const patch = (id: string, fn: (run: FailureRun) => FailureRun) =>
    setRuns((prev) => ({ ...prev, [id]: fn(prev[id] ?? { status: "idle", steps: [] }) }));
  const opState = async () => (await api.getState({})).state.system.operationalState;
  const step = async (id: string, stage: string, detail: string, state: ScenarioStep["state"] = "done", opOverride = "") => {
    const current = opOverride || await opState().catch(() => "");
    patch(id, (run) => ({ ...run, steps: [...run.steps, { stage, detail, state, opState: current }] }));
    refresh();
    await pace();
  };
  const restoreAll = async () => {
    for (const control of ["identity", "policy", "enforcement", "approval", "verifier"] as const) {
      await api.setFailureControl({ control, available: true });
    }
    await api.setFailureControl({ control: "revocationUncertainty", available: true });
  };
  const ensureClean = async (id: string) => {
    await restoreAll();
    const st = (await api.getState({})).state;
    for (const e of st.executions.filter((x) => x.status === "PARTIALLY_COMMITTED" || x.status === "RECONCILIATION_PENDING")) {
      const rec = await api.reconcileExecution({ executionId: e.id });
      await step(id, "PREFLIGHT_RECONCILE", rec.message, rec.ok ? "done" : "blocked");
    }
    const current = await opState();
    if (current !== "NORMAL") {
      const rec = await api.runRecovery({});
      await step(id, "PREFLIGHT_RECOVERY", rec.message, rec.ok ? "done" : "blocked");
      if (!rec.ok) throw new Error("Preflight recovery failed. Fix the failing checks (for example reset tampered internal test data) and rerun.");
    }
    await step(id, "PREFLIGHT", "All services available, revocation certain, operational state NORMAL. Scenario starts from a clean boundary.", "info");
  };
  const freshResource = async (label: string, value: number) => {
    const r = await api.createResource({
      name: `Internal Test Scenario Failure ${label}`, tenantId: "tenant-alpha", kind: "ledger", value,
    });
    if (!r.ok) throw new Error(r.message);
    return r.id;
  };
  const request = (args: {
    agentId: string; actionType: "update_record" | "transfer_value"; resourceId: string; amount: number;
  }) => api.requestAuthorization({
    delegationId: "", audience: "internal-api", contextVerified: true, idempotencyKey: "",
    authExpirySeconds: 300, approvalExpirySeconds: 180, ...args,
  });
  const proofFor = async (id: string, authId: string, execId: string) => {
    const found = await api.searchEvidence({
      query: execId || authId, agentId: "", decision: "", executionStatus: "", tenantId: "",
      dateFrom: 0, dateTo: 0, page: 1, pageSize: 10,
    });
    const evidence = found.items.find((e) =>
      (execId && e.executionId === execId) || (authId && e.authorizationId === authId)) ?? found.items[0];
    if (!evidence) throw new Error("No evidence record found for this failure scenario. That itself is a defect.");
    await step(id, "EVIDENCE_FINALIZED", `Evidence #${evidence.seq} · decision ${evidence.decision} · execution ${evidence.executionStatus} · hash ${short(evidence.hash, 18)}`);
    const proof = await api.verifyEvidence({ evidenceId: evidence.id });
    await step(id, "VERIFICATION", `CIRCUITGUARD Proof: ${proof.result}. ${proof.message}`,
      proof.result === "VERIFIED" ? "done" : "blocked");
    patch(id, (run) => ({ ...run, proofResult: proof.result }));
    return proof;
  };
  const finish = async (id: string, summary: string) => {
    patch(id, (run) => ({ ...run, status: "done", summary }));
    refresh();
  };

  const runScenario = async (id: string) => {
    setBusy(id);
    patch(id, () => ({ status: "running", steps: [] }));
    try {
      await ensureClean(id);
      if (id === "identity-down" || id === "policy-down") {
        const control = id === "identity-down" ? "identity" : "policy";
        const resId = await freshResource(id, 1000);
        await api.setFailureControl({ control, available: false });
        await step(id, "SERVICE_DOWN", `${control} service taken down by the internal test failure control. Failure policy: block new protected actions.`, "waiting");
        const blocked = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resId, amount: 50 });
        await step(id, "BLOCKED", blocked.message, blocked.decision === "ALLOW" ? "blocked" : "done");
        await proofFor(id, blocked.id, "");
        await api.setFailureControl({ control, available: true });
        await step(id, "SERVICE_RESTORED", `${control} service restored. The same request is retried as a new authorization.`);
        const allowed = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resId, amount: 50 });
        await step(id, "AUTHORIZED", allowed.message, allowed.decision === "ALLOW" ? "done" : "blocked");
        const exec = await api.executeAuthorization({ authorizationId: allowed.id, outcomeMode: "normal" });
        await step(id, exec.ok ? "COMPLETED" : "BLOCKED_AT_GATEWAY", exec.message, exec.ok ? "done" : "blocked");
        await proofFor(id, allowed.id, exec.id);
        await finish(id, blocked.decision !== "ALLOW" && exec.ok
          ? `${control} unavailable blocked the protected action, the block is evidenced and verified, and the restored service allowed the retry through the gateway.`
          : `DEFECT: expected block while ${control} was down and success after restore.`);
      } else if (id === "enforcement-down") {
        const resId = await freshResource(id, 1000);
        const auth = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resId, amount: 50 });
        await step(id, "AUTHORIZED", auth.message, auth.decision === "ALLOW" ? "done" : "blocked");
        await api.setFailureControl({ control: "enforcement", available: false });
        await step(id, "SERVICE_DOWN", "Enforcement taken down after authorization. No execution without enforcement.", "waiting");
        const blockedExec = await api.executeAuthorization({ authorizationId: auth.id, outcomeMode: "normal" });
        await step(id, "BLOCKED_AT_GATEWAY", blockedExec.message, blockedExec.ok ? "blocked" : "done");
        await proofFor(id, auth.id, blockedExec.id);
        await api.setFailureControl({ control: "enforcement", available: true });
        await step(id, "SERVICE_RESTORED", "Enforcement restored. The same single-use authorization was not consumed by the blocked attempt.");
        const exec = await api.executeAuthorization({ authorizationId: auth.id, outcomeMode: "normal" });
        await step(id, exec.ok ? "COMPLETED" : "BLOCKED_AT_GATEWAY", exec.message, exec.ok ? "done" : "blocked");
        await proofFor(id, auth.id, exec.id);
        await finish(id, !blockedExec.ok && exec.ok
          ? "Enforcement unavailable blocked execution at the gateway, the block is evidenced, and the restored gateway executed the same authorization exactly once."
          : "DEFECT: expected gateway block while enforcement was down and success after restore.");
      } else if (id === "approval-down") {
        const resId = await freshResource(id, 10000);
        await api.setFailureControl({ control: "approval", available: false });
        await step(id, "SERVICE_DOWN", "Approval service taken down. Approval-required actions must block, not hold forever and never auto-approve.", "waiting");
        const blocked = await request({ agentId: "agent-parent", actionType: "transfer_value", resourceId: resId, amount: 600 });
        await step(id, "BLOCKED", blocked.message, "done");
        await proofFor(id, blocked.id, "");
        await api.setFailureControl({ control: "approval", available: true });
        await step(id, "SERVICE_RESTORED", "Approval service restored. The same transfer now holds for a human decision.");
        const held = await request({ agentId: "agent-parent", actionType: "transfer_value", resourceId: resId, amount: 600 });
        if (held.decision !== "REQUIRE_APPROVAL") {
          await finish(id, `Unexpected decision ${held.decision} after approval restore. Check policy threshold and rerun.`);
          return;
        }
        const st = (await api.getState({})).state;
        const appr = st.approvals.find((a) => a.authorizationId === held.id && a.status === "pending");
        if (!appr) throw new Error("Approval record not found after restore.");
        await step(id, "APPROVAL_PENDING", `Held for human approval (C06). Real side effect: ${appr.sideEffect}`, "waiting");
        patch(id, (run) => ({ ...run, status: "waiting", approvalSideEffect: appr.sideEffect }));
        scrollToId(`failure-scenario-${id}`);
        const approved = await new Promise<boolean>((resolve) => { approvalResolver.current = resolve; });
        patch(id, (run) => ({ ...run, status: "running", approvalSideEffect: undefined }));
        const decided = await api.decideApproval({ approvalId: appr.id, approve: approved });
        await step(id, approved ? "AUTHORIZED" : "DENIED", decided.message, approved ? "done" : "blocked");
        if (!approved) {
          await proofFor(id, held.id, "");
          await finish(id, "Approval unavailable blocked the transfer, the restored service held it for a human, and the human rejected the exact action. Every step is evidenced.");
          return;
        }
        const exec = await api.executeAuthorization({ authorizationId: held.id, outcomeMode: "normal" });
        await step(id, exec.ok ? "COMPLETED" : "BLOCKED_AT_GATEWAY", exec.message, exec.ok ? "done" : "blocked");
        await proofFor(id, held.id, exec.id);
        await finish(id, "Approval unavailable blocked the transfer, the restored service held it for a human, and the approved exact action executed through the gateway.");
      } else if (id === "evidence-mismatch") {
        const resId = await freshResource(id, 1000);
        const auth = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resId, amount: 50 });
        const exec = await api.executeAuthorization({ authorizationId: auth.id, outcomeMode: "normal" });
        await step(id, "COMPLETED", exec.message, exec.ok ? "done" : "blocked");
        const found = await api.searchEvidence({
          query: exec.id, agentId: "", decision: "", executionStatus: "", tenantId: "",
          dateFrom: 0, dateTo: 0, page: 1, pageSize: 10,
        });
        const evidence = found.items.find((e) => e.executionId === exec.id) ?? found.items[0];
        if (!evidence) throw new Error("Fresh evidence record not found.");
        await step(id, "EVIDENCE_FINALIZED", `Evidence #${evidence.seq} chained with hash ${short(evidence.hash, 18)}.`);
        const tamper = await api.simulateTamper({ evidenceId: evidence.id });
        await step(id, "TAMPER_SIMULATED", tamper.message, "waiting");
        const proof = await api.verifyEvidence({ evidenceId: evidence.id });
        await step(id, "VERIFICATION", `CIRCUITGUARD Proof: ${proof.result}. ${proof.message}`,
          proof.result === "INVALID" ? "done" : "blocked");
        patch(id, (run) => ({ ...run, proofResult: proof.result }));
        const quarantined = await opState();
        await step(id, "QUARANTINED", `Operational state after evidence mismatch: ${quarantined}. Failure policy: evidence mismatch quarantines.`,
          quarantined === "QUARANTINED" ? "done" : "blocked");
        const restore = await api.restoreTestTamper({ evidenceId: evidence.id });
        await step(id, "TEST_TAMPER_RESTORED", restore.message, restore.ok ? "done" : "blocked");
        const recovery = await api.runRecovery({});
        await step(id, "RECOVERY", recovery.message, recovery.ok ? "done" : "blocked");
        const reproof = await api.verifyEvidence({ evidenceId: evidence.id });
        await step(id, "VERIFICATION", `CIRCUITGUARD Proof after restore and recovery: ${reproof.result}. ${reproof.message}`,
          reproof.result === "VERIFIED" ? "done" : "blocked");
        patch(id, (run) => ({ ...run, proofResult: reproof.result }));
        await finish(id, proof.result === "INVALID" && quarantined === "QUARANTINED" && recovery.ok && reproof.result === "VERIFIED"
          ? "Evidence mismatch returned INVALID and quarantined the system. The internal test tamper was restored to the hash-proven original, recovery assurance passed, and the record verifies again. Tamper and restore both remain in audit history."
          : "DEFECT: expected INVALID, quarantine, restore, recovery to NORMAL and VERIFIED.");
      } else if (id === "revocation-uncertainty") {
        const resId = await freshResource(id, 1000);
        const auth = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resId, amount: 50 });
        await step(id, "AUTHORIZED", auth.message, auth.decision === "ALLOW" ? "done" : "blocked");
        await api.setFailureControl({ control: "revocationUncertainty", available: false });
        await step(id, "REVOCATION_UNCERTAIN", "Revocation certainty lost. Affected authority must be revalidated before execution.", "waiting");
        const exec = await api.executeAuthorization({ authorizationId: auth.id, outcomeMode: "normal" });
        await step(id, "PRE_EXECUTION_REVALIDATION", exec.message, exec.ok ? "done" : "blocked");
        await api.setFailureControl({ control: "revocationUncertainty", available: true });
        await step(id, "CERTAINTY_RESTORED", "Revocation certainty restored after forced revalidation.");
        await proofFor(id, auth.id, exec.id);
        await finish(id, exec.ok && exec.message.includes("revalidation")
          ? "Revocation uncertainty forced fresh pre-execution revalidation of revocation references, and only then did execution complete."
          : "DEFECT: expected execution detail to prove forced revalidation under revocation uncertainty.");
      } else if (id === "verifier-down") {
        const resId = await freshResource(id, 1000);
        const auth = await request({ agentId: "agent-parent", actionType: "update_record", resourceId: resId, amount: 50 });
        const exec = await api.executeAuthorization({ authorizationId: auth.id, outcomeMode: "normal" });
        await step(id, "COMPLETED", exec.message, exec.ok ? "done" : "blocked");
        const found = await api.searchEvidence({
          query: exec.id, agentId: "", decision: "", executionStatus: "", tenantId: "",
          dateFrom: 0, dateTo: 0, page: 1, pageSize: 10,
        });
        const evidence = found.items.find((e) => e.executionId === exec.id) ?? found.items[0];
        if (!evidence) throw new Error("Fresh evidence record not found.");
        await api.setFailureControl({ control: "verifier", available: false });
        await step(id, "SERVICE_DOWN", "Independent verifier taken down. Verification must stay pending.", "waiting");
        const pending = await api.verifyEvidence({ evidenceId: evidence.id });
        await step(id, "VERIFICATION_PENDING", `CIRCUITGUARD Proof: ${pending.result}. ${pending.message}`,
          pending.result === "INDETERMINATE" ? "done" : "blocked");
        await api.setFailureControl({ control: "verifier", available: true });
        await step(id, "SERVICE_RESTORED", "Verifier restored. The same record is verified again.");
        const proof = await api.verifyEvidence({ evidenceId: evidence.id });
        await step(id, "VERIFICATION", `CIRCUITGUARD Proof: ${proof.result}. ${proof.message}`,
          proof.result === "VERIFIED" ? "done" : "blocked");
        patch(id, (run) => ({ ...run, proofResult: proof.result }));
        await finish(id, pending.result === "INDETERMINATE" && proof.result === "VERIFIED"
          ? "Verifier outage left verification pending as INDETERMINATE, never VERIFIED, and the restored verifier verified the same record."
          : "DEFECT: expected INDETERMINATE while verifier was down and VERIFIED after restore.");
      } else if (id === "recovery-normal") {
        await api.setOperationalState({ state: "RESTRICTED" });
        await step(id, "RESTRICTED", "System moved to RESTRICTED: high-risk actions are disabled while assurance is weakened.", "waiting");
        await api.setOperationalState({ state: "QUARANTINED" });
        await step(id, "QUARANTINED", "System moved to QUARANTINED. A direct jump to NORMAL is rejected by the transition guard; recovery assurance is the only way back.", "waiting");
        const direct = await api.setOperationalState({ state: "NORMAL" });
        await step(id, "DIRECT_NORMAL_REJECTED", direct.message, direct.ok ? "blocked" : "done");
        const recovery = await api.runRecovery({});
        for (const check of recovery.checks) {
          await step(id, "RECOVERY_CHECK", check, check.includes("UNAVAILABLE") || check.includes("UNCERTAIN") ? "blocked" : "done", "RECOVERY");
        }
        await step(id, "RECOVERY", recovery.message, recovery.ok ? "done" : "blocked");
        const latest = await api.searchEvidence({
          query: "", agentId: "", decision: "", executionStatus: "", tenantId: "",
          dateFrom: 0, dateTo: 0, page: 1, pageSize: 1,
        });
        const evidence = latest.items[0];
        if (evidence) {
          const proof = await api.verifyEvidence({ evidenceId: evidence.id });
          await step(id, "VERIFICATION", `Latest evidence #${evidence.seq} CIRCUITGUARD Proof: ${proof.result}. ${proof.message}`,
            proof.result === "VERIFIED" ? "done" : "blocked");
          patch(id, (run) => ({ ...run, proofResult: proof.result }));
        }
        await finish(id, !direct.ok && recovery.ok
          ? "Direct NORMAL was rejected from quarantine, recovery assurance checks passed, and the system returned to NORMAL."
          : "DEFECT: expected direct NORMAL rejection and recovery to NORMAL.");
      } else if (id === "recovery-failure") {
        await api.setFailureControl({ control: "identity", available: false });
        await step(id, "SERVICE_DOWN", "Identity service taken down before recovery. Recovery must not pass over a dead identity boundary.", "waiting");
        await api.setOperationalState({ state: "QUARANTINED" });
        await step(id, "QUARANTINED", "System quarantined with identity unavailable.", "waiting");
        const failed = await api.runRecovery({});
        for (const check of failed.checks) {
          await step(id, "RECOVERY_CHECK", check, check.includes("UNAVAILABLE") ? "blocked" : "done", "RECOVERY");
        }
        await step(id, "RECOVERY_FAILED_ESCALATED", failed.message, failed.ok ? "blocked" : "done");
        const escalated = await opState();
        await step(id, "ESCALATION_STATE", `Operational state after failed recovery: ${escalated}.`,
          escalated === "QUARANTINED" ? "done" : "blocked");
        await api.setFailureControl({ control: "identity", available: true });
        await step(id, "SERVICE_RESTORED", "Identity service restored. Recovery is run again.");
        const recovery = await api.runRecovery({});
        await step(id, "RECOVERY", recovery.message, recovery.ok ? "done" : "blocked");
        const latest = await api.searchEvidence({
          query: "", agentId: "", decision: "", executionStatus: "", tenantId: "",
          dateFrom: 0, dateTo: 0, page: 1, pageSize: 1,
        });
        const evidence = latest.items[0];
        if (evidence) {
          const proof = await api.verifyEvidence({ evidenceId: evidence.id });
          await step(id, "VERIFICATION", `Latest evidence #${evidence.seq} CIRCUITGUARD Proof: ${proof.result}. ${proof.message}`,
            proof.result === "VERIFIED" ? "done" : "blocked");
          patch(id, (run) => ({ ...run, proofResult: proof.result }));
        }
        await finish(id, !failed.ok && escalated === "QUARANTINED" && recovery.ok
          ? "Recovery over a dead identity service failed and escalated to QUARANTINED. After restore, recovery assurance passed and returned the system to NORMAL."
          : "DEFECT: expected failed recovery escalation, then NORMAL after restore.");
      }
    } catch (e) {
      patch(id, (run) => ({
        ...run, status: "failed",
        summary: `Failure scenario failed: ${e instanceof Error ? e.message : String(e)}`,
      }));
      try {
        await restoreAll();
        const current = await opState();
        if (current === "QUARANTINED" || current === "RECOVERY") await api.runRecovery({});
      } catch { /* cleanup best effort; state stays visible in the failure controls */ }
      refresh();
    } finally {
      setBusy("");
      refresh();
    }
  };
  const runAll = async () => {
    for (const sc of FAILURE_SCENARIOS) {
      await runScenario(sc.id);
    }
    scrollToId("failure-scenario-summary");
  };
  const completed = FAILURE_SCENARIOS.filter((sc) => runs[sc.id]?.status === "done").length;

  return (
    <Card id="failure-scenarios">
      <SectionHead refCode="SECTION 15 · GUIDED FAILURE AND RECOVERY SCENARIOS" title="Guided failure and recovery runner"
        lead="Nine internal test scenarios drive the real failure controls and the real pipeline. Operational state transitions NORMAL, DEGRADED, RESTRICTED, QUARANTINED and RECOVERY are shown as they happen, every scenario restores what it took down, and each ends with evidence and a CIRCUITGUARD Proof result where applicable. The approval scenario pauses for your decision, including inside Run all." />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <Btn primary full busy={busy !== ""} label={`Run all ${FAILURE_SCENARIOS.length} failure scenarios`} onClick={runAll}>
          {busy ? "Running failure scenarios…" : `Run all ${FAILURE_SCENARIOS.length} failure scenarios`}
        </Btn>
        <div className="cg-inset px-4 py-3 flex items-center" id="failure-scenario-summary">
          <p className="mono text-sm font-bold">{completed}/{FAILURE_SCENARIOS.length} failure scenarios completed</p>
        </div>
      </div>
      {FAILURE_SCENARIOS.map((sc, idx) => {
        const run = runs[sc.id];
        return (
          <div key={sc.id} className="cg-inset cg-rail p-5 pl-6 mb-3 scroll-mt-32" id={`failure-scenario-${sc.id}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono font-extrabold" style={{ color: "var(--accent)" }}>{idx + 1}</span>
              <p className="font-extrabold text-lg flex-1">{sc.title}</p>
              {run?.status === "done" && run.proofResult && <Badge value={run.proofResult} big />}
              {run?.status === "waiting" && <Badge value="REQUIRE_APPROVAL" big />}
              {run?.status === "failed" && <Badge value="FAIL" big />}
            </div>
            <p className="text-base leading-relaxed mt-2" style={{ color: "var(--dim)" }}>{sc.expect}</p>
            {run && run.steps.length > 0 && (
              <ol className="mt-4">
                {run.steps.map((st, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="flex flex-col items-center flex-none">
                      <span className="mt-1 inline-block h-3 w-3 rounded-full flex-none"
                        style={{
                          background: st.state === "blocked" ? "var(--red)" : st.state === "waiting" ? "var(--amber)" : st.state === "info" ? "var(--surface3)" : "var(--green)",
                          border: `1.5px solid ${st.state === "info" ? "var(--accent)" : "transparent"}`,
                        }} />
                      {i < run.steps.length - 1 && <span className="w-px flex-1" style={{ background: "var(--border-bright)", minHeight: 18 }} />}
                    </span>
                    <span className="pb-4 min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="mono text-xs font-extrabold tracking-wide"
                          style={{ color: st.state === "blocked" ? "var(--red)" : st.state === "waiting" ? "var(--amber)" : "var(--accent)" }}>
                          {st.stage}
                        </span>
                        {st.opState && <Badge value={st.opState} />}
                      </span>
                      <span className="block text-sm leading-relaxed mt-0.5">{st.detail}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {run?.status === "waiting" && (
              <div className="rounded-2xl p-4 mb-3" style={{ background: "rgba(251,191,36,0.06)", border: "1.5px solid rgba(251,191,36,0.6)" }}>
                <p className="font-extrabold">Human approval required</p>
                <p className="text-base leading-relaxed mt-1">{run.approvalSideEffect}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <Btn primary full label="Approve failure scenario action" onClick={() => approvalResolver.current?.(true)}>Approve this exact action</Btn>
                  <Btn danger full label="Reject failure scenario action" onClick={() => approvalResolver.current?.(false)}>Reject</Btn>
                </div>
              </div>
            )}
            {run?.summary && (
              <p className="text-base font-semibold leading-relaxed mt-2"
                style={{ color: run.status === "failed" ? "var(--red)" : "var(--text)" }}>{run.summary}</p>
            )}
            <div className="mt-4">
              <Btn full busy={busy === sc.id} disabled={busy !== "" && busy !== sc.id}
                label={`Run failure scenario ${sc.title}`} onClick={() => runScenario(sc.id)}>
                {busy === sc.id ? "Running…" : run?.status === "done" || run?.status === "failed" ? `Run again: ${sc.title}` : `Run: ${sc.title}`}
              </Btn>
            </div>
          </div>
        );
      })}
    </Card>
  );
}


/* Conformance harness (Round 3, Sections 14 and 19). Maps the proposed /v1
   contract to internal actions and runs a live internal mapping check per
   endpoint. Honest label: proposed contract, internal mapping, not a public
   API, not certification. Current conformance level: none. */
type ConformanceResult = { status: "PASS" | "FAIL" | "NOT_VERIFIED"; detail: string };
type ConformanceEndpoint = {
  path: string; method: string; request: string; response: string;
  action: string; check: () => Promise<ConformanceResult>;
};
const CONFORMANCE_ENDPOINTS: ConformanceEndpoint[] = [
  {
    path: "/v1/agents", method: "GET / POST",
    request: "GET: tenant filter. POST: name, tenant_id, agent_type, capability_profile, environment, expiry",
    response: "AgentIdentity list or created identity with agent_id, issuer, owner, public_key_reference, status, revocation_reference",
    action: "searchAgents / createAgent / setAgentStatus",
    check: async () => {
      const page = await api.searchAgents({ query: "", tenantId: "", status: "", page: 1, pageSize: 8 });
      const ok = page.total > 0 && page.items.every((a) => a.id && a.tenantId && a.publicKeyRef && a.revocationRef);
      return { status: ok ? "PASS" : "FAIL", detail: `${page.total} agent identities (server total); page of ${page.items.length} carries id, tenant, public key reference and revocation reference.` };
    },
  },
  {
    path: "/v1/delegations", method: "GET / POST",
    request: "POST: parent_agent_id, child_agent_id, scopes, resource_restrictions, audience, depth, max_depth, expiry",
    response: "Delegation with attenuation result, signature reference, status, revocation_reference; cross-tenant and excess scope rejected",
    action: "searchDelegations / createDelegation / revokeDelegation",
    check: async () => {
      const page = await api.searchDelegations({ query: "", tenantId: "", status: "", page: 1, pageSize: 8 });
      const ok = page.items.every((d) => d.parentAgentId && d.childAgentId && d.scopes && d.audience);
      return { status: ok ? "PASS" : "FAIL", detail: `${page.total} delegations (server total); page of ${page.items.length} carries parent, child, scopes and audience; attenuation is enforced on create.` };
    },
  },
  {
    path: "/v1/policies", method: "GET / POST",
    request: "POST: tenant_id, approval_actions, approval_amount_threshold, max_amount. Activation: policy_id",
    response: "Immutable PolicyVersion with version, status, compiled_digest; activation or rollback audited with evidence",
    action: "searchPolicies / createPolicyVersion / activatePolicy",
    check: async () => {
      const all = await api.searchPolicies({ query: "", tenantId: "", status: "", page: 1, pageSize: 8 });
      const active = await api.searchPolicies({ query: "", tenantId: "", status: "active", page: 1, pageSize: 8 });
      const ok = active.total > 0 && all.items.every((pol) => pol.compiledDigest && pol.version >= 1);
      return { status: ok ? "PASS" : "FAIL", detail: `${all.total} immutable policy versions (server total), ${active.total} active, page versions carry compiled digests.` };
    },
  },
  {
    path: "/v1/authorize", method: "POST",
    request: "agent_id, delegation_id, action_type, resource_id, amount, audience, context_verified, idempotency_key",
    response: "Decision ALLOW, DENY, REQUIRE_APPROVAL or INDETERMINATE with action-bound authorization_id, reason, expiry, evidence reference",
    action: "requestAuthorization",
    check: async () => {
      const r = await api.requestAuthorization({
        agentId: "agent-child", delegationId: "del-seed-1", actionType: "update_record",
        resourceId: "res-ledger", amount: 100, audience: "internal-api",
        contextVerified: false, idempotencyKey: "", authExpirySeconds: 300, approvalExpirySeconds: 180,
      });
      const ok = r.decision === "INDETERMINATE" && !!r.id;
      return {
        status: ok ? "PASS" : "FAIL",
        detail: `Live internal check with untrusted context returned ${r.decision} and persisted authorization ${r.id} with evidence. This check creates a labelled internal test record.`,
      };
    },
  },
  {
    path: "/v1/approvals", method: "GET / POST",
    request: "POST decision: approval_id, approve. Approval binds agent, principal, exact action, resource, action_digest, expiry, policy_version",
    response: "Approval status approved, rejected or expired with real side effect shown before decision; blanket approval impossible",
    action: "getState (approvals) / decideApproval",
    check: async () => {
      const r = await api.decideApproval({ approvalId: "appr-conformance-missing", approve: true });
      const ok = r.ok === false && r.message.includes("not found");
      return { status: ok ? "PASS" : "FAIL", detail: `Structured error shape verified on a missing approval: "${r.message}" No state was changed.` };
    },
  },
  {
    path: "/v1/executions", method: "GET / POST",
    request: "POST: authorization_id, outcome handling. Direct execution without authorization is a bypass attempt",
    response: "Execution status COMPLETED, PARTIALLY_COMMITTED, RECONCILIATION_PENDING, RECONCILED or blocked status with detail and evidence",
    action: "getState (executions) / executeAuthorization / reconcileExecution / attemptDirectExecution",
    check: async () => {
      const st = (await api.getState({})).state;
      const ok = st.executions.every((e) => e.id && e.status && e.detail);
      return { status: ok ? "PASS" : "FAIL", detail: `${st.counts.executions} executions in history, each with status and detail; gateway is the only execution path.` };
    },
  },
  {
    path: "/v1/revocations", method: "POST",
    request: "authorization_id, delegation_id or agent_id with revocation reference",
    response: "Revoked status with history preserved; later actions relying on revoked authority are rejected",
    action: "revokeAuthorization / revokeDelegation / setAgentStatus (revoked)",
    check: async () => {
      const r = await api.revokeAuthorization({ authorizationId: "auth-conformance-missing" });
      const ok = r.ok === false && r.message.includes("not found");
      return { status: ok ? "PASS" : "FAIL", detail: `Structured error shape verified on a missing authorization: "${r.message}" No state was changed.` };
    },
  },
  {
    path: "/v1/evidence", method: "GET",
    request: "Query: text, agent_id, decision, execution_status, tenant_id, date range, page, page_size",
    response: "Paged EvidenceRecord list with seq, hashes, decision, enforcement result, execution status, integrity status and real total",
    action: "searchEvidence",
    check: async () => {
      const r = await api.searchEvidence({
        query: "", agentId: "", decision: "", executionStatus: "", tenantId: "",
        dateFrom: 0, dateTo: 0, page: 1, pageSize: 5,
      });
      const ok = r.total >= 1 && r.items.length >= 1 && r.items.every((e) => e.hash && e.prevHash);
      return { status: ok ? "PASS" : "FAIL", detail: `Paged evidence query returned ${r.items.length} of ${r.total} records with hash-chain fields.` };
    },
  },
  {
    path: "/v1/verify", method: "POST",
    request: "evidence_id",
    response: "Proof result VERIFIED, VERIFIED_WITH_REDACTION, INVALID, INCOMPLETE, EXPIRED or INDETERMINATE with per-check detail; incomplete never VERIFIED",
    action: "verifyEvidence (CIRCUITGUARD Proof, C09)",
    check: async () => {
      const latest = await api.searchEvidence({
        query: "", agentId: "", decision: "", executionStatus: "", tenantId: "",
        dateFrom: 0, dateTo: 0, page: 1, pageSize: 1,
      });
      const evidence = latest.items[0];
      if (!evidence) return { status: "NOT_VERIFIED", detail: "No evidence record exists to verify yet." };
      const proof = await api.verifyEvidence({ evidenceId: evidence.id });
      return {
        status: proof.result === "VERIFIED" ? "PASS" : proof.result === "INDETERMINATE" ? "NOT_VERIFIED" : "FAIL",
        detail: `Latest evidence #${evidence.seq} verified independently: ${proof.result}. ${proof.message}`,
      };
    },
  },
  {
    path: "/v1/recovery", method: "POST",
    request: "Run recovery assurance for the current operational state",
    response: "Recovery checks for identity, policy, enforcement, revocation, evidence chain and pending reconciliation; NORMAL or escalated QUARANTINED",
    action: "runRecovery / setOperationalState / setFailureControl",
    check: async () => {
      const r = await api.runRecovery({});
      return {
        status: r.ok ? "PASS" : "NOT_VERIFIED",
        detail: r.ok
          ? `Recovery assurance passed and operational state is ${r.id}. ${r.checks.length} checks reported.`
          : `Recovery did not pass: ${r.message} This is the honest live result, not a mapping failure.`,
      };
    },
  },
  {
    path: "/v1/health", method: "GET",
    request: "No body",
    response: "identity, policy, enforcement, approval, verifier availability, revocation uncertainty, operational state, evidence count, chain status",
    action: "getState (health)",
    check: async () => {
      const st = (await api.getState({})).state;
      const h = st.health;
      const ok = typeof h.identity === "boolean" && typeof h.chainOk === "boolean" && h.evidenceRecords >= 1;
      return {
        status: ok ? "PASS" : "FAIL",
        detail: `Health shape verified: operational ${h.operationalState}, evidence ${h.evidenceRecords}, chain ${h.chainOk ? "intact" : "BROKEN"}, revocation uncertain ${String(h.revocationUncertain)}.`,
      };
    },
  },
];
const CONFORMANCE_LEVELS: Array<{ level: string; requires: string; current: string }> = [
  {
    level: "Integration Compatible",
    requires: "Deployed /v1 API with schema and API compatibility, authentication, tenant isolation, structured errors and rate limiting.",
    current: "Not reached: the /v1 contract is proposed only and no public API is deployed.",
  },
  {
    level: "Enforcement Integrated",
    requires: "Protected execution through the interception gateway for a real integrating agent system, with complete mediation.",
    current: "Not reached: enforcement runs inside this public prototype demo only.",
  },
  {
    level: "Assurance Verified",
    requires: "Evidence tests passed against the deployed system: signed receipts, checkpoints, independent verification.",
    current: "Not reached: prototype hash-chain evidence only, production crypto profile pending Phase 0.",
  },
  {
    level: "Independently Assessed",
    requires: "External independent security assessment and release review (AT-35).",
    current: "Not reached: no independent review has happened. Release state NOT READY.",
  },
];

function ConformanceHarness({ refresh }: { refresh: () => void }) {
  const [results, setResults] = useState<Record<string, ConformanceResult>>({});
  const [busy, setBusy] = useState("");
  const runCheck = async (endpoint: ConformanceEndpoint) => {
    setBusy(endpoint.path);
    try {
      const result = await endpoint.check();
      setResults((prev) => ({ ...prev, [endpoint.path]: result }));
    } catch (e) {
      setResults((prev) => ({
        ...prev,
        [endpoint.path]: { status: "FAIL", detail: `Check error: ${e instanceof Error ? e.message : String(e)}` },
      }));
    } finally {
      setBusy("");
      refresh();
    }
  };
  const runAll = async () => {
    for (const endpoint of CONFORMANCE_ENDPOINTS) {
      await runCheck(endpoint);
    }
    scrollToId("conformance-summary");
  };
  const passed = CONFORMANCE_ENDPOINTS.filter((e) => results[e.path]?.status === "PASS").length;
  const checked = CONFORMANCE_ENDPOINTS.filter((e) => results[e.path]).length;
  return (
    <Card id="conformance-harness">
      <SectionHead refCode="SECTIONS 14 AND 19 · CONFORMANCE HARNESS" title="Proposed /v1 conformance harness"
        lead="Each proposed endpoint shows method, request and response shape, the mapped internal action, and a live internal mapping check. Honest label: proposed contract, internal mapping, not a public API. A passing check proves the internal action behaves to the proposed shape; it is not certification and it does not deploy /v1. The authorize, verify and recovery checks exercise real internal test records." />
      <div className="rounded-2xl p-4 mb-4" style={{ background: "rgba(251,191,36,0.07)", border: "1.5px solid rgba(251,191,36,0.65)" }}>
        <p className="font-extrabold" style={{ color: "var(--amber)" }}>
          Current conformance level: NONE
        </p>
        <p className="text-base leading-relaxed mt-1">
          Below Integration Compatible. There is no deployed API, SDK, adapter, verification CLI or conformance
          suite yet; Developer Network items are blueprint direction, not shipped software. Using an SDK would
          not be security certification in any case.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
        <Btn primary full busy={busy !== ""} label="Run all conformance checks" onClick={runAll}>
          {busy ? "Running conformance checks…" : `Run all ${CONFORMANCE_ENDPOINTS.length} conformance checks`}
        </Btn>
        <div className="cg-inset px-4 py-3 flex items-center" id="conformance-summary">
          <p className="mono text-sm font-bold">
            {checked}/{CONFORMANCE_ENDPOINTS.length} checked · {passed} internal mapping PASS · level NONE
          </p>
        </div>
      </div>
      {CONFORMANCE_ENDPOINTS.map((endpoint) => {
        const result = results[endpoint.path];
        return (
          <div key={endpoint.path} className="cg-inset p-5 mb-3">
            <div className="flex items-start gap-3">
              <span className="flex-1 min-w-0">
                <span className="mono block text-xs font-extrabold tracking-widest" style={{ color: "var(--accent)" }}>{endpoint.method}</span>
                <span className="mono block font-extrabold text-lg whitespace-nowrap">{endpoint.path}</span>
              </span>
              {result && <Badge value={result.status} big />}
            </div>
            <p className="text-sm leading-relaxed mt-3"><b>Request:</b> <span style={{ color: "var(--dim)" }}>{endpoint.request}</span></p>
            <p className="text-sm leading-relaxed mt-1.5"><b>Response:</b> <span style={{ color: "var(--dim)" }}>{endpoint.response}</span></p>
            <p className="mono text-xs font-bold mt-2.5 break-words" style={{ color: "var(--accent)" }}>
              Mapped internal action: {endpoint.action}
            </p>
            {result && (
              <p className="text-base leading-relaxed mt-3"
                style={{ color: result.status === "FAIL" ? "var(--red)" : "var(--text)" }}>
                {result.detail}
              </p>
            )}
            <div className="mt-4">
              <Btn full busy={busy === endpoint.path} disabled={busy !== "" && busy !== endpoint.path}
                label={`Run conformance check ${endpoint.path}`} onClick={() => runCheck(endpoint)}>
                {busy === endpoint.path ? "Checking…" : result ? `Re-check ${endpoint.path}` : `Check ${endpoint.path}`}
              </Btn>
            </div>
          </div>
        );
      })}
      <h3 className="font-extrabold text-lg mt-6 mb-3">Proposed conformance levels and honest current level</h3>
      {CONFORMANCE_LEVELS.map((row, i) => (
        <div key={row.level} className="py-4" style={{ borderBottom: "1px solid var(--border)" }}>
          <p className="flex flex-wrap items-center gap-2">
            <span className="mono flex h-8 w-8 flex-none items-center justify-center rounded-xl font-extrabold text-sm"
              style={{ background: "var(--surface2)", color: "var(--accent)" }}>{i + 1}</span>
            <span className="font-extrabold flex-1">{row.level}</span>
            <Badge value="NOT_VERIFIED" />
          </p>
          <p className="text-sm leading-relaxed mt-2"><b>Requires:</b> <span style={{ color: "var(--dim)" }}>{row.requires}</span></p>
          <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--amber)" }}>{row.current}</p>
        </div>
      ))}
    </Card>
  );
}

export function App() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("pipeline");
  const [controlSub, setControlSub] = useState<"identity" | "delegation" | "policy" | "resource">("identity");
  const [assuranceSub, setAssuranceSub] = useState<"proof" | "failure" | "audit">("proof");
  const [testFilter, setTestFilter] = useState<"ALL" | "PASS" | "FAIL" | "NOT_VERIFIED">("ALL");
  const [testsQuery, setTestsQuery] = useState("");
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [verifyResult, setVerifyResult] = useState<ProofResult | null>(null);
  const [recoveryChecks, setRecoveryChecks] = useState<string[]>([]);
  const noticeTimer = useRef<number | undefined>(undefined);

  const [req, setReq] = useState<{ agentId: string; delegationId: string; actionType: "read_record" | "update_record" | "transfer_value" | "delete_record" | "export_data"; resourceId: string; amount: number; audience: string; contextVerified: boolean }>({ agentId: "agent-child", delegationId: "del-seed-1", actionType: "update_record", resourceId: "res-ledger", amount: 100, audience: "internal-api", contextVerified: true });
  const [outcome, setOutcome] = useState<"normal" | "partial" | "unknown">("normal");
  const [newAgent, setNewAgent] = useState<{ name: string; tenantId: string; agentType: "parent" | "child" | "worker" | "internal-test"; capabilities: string; environment: "internal-test"; expiryDays: number }>({ name: "", tenantId: "tenant-alpha", agentType: "worker", capabilities: "read_record,update_record", environment: "internal-test", expiryDays: 30 });
  const [newDel, setNewDel] = useState({ parentAgentId: "agent-parent", childAgentId: "agent-child", parentDelegationId: "", scopes: "read_record", resourceRestrictions: "res-ledger", audience: "internal-api", maxDepth: 2, expiryDays: 30 });
  const [newPolicy, setNewPolicy] = useState({ tenantId: "tenant-alpha", approvalAmountThreshold: 500, maxAmount: 10000, approvalActions: "transfer_value,delete_record,export_data" });
  const [newResource, setNewResource] = useState<{ name: string; tenantId: string; kind: "ledger" | "document"; value: number }>({ name: "", tenantId: "tenant-alpha", kind: "ledger", value: 1000 });
  const [agentNameError, setAgentNameError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [audienceError, setAudienceError] = useState("");
  const [confirmRevokeId, setConfirmRevokeId] = useState("");
  const [resourceNameError, setResourceNameError] = useState("");
  const [historyFilter, setHistoryFilter] = useState<"all" | "hideArchived" | "onlyArchived">("all");
  const [approvalNotes, setApprovalNotes] = useState<Record<string, string>>({});
  const [revocationReasons, setRevocationReasons] = useState<Record<string, string>>({});
  const [registryExpanded, setRegistryExpanded] = useState(false);
  const [controlError, setControlError] = useState<{ form: string; code: string; message: string } | null>(null);

  const q = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });

  const showNotice = (text: string, ok: boolean) => {
    setNotice({ text, ok });
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 9000);
  };
  const opts = {
    onSuccess: (r: { message: string; ok?: boolean }) => { showNotice(r.message, r.ok !== false); qc.invalidateQueries(); },
    onError: (e: Error) => showNotice(`Error: ${e.message}`, false),
  };
  const requestM = useMutation({
    mutationFn: (a: Parameters<typeof api.requestAuthorization>[0]) => api.requestAuthorization(a),
    onSuccess: (r) => {
      showNotice(r.message, r.ok !== false);
      qc.invalidateQueries();
      scrollToId(r.decision === "REQUIRE_APPROVAL" ? "approvals" : "authorizations");
    },
    onError: opts.onError,
  });
  const approveM = useMutation({
    mutationFn: (a: Parameters<typeof api.decideApproval>[0]) => api.decideApproval(a),
    onSuccess: (r) => { showNotice(r.message, r.ok !== false); qc.invalidateQueries(); scrollToId("authorizations"); },
    onError: opts.onError,
  });
  const executeM = useMutation({
    mutationFn: (a: Parameters<typeof api.executeAuthorization>[0]) => api.executeAuthorization(a),
    onSuccess: (r) => { showNotice(r.message, r.ok !== false); qc.invalidateQueries(); scrollToId("executions"); },
    onError: opts.onError,
  });
  const reconcileM = useMutation({ mutationFn: (a: Parameters<typeof api.reconcileExecution>[0]) => api.reconcileExecution(a), ...opts });
  const bypassM = useMutation({
    mutationFn: (a: Parameters<typeof api.attemptDirectExecution>[0]) => api.attemptDirectExecution(a),
    onSuccess: (r) => { showNotice(r.message, false); qc.invalidateQueries(); scrollToId("executions"); },
    onError: opts.onError,
  });
  const revokeAuthM = useMutation({ mutationFn: (a: Parameters<typeof api.revokeAuthorization>[0]) => api.revokeAuthorization(a), ...opts });
  const controlOpts = (form: string) => ({
    onSuccess: (r: { message: string; ok?: boolean; code?: string }) => {
      if (r.ok === false) setControlError({ form, code: r.code ?? "VALIDATION", message: r.message });
      else setControlError(null);
      showNotice(r.message, r.ok !== false);
      qc.invalidateQueries();
    },
    onError: (e: Error) => {
      setControlError({ form, code: "REQUEST_FAILED", message: e.message });
      showNotice(`Error: ${e.message}`, false);
    },
  });
  const agentM = useMutation({ mutationFn: (a: Parameters<typeof api.createAgent>[0]) => api.createAgent(a), ...controlOpts("Agent identity") });
  const agentStatusM = useMutation({ mutationFn: (a: Parameters<typeof api.setAgentStatus>[0]) => api.setAgentStatus(a), ...opts });
  const delM = useMutation({ mutationFn: (a: Parameters<typeof api.createDelegation>[0]) => api.createDelegation(a), ...controlOpts("Delegation") });
  const revokeDelM = useMutation({ mutationFn: (a: Parameters<typeof api.revokeDelegation>[0]) => api.revokeDelegation(a), ...opts });
  const policyM = useMutation({ mutationFn: (a: Parameters<typeof api.createPolicyVersion>[0]) => api.createPolicyVersion(a), ...controlOpts("Policy version") });
  const activatePolicyM = useMutation({ mutationFn: (a: Parameters<typeof api.activatePolicy>[0]) => api.activatePolicy(a), ...opts });
  const resourceM = useMutation({ mutationFn: (a: Parameters<typeof api.createResource>[0]) => api.createResource(a), ...controlOpts("Resource") });
  const externalM = useMutation({ mutationFn: (a: Parameters<typeof api.externalResourceChange>[0]) => api.externalResourceChange(a), ...opts });
  const verifyM = useMutation({
    mutationFn: (a: Parameters<typeof api.verifyEvidence>[0]) => api.verifyEvidence(a),
    onSuccess: (r) => { setVerifyResult(r); showNotice(r.message, r.ok !== false); qc.invalidateQueries(); scrollToId("proof-result"); },
    onError: opts.onError,
  });
  const checkpointM = useMutation({ mutationFn: () => api.createCheckpoint({}), ...opts });
  const tamperM = useMutation({ mutationFn: (a: Parameters<typeof api.simulateTamper>[0]) => api.simulateTamper(a), ...opts });
  const failureM = useMutation({ mutationFn: (a: Parameters<typeof api.setFailureControl>[0]) => api.setFailureControl(a), ...opts });
  const opStateM = useMutation({ mutationFn: (a: Parameters<typeof api.setOperationalState>[0]) => api.setOperationalState(a), ...opts });
  const recoveryM = useMutation({
    mutationFn: () => api.runRecovery({}),
    onSuccess: (r) => { setRecoveryChecks(r.checks); showNotice(r.message, r.ok !== false); qc.invalidateQueries(); },
    onError: opts.onError,
  });
  const testsM = useMutation({
    mutationFn: () => api.runAcceptanceTests({}),
    onSuccess: (r) => { showNotice(r.message, r.failed === 0); qc.invalidateQueries(); scrollToId("test-summary"); },
    onError: opts.onError,
  });
  const resetM = useMutation({
    /* Round 28 (S-66): the footer two-step confirm now sends the
       explicit server confirmation the reset action requires. */
    mutationFn: () => api.resetPrototype({ confirm: true }),
    onSuccess: (r) => {
      setVerifyResult(null); setRecoveryChecks([]);
      setReq({ agentId: "agent-child", delegationId: "del-seed-1", actionType: "update_record", resourceId: "res-ledger", amount: 100, audience: "internal-api", contextVerified: true });
      showNotice(r.message, r.ok !== false); qc.invalidateQueries();
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    onError: opts.onError,
  });

  useEffect(() => { window.scrollTo({ top: 0 }); }, [tab]);
  useEffect(() => { if (controlError) scrollToId("control-error"); }, [controlError]);

  if (q.isPending) return (
    <div className="min-h-screen p-6 flex flex-col items-center justify-center gap-4" style={{ color: "var(--text)" }}>
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <CircuitMark size={56} />
      <span className="cg-spinner" style={{ width: 30, height: 30, color: "var(--accent)" }} />
      <p className="text-lg font-semibold">{t("loading")}</p>
    </div>
  );
  if (q.error || !q.data) return (
    <div className="min-h-screen p-6" style={{ color: "var(--text)" }}>
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <div className="cg-card p-5 mt-10">
        <p className="text-lg font-bold" style={{ color: "var(--red)" }}>Failed to load state</p>
        <p className="mt-2" style={{ color: "var(--dim)" }}>{q.error instanceof Error ? q.error.message : String(q.error)}</p>
        <div className="mt-4"><Btn primary onClick={() => q.refetch()}>{t("retry")}</Btn></div>
      </div>
    </div>
  );

  const s = q.data.state;
  const sys = s.system;
  const pendingApprovals = s.approvals.filter((a) => a.status === "pending");
  /* Round 12: archived flag rides on each history row; state no longer
     carries the unbounded archived id list. */
  const historyVisible = (archivedScenario: boolean) =>
    historyFilter === "all" ? true
      : historyFilter === "hideArchived" ? !archivedScenario
        : archivedScenario;
  const visibleAuthorizations = s.authorizations.filter((a) => historyVisible(a.archivedScenario));
  const visibleExecutions = s.executions.filter((e) => historyVisible(e.archivedScenario));
  const tabs: Array<[Tab, string, string, string]> = [
    ["control", t("tabControl"), "A", ICONS.control],
    ["pipeline", t("tabExecution"), "B", ICONS.bolt],
    ["assurance", t("tabAssurance"), "C", ICONS.proof],
    ["tests", t("tabTests"), "17", ICONS.tests],
    ["registry", t("tabRegistry"), "03", ICONS.registry],
  ];
  const goTab = (next: Tab) => { setTab(next); };

  return (
    <div className="min-h-screen" style={{ color: "var(--text)" }}>
      <SafeAreaTopScrim backgroundColor="var(--bg)" />

      {/* Compact sticky identity bar */}
      <header className="sticky top-0 z-40"
        style={{ background: "rgba(2,4,9,0.82)", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", borderBottom: "1px solid rgba(103,232,249,0.18)" }}>
        <div className="mx-auto max-w-3xl px-4 py-2.5 flex items-center gap-2.5">
          <CircuitMark size={32} />
          <div className="flex-1 min-w-0">
            <p className="mono font-extrabold leading-none text-[15px] sm:text-lg whitespace-nowrap" style={{ letterSpacing: "0.12em" }}>CIRCUITGUARD</p>
            <p className="text-[11px] sm:text-xs font-semibold mt-1 leading-snug whitespace-nowrap" style={{ color: "var(--dim)" }}>
              {t("category")}
            </p>
          </div>
          <span className="mono hidden min-[430px]:flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider flex-none"
            style={{ color: sys.operationalState === "NORMAL" ? "var(--green)" : sys.operationalState === "QUARANTINED" || sys.operationalState === "RECOVERY" ? "var(--red)" : "var(--amber)" }}>
            <span className="cg-node-live inline-block h-2 w-2 rounded-full"
              style={{ background: "currentColor", boxShadow: "0 0 10px currentColor" }} />
            {sys.operationalState}
          </span>
          <Badge value="NOT_READY" />
        </div>
        {/* Result banner (Round 3, S-13): inside the sticky header flow, so it
            pushes content down and never overlays it. */}
        {notice && (
          <div role="status" aria-live="polite" className="mx-auto max-w-3xl px-4 pb-3">
            <div className="rounded-2xl px-4 py-3 flex gap-3 items-start"
              style={{
                background: "rgba(10,17,28,0.97)",
                border: `1.5px solid ${notice.ok ? "var(--green)" : "var(--red)"}`,
                boxShadow: `0 0 24px ${notice.ok ? "rgba(52,211,153,0.16)" : "rgba(251,113,133,0.16)"}`,
              }}>
              <span style={{ color: notice.ok ? "var(--green)" : "var(--red)" }} className="flex-none mt-0.5">
                <Icon d={notice.ok ? ICONS.tests : ICONS.alert} size={22} />
              </span>
              <p className="text-sm sm:text-base font-semibold leading-relaxed flex-1">{notice.text}</p>
              <button type="button" aria-label="Close result" onClick={() => setNotice(null)}
                className="flex-none rounded-lg px-3 text-lg font-bold" style={{ color: "var(--dim)", minHeight: "2.75rem", minWidth: "2.75rem" }}>×</button>
            </div>
          </div>
        )}
      </header>


      <main data-view={tab} className="cg-main mx-auto max-w-3xl px-4 pt-5 pb-40">
        <div className="cg-view-strip" aria-label={`Current view ${tab}`}>
          <span className="cg-view-dot cg-node-live" aria-hidden="true" />
          <span className="mono text-[11px] sm:text-sm font-extrabold tracking-wider sm:tracking-widest whitespace-nowrap min-w-0">
            {tab === "control" ? "A · CONTROL"
              : tab === "pipeline" ? "B · EXECUTION"
              : tab === "assurance" ? "C · ASSURANCE"
              : tab === "tests" ? "17 · TESTS"
              : "03 · REGISTRY"}
          </span>
          <span className="cg-view-trace cg-trace-line" aria-hidden="true" />
          <span className="mono text-[11px] font-extrabold tracking-wider whitespace-nowrap" style={{ color: "var(--dim)" }}>
            ROUND 202
          </span>
        </div>
        <div className="cg-pattern-strip mono text-[10px] leading-snug sm:text-xs font-bold mb-3 sm:mb-4" role="status" aria-label="Shared public demo boundary">
          SHARED PUBLIC DEMO BOUNDARY · READS, GUIDED SCENARIOS AND VERIFICATION OPEN · DESTRUCTIVE ADMIN OWNER ONLY, ENFORCED ON THE SERVER · NOT READY
        </div>
        {tab === "pipeline" && (
          <div key="pipeline" className="cg-view-enter">
            {/* First screen: identity, honest status, live state, one primary action */}
            <section className="cg-card-hero px-5 py-4 sm:p-10 mb-6">
              <HeroTraces />
              <div className="relative">
                <p className="mono text-[10px] sm:text-xs font-bold tracking-[0.04em] sm:tracking-widest flex items-center gap-2 whitespace-nowrap" style={{ color: "var(--accent)" }}>
                  <span className="cg-node-live inline-block h-2 w-2 rounded-full flex-none" style={{ background: "var(--accent)", boxShadow: "0 0 10px var(--accent)" }} />
                  SECTION 01 · AUTHORITY / ENFORCEMENT / PROOF
                </p>
                <p className="hidden sm:block text-base font-bold mt-4" style={{ color: "var(--dim)" }}>{t("category")}</p>
                <h1 className="text-[34px] sm:text-6xl font-extrabold leading-[1.02] mt-2 sm:mt-3" style={{ letterSpacing: "-0.035em" }}>
                  Trust Nothing.<br />
                  <span style={{ color: "var(--accent)" }}>Verify Everything.</span>
                </h1>
                <p className="text-[15px] sm:text-xl font-bold leading-snug mt-2 sm:mt-4">{t("brand")}</p>
                <p className="text-[15px] sm:text-base leading-relaxed mt-2 sm:mt-3" style={{ color: "var(--dim)" }}>{t("heroLead")}</p>

                <div className="flex items-center gap-3 mt-3 sm:mt-5">
                  <Badge value="NOT_READY" big />
                  <p className="mono text-[11px] sm:text-sm font-bold leading-snug flex-1" style={{ color: "var(--amber)" }}>{t("notReadyShort")}</p>
                </div>

                <div className="cg-inset p-3.5 sm:p-4 mt-3 sm:mt-5" role="note" aria-label="Public prototype demo status">
                  <p className="mono text-[11px] font-extrabold tracking-widest" style={{ color: "var(--amber)" }}>
                    PUBLIC PROTOTYPE DEMO · NOT READY
                  </p>
                  <p className="text-sm sm:text-base leading-snug sm:leading-relaxed mt-1.5 sm:mt-2" style={{ color: "var(--dim)" }}>
                    This is a public prototype demo with seeded test records in a shared demo:
                    guided scenarios and verification are open, and records you create can be seen
                    by other visitors. Destructive admin actions are owner only and enforced on
                    the server. Release is NOT READY: not source verified, not independently
                    audited, and Phase 0 source reconciliation is pending. No production security,
                    token or wallet claim is made. Start with a guided scenario directly below,
                    then verify its evidence in Assurance, Proof.
                  </p>
                  <p className="text-sm sm:text-base leading-snug sm:leading-relaxed mt-1.5 sm:mt-2" style={{ color: "var(--dim)" }}>
                    Publish readiness: the final check is recorded in Tests, Round 200, the Tests load fix in Round 201, and
                    the GitHub public release package in Round 202. The remaining publish steps are the
                    repository push with Pages enabled and the owner Share tap in the space menu, then a live
                    visitor retest of both links. Live visitor access stays NOT VERIFIED until that retest.
                  </p>
                </div>

                <div className="mt-3 sm:mt-6 grid grid-cols-2 gap-2.5 sm:gap-3 [&_button]:px-3 sm:[&_button]:px-5 [&_button]:py-3 sm:[&_button]:py-3.5 [&_button]:text-sm sm:[&_button]:text-base [&_button]:leading-snug">
                  <Btn primary full label={t("startAction")} onClick={() => scrollToId("scenarios")}>
                    {t("startAction")}
                  </Btn>
                  <Btn full label={t("viewProof")} onClick={() => { setAssuranceSub("proof"); goTab("assurance"); }}>
                    {t("viewProof")}
                  </Btn>
                </div>

                {/* Living authority gate: three planes as one visual system */}
                <div className="mt-5 sm:mt-7">
                  <AuthorityGate operational={sys.operationalState} chainOk={s.chain.ok}
                    evidenceCount={s.counts.evidence} pending={pendingApprovals.length}
                    onPlane={(plane) => plane === "A" ? goTab("control") : plane === "C" ? (setAssuranceSub("proof"), goTab("assurance")) : scrollToId("scenarios")} />
                </div>
                <button type="button" onClick={() => goTab("tests")} aria-label={t("acceptance")}
                  className="cg-inset w-full mt-3 px-4 py-3.5 flex items-center gap-3 text-left">
                  <span className="mono text-[11px] font-extrabold tracking-widest flex-none" style={{ color: "var(--accent)" }}>SECTION 17</span>
                  <span className="text-sm font-bold flex-none" style={{ color: "var(--dim)" }}>{t("acceptance")}</span>
                  <span className="mono text-[13px] sm:text-sm font-extrabold ml-auto text-right leading-snug">
                    {s.latestRun
                      ? <span><span style={{ color: "var(--green)" }}>{s.latestRun.passed} PASS</span>{" "}<span style={{ color: "var(--red)" }}>{s.latestRun.failed} FAIL</span> · <span style={{ color: "var(--amber)" }}>{s.latestRun.notVerified} NOT VERIFIED</span></span>
                      : t("notRunYet")}
                  </span>
                </button>

                <details className="mt-3 sm:mt-5">
                  <summary className="inline-flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--amber)", minHeight: "2.75rem" }}>
                    {t("honestyTitle")} <Icon d={ICONS.chevron} size={16} />
                  </summary>
                  <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--dim)" }}>{t("honesty")}</p>
                  <p className="mono text-xs mt-2" style={{ color: "var(--faint)" }}>{s.buildVersion}</p>
                </details>
              </div>
            </section>

            <ScenarioRunner refresh={() => qc.invalidateQueries()} />
            <ExpiryExercise refresh={() => qc.invalidateQueries()} />
            <ArchivePanel counts={s.counts} refresh={() => qc.invalidateQueries()} notify={showNotice} />

            {/* Decision model (06) and protected execution lifecycle (07), in blueprint order */}
            <Card>
              <SectionHead refCode="SECTION 06 · AUTHORIZATION PROTOCOL" title="Decision model"
                lead="Every authorization is action-bound. INDETERMINATE never becomes ALLOW." />
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)", background: "rgba(14,23,37,0.55)" }}>
                {DECISIONS.map(([decision, meaning, behavior], i) => (
                  <div key={decision} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3"
                    style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)" }}>
                    <Badge value={decision} big />
                    <span className="text-base flex-1 min-w-40">{meaning}</span>
                    <span className="text-sm font-bold" style={{ color: "var(--dim)" }}>{behavior}</span>
                  </div>
                ))}
              </div>
              <h3 className="mono text-xs font-bold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
                SECTION 07 · PROTECTED EXECUTION LIFECYCLE
              </h3>
              <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
                {LIFECYCLE.map((state, i) => (
                  <li key={state} className="flex items-center gap-1.5">
                    <span className="mono text-xs font-bold px-2.5 py-1.5 rounded-lg" style={{ border: "1px solid var(--border)", background: "var(--surface2)" }}>
                      {i + 1}. {state}
                    </span>
                    {i < LIFECYCLE.length - 1 && <span aria-hidden="true" style={{ color: "var(--accent)" }}>→</span>}
                  </li>
                ))}
              </ol>
              <p className="text-sm mt-3" style={{ color: "var(--dim)" }}>
                Terminal states:{" "}
                <span className="mono font-bold">{TERMINAL_STATES.join(" · ")}</span>
              </p>
              <p className="text-sm mt-1" style={{ color: "var(--dim)" }}>
                Authorization lifecycle: <span className="mono font-bold">CREATED → ACTIVE → CONSUMED / EXPIRED / REVOKED</span>
              </p>
            </Card>

            <Card id="request-form">
              <SectionHead refCode="PLANE B · EXECUTION PLANE · SECTIONS 05-08" title={`${t("execTitle")} · C03 C05 C07`} lead={t("execLead")} />
              <SearchableSelector kind="agent" label={t("agent")} value={req.agentId}
                initialLabel="Internal Test Child Agent · tenant-alpha · active"
                onChange={(id) => setReq({ ...req, agentId: id })} />
              <SearchableSelector kind="delegation" label={t("delegation")} value={req.delegationId}
                initialLabel="agent-parent → agent-child · read_record,update_record · active"
                allowEmpty emptyLabel={t("noDelegation")}
                onChange={(id) => setReq({ ...req, delegationId: id })} />
              <div className="mb-4">
                <span className="block text-sm font-bold mb-2" style={{ color: "var(--dim)" }}>{t("action")}</span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="group" aria-label={t("action")}>
                  {Object.keys(ACTION_META).map((a) => {
                    const meta = ACTION_META[a]!;
                    const selected = req.actionType === a;
                    return (
                      <button key={a} type="button" aria-label={`${a} ${meta.label}`} aria-pressed={selected}
                        onClick={() => setReq({ ...req, actionType: a as typeof req.actionType })}
                        className="rounded-xl px-3 py-3 text-left"
                        style={selected
                          ? { background: "rgba(34,211,238,0.12)", border: "1.5px solid var(--accent)", color: "var(--text)", boxShadow: "0 0 20px rgba(34,211,238,0.16)" }
                          : { background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--dim)" }}>
                        <span className="block font-bold text-sm leading-snug">{meta.label}</span>
                        <span className="mono block text-xs mt-1" style={{ color: meta.risk === "high" ? "var(--amber)" : "var(--faint)" }}>{a} · {meta.risk}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <SearchableSelector kind="resource" label={t("resource")} value={req.resourceId}
                initialLabel="Internal Test Ledger Account · tenant-alpha"
                onChange={(id) => setReq({ ...req, resourceId: id })} />
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("amount")}>
                  <div className="flex items-stretch gap-2">
                    <button type="button" aria-label="Amount minus 100" className="rounded-xl px-3 font-extrabold text-lg flex-none"
                      style={{ background: "var(--surface3)", border: "1px solid var(--border)" }}
                      onClick={() => setReq({ ...req, amount: Math.max(0, req.amount - 100) })}>−</button>
                    <input {...FIELDS.requestAuthorization.amount} aria-label={t("amount")} value={req.amount}
                      onChange={(e) => setReq({ ...req, amount: Number(e.target.value) })} className="text-center" />
                    <button type="button" aria-label="Amount plus 100" className="rounded-xl px-3 font-extrabold text-lg flex-none"
                      style={{ background: "var(--surface3)", border: "1px solid var(--border)" }}
                      onClick={() => setReq({ ...req, amount: req.amount + 100 })}>+</button>
                  </div>
                </Field>
                <Field label={t("audience")}>
                  <input {...FIELDS.requestAuthorization.audience} aria-label={t("audience")} value={req.audience}
                    onChange={(e) => { setReq({ ...req, audience: e.target.value }); setAudienceError(""); }} />
                  {audienceError && <span className="block text-sm font-bold mt-1.5" style={{ color: "var(--red)" }}>{audienceError}</span>}
                </Field>
              </div>
              <button type="button" role="switch" aria-checked={req.contextVerified} aria-label={t("contextVerified")}
                onClick={() => setReq({ ...req, contextVerified: !req.contextVerified })}
                className="w-full flex items-center gap-3 rounded-2xl px-4 py-3.5 text-left mb-4"
                style={{ background: "var(--surface2)", border: `1px solid ${req.contextVerified ? "var(--green)" : "var(--amber)"}` }}>
                <span className="relative flex-none rounded-full" style={{ width: 52, height: 30, background: req.contextVerified ? "var(--green)" : "var(--surface3)", border: "1px solid var(--border)" }}>
                  <span className="absolute rounded-full" style={{ width: 24, height: 24, top: 2, left: req.contextVerified ? 24 : 2, background: "#fff", transition: "left 0.15s ease" }} />
                </span>
                <span>
                  <span className="block font-bold">{t("contextVerified")}: {req.contextVerified ? "ON" : "OFF"}</span>
                  <span className="block text-sm" style={{ color: "var(--dim)" }}>{t("contextNote")}</span>
                </span>
              </button>
              <Btn primary full busy={requestM.isPending} label={t("requestAuth")}
                onClick={() => {
                  if (!req.audience) { setAudienceError("Audience is required. Enter an exact audience such as internal-api, 1 to 60 characters with no whitespace."); return; }
                  if (/\s/.test(req.audience)) { setAudienceError("Audience must be exact: no whitespace anywhere, 1 to 60 characters, such as internal-api. Nothing was sent."); return; }
                  if (!Number.isFinite(req.amount) || req.amount < 0) { showNotice("Amount must be a number of 0 or more.", false); return; }
                  requestM.mutate({ ...req, audience: req.audience, idempotencyKey: "", authExpirySeconds: 300, approvalExpirySeconds: 180 });
                }}>
                {requestM.isPending ? t("requesting") : t("requestAuth")}
              </Btn>
              <div className="cg-inset p-4 mt-4">
                <p className="font-bold text-sm" style={{ color: "var(--accent)" }}>{t("tryTitle")}</p>
                <ul className="text-sm leading-relaxed mt-2 space-y-1.5" style={{ color: "var(--dim)" }}>
                  <li>· {t("try1")}</li>
                  <li>· {t("try2")}</li>
                  <li>· {t("try3")}</li>
                  <li>· {t("try4")}</li>
                </ul>
              </div>
              <div className="mt-4">
                <Btn danger full busy={bypassM.isPending} label={t("bypass")}
                  onClick={() => bypassM.mutate({ agentId: req.agentId, actionType: req.actionType, resourceId: req.resourceId, amount: req.amount })}>
                  {t("bypass")}
                </Btn>
                <p className="text-sm mt-2 text-center" style={{ color: "var(--faint)" }}>{t("bypassNote")}</p>
              </div>
            </Card>

            <Card id="approvals">
              <SectionHead refCode="C06 · SECTION 08 · HUMAN APPROVAL" title={t("approvals")} lead={t("approvalsLead")}
                badge={pendingApprovals.length > 0 ? <Badge value="REQUIRE_APPROVAL" big /> : undefined} />
              {pendingApprovals.length === 0 && <EmptyState text={t("noPendingApproval")} />}
              {pendingApprovals.map((a) => (
                <div key={a.id} className="rounded-2xl p-5 mb-3" style={{ background: "rgba(251,191,36,0.06)", border: "1.5px solid rgba(251,191,36,0.6)", boxShadow: "0 0 28px rgba(251,191,36,0.10)" }}>
                  <div className="flex flex-wrap gap-2 items-center">
                    <Badge value="REQUIRE_APPROVAL" big />
                    <span className="font-extrabold">{ACTION_META[a.actionType]?.label ?? a.actionType} → {a.resourceId}</span>
                  </div>
                  <p className="text-lg font-bold leading-relaxed mt-3">{a.sideEffect}</p>
                  <p className="text-sm mt-2" style={{ color: "var(--dim)" }}>
                    Agent {a.agentId} · policy v{a.policyVersion} · {"expires"} {fmtTime(a.expiresAt)}
                  </p>
                  <TechDetails>approval {a.id} · principal {a.principalId} · action digest {a.actionDigest}</TechDetails>
                  <Field label={`Decision note for ${a.id} (optional, exact text)`}>
                    <input {...FIELDS.decideApproval.note} aria-label={`Decision note for ${a.id}`}
                      value={approvalNotes[a.id] ?? ""} placeholder="Exact note, single spaces only, no padding"
                      onChange={(e) => setApprovalNotes({ ...approvalNotes, [a.id]: e.target.value })} />
                  </Field>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                    <Btn primary full busy={approveM.isPending} label={`${t("approve")} ${a.id}`}
                      onClick={() => approveM.mutate({ approvalId: a.id, approve: true, note: approvalNotes[a.id] ?? "" })}>{t("approve")}</Btn>
                    <Btn danger full busy={approveM.isPending} label={`${t("reject")} ${a.id}`}
                      onClick={() => approveM.mutate({ approvalId: a.id, approve: false, note: approvalNotes[a.id] ?? "" })}>{t("reject")}</Btn>
                  </div>
                </div>
              ))}
              {s.approvals.filter((a) => a.status !== "pending").slice(0, 4).map((a) => (
                <p key={a.id} className="flex flex-wrap items-center gap-2 py-2.5 text-base" style={{ borderBottom: "1px solid var(--border)" }}>
                  <Badge value={a.status} /> <span className="font-semibold">{a.actionType} → {a.resourceId}</span>
                  <span className="text-sm" style={{ color: "var(--faint)" }}>{a.decidedBy || "—"}</span>
                </p>
              ))}
            </Card>

            <Card id="authorizations">
              <SectionHead refCode="SECTION 06 · ACTION-BOUND AUTHORIZATION" title={t("authorizations")} lead={t("authLead")} />
              <div className="mb-4">
                <span className="block text-sm font-bold mb-2" style={{ color: "var(--dim)" }}>
                  History filter: archived scenario records ({s.counts.archivedScenarioResources} archived resources)
                </span>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Archived history filter">
                  {([["all", "All history"], ["hideArchived", "Hide archived"], ["onlyArchived", "Only archived"]] as Array<[typeof historyFilter, string]>).map(([id, label]) => (
                    <button key={id} type="button" aria-label={`History filter ${label}`} aria-pressed={historyFilter === id}
                      onClick={() => setHistoryFilter(id)}
                      className="rounded-xl px-1 py-2.5 font-bold text-xs sm:text-sm"
                      style={historyFilter === id
                        ? { background: "linear-gradient(180deg, #4be3fa 0%, #17bcd9 100%)", color: "var(--on-accent)" }
                        : { background: "var(--surface2)", color: "var(--dim)", border: "1px solid var(--border)" }}>
                      {label}
                    </button>
                  ))}
                </div>
                <p className="text-sm mt-2" style={{ color: "var(--faint)" }}>
                  Applies to authorizations and executions below. Filtering never deletes history.
                </p>
              </div>
              <Field label={t("outcome")}>
                <select aria-label={t("outcome")} value={outcome} onChange={(e) => setOutcome(e.target.value as "normal" | "partial" | "unknown")}>
                  <option value="normal">{t("outcomeNormal")}</option>
                  <option value="partial">{t("outcomePartial")}</option>
                  <option value="unknown">{t("outcomeUnknown")}</option>
                </select>
              </Field>
              {visibleAuthorizations.length === 0 && (
                <EmptyState text={historyFilter === "onlyArchived"
                  ? "No authorizations belong to archived scenario resources. Archive scenario records first, or switch the history filter back to All history."
                  : t("noAuth")} />
              )}
              {visibleAuthorizations.length > 0 && (
                <p className="mono text-xs font-bold mb-3" style={{ color: "var(--faint)" }}>
                  Showing {Math.min(12, visibleAuthorizations.length)} of {visibleAuthorizations.length} authorizations matching the history filter ({s.counts.authorizations} total), newest first
                </p>
              )}
              {visibleAuthorizations.slice(0, 12).map((a) => {
                const c = statusColor(a.decision);
                return (
                  <div key={a.id} className="cg-inset p-5 mb-3" style={{ borderColor: a.status === "active" ? "var(--green)" : "var(--border)" }}>
                    <div className="flex flex-wrap gap-2 items-center">
                      <Badge value={a.decision} big /><Badge value={a.status} />
                      <span className="font-extrabold">{ACTION_META[a.actionType]?.label ?? a.actionType}</span>
                    </div>
                    <p className="text-base leading-relaxed mt-3" style={{ color: c }}>{a.reason}</p>
                    <p className="text-sm mt-2" style={{ color: "var(--dim)" }}>
                      {a.agentId} → {a.resourceId} v{a.resourceVersion} · amount {a.amount} · policy v{a.policyVersion} · expire {fmtTime(a.expiresAt)}
                    </p>
                    <TechDetails>
                      {a.id} · audience {a.audience} · nonce {a.nonce} · idempotency {a.idempotencyKey} · digest {a.actionDigest}
                    </TechDetails>
                    {a.status === "active" && (
                      <>
                        <Field label={`Revocation reason for ${a.id} (optional, exact text)`}>
                          <input {...FIELDS.revokeAuthorization.reason} aria-label={`Revocation reason for ${a.id}`}
                            value={revocationReasons[a.id] ?? ""} placeholder="Exact reason, single spaces only, no padding"
                            onChange={(e) => setRevocationReasons({ ...revocationReasons, [a.id]: e.target.value })} />
                        </Field>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                          <Btn primary full busy={executeM.isPending} label={`${t("execute")} ${a.id}`}
                            onClick={() => executeM.mutate({ authorizationId: a.id, outcomeMode: outcome })}>
                            {executeM.isPending ? t("executing") : t("execute")}
                          </Btn>
                          <Btn danger full busy={revokeAuthM.isPending} label={`${t("revokeAuth")} ${a.id}`}
                            onClick={() => revokeAuthM.mutate({ authorizationId: a.id, reason: revocationReasons[a.id] ?? "" })}>{t("revokeAuth")}</Btn>
                        </div>
                      </>
                    )}
                    {a.status === "consumed" && (
                      <div className="mt-4">
                        <Btn full busy={executeM.isPending} label={`${t("replayTest")} ${a.id}`}
                          onClick={() => executeM.mutate({ authorizationId: a.id, outcomeMode: "normal" })}>{t("replayTest")}</Btn>
                      </div>
                    )}
                    {a.status === "approval_pending" && (
                      <p className="text-base font-semibold mt-3" style={{ color: "var(--amber)" }}>
                        {"Approve it above to unlock execution."}
                      </p>
                    )}
                  </div>
                );
              })}
            </Card>

            <Card id="resources">
              <SectionHead icon={ICONS.layers} title={t("resources")} lead={t("resourcesLead")} />
              <p className="mono text-xs font-bold mb-3" style={{ color: "var(--faint)" }}>
                Showing {s.resources.filter((r) => r.status !== "archived").length} of {s.counts.resources} resources.
                Search and page every resource in Control, Resource; selectors above search the server with no cap.
              </p>
              {s.counts.archivedScenarioResources > 0 && (
                <p className="mono text-xs font-bold mb-3" style={{ color: "var(--faint)" }}>
                  {s.counts.archivedScenarioResources} archived scenario resources hidden here; restore them in the archive panel above. Evidence history is unchanged.
                </p>
              )}
              {s.resources.filter((r) => r.status !== "archived").map((r) => (
                <div key={r.id} className="cg-inset p-4 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-extrabold flex-1">{r.name}</p><Badge value={r.status} />
                  </div>
                  <p className="text-sm mt-1.5" style={{ color: "var(--dim)" }}>
                    {r.tenantId} · {r.kind} · value <b style={{ color: "var(--text)" }}>{r.value}</b> · version <b style={{ color: "var(--text)" }}>{r.version}</b> · exports {r.exports}
                  </p>
                  <div className="mt-3">
                    <Btn full busy={externalM.isPending} label={`${t("externalChange")} ${r.id}`}
                      onClick={() => externalM.mutate({ resourceId: r.id })}>{t("externalChange")}</Btn>
                  </div>
                </div>
              ))}
            </Card>

            <Card id="executions">
              <SectionHead refCode="C03 C05 C07 · SECTION 07" title={t("executions")} />
              {visibleExecutions.length === 0 && (
                <EmptyState text={historyFilter === "onlyArchived"
                  ? "No executions belong to archived scenario resources. Archive scenario records first, or switch the history filter back to All history."
                  : t("noExec")} />
              )}
              {visibleExecutions.length > 0 && (
                <p className="mono text-xs font-bold mb-2" style={{ color: "var(--faint)" }}>
                  Showing {Math.min(12, visibleExecutions.length)} of {visibleExecutions.length} executions matching the history filter ({s.counts.executions} total), newest first
                </p>
              )}
              {visibleExecutions.slice(0, 12).map((e) => (
                <div key={e.id} className="py-4" style={{ borderBottom: "1px solid var(--border)" }}>
                  <div className="flex flex-wrap gap-2 items-center">
                    <Badge value={e.status} big />
                    <span className="font-extrabold">{ACTION_META[e.actionType]?.label ?? e.actionType} → {e.resourceId}</span>
                  </div>
                  <p className="text-base leading-relaxed mt-2.5">{e.detail}</p>
                  <p className="text-sm mt-1.5" style={{ color: "var(--faint)" }}>{fmtTime(e.createdAt)}</p>
                  <TechDetails>{e.id} · auth {e.authorizationId || "none (bypass attempt)"} · idempotency {e.idempotencyKey}</TechDetails>
                  {(e.status === "PARTIALLY_COMMITTED" || e.status === "RECONCILIATION_PENDING") && (
                    <div className="mt-3">
                      <Btn primary full busy={reconcileM.isPending} label={`${t("reconcile")} ${e.id}`}
                        onClick={() => reconcileM.mutate({ executionId: e.id })}>{t("reconcile")}</Btn>
                    </div>
                  )}
                </div>
              ))}
            </Card>
          </div>
        )}

        {tab === "control" && (
          <div key="control" className="cg-view-enter">
            <PlaneHead code="A" title={t("controlTitle")}
              components="C01 Policy Compiler · C02 Circuit Identity · C04 Stateful Policy · C06 Human Approval · C10 Policy Lifecycle"
              lead={t("controlLead")} />
            <PagingProofPanel counts={s.counts} notify={showNotice} />
            <div className="grid grid-cols-4 gap-2 mb-5" role="group" aria-label={t("controlTitle")}>
              {([
                ["identity", t("subIdentity")], ["delegation", t("subDelegation")],
                ["policy", t("subPolicy")], ["resource", t("subResource")],
              ] as Array<[typeof controlSub, string]>).map(([id, label]) => (
                <button key={id} type="button" aria-label={label} aria-pressed={controlSub === id}
                  onClick={() => setControlSub(id)}
                  className="rounded-xl px-1 py-3 font-bold text-xs sm:text-base whitespace-nowrap"
                  style={controlSub === id
                    ? { background: "linear-gradient(180deg, #4be3fa 0%, #17bcd9 100%)", color: "var(--on-accent)", boxShadow: "0 8px 24px rgba(34,211,238,0.28)" }
                    : { background: "var(--surface2)", color: "var(--dim)", border: "1px solid var(--border)" }}>
                  {label}
                </button>
              ))}
            </div>

            {controlError && (
              <div role="alert" id="control-error" className="rounded-2xl p-4 mb-5 scroll-mt-40"
                style={{ background: "rgba(251,113,133,0.07)", border: "1.5px solid rgba(251,113,133,0.65)" }}>
                <p className="mono text-xs font-extrabold tracking-widest" style={{ color: "var(--red)" }}>
                  STRUCTURED VALIDATION ERROR · {controlError.form} · {controlError.code}
                </p>
                <p className="text-base font-semibold leading-relaxed mt-1.5">{controlError.message}</p>
                <p className="text-sm mt-1" style={{ color: "var(--dim)" }}>
                  Nothing was saved. Correct the input and submit again; tenant isolation and attenuation are
                  enforced server-side, so this error is the real boundary speaking.
                </p>
                <div className="mt-3">
                  <Btn label="Dismiss validation error" onClick={() => setControlError(null)}>Dismiss</Btn>
                </div>
              </div>
            )}
            {controlSub === "identity" && (
              <Card>
                <SectionHead icon={ICONS.key} title={t("agents")} lead={t("agentsLead")} />
                <AgentManager authorizations={s.authorizations}
                  busy={agentStatusM.isPending} confirmRevokeId={confirmRevokeId} setConfirmRevokeId={setConfirmRevokeId}
                  onStatus={(agentId, status) => agentStatusM.mutate({ agentId, status })} />
                <h3 className="font-extrabold text-lg mt-6 mb-3">{"Create agent identity"}</h3>
                <Field label={"Agent name (exact label, single spaces, no padding)"}>
                  <input {...FIELDS.createAgent.name} aria-label="Agent name" value={newAgent.name}
                    onChange={(e) => { setNewAgent({ ...newAgent, name: e.target.value }); setAgentNameError(""); }} placeholder="Internal Test Worker Agent" />
                  {agentNameError && <span className="block text-sm font-bold mt-1.5" style={{ color: "var(--red)" }}>{agentNameError}</span>}
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Tenant">
                    <select aria-label="Agent tenant" value={newAgent.tenantId} onChange={(e) => setNewAgent({ ...newAgent, tenantId: e.target.value })}>
                      <option value="tenant-alpha">tenant-alpha</option><option value="tenant-beta">tenant-beta</option>
                    </select>
                  </Field>
                  <Field label={"Agent type (exact: parent, child, worker, internal-test)"}>
                    <select aria-label="Agent type" value={newAgent.agentType} onChange={(e) => setNewAgent({ ...newAgent, agentType: e.target.value as typeof newAgent.agentType })}>
                      <option value="parent">parent</option><option value="child">child</option>
                      <option value="worker">worker</option><option value="internal-test">internal-test</option>
                    </select>
                  </Field>
                  <Field label={"Capabilities (exact, comma separated, no spaces)"}>
                    <input {...FIELDS.createAgent.capabilities} aria-label="Agent capabilities" value={newAgent.capabilities} onChange={(e) => setNewAgent({ ...newAgent, capabilities: e.target.value })} />
                  </Field>
                  <Field label={"Expiry days (whole 1 to 365)"}>
                    <input {...FIELDS.createAgent.expiryDays} aria-label="Agent expiry days" value={newAgent.expiryDays} onChange={(e) => setNewAgent({ ...newAgent, expiryDays: Number(e.target.value) })} />
                  </Field>
                </div>
                <Btn primary full busy={agentM.isPending} label="Create agent identity" onClick={() => {
                  if (!newAgent.name.trim()) { setAgentNameError("Agent name is required."); return; }
                  if (/^\s|\s$|[^\S ]| {2,}/.test(newAgent.name)) { setAgentNameError("Agent name must be an exact label: single spaces between words, no leading, trailing, tab, newline or consecutive whitespace."); return; }
                  if (/\s/.test(newAgent.capabilities) || newAgent.capabilities.split(",").some((c) => c === "")) {
                    setControlError({ form: "Agent identity", code: "INVALID_CAPABILITY", message: "Capabilities must be exact comma-separated names with no spaces and no empty entries, for example read_record,update_record." });
                    return;
                  }
                  const caps = newAgent.capabilities.split(",");
                  const invalid = caps.filter((c) => !Object.keys(ACTION_META).includes(c));
                  if (!caps.length || invalid.length) {
                    setControlError({ form: "Agent identity", code: "INVALID_CAPABILITY", message: `Capabilities must be chosen from: ${Object.keys(ACTION_META).join(", ")}.${invalid.length ? ` Invalid: ${invalid.join(", ")}.` : ""}` });
                    return;
                  }
                  setAgentNameError("");
                  agentM.mutate(newAgent);
                }}>{"Create agent identity"}</Btn>
              </Card>
            )}

            {controlSub === "delegation" && (
              <Card>
                <SectionHead icon={ICONS.layers} title={t("delegations")} lead={t("delegationsLead")} />
                <div className="cg-inset p-4 mb-4 text-center">
                  <p className="font-bold">Human / Organization <span style={{ color: "var(--accent)" }}>→</span> Parent Agent <span style={{ color: "var(--accent)" }}>→</span> Child Agent <span style={{ color: "var(--accent)" }}>→</span> External Service</p>
                  <p className="text-sm mt-1" style={{ color: "var(--dim)" }}>
                    {"Attenuation rule: child authority never exceeds the parent."}
                  </p>
                </div>
                <DelegationManager
                  busy={revokeDelM.isPending}
                  onRevoke={(delegationId) => revokeDelM.mutate({ delegationId })} />
                <h3 className="font-extrabold text-lg mt-6 mb-3">{"Create delegation"}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <SearchableSelector kind="agent" label="Parent agent" value={newDel.parentAgentId}
                    initialLabel="Internal Test Parent Agent · tenant-alpha · active"
                    onChange={(id) => setNewDel({ ...newDel, parentAgentId: id })} />
                  <SearchableSelector kind="agent" label="Child agent" value={newDel.childAgentId}
                    initialLabel="Internal Test Child Agent · tenant-alpha · active"
                    onChange={(id) => setNewDel({ ...newDel, childAgentId: id })} />
                  <Field label="Scopes">
                    <input {...FIELDS.createDelegation.scopes} aria-label="Delegation scopes" placeholder="read_record,update_record (exact, no spaces)" value={newDel.scopes} onChange={(e) => setNewDel({ ...newDel, scopes: e.target.value })} />
                  </Field>
                  <Field label={"Resource restrictions"}>
                    <input {...FIELDS.createDelegation.resourceRestrictions} aria-label="Delegation resource restrictions" placeholder="res-ledger,res-doc or empty (exact, no spaces)" value={newDel.resourceRestrictions} onChange={(e) => setNewDel({ ...newDel, resourceRestrictions: e.target.value })} />
                  </Field>
                  <Field label="Audience">
                    <input {...FIELDS.createDelegation.audience} aria-label="Delegation audience" value={newDel.audience} onChange={(e) => setNewDel({ ...newDel, audience: e.target.value })} />
                  </Field>
                  <Field label={"Parent delegation (chain link, optional)"}>
                    <input {...FIELDS.createDelegation.parentDelegationId} aria-label="Parent delegation id for chain link" placeholder="Empty = root, derived depth 1" value={newDel.parentDelegationId} onChange={(e) => setNewDel({ ...newDel, parentDelegationId: e.target.value })} />
                  </Field>
                  <Field label={"Max depth"}>
                    <input {...FIELDS.createDelegation.maxDepth} aria-label="Delegation max depth" value={newDel.maxDepth} onChange={(e) => setNewDel({ ...newDel, maxDepth: Number(e.target.value) })} />
                  </Field>
                </div>
                <Btn primary full busy={delM.isPending} label="Create delegation" onClick={() => {
                  if (newDel.parentAgentId === newDel.childAgentId) {
                    setControlError({ form: "Delegation", code: "SELF_DELEGATION", message: "An agent cannot delegate to itself. Choose a different child agent." });
                    return;
                  }
                  const scopes = newDel.scopes.split(",").map((c) => c.trim()).filter(Boolean);
                  const invalid = scopes.filter((c) => !Object.keys(ACTION_META).includes(c));
                  if (!scopes.length || invalid.length) {
                    setControlError({ form: "Delegation", code: "INVALID_SCOPE", message: `Scopes must be chosen from: ${Object.keys(ACTION_META).join(", ")}.${invalid.length ? ` Invalid: ${invalid.join(", ")}.` : ""}` });
                    return;
                  }
                  delM.mutate(newDel);
                }}>
                  {"Create delegation"}
                </Btn>
                <p className="text-sm mt-3" style={{ color: "var(--faint)" }}>
                  {"Try delegating delete_record from the child agent who lacks it, or across tenants. Both must be rejected."}
                </p>
              </Card>
            )}

            {controlSub === "policy" && (
              <Card>
                <SectionHead icon={ICONS.control} title={t("policies")} lead={t("policiesLead")} />
                <PolicyManager busy={activatePolicyM.isPending}
                  onActivate={(policyId, governanceApprover, governanceReason) =>
                    activatePolicyM.mutate({ policyId, governanceApprover, governanceReason })} />
                <h3 className="font-extrabold text-lg mt-6 mb-3">{"Compile new policy version"}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Tenant">
                    <select aria-label="Policy tenant" value={newPolicy.tenantId} onChange={(e) => setNewPolicy({ ...newPolicy, tenantId: e.target.value })}>
                      <option value="tenant-alpha">tenant-alpha</option><option value="tenant-beta">tenant-beta</option>
                    </select>
                  </Field>
                  <Field label={"Approval amount threshold (whole 0 to 100000, below maximum)"}>
                    <input {...FIELDS.createPolicyVersion.approvalAmountThreshold} aria-label="Approval amount threshold" value={newPolicy.approvalAmountThreshold} onChange={(e) => setNewPolicy({ ...newPolicy, approvalAmountThreshold: Number(e.target.value) })} />
                  </Field>
                  <Field label={"Maximum amount (whole 1 to 1000000)"}>
                    <input {...FIELDS.createPolicyVersion.maxAmount} aria-label="Policy maximum amount" value={newPolicy.maxAmount} onChange={(e) => setNewPolicy({ ...newPolicy, maxAmount: Number(e.target.value) })} />
                  </Field>
                  <Field label={"Approval actions"}>
                    <input {...FIELDS.createPolicyVersion.approvalActions} aria-label="Policy approval actions" value={newPolicy.approvalActions} onChange={(e) => setNewPolicy({ ...newPolicy, approvalActions: e.target.value })} />
                  </Field>
                </div>
                <Btn primary full busy={policyM.isPending} label="Compile policy version" onClick={() => {
                  if (newPolicy.approvalAmountThreshold >= newPolicy.maxAmount) {
                    setControlError({ form: "Policy version", code: "THRESHOLD_NOT_BELOW_MAX", message: `Approval threshold ${newPolicy.approvalAmountThreshold} is not below the maximum amount ${newPolicy.maxAmount}. Amount approval needs an amount above the threshold, so lower the threshold or raise the maximum.` });
                    return;
                  }
                  if (/\s/.test(newPolicy.approvalActions) || (newPolicy.approvalActions !== "" && newPolicy.approvalActions.split(",").some((c) => c === ""))) {
                    setControlError({ form: "Policy version", code: "INVALID_APPROVAL_ACTION", message: "Approval actions must be exact comma-separated names with no spaces and no empty entries, for example transfer_value,delete_record,export_data. Leave the field exactly empty only for the disclosed no-approval shape." });
                    return;
                  }
                  const acts = newPolicy.approvalActions === "" ? [] : newPolicy.approvalActions.split(",");
                  const invalid = acts.filter((c) => !Object.keys(ACTION_META).includes(c));
                  if (invalid.length) {
                    setControlError({ form: "Policy version", code: "INVALID_APPROVAL_ACTION", message: `Approval actions must be chosen from: ${Object.keys(ACTION_META).join(", ")}. Invalid: ${invalid.join(", ")}.` });
                    return;
                  }
                  policyM.mutate(newPolicy);
                }}>
                  {"Compile policy version"}
                </Btn>
              </Card>
            )}

            {controlSub === "resource" && (
              <Card>
                <SectionHead icon={ICONS.layers} title={"Create internal test resource"}
                  lead={"A test record for protected actions to act on. Never a real customer asset."} />
                <Field label={"Resource name (exact label, single spaces, no padding)"}>
                  <input {...FIELDS.createResource.name} aria-label="Resource name" value={newResource.name}
                    onChange={(e) => { setNewResource({ ...newResource, name: e.target.value }); setResourceNameError(""); }} placeholder="Internal Test Vault" />
                  {resourceNameError && <span className="block text-sm font-bold mt-1.5" style={{ color: "var(--red)" }}>{resourceNameError}</span>}
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Field label="Tenant">
                    <select aria-label="Resource tenant" value={newResource.tenantId} onChange={(e) => setNewResource({ ...newResource, tenantId: e.target.value })}>
                      <option value="tenant-alpha">tenant-alpha</option><option value="tenant-beta">tenant-beta</option>
                    </select>
                  </Field>
                  <Field label={"Kind (exact: ledger or document)"}>
                    <select aria-label="Resource kind" value={newResource.kind} onChange={(e) => setNewResource({ ...newResource, kind: e.target.value as typeof newResource.kind })}>
                      <option value="ledger">ledger</option><option value="document">document</option>
                    </select>
                  </Field>
                  <Field label="Value">
                    <input {...FIELDS.createResource.value} aria-label="Resource value" value={newResource.value} onChange={(e) => setNewResource({ ...newResource, value: Number(e.target.value) })} />
                  </Field>
                </div>
                <Btn primary full busy={resourceM.isPending} label="Create internal test resource" onClick={() => {
                  if (!newResource.name.trim()) { setResourceNameError("Resource name is required."); return; }
                  if (/^\s|\s$|[^\S ]| {2,}/.test(newResource.name)) { setResourceNameError("Resource name must be an exact label: single spaces between words, no leading, trailing, tab, newline or consecutive whitespace."); return; }
                  if (!Number.isFinite(newResource.value) || newResource.value < 0) {
                    setControlError({ form: "Resource", code: "INVALID_VALUE", message: "Resource value must be a number of 0 or more." });
                    return;
                  }
                  setResourceNameError("");
                  resourceM.mutate(newResource);
                }}>{"Create internal test resource"}</Btn>
                <div className="mt-6">
                  <h3 className="font-extrabold text-lg mb-3">Resource management</h3>
                  <ResourceManager notify={showNotice}
                    busy={externalM.isPending}
                    onExternal={(resourceId) => externalM.mutate({ resourceId })} />
                </div>
              </Card>
            )}
          </div>
        )}

        {tab === "assurance" && (
          <div key="assurance" className="cg-view-enter">
            <PlaneHead code="C" title={t("assuranceTitle")}
              components="C08 Evidence / Receipt · C09 Replay / Verification · CIRCUITGUARD Proof"
              lead={t("assuranceLead")} />
            <Card>
              <SectionHead refCode="SECTION 10 · CIRCUITGUARD PROOF" title="Verification results"
                lead="Incomplete evidence never shows VERIFIED. The verifier is separate from execution and can never authorize." />
              <div className="flex flex-wrap gap-2">
                {PROOF_RESULTS.map((r) => <Badge key={r} value={r} big />)}
              </div>
              <h3 className="mono text-xs font-bold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
                SECTION 15 · OPERATIONAL STATES
              </h3>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                {OPERATIONAL_STATES.map(([state, meaning], i) => (
                  <div key={state} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5"
                    style={{
                      borderTop: i === 0 ? "none" : "1px solid var(--border)",
                      background: sys.operationalState === state ? "var(--surface2)" : "var(--surface)",
                    }}>
                    <span className="mono text-sm font-extrabold" style={{ color: statusColor(state) }}>{state}</span>
                    <span className="text-sm flex-1" style={{ color: "var(--dim)" }}>{meaning}</span>
                    {sys.operationalState === state && <span className="text-sm font-bold" style={{ color: "var(--amber)" }}>current</span>}
                  </div>
                ))}
              </div>
            </Card>
            <div className="grid grid-cols-3 gap-2 mb-5" role="group" aria-label={t("assuranceTitle")}>
              {([
                ["proof", t("subProof")], ["failure", t("subFailure")], ["audit", t("subAudit")],
              ] as Array<[typeof assuranceSub, string]>).map(([id, label]) => (
                <button key={id} type="button" aria-label={label} aria-pressed={assuranceSub === id}
                  onClick={() => setAssuranceSub(id)}
                  className="rounded-xl px-2 py-3 font-bold text-sm sm:text-base"
                  style={assuranceSub === id
                    ? { background: "linear-gradient(180deg, #4be3fa 0%, #17bcd9 100%)", color: "var(--on-accent)", boxShadow: "0 8px 24px rgba(34,211,238,0.28)" }
                    : { background: "var(--surface2)", color: "var(--dim)", border: "1px solid var(--border)" }}>
                  {label}
                </button>
              ))}
            </div>

            {assuranceSub === "proof" && (
              <>
              <Card>
                <SectionHead icon={ICONS.proof} title={t("evidence")}
                  lead={"Every decision and execution writes a hash-chained receipt. This is prototype signing only, not production cryptography, KMS or HSM; the crypto profile is a Phase 0 pending item. Incomplete evidence never shows VERIFIED."}
                  badge={<Badge value={s.chain.ok ? "VERIFIED" : "INVALID"} big />} />
                <div className="cg-inset p-4 mb-4">
                  <p className="text-base font-bold" style={{ color: s.chain.ok ? "var(--green)" : "var(--red)" }}>{s.chain.reason}</p>
                  <p className="text-sm mt-1" style={{ color: "var(--dim)" }}>
                    {s.counts.evidence} evidence records · {s.checkpoints.length} checkpoints shown
                  </p>
                </div>
                <Btn primary full busy={checkpointM.isPending} label="Create integrity checkpoint" onClick={() => checkpointM.mutate()}>
                  {"Create integrity checkpoint"}
                </Btn>
                {s.checkpoints.map((c) => (
                  <p key={c.id} className="mono text-xs py-2 break-all" style={{ color: "var(--faint)" }}>
                    checkpoint {c.id} · seq {c.evidenceSeq} · root {short(c.rootHash, 24)} · {fmtTime(c.createdAt)}
                  </p>
                ))}

                {verifyResult && (
                  <div id="proof-result" className="rounded-2xl p-5 my-4 scroll-mt-28"
                    style={{ background: "var(--surface2)", border: `1.5px solid ${statusColor(verifyResult.result)}`, boxShadow: `0 0 28px color-mix(in srgb, ${statusColor(verifyResult.result)} 16%, transparent)` }}>
                    <div className="flex flex-wrap gap-2 items-center">
                      <span className="font-extrabold text-lg">CIRCUITGUARD Proof</span>
                      <Badge value={verifyResult.result} big />
                    </div>
                    <p className="text-base leading-relaxed mt-3">{verifyResult.message}</p>
                    <ul className="mt-3 space-y-2">
                      {verifyResult.checks.map((c: string) => (
                        <li key={c} className="flex gap-2 text-sm leading-relaxed">
                          <span style={{ color: "var(--accent)" }} className="flex-none mt-0.5"><Icon d={ICONS.tests} size={16} /></span>
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <EvidenceExplorer busy={verifyM.isPending || tamperM.isPending}
                  onVerify={(id) => verifyM.mutate({ evidenceId: id })}
                  onTamper={(id) => tamperM.mutate({ evidenceId: id })} />
                <p className="text-sm leading-relaxed" style={{ color: "var(--faint)" }}>
                  {"Simulate tamper, then verify: Proof must return INVALID and quarantine the system. Reset restores clean test data."}
                </p>
                <ExportVerifierPanel notify={showNotice} />
              </Card>
              <KeyLifecyclePanel notify={showNotice} />
              <BackupRestorePanel notify={showNotice} />
              </>
            )}

            {assuranceSub === "failure" && (
              <>
              <IncidentPanel notify={showNotice} />
              <FailureScenarioRunner refresh={() => qc.invalidateQueries()} />
              <Card>
                <SectionHead icon={ICONS.alert} title={t("failure")}
                  lead={"Blueprint failure policy: identity, policy or enforcement unavailable blocks. Approval unavailable blocks approval-required actions. Evidence mismatch quarantines. Revocation uncertainty forces revalidation. Resource change forces reauthorization. External timeout goes to reconciliation. Verifier unavailable leaves verification pending."} />
                <div className="cg-inset p-4 mb-4 flex flex-wrap items-center gap-3">
                  <span className="font-extrabold flex-1">{"Current operational state"}</span>
                  <Badge value={sys.operationalState} big />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-5">
                  {["NORMAL", "DEGRADED", "RESTRICTED", "QUARANTINED", "RECOVERY"].map((st) => (
                    <button key={st} type="button" aria-label={`Set operational state ${st}`} aria-pressed={sys.operationalState === st}
                      onClick={() => opStateM.mutate({ state: st as "NORMAL" | "DEGRADED" | "RESTRICTED" | "QUARANTINED" | "RECOVERY" })}
                      className="mono rounded-xl px-2 py-3 font-bold text-xs sm:text-sm"
                      style={sys.operationalState === st
                        ? { background: "linear-gradient(180deg, #4be3fa 0%, #17bcd9 100%)", color: "var(--on-accent)", boxShadow: "0 8px 24px rgba(34,211,238,0.28)" }
                        : { background: "var(--surface2)", color: "var(--dim)", border: "1px solid var(--border)" }}>
                      {st}
                    </button>
                  ))}
                </div>
                {([
                  ["identity", "Identity service", sys.identityAvailable === 1, "unavailable blocks new protected actions"],
                  ["policy", "Policy service", sys.policyAvailable === 1, "unavailable blocks (INDETERMINATE)"],
                  ["enforcement", "Enforcement", sys.enforcementAvailable === 1, "unavailable blocks execution"],
                  ["approval", "Approval service", sys.approvalAvailable === 1, "unavailable blocks approval-required actions"],
                  ["verifier", "Independent verifier", sys.verifierAvailable === 1, "unavailable leaves verification pending"],
                ] as Array<[string, string, boolean, string]>).map(([control, label, available, note]) => (
                  <div key={control} className="cg-inset p-4 mb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-extrabold flex-1">{label}</p>
                      <Badge value={available ? "active" : "DENY"} big />
                    </div>
                    <p className="text-sm mt-1" style={{ color: "var(--dim)" }}>{note}</p>
                    <div className="mt-3">
                      <Btn full danger={available} busy={failureM.isPending}
                        label={`${available ? "Take down" : "Restore"} ${label}`}
                        onClick={() => failureM.mutate({ control: control as "identity" | "policy" | "enforcement" | "approval" | "verifier", available: !available })}>
                        {available
                          ? (`Take down ${label}`)
                          : (`Restore ${label}`)}
                      </Btn>
                    </div>
                  </div>
                ))}
                <div className="cg-inset p-4 mb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-extrabold flex-1">Revocation uncertainty</p>
                    <Badge value={sys.revocationUncertain === 1 ? "UNCERTAIN" : "CERTAIN"} big />
                  </div>
                  <p className="text-sm mt-1" style={{ color: "var(--dim)" }}>
                    {"Uncertainty forces pre-execution revalidation."}
                  </p>
                  <div className="mt-3">
                    <Btn full busy={failureM.isPending} label="Toggle revocation uncertainty"
                      onClick={() => failureM.mutate({ control: "revocationUncertainty", available: sys.revocationUncertain === 1 })}>
                      {sys.revocationUncertain === 1
                        ? ("Clear revocation uncertainty")
                        : ("Simulate revocation uncertainty")}
                    </Btn>
                  </div>
                </div>
                <Btn primary full busy={recoveryM.isPending} label="Run recovery assurance" onClick={() => recoveryM.mutate()}>
                  {recoveryM.isPending ? t("working") : ("Run recovery assurance")}
                </Btn>
                {recoveryChecks.length > 0 && (
                  <ul className="cg-inset p-4 mt-4 space-y-2">
                    {recoveryChecks.map((c) => (
                      <li key={c} className="flex gap-2 text-sm leading-relaxed">
                        <span style={{ color: "var(--accent)" }} className="flex-none mt-0.5"><Icon d={ICONS.tests} size={16} /></span>
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="text-sm mt-3" style={{ color: "var(--faint)" }}>
                  {"Returning to NORMAL requires passing recovery assurance checks. Recovery failure escalates to QUARANTINED."}
                </p>
              </Card>
              </>
            )}
            {assuranceSub === "audit" && (
              <Card>
                <SectionHead icon={ICONS.registry} title={"Audit events"}
                  lead={"Every consequential change is audited and revocation history is never deleted. Policy administrator, identity administrator, security operator, execution operator, evidence custodian, independent verifier and auditor are distinct roles, so one administrator cannot change policy, alter evidence and declare it valid."} />
                <AuditExplorer />
              </Card>
            )}
          </div>
        )}

        {tab === "tests" && (
          <div key="tests" className="cg-view-enter">
            <div className="mb-5 cg-card-hero p-6 sm:p-8">
              <HeroTraces />
              <span aria-hidden="true" className="mono pointer-events-none absolute -right-2 -bottom-10 font-extrabold select-none"
                style={{ fontSize: 190, lineHeight: 1, color: "transparent", WebkitTextStroke: "1.5px rgba(103,232,249,0.16)" }}>17</span>
              <div className="relative">
                <p className="mono text-xs font-bold tracking-widest flex items-center gap-2" style={{ color: "var(--accent)" }}>
                  <span className="cg-node-live inline-block h-2 w-2 rounded-full flex-none" style={{ background: "var(--accent)", boxShadow: "0 0 10px var(--accent)" }} />
                  SECTION 17 · SECURITY TESTING AND ACCEPTANCE
                </p>
                <h1 className="text-4xl sm:text-5xl font-extrabold mt-3 leading-[1.05]" style={{ letterSpacing: "-0.03em" }}>{t("testsTitle")}</h1>
                <p className="mono text-sm font-bold mt-2" style={{ color: "var(--accent)" }}>AT-01 – AT-35</p>
                <p className="text-base leading-relaxed mt-3" style={{ color: "var(--dim)" }}>{t("testsLead")}</p>
              </div>
            </div>

            <Card id="test-summary">
              {s.latestRun ? (
                <>
                  <div className="flex items-end gap-3 flex-wrap">
                    <p className="text-5xl font-extrabold leading-none" style={{ color: "var(--green)" }}>{s.latestRun.passed}</p>
                    <p className="text-lg font-bold pb-1" style={{ color: "var(--dim)" }}>/ 35 PASS</p>
                    <span className="flex-1" />
                    <Badge value="NOT_READY" big />
                  </div>
                  <div className="flex h-4 rounded-full overflow-hidden mt-5" role="img"
                    aria-label={`${s.latestRun.passed} pass, ${s.latestRun.failed} fail, ${s.latestRun.notVerified} not verified out of 35`}
                    style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
                    <div style={{ width: `${(s.latestRun.passed / 35) * 100}%`, background: "var(--green)" }} />
                    <div style={{ width: `${(s.latestRun.failed / 35) * 100}%`, background: "var(--red)" }} />
                    <div style={{ width: `${(s.latestRun.notVerified / 35) * 100}%`, background: "var(--amber)" }} />
                  </div>
                  <div className="grid grid-cols-3 gap-3 mt-4 text-center">
                    <div className="cg-inset p-3">
                      <p className="text-2xl font-extrabold" style={{ color: "var(--green)" }}>{s.latestRun.passed}</p>
                      <p className="text-xs font-bold" style={{ color: "var(--dim)" }}>PASS</p>
                    </div>
                    <div className="cg-inset p-3">
                      <p className="text-2xl font-extrabold" style={{ color: "var(--red)" }}>{s.latestRun.failed}</p>
                      <p className="text-xs font-bold" style={{ color: "var(--dim)" }}>FAIL</p>
                    </div>
                    <div className="cg-inset p-3">
                      <p className="text-2xl font-extrabold" style={{ color: "var(--amber)" }}>{s.latestRun.notVerified}</p>
                      <p className="text-xs font-bold" style={{ color: "var(--dim)" }}>NOT VERIFIED</p>
                    </div>
                  </div>
                  <p className="text-sm mt-4" style={{ color: "var(--faint)" }}>
                    {"Latest run"} {fmtTime(s.latestRun.createdAt)} · {s.buildVersion}
                  </p>
                </>
              ) : (
                <EmptyState text={"No acceptance run yet in this prototype state. Run it below."} />
              )}
              <div className="mt-5">
                <Btn primary full busy={testsM.isPending} label={t("runTests")} onClick={() => testsM.mutate()}>
                  {testsM.isPending ? t("runningTests") : t("runTests")}
                </Btn>
              </div>
              <details className="mt-5">
                <summary className="inline-flex items-center gap-1.5 font-bold" style={{ color: "var(--amber)", minHeight: "2.5rem" }}>
                  <Icon d={ICONS.alert} size={18} /> {t("whyNotVerified")} <Icon d={ICONS.chevron} size={16} />
                </summary>
                <div className="text-base leading-relaxed mt-2 space-y-3" style={{ color: "var(--dim)" }}>
                  <p>{"NOT VERIFIED is neither a fail nor a pass. It means this prototype cannot honestly verify it, so no fake PASS is claimed."}</p>
                  <p><b style={{ color: "var(--text)" }}>{"1. Needs exercising in the app first: "}</b>
                    {"reconciling a partial or unknown execution (AT-17, AT-28), a policy rollback (AT-27), and evidence history growth (AT-22, AT-24, AT-33). Run the guided scenarios, rerun, and they can pass."}</p>
                  <p><b style={{ color: "var(--text)" }}>{"2. Needs production infrastructure: "}</b>
                    {"key rotation and compromised key isolation (AT-15, AT-16) now have a measured prototype lifecycle in Assurance, but production still needs the crypto profile with KMS/HSM, and backup restoration (AT-18) now has a measured encrypted backup and restore drill in Assurance, but production backup infrastructure still does not exist. AT-15, AT-16 and AT-18 stay NOT VERIFIED for production."}</p>
                  <p><b style={{ color: "var(--text)" }}>{"3. Needs independent review: "}</b>
                    {"the release regression gate (AT-30) and independent release review (AT-35) can never pass without external assessment. That is why the release state stays NOT READY."}</p>
                </div>
              </details>
            </Card>

            <Card>
              <SectionHead refCode="SECTION 17 · STATE-AWARE ACCEPTANCE" title="What becomes verifiable, and when"
                lead="Acceptance results depend on real persisted state. Measured in the sandbox: fresh reset state 24 PASS, 0 FAIL, 11 NOT VERIFIED. After all ten guided scenarios and a rerun, 30 PASS, 0 FAIL, 5 NOT VERIFIED. The six that move are listed below; nothing is marked PASS without the record existing." />
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                {([
                  ["AT-17", "Partial execution reconciled", "Run the partial commit scenario in Execution"],
                  ["AT-28", "Unknown execution outcome reconciled", "Run the unknown timeout scenario in Execution"],
                  ["AT-22", "Historical evidence remains verifiable", "Any scenarios: evidence history grows past genesis"],
                  ["AT-24", "Checkpoint tampering detected", "Any scenarios: at least 2 evidence records exist"],
                  ["AT-33", "Evidence omission detected", "Any scenarios: at least 3 evidence records exist"],
                  ["AT-27", "Policy rollback audited", "Run the policy rollback scenario in Execution"],
                ] as Array<[string, string, string]>).map(([id, title, how], i) => {
                  const result = s.latestRun?.results?.find((r) => r.id === id);
                  return (
                    <div key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3"
                      style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                      <span className="mono font-extrabold" style={{ color: "var(--accent)" }}>{id}</span>
                      <span className="flex-1 min-w-44">
                        <span className="block font-bold">{title}</span>
                        <span className="block text-sm" style={{ color: "var(--dim)" }}>{how}</span>
                      </span>
                      {result ? <Badge value={result.status} /> : <span className="text-sm font-bold" style={{ color: "var(--faint)" }}>not run yet</span>}
                    </div>
                  );
                })}
              </div>
              <p className="text-base leading-relaxed mt-4" style={{ color: "var(--dim)" }}>
                Still NOT VERIFIED after scenarios, honestly: AT-15 and AT-16 have a measured prototype key
                lifecycle (Assurance) but need the production crypto profile with KMS/HSM, AT-18 has a measured
                encrypted backup and restore drill (Assurance) but no production backup system, and AT-30 and
                AT-35 need release regression and independent review. That is why the
                release state stays NOT READY.
              </p>
              <div className="mt-4">
                <Btn primary full label="Open guided scenarios in Execution"
                  onClick={() => { goTab("pipeline"); window.setTimeout(() => scrollToId("scenarios"), 500); }}>
                  Open guided scenarios in Execution
                </Btn>
              </div>
            </Card>

            <Round202PackPanel notify={showNotice} />
            <Round201PackPanel notify={showNotice} />
            <Round200PackPanel notify={showNotice} />
            <OwnerPhoneCheckPack notify={showNotice} />
            <Card id="tests-panel-index">
              <SectionHead refCode="SECTION 17 · TESTS PANEL INDEX" title="All round panels, collapsed until opened"
                lead="226 round pack, opening and failure ledger panels stay reachable below as collapsed searchable rows. A collapsed panel is not mounted and runs no query until you open it, so opening Tests no longer fires every panel query at once. Acceptance, publish readiness and the owner phone check pack stay open above. Nothing was removed." />
              <label className="block font-bold mb-2" htmlFor="tests-panel-search">Search Tests panels</label>
              <input id="tests-panel-search" aria-label="Search Tests panels" type="search" value={testsQuery}
                onChange={(event) => setTestsQuery(event.target.value)}
                placeholder="Round 100, failure ledger, abuse, Rounds 150-179"
                className="w-full rounded-2xl px-4 py-3 text-base mb-3"
                style={{ minHeight: "3.25rem", background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
              <div className="flex flex-wrap gap-2" role="group" aria-label="Tests panel groups">
                {["", "Rounds 180-199", "Rounds 150-179", "Rounds 120-149", "Rounds 100-119", "Rounds 70-99", "Rounds 40-69", "Rounds 9-39", "failure ledger"].map((group) => (
                  <button key={group || "all"} type="button"
                    aria-label={group ? `Show Tests panels ${group}` : "Show all Tests panels"}
                    aria-pressed={testsQuery === group}
                    onClick={() => setTestsQuery(group)}
                    className="rounded-full px-3.5 py-2 text-sm font-bold"
                    style={testsQuery === group
                      ? { background: "linear-gradient(180deg, #4be3fa 0%, #17bcd9 100%)", color: "var(--on-accent)", minHeight: "2.75rem" }
                      : { background: "var(--surface2)", color: "var(--dim)", border: "1px solid var(--border)", minHeight: "2.75rem" }}>
                    {group || "All panels"}
                  </button>
                ))}
              </div>
              <p className="text-sm font-semibold mt-3" role="status" aria-label="Tests panel search status" style={{ color: "var(--dim)" }}>
                {testsQuery ? `Showing collapsed rows matching "${testsQuery}". Clear the search to show all 226.` : "Showing all 226 collapsed rows. Open one to mount it and run its queries."}
              </p>
            </Card>

            <LazyPanel label="Round 9 abuse pack" group="Rounds 9-39" query={testsQuery}>
            <AbusePackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 10 concurrency pack" group="Rounds 9-39" query={testsQuery}>
            <ConcurrencyPackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 11 load and soak pack" group="Rounds 9-39" query={testsQuery}>
            <LoadSoakPackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 12 growth and retention pack" group="Rounds 9-39" query={testsQuery}>
            <GrowthRetentionPackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 13 export scale pack" group="Rounds 9-39" query={testsQuery}>
            <ExportScalePackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 14 pack" group="Rounds 9-39" query={testsQuery}>
            <Round14PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 15 pack" group="Rounds 9-39" query={testsQuery}>
            <Round15PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 16 transport pack" group="Rounds 9-39" query={testsQuery}>
            <Round16TransportPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 17 pack" group="Rounds 9-39" query={testsQuery}>
            <Round17PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 18 pack" group="Rounds 9-39" query={testsQuery}>
            <Round18PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 19 pack" group="Rounds 9-39" query={testsQuery}>
            <Round19PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 20 pack" group="Rounds 9-39" query={testsQuery}>
            <Round20PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 21 pack" group="Rounds 9-39" query={testsQuery}>
            <Round21PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 22 pack" group="Rounds 9-39" query={testsQuery}>
            <Round22PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 23 pack" group="Rounds 9-39" query={testsQuery}>
            <Round23PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 24 pack" group="Rounds 9-39" query={testsQuery}>
            <Round24PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 25 pack" group="Rounds 9-39" query={testsQuery}>
            <Round25PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 26 opening" group="Rounds 9-39" query={testsQuery}>
            <Round26OpeningPanel />
            </LazyPanel>

            <LazyPanel label="Round 26 pack" group="Rounds 9-39" query={testsQuery}>
            <Round26PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 27 opening" group="Rounds 9-39" query={testsQuery}>
            <Round27OpeningPanel />
            </LazyPanel>

            <LazyPanel label="Round 28 pack" group="Rounds 9-39" query={testsQuery}>
            <Round28PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 29 opening" group="Rounds 9-39" query={testsQuery}>
            <Round29OpeningPanel />
            </LazyPanel>

            <LazyPanel label="Round 29 pack" group="Rounds 9-39" query={testsQuery}>
            <Round29PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 30 opening" group="Rounds 9-39" query={testsQuery}>
            <Round30OpeningPanel />
            </LazyPanel>

            <LazyPanel label="Round 30 pack" group="Rounds 9-39" query={testsQuery}>
            <Round30PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 31 opening" group="Rounds 9-39" query={testsQuery}>
            <Round31OpeningPanel />
            </LazyPanel>

            <LazyPanel label="Round 31 pack" group="Rounds 9-39" query={testsQuery}>
            <Round31PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 32 opening" group="Rounds 9-39" query={testsQuery}>
            <Round32OpeningPanel />
            </LazyPanel>

            <LazyPanel label="Round 32 pack" group="Rounds 9-39" query={testsQuery}>
            <Round32PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 33 pack" group="Rounds 9-39" query={testsQuery}>
            <Round33PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 34 pack" group="Rounds 9-39" query={testsQuery}>
            <Round34PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 35 pack" group="Rounds 9-39" query={testsQuery}>
            <Round35PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 36 pack" group="Rounds 9-39" query={testsQuery}>
            <Round36PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 37 pack" group="Rounds 9-39" query={testsQuery}>
            <Round37PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 38 pack" group="Rounds 9-39" query={testsQuery}>
            <Round38PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 39 pack" group="Rounds 9-39" query={testsQuery}>
            <Round39PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 40 pack" group="Rounds 40-69" query={testsQuery}>
            <Round40PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 41 opening" group="Rounds 40-69" query={testsQuery}>
            <Round41OpeningPanel />
            </LazyPanel>

            <LazyPanel label="Round 41 pack" group="Rounds 40-69" query={testsQuery}>
            <Round41PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 42 pack" group="Rounds 40-69" query={testsQuery}>
            <Round42PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 43 pack" group="Rounds 40-69" query={testsQuery}>
            <Round43PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 44 pack" group="Rounds 40-69" query={testsQuery}>
            <Round44PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 45 opening" group="Rounds 40-69" query={testsQuery}>
            <Round45OpeningPanel />
            </LazyPanel>

            <LazyPanel label="Round 45 pack" group="Rounds 40-69" query={testsQuery}>
            <Round45PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 46 pack" group="Rounds 40-69" query={testsQuery}>
            <Round46PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 47 pack" group="Rounds 40-69" query={testsQuery}>
            <Round47PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 48 pack" group="Rounds 40-69" query={testsQuery}>
            <Round48PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 49 opening" group="Rounds 40-69" query={testsQuery}>
            <Round49OpeningPanel />
            </LazyPanel>

            <LazyPanel label="Round 49 pack" group="Rounds 40-69" query={testsQuery}>
            <Round49PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 50 pack" group="Rounds 40-69" query={testsQuery}>
            <Round50PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 51 pack" group="Rounds 40-69" query={testsQuery}>
            <Round51PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 52 pack" group="Rounds 40-69" query={testsQuery}>
            <Round52PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 53 opening" group="Rounds 40-69" query={testsQuery}>
            <Round53OpeningPanel />
            </LazyPanel>

            <LazyPanel label="Round 53 pack" group="Rounds 40-69" query={testsQuery}>
            <Round53PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 54 pack" group="Rounds 40-69" query={testsQuery}>
            <Round54PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 55 pack" group="Rounds 40-69" query={testsQuery}>
            <Round55PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 56 pack" group="Rounds 40-69" query={testsQuery}>
            <Round56PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 57 pack" group="Rounds 40-69" query={testsQuery}>
            <Round57PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 58 opening" group="Rounds 40-69" query={testsQuery}>
            <Round58OpeningPanel />
            </LazyPanel>

            <LazyPanel label="Round 58 pack" group="Rounds 40-69" query={testsQuery}>
            <Round58PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 59 pack" group="Rounds 40-69" query={testsQuery}>
            <Round59PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 60 pack" group="Rounds 40-69" query={testsQuery}>
            <Round60PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 61 pack" group="Rounds 40-69" query={testsQuery}>
            <Round61PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 62 pack" group="Rounds 40-69" query={testsQuery}>
            <Round62PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 63 pack" group="Rounds 40-69" query={testsQuery}>
            <Round63PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 64 pack" group="Rounds 40-69" query={testsQuery}>
            <Round64PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 65 pack" group="Rounds 40-69" query={testsQuery}>
            <Round65PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 66 pack" group="Rounds 40-69" query={testsQuery}>
            <Round66PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 67 pack" group="Rounds 40-69" query={testsQuery}>
            <Round67PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 68 pack" group="Rounds 40-69" query={testsQuery}>
            <Round68PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 69 pack" group="Rounds 40-69" query={testsQuery}>
            <Round69PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 70 pack" group="Rounds 70-99" query={testsQuery}>
            <Round70PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 71 pack" group="Rounds 70-99" query={testsQuery}>
            <Round71PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 72 pack" group="Rounds 70-99" query={testsQuery}>
            <Round72PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 73 pack" group="Rounds 70-99" query={testsQuery}>
            <Round73PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 74 pack" group="Rounds 70-99" query={testsQuery}>
            <Round74PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 74 failure ledger" group="Rounds 70-99 failure ledgers" query={testsQuery}>
            <Round74FailureLedgerPanel />
            </LazyPanel>

            <LazyPanel label="Round 75 pack" group="Rounds 70-99" query={testsQuery}>
            <Round75PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 75 failure ledger" group="Rounds 70-99 failure ledgers" query={testsQuery}>
            <Round75FailureLedgerPanel />
            </LazyPanel>

            <LazyPanel label="Round 76 pack" group="Rounds 70-99" query={testsQuery}>
            <Round76PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 77 pack" group="Rounds 70-99" query={testsQuery}>
            <Round77PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 78 pack" group="Rounds 70-99" query={testsQuery}>
            <Round78PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 79 pack" group="Rounds 70-99" query={testsQuery}>
            <Round79PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 80 pack" group="Rounds 70-99" query={testsQuery}>
            <Round80PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 81 pack" group="Rounds 70-99" query={testsQuery}>
            <Round81PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 82 pack" group="Rounds 70-99" query={testsQuery}>
            <Round82PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 83 pack" group="Rounds 70-99" query={testsQuery}>
            <Round83PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 84 pack" group="Rounds 70-99" query={testsQuery}>
            <Round84PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 85 pack" group="Rounds 70-99" query={testsQuery}>
            <Round85PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 86 pack" group="Rounds 70-99" query={testsQuery}>
            <Round86PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 87 pack" group="Rounds 70-99" query={testsQuery}>
            <Round87PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 88 pack" group="Rounds 70-99" query={testsQuery}>
            <Round88PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 89 pack" group="Rounds 70-99" query={testsQuery}>
            <Round89PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 90 pack" group="Rounds 70-99" query={testsQuery}>
            <Round90PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 91 pack" group="Rounds 70-99" query={testsQuery}>
            <Round91PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 92 pack" group="Rounds 70-99" query={testsQuery}>
            <Round92PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 93 pack" group="Rounds 70-99" query={testsQuery}>
            <Round93PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 94 pack" group="Rounds 70-99" query={testsQuery}>
            <Round94PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 95 pack" group="Rounds 70-99" query={testsQuery}>
            <Round95PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 95 failure ledger" group="Rounds 70-99 failure ledgers" query={testsQuery}>
            <Round95FailureLedgerPanel />
            </LazyPanel>

            <LazyPanel label="Round 96 pack" group="Rounds 70-99" query={testsQuery}>
            <Round96PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 97 pack" group="Rounds 70-99" query={testsQuery}>
            <Round97PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 97 failure ledger" group="Rounds 70-99 failure ledgers" query={testsQuery}>
            <Round97FailureLedgerPanel />
            </LazyPanel>

            <LazyPanel label="Round 98 pack" group="Rounds 70-99" query={testsQuery}>
            <Round98PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 99 pack" group="Rounds 70-99" query={testsQuery}>
            <Round99PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 108 failure ledger card" group="Rounds 100-119 failure ledgers" query={testsQuery}>
            <Card id="round108-failure-ledger">
              <SectionHead
                refCode="ROUND 108 · FAILURE LEDGER"
                title="Round 108 failure ledger"
                lead="The Round 108 licensing disclosure builder attempt and its retries all ended without an outcome and shipped nothing. These entries record those failures only and claim no fix."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 108 failed attempts">
                ATTEMPT AND RETRIES ENDED WITHOUT OUTCOME · NO FIX CLAIMED · LIVE ROUND 107
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 108 licensing disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial work was removed: the probe108.tmp.ts scratch probe was deleted, and no Round 108 pack panel, server licensing disclosure code, registry entry, App wiring or build version bump from that attempt was present in the source. The live build stays at Round 107 (prototype-1.0.0-round107-blueprint-v1.0). Shortcomings stay at 145 total, 137 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No licensing disclosure hunt result, fix, measurement or owner evidence from that attempt is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
                  <p className="font-bold">Round 108 licensing disclosure retry failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The retry also ended without an outcome, so its unshipped partial work was removed: the round108-panels.tsx pack panel and the probe108.tmp.ts scratch probe were deleted, and no server licensing disclosure code, registry entry, App wiring or build version bump from the retry was present in the source. The live build stays at Round 107 (prototype-1.0.0-round107-blueprint-v1.0). Shortcomings stay at 145 total, 137 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No licensing disclosure hunt result, fix, measurement or owner evidence from the retry is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
                  <p className="font-bold">Round 108 licensing disclosure further retry failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The further retry also ended without an outcome. No unshipped partial work from it was present in the source to remove: no Round 108 pack panel, scratch probe, server licensing disclosure code, registry entry, App wiring or build version bump from the further retry was found. The live build stays at Round 107 (prototype-1.0.0-round107-blueprint-v1.0). Shortcomings stay at 145 total, 137 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No licensing disclosure hunt result, fix, measurement or owner evidence from the further retry is claimed. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>

            <LazyPanel label="Round 111 failure ledger card" group="Rounds 100-119 failure ledgers" query={testsQuery}>
            <Card id="round111-failure-ledger">
              <SectionHead
                refCode="ROUND 111 · FAILURE LEDGER"
                title="Round 111 failure ledger"
                lead="The first Round 111 subscription disclosure builder attempt ended without an outcome and shipped nothing; this retry measured the defect fresh and shipped the exact subscription disclosure boundary as S-149 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 111 failed attempt">
                FIRST ATTEMPT ENDED WITHOUT OUTCOME · THIS RETRY SHIPPED S-149 · LIVE ROUND 111
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 111 first attempt failed; this retry shipped S-149</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The first attempt ended without an outcome, so its unshipped partial work was removed: the Round 111 pack panel, the probe111.tmp.ts scratch probe, the server subscription disclosure code, the registry entry and filter wiring, the App wiring and the build version bump. That attempt shipped nothing; this retry ships the exact subscription disclosure boundary as S-149. The live build is Round 111 (prototype-1.0.0-round111-blueprint-v1.0). Shortcomings are 149 total, 141 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No subscription disclosure hunt result, fix, measurement or owner evidence from that failed attempt is claimed; the S-149 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 113 failure ledger card" group="Rounds 100-119 failure ledgers" query={testsQuery}>
            <Card id="round113-failure-ledger">
              <SectionHead
                refCode="ROUND 113 · FAILURE LEDGER"
                title="Round 113 failure ledger"
                lead="The first Round 113 allowance disclosure builder attempt ended without an outcome and shipped nothing; this retry measured the defect fresh and shipped the exact allowance disclosure boundary as S-151 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 113 failed attempt">
                FIRST ATTEMPT ENDED WITHOUT OUTCOME · THIS RETRY SHIPPED S-151 · LIVE ROUND 113
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 113 first attempt failed; this retry shipped S-151</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The first attempt ended without an outcome, so its unshipped partial work was removed: the Round 113 pack panel, the probe113.tmp.ts scratch probe, the server allowance disclosure code, the S-151 registry entry and filter wiring, the App wiring and the build version bump. That attempt shipped nothing; this retry ships the exact allowance disclosure boundary as S-151. The live build is Round 113 (prototype-1.0.0-round113-blueprint-v1.0). Shortcomings are 151 total, 143 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No allowance disclosure hunt result, fix, measurement or owner evidence from that failed attempt is claimed; the S-151 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 117 failure ledger card" group="Rounds 100-119 failure ledgers" query={testsQuery}>
            <Card id="round117-failure-ledger">
              <SectionHead
                refCode="ROUND 117 · FAILURE LEDGER"
                title="Round 117 failure ledger"
                lead="The Round 117 threshold disclosure builder attempt and its retries all ended without an outcome and shipped nothing; this retry measured the defect fresh and shipped the exact threshold disclosure boundary as S-155 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 117 failed attempts">
                ATTEMPTS ENDED WITHOUT OUTCOME · THIS RETRY SHIPPED S-155 · LIVE ROUND 117
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 117 threshold disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial work was removed: the probe117.tmp.ts scratch probe was deleted, and no Round 117 pack panel, server threshold disclosure code, registry entry, App wiring or build version bump from that attempt was present in the source. The live build stays at Round 116 (prototype-1.0.0-round116-blueprint-v1.0). Shortcomings stay at 154 total, 146 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No threshold disclosure hunt result, fix, measurement or owner evidence from that attempt is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
                  <p className="font-bold">Round 117 threshold disclosure retry failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The retry also ended without an outcome, so its unshipped partial work was removed: the probe117.tmp.ts scratch probe was deleted again, and no Round 117 pack panel, server threshold disclosure code, registry entry, App wiring or build version bump from the retry was present in the source. The live build stays at Round 116 (prototype-1.0.0-round116-blueprint-v1.0). Shortcomings stay at 154 total, 146 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No threshold disclosure hunt result, fix, measurement or owner evidence from the retry is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
                  <p className="font-bold">Round 117 threshold disclosure further retry failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The further retry also ended without an outcome, so its unshipped partial work was removed: the probe117.tmp.ts scratch probe was deleted again, and no Round 117 pack panel, server threshold disclosure code, registry entry, App wiring or build version bump from the further retry was present in the source. The live build stays at Round 116 (prototype-1.0.0-round116-blueprint-v1.0). Shortcomings stay at 154 total, 146 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No threshold disclosure hunt result, fix, measurement or owner evidence from the further retry is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
                  <p className="font-bold">Round 117 threshold disclosure retry shipped S-155</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This retry measured the defect fresh before the fix: root thresholdAvailable, thresholdResult, thresholdVerified, verifiedThreshold and thresholdRecords fields claiming 999 verified threshold records over the 1 carried evidence record, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, and a bundle root threshold object reached VERIFIED, because threshold was read from no field at all. It ships the exact threshold disclosure boundary as S-155 in the pack below. The live build is Round 117 (prototype-1.0.0-round117-blueprint-v1.0). Shortcomings are 155 total, 147 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No threshold disclosure hunt result, fix, measurement or owner evidence from the failed attempts is claimed; the S-155 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 119 failure ledger card" group="Rounds 100-119 failure ledgers" query={testsQuery}>
            <Card id="round119-failure-ledger">
              <SectionHead
                refCode="ROUND 119 · FAILURE LEDGER"
                title="Round 119 failure ledger"
                lead="The Round 119 floor disclosure builder attempt ended without an outcome and shipped nothing. This entry records that failure only and claims no fix."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 119 failed attempt">
                ATTEMPT ENDED WITHOUT OUTCOME · NO FIX CLAIMED · LIVE ROUND 118
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 119 floor disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial work was removed: the round119-panels.tsx pack panel, the probe119.tmp.ts scratch probe, the server floor disclosure code, the S-157 registry entry and filter wiring, the App wiring and the build version bump. The live build stays at Round 118 (prototype-1.0.0-round118-blueprint-v1.0). Shortcomings stay at 156 total, 148 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No floor disclosure hunt result, fix, measurement or owner evidence from that attempt is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
                  <p className="font-bold">Round 119 floor disclosure retry shipped S-157</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This retry measured the defect fresh before the fix: root floorAvailable, floorResult, floorVerified, verifiedFloor and floorRecords fields claiming 999 verified floor records over the 1 carried evidence record, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, and a bundle root floor object reached VERIFIED, because floor was read from no field at all. It ships the exact floor disclosure boundary as S-157 in the pack below. The live build is Round 119 (prototype-1.0.0-round119-blueprint-v1.0). Shortcomings are 157 total, 149 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No floor disclosure hunt result, fix, measurement or owner evidence from the failed attempt is claimed; the S-157 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 121 failure ledger card" group="Rounds 120-149 failure ledgers" query={testsQuery}>
            <Card id="round121-failure-ledger">
              <SectionHead
                refCode="ROUND 121 · FAILURE LEDGER"
                title="Round 121 failure ledger"
                lead="The Round 121 minimum disclosure builder attempt ended without an outcome and shipped nothing; this retry measured the defect fresh and shipped the exact minimum disclosure boundary as S-159 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 121 failed attempt">
                ATTEMPT ENDED WITHOUT OUTCOME · THIS RETRY SHIPPED S-159 · LIVE ROUND 121
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 121 minimum disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial work was removed: the round121-panels.tsx pack panel, the probe121.tmp.ts scratch probe, the server minimum disclosure code, the S-159 registry entry and filter wiring, the App wiring and the build version bump. The live build stays at Round 120 (prototype-1.0.0-round120-blueprint-v1.0). Shortcomings stay at 158 total, 150 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No minimum disclosure hunt result, fix, measurement or owner evidence from that attempt is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
                  <p className="font-bold">Round 121 minimum disclosure retry shipped S-159</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This retry measured the defect fresh before the fix: root minimumAvailable, minimumResult, minimumVerified, verifiedMinimum and minimumRecords fields claiming 999 verified minimum records over the 1 carried evidence record, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, minimumAmount and minAmount fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, and a bundle root minimum object reached VERIFIED, because minimum was read from no field at all. It ships the exact minimum disclosure boundary as S-159 in the pack below. The live build is Round 121 (prototype-1.0.0-round121-blueprint-v1.0). Shortcomings are 159 total, 151 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No minimum disclosure hunt result, fix, measurement or owner evidence from the failed attempt is claimed; the S-159 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 123 failure ledger card" group="Rounds 120-149 failure ledgers" query={testsQuery}>
            <Card id="round123-failure-ledger">
              <SectionHead
                refCode="ROUND 123 · FAILURE LEDGER"
                title="Round 123 failure ledger"
                lead="The Round 123 lower disclosure builder attempt and its retry both ended without an outcome and shipped nothing; this further retry measured the defect fresh and shipped the exact lower disclosure boundary as S-161 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 123 failed attempts">
                ATTEMPT AND RETRY ENDED WITHOUT OUTCOME · THIS FURTHER RETRY SHIPPED S-161 · LIVE ROUND 123
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 123 lower disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial work was removed: the round123-panels.tsx pack panel, the probe123.tmp.ts scratch probe, the server lower disclosure code and the build version bump. No S-161 registry entry, filter wiring or App wiring from that attempt was present in the source. The live build stays at Round 122 (prototype-1.0.0-round122-blueprint-v1.0). Shortcomings stay at 160 total, 152 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No lower disclosure hunt result, fix, measurement or owner evidence from that attempt is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
                  <p className="font-bold">Round 123 lower disclosure retry failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The retry also ended without an outcome, so its unshipped partial work was removed: the probe123.tmp.ts scratch probe, the server lower disclosure code and the build version bump. No round123-panels.tsx pack panel, S-161 registry entry, filter wiring or App wiring from the retry was present in the source. The live build stays at Round 122 (prototype-1.0.0-round122-blueprint-v1.0). Shortcomings stay at 160 total, 152 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No lower disclosure hunt result, fix, measurement or owner evidence from the retry is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
                  <p className="font-bold">Round 123 lower disclosure further retry shipped S-161</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This further retry measured the defect fresh before the fix: root lowerAvailable, lowerResult, lowerVerified, verifiedLower and lowerRecords fields claiming 999 verified lower records over the 1 carried evidence record, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, lowerAmount and lowerBound fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, and a bundle root lower object reached VERIFIED, because lower was read from no field at all. It ships the exact lower disclosure boundary as S-161 in the pack below. The live build is Round 123 (prototype-1.0.0-round123-blueprint-v1.0). Shortcomings are 161 total, 153 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No lower disclosure hunt result, fix, measurement or owner evidence from the failed attempt or retry is claimed; the S-161 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 127 failure ledger card" group="Rounds 120-149 failure ledgers" query={testsQuery}>
            <Card id="round127-failure-ledger">
              <SectionHead
                refCode="ROUND 127 · FAILURE LEDGER"
                title="Round 127 failure ledger"
                lead="The Round 127 interval disclosure builder attempt and its retry both ended without an outcome and shipped nothing; this further retry measured the defect fresh and shipped the exact interval disclosure boundary as S-165 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 127 failed attempts">
                ATTEMPT AND RETRY ENDED WITHOUT OUTCOME · THIS FURTHER RETRY SHIPPED S-165 · LIVE ROUND 127
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 127 interval disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial work was removed: the round127-panels.tsx pack panel, the probe127.tmp.ts scratch probe, the server interval disclosure code, the S-165 registry entry and filter wiring, the App wiring and the build version bump. The live build stays at Round 126 (prototype-1.0.0-round126-blueprint-v1.0). Shortcomings stay at 164 total, 156 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No interval disclosure hunt result, fix, measurement or owner evidence from that attempt is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 127 interval disclosure retry failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The retry also ended without an outcome, so its unshipped partial work was removed: the round127-panels.tsx pack panel, the probe127.tmp.ts scratch probe, the server interval disclosure code, the S-165 registry entry and filter wiring, the App wiring and the build version bump. The live build stays at Round 126 (prototype-1.0.0-round126-blueprint-v1.0). Shortcomings stay at 164 total, 156 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No interval disclosure hunt result, fix, measurement or owner evidence from the retry is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 127 interval disclosure further retry shipped S-165</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This further retry measured the defect fresh before the fix: root intervalAvailable, intervalResult, intervalVerified, verifiedInterval and intervalRecords fields claiming 999 verified interval records over the 1 carried evidence record, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, intervalAmount and intervalValue fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, and a bundle root interval object reached VERIFIED, because interval was read from no field at all. It ships the exact interval disclosure boundary as S-165 in the pack below. The live build is Round 127 (prototype-1.0.0-round127-blueprint-v1.0). Shortcomings are 165 total, 157 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No interval disclosure hunt result, fix, measurement or owner evidence from the failed attempt or retry is claimed; the S-165 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 129 failure ledger card" group="Rounds 120-149 failure ledgers" query={testsQuery}>
            <Card id="round129-failure-ledger">
              <SectionHead
                refCode="ROUND 129 · FAILURE LEDGER"
                title="Round 129 failure ledger"
                lead="The Round 129 period disclosure builder attempt and its retry both ended without an outcome and shipped nothing; this further retry measured the defect fresh and shipped the exact period disclosure boundary as S-167 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 129 failed attempts">
                ATTEMPT AND RETRY ENDED WITHOUT OUTCOME · THIS FURTHER RETRY SHIPPED S-167 · LIVE ROUND 129
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 129 period disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial work was removed: the round129-panels.tsx pack panel, the server period disclosure code, the S-167 registry entry and filter wiring, the App wiring and the build version bump. No probe129.tmp.ts scratch probe from that attempt was present in the source. The live build stays at Round 128 (prototype-1.0.0-round128-blueprint-v1.0). Shortcomings stay at 166 total, 158 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No period disclosure hunt result, fix, measurement or owner evidence from that attempt is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 129 period disclosure retry failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The retry also ended without an outcome, so its unshipped partial work was removed: the round129-panels.tsx pack panel, the probe129.tmp.ts scratch probe, the server period disclosure code, the S-167 registry entry and filter wiring, the App wiring and the build version bump. The live build stays at Round 128 (prototype-1.0.0-round128-blueprint-v1.0). Shortcomings stay at 166 total, 158 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No period disclosure hunt result, fix, measurement or owner evidence from the retry is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 129 period disclosure further retry shipped S-167</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This further retry measured the defect fresh before the fix: root periodAvailable, periodResult, periodVerified, verifiedPeriod and periodRecords fields claiming 999 verified period records over the 1 carried evidence record, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, periodAmount and periodValue fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, and a bundle root period object reached VERIFIED, because period was read from no field at all. It ships the exact period disclosure boundary as S-167 in the pack below. The live build is Round 129 (prototype-1.0.0-round129-blueprint-v1.0). Shortcomings are 167 total, 159 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No period disclosure hunt result, fix, measurement or owner evidence from the failed attempt or retry is claimed; the S-167 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 141 failure ledger card" group="Rounds 120-149 failure ledgers" query={testsQuery}>
            <Card id="round141-failure-ledger">
              <SectionHead
                refCode="ROUND 141 · FAILURE LEDGER"
                title="Round 141 failure ledger"
                lead="The Round 141 congestion disclosure builder attempt ended without an outcome and shipped nothing; this retry measured the defect fresh and shipped the exact congestion disclosure boundary as S-179 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 141 failed attempt">
                ATTEMPT ENDED WITHOUT OUTCOME · THIS RETRY SHIPPED S-179 · LIVE ROUND 141
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 141 congestion disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial work was removed: the round141-panels.tsx pack panel, the server congestion disclosure code, the S-179 registry entry and filter wiring, the App wiring and the build version bump. No probe141.tmp.ts scratch probe from that attempt was present in the source. The live build stays at Round 140 (prototype-1.0.0-round140-blueprint-v1.0). Shortcomings stay at 178 total, 170 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No congestion disclosure hunt result, fix, measurement or owner evidence from that attempt is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 141 congestion disclosure retry shipped S-179</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This retry measured the defect fresh before the fix: root congestionAvailable, congestionResult, congestionVerified, verifiedCongestion and congestionRecords fields claiming 999 verified congestion records over the 1 carried evidence record, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, congestionAmount and congestionValue fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, and a bundle root congestion object reached VERIFIED, because congestion was read from no field at all. It ships the exact congestion disclosure boundary as S-179 in the pack below. The live build is Round 141 (prototype-1.0.0-round141-blueprint-v1.0). Shortcomings are 179 total, 171 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No congestion disclosure hunt result, fix, measurement or owner evidence from the failed attempt is claimed; the S-179 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 140 failure ledger card" group="Rounds 120-149 failure ledgers" query={testsQuery}>
            <Card id="round140-failure-ledger">
              <SectionHead
                refCode="ROUND 140 · FAILURE LEDGER"
                title="Round 140 failure ledger"
                lead="The Round 140 backlog disclosure builder attempt ended without an outcome and shipped nothing; this retry measured the defect fresh and shipped the exact backlog disclosure boundary as S-178 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 140 failed attempt">
                ATTEMPT ENDED WITHOUT OUTCOME · THIS RETRY SHIPPED S-178 · LIVE ROUND 140
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 140 backlog disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial work was removed: the probe140.tmp.ts scratch probe was deleted, and no Round 140 pack panel, server backlog disclosure code, registry entry or filter wiring, App pack wiring or build version bump from that attempt was present in the source. The live build stays at Round 139 (prototype-1.0.0-round139-blueprint-v1.0). Shortcomings stay at 177 total, 169 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No backlog disclosure hunt result, fix, measurement or owner evidence from that attempt is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 140 backlog disclosure retry shipped S-178</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This retry measured the defect fresh before the fix: root backlogAvailable, backlogResult, backlogVerified, verifiedBacklog and backlogRecords fields claiming 999 verified backlog records over the 1 carried evidence record, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, backlogAmount and backlogValue fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, and a bundle root backlog object reached VERIFIED, because backlog was read from no field at all. It ships the exact backlog disclosure boundary as S-178 in the pack below. The live build is Round 140 (prototype-1.0.0-round140-blueprint-v1.0). Shortcomings are 178 total, 170 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No backlog disclosure hunt result, fix, measurement or owner evidence from the failed attempt is claimed; the S-178 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 181 failure ledger card" group="Rounds 180-199 failure ledgers" query={testsQuery}>
            <Card id="round181-failure-ledger">
              <SectionHead
                refCode="ROUND 181 · FAILURE LEDGER"
                title="Round 181 failure ledger"
                lead="The first Round 181 nextCursor disclosure builder attempt ended without an outcome and shipped nothing; this retry measured the defect fresh and shipped the exact nextCursor disclosure boundary as S-219 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 181 failed attempt">
                ATTEMPT ENDED WITHOUT OUTCOME · THIS RETRY SHIPPED S-219 · LIVE ROUND 181
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">First Round 181 nextCursor disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, and no partial unshipped Round 181 nextCursor work was present to remove: no round181 pack panel, no scratch probe, no server nextCursor disclosure code, no registry entry, no App wiring and no build version bump was present in the source. The live build stayed at Round 180. Shortcomings stayed at 218 total, 210 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No nextCursor disclosure hunt result, fix, measurement or owner evidence from that attempt is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 181 nextCursor disclosure retry shipped S-219</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This retry measured the defect fresh before the fix: a root nextCursor 999 against the page manifest pages 1 at pageSize 100 over the 1 carried evidence record, root nextCursorAvailable, nextCursorResult, nextCursorVerified, verifiedNextCursor and nextCursorRecords fields claiming 999, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, nextCursorAmount and nextCursorValue fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, a carried record nextCursor 999 reached VERIFIED_PAGE in both verifiers, and a bundle root nextCursor object reached VERIFIED, because nextCursor was read from no field at all. It ships the exact nextCursor disclosure boundary as S-219 in the pack below: no nextCursor disclosure field is legitimate anywhere in a bundle, page or backup, and the page manifest pages and pageSize themselves stay legitimate. The live build is Round 181 (prototype-1.0.0-round181-blueprint-v1.0). Shortcomings are 219 total, 211 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No nextCursor disclosure hunt result, fix, measurement or owner evidence from the failed attempt is claimed; the S-219 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 189 failure ledger card" group="Rounds 180-199 failure ledgers" query={testsQuery}>
            <Card id="round189-failure-ledger">
              <SectionHead
                refCode="ROUND 189 · FAILURE LEDGER"
                title="Round 189 failure ledger"
                lead="Four earlier Round 189 elapsed disclosure attempts ended without an outcome and shipped nothing; this retry measured the defect fresh and shipped the exact elapsed disclosure boundary as S-227 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">First four Round 189 elapsed attempts failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    Each attempt ended without an outcome, any unshipped partial elapsed work was removed, and no elapsed fix was claimed from them. The live build stayed at Round 188. Shortcomings stayed at 226 total, 218 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stayed at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records were unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Release state stayed NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 189 elapsed retry shipped S-227</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This retry measured the defect fresh before the fix: root elapsed and elapsedMs 999999 against the exportedAt instant and page manifest page 1, pages 1 at pageSize 100, totalEvidence 1 over the 1 carried evidence record, root elapsedAvailable, elapsedResult, elapsedVerified, verifiedElapsed and elapsedRecords fields claiming 999, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, elapsedAmount and elapsedValue fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, a carried record elapsed and elapsedMs 999999 reached VERIFIED_PAGE in both verifiers, and a bundle root elapsed object reached VERIFIED, because elapsed was read from no field at all. It ships the exact elapsed disclosure boundary as S-227 in the pack below: no elapsed or elapsedMs disclosure field is legitimate anywhere inside a bundle, page or backup file, the exportedAt instant itself stays legitimate, and server elapsedMs in an action response outside the file stays legitimate. The live build is Round 189 (prototype-1.0.0-round189-blueprint-v1.0). Shortcomings are 227 total, 219 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No elapsed fix, measurement or owner evidence from the failed attempts is claimed; the S-227 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 192 failure ledger card" group="Rounds 180-199 failure ledgers" query={testsQuery}>
            <Card id="round192-failure-ledger">
              <SectionHead
                refCode="ROUND 192 · FAILURE LEDGER"
                title="Round 192 failure ledger"
                lead="The first Round 192 generatedAt disclosure builder attempt ended without an outcome and shipped nothing; this retry measured the defect fresh and shipped the exact generatedAt disclosure boundary as S-230 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 192 failed attempt">
                ATTEMPT ENDED WITHOUT OUTCOME · THIS RETRY SHIPPED S-230 · LIVE ROUND 192
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 192 generatedAt disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial generatedAt work was removed before this entry shipped: the round192-panels.tsx pack panel, the server generatedAt disclosure code in both verifiers and the backup restore path, the S-230 registry entry with its count line and filter wiring, the App pack wiring and header round, the probe192.tmp.ts scratch probe and the Round 192 build version bump, with the Round 191 build version restored. No generatedAt disclosure fix, pack, registry change, measurement or owner evidence from that attempt is claimed. The live build stays at Round 191 (prototype-1.0.0-round191-blueprint-v1.0). Shortcomings stay at 229 total, 221 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 192 generatedAt retry shipped S-230</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This retry measured the defect fresh before the fix: root generatedAt and generatedAtMs 999999 against the exportedAt instant and page manifest page 1, pages 1 at pageSize 100, totalEvidence 1 over the 1 carried evidence record, root generatedAtAvailable, generatedAtResult, generatedAtVerified, verifiedGeneratedAt and generatedAtRecords fields claiming 999, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, generatedAtAmount and generatedAtValue fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, a carried record generatedAt and generatedAtMs 999999 reached VERIFIED_PAGE in both verifiers, and a bundle root generatedAt object reached VERIFIED, because generatedAt was read from no field at all. It ships the exact generatedAt disclosure boundary as S-230 in the pack below: no generatedAt or generatedAtMs disclosure field is legitimate anywhere inside a bundle, page or backup file, and the exportedAt instant itself stays legitimate. The live build is Round 192 (prototype-1.0.0-round192-blueprint-v1.0). Shortcomings are 230 total, 222 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No generatedAt fix, measurement or owner evidence from the failed attempt is claimed; the S-230 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 193 failure ledger card" group="Rounds 180-199 failure ledgers" query={testsQuery}>
            <Card id="round193-failure-ledger">
              <SectionHead
                refCode="ROUND 193 · FAILURE LEDGER"
                title="Round 193 failure ledger"
                lead="Two earlier Round 193 issuedAt disclosure builder attempts ended without an outcome and shipped nothing; this retry measured the defect fresh and shipped the exact issuedAt disclosure boundary as S-231 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 193 failed attempts">
                TWO ATTEMPTS ENDED WITHOUT OUTCOME · THIS RETRY SHIPPED S-231 · LIVE ROUND 193
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 193 issuedAt disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial issuedAt work was removed before this entry shipped: the probe193.tmp.ts scratch probe was deleted, and no Round 193 pack panel, server issuedAt disclosure code, registry entry or filter wiring, App pack wiring or build version bump from that attempt was present in the source. No issuedAt disclosure hunt result, fix, pack, registry change, measurement or owner evidence from that attempt is claimed. The live build stays at Round 192 (prototype-1.0.0-round192-blueprint-v1.0). Shortcomings stay at 230 total, 222 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 193 issuedAt disclosure second attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The second attempt stopped before panel, registry, ledger and acceptance work was completed, so its unshipped partial issuedAt work was removed before this entry shipped: the server issuedAt disclosure code in both verifiers and the backup restore path, the Round 193 build version bump and the probe193.tmp.ts scratch probe were removed, with the Round 192 build version restored; no Round 193 pack panel, registry entry or filter wiring or App pack wiring from that attempt was present in the source. No issuedAt disclosure hunt result, fix, pack, registry change, measurement or owner evidence from that attempt is claimed. The live build stays at Round 192 (prototype-1.0.0-round192-blueprint-v1.0). Shortcomings stay at 230 total, 222 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. This entry records the second failure honestly; it claims no improvement and release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 193 issuedAt retry shipped S-231</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This retry measured the defect fresh before the fix: root issuedAt and issuedAtMs 999999 against the exportedAt instant and page manifest page 1, pages 1 at pageSize 100, totalEvidence 1 over the 1 carried evidence record and 0 carried authorizations, root issuedAtAvailable, issuedAtResult, issuedAtVerified, verifiedIssuedAt and issuedAtRecords fields claiming 999, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, issuedAtAmount and issuedAtValue fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, a carried evidence record issuedAt and issuedAtMs 999999 reached VERIFIED_PAGE in both verifiers, and a bundle root issuedAt object reached VERIFIED, because issuedAt outside an authorization record was read from no field at all. It ships the exact issuedAt disclosure boundary as S-231 in the pack below: issuedAt is legitimate only inside carried authorization records beside expiresAt, no issuedAt or issuedAtMs disclosure field is legitimate anywhere else inside a bundle, page or backup file, and the exportedAt instant itself stays legitimate. The live build is Round 193 (prototype-1.0.0-round193-blueprint-v1.0). Shortcomings are 231 total, 223 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No issuedAt fix, measurement or owner evidence from the failed attempts is claimed; the S-231 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 199 pack" group="Rounds 180-199" query={testsQuery}>
            <Round199PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 198 pack" group="Rounds 180-199" query={testsQuery}>
            <Round198PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 197 pack" group="Rounds 180-199" query={testsQuery}>
            <Round197PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 196 pack" group="Rounds 180-199" query={testsQuery}>
            <Round196PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 195 pack" group="Rounds 180-199" query={testsQuery}>
            <Round195PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 194 pack" group="Rounds 180-199" query={testsQuery}>
            <Round194PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 193 pack" group="Rounds 180-199" query={testsQuery}>
            <Round193PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 192 pack" group="Rounds 180-199" query={testsQuery}>
            <Round192PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 191 pack" group="Rounds 180-199" query={testsQuery}>
            <Round191PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 190 pack" group="Rounds 180-199" query={testsQuery}>
            <Round190PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 189 pack" group="Rounds 180-199" query={testsQuery}>
            <Round189PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 188 pack" group="Rounds 180-199" query={testsQuery}>
            <Round188PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 187 pack" group="Rounds 180-199" query={testsQuery}>
            <Round187PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 186 pack" group="Rounds 180-199" query={testsQuery}>
            <Round186PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 185 pack" group="Rounds 180-199" query={testsQuery}>
            <Round185PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 184 pack" group="Rounds 180-199" query={testsQuery}>
            <Round184PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 183 pack" group="Rounds 180-199" query={testsQuery}>
            <Round183PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 182 pack" group="Rounds 180-199" query={testsQuery}>
            <Round182PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 181 pack" group="Rounds 180-199" query={testsQuery}>
            <Round181PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 180 pack" group="Rounds 180-199" query={testsQuery}>
            <Round180PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 179 failure ledger card" group="Rounds 150-179 failure ledgers" query={testsQuery}>
            <Card id="round179-failure-ledger">
              <SectionHead
                refCode="ROUND 179 · FAILURE LEDGER"
                title="Round 179 failure ledger"
                lead="Two earlier Round 179 pageSize disclosure builder attempts ended without an outcome and shipped nothing; this retry measured the defect fresh and shipped the exact pageSize disclosure boundary as S-217 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 179 failed attempt">
                ATTEMPT ENDED WITHOUT OUTCOME · THIS RETRY SHIPPED S-217 · LIVE ROUND 179
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Earlier Round 179 pageSize disclosure attempts failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempts ended without an outcome, so their unshipped partial work was removed in ledger steps, and no Round 179 pack panel, server pageSize disclosure code, registry entry, App pack wiring or build version bump from those attempts was present in the source. The live build stays at Round 178. Shortcomings stay at 216 total, 208 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No pageSize disclosure hunt result, fix, measurement or owner evidence from those attempts is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 179 pageSize disclosure retry shipped S-217</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This retry measured the defect fresh before the fix: a root pageSize 999 against the page manifest pageSize 100 over the 1 carried evidence record, root pageSizeAvailable, pageSizeResult, pageSizeVerified, verifiedPageSize and pageSizeRecords fields claiming 999, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, pageSizeAmount and pageSizeValue fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, a carried record pageSize 999 reached VERIFIED_PAGE in both verifiers, and a bundle root pageSize object reached VERIFIED, because pageSize outside the page manifest was read from no field at all. It ships the exact pageSize disclosure boundary as S-217 in the pack below: pageSize is legitimate only as the page manifest pageSize of an exported page. The live build is Round 179 (prototype-1.0.0-round179-blueprint-v1.0). Shortcomings are 217 total, 209 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No pageSize disclosure hunt result, fix, measurement or owner evidence from the failed attempts is claimed; the S-217 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 179 pack" group="Rounds 150-179" query={testsQuery}>
            <Round179PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 178 failure ledger card" group="Rounds 150-179 failure ledgers" query={testsQuery}>
            <Card id="round178-failure-ledger">
              <SectionHead
                refCode="ROUND 178 · FAILURE LEDGER"
                title="Round 178 failure ledger"
                lead="Three earlier Round 178 cursor disclosure builder attempts ended without an outcome and shipped nothing; this retry measured the defect fresh and shipped the exact cursor disclosure boundary as S-216 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 178 failed attempt">
                ATTEMPT ENDED WITHOUT OUTCOME · THIS RETRY SHIPPED S-216 · LIVE ROUND 178
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Earlier Round 178 cursor disclosure attempts failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempts ended without an outcome, so their unshipped partial work was removed in ledger steps, and no Round 178 pack panel, server cursor disclosure code, registry entry, App pack wiring or build version bump from those attempts was present in the source. The live build stays at Round 177. Shortcomings stay at 215 total, 207 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No cursor disclosure hunt result, fix, measurement or owner evidence from those attempts is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 178 cursor disclosure retry shipped S-216</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This retry measured the defect fresh before the fix: root cursorAvailable, cursorResult, cursorVerified, verifiedCursor and cursorRecords fields claiming 999 verified cursor records over the 1 carried evidence record, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, cursorAmount and cursorValue fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, and a bundle root cursor object reached VERIFIED, because cursor was read from no field at all. It ships the exact cursor disclosure boundary as S-216 in the pack below. The live build is Round 178 (prototype-1.0.0-round178-blueprint-v1.0). Shortcomings are 216 total, 208 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No cursor disclosure hunt result, fix, measurement or owner evidence from the failed attempts is claimed; the S-216 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 178 pack" group="Rounds 150-179" query={testsQuery}>
            <Round178PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 177 failure ledger card" group="Rounds 150-179 failure ledgers" query={testsQuery}>
            <Card id="round177-failure-ledger">
              <SectionHead
                refCode="ROUND 177 · FAILURE LEDGER"
                title="Round 177 failure ledger"
                lead="The Round 177 offset disclosure builder attempt ended without an outcome and shipped nothing; this retry measured the defect fresh and shipped the exact offset disclosure boundary as S-215 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 177 failed attempt">
                ATTEMPT ENDED WITHOUT OUTCOME · THIS RETRY SHIPPED S-215 · LIVE ROUND 177
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 177 offset disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial work was removed: the probe177.tmp.ts scratch probe was deleted, and no Round 177 pack panel, server offset disclosure code, registry entry, App pack wiring or build version bump from that attempt was present in the source. The live build stays at Round 176. Shortcomings stay at 214 total, 206 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No offset disclosure hunt result, fix, measurement or owner evidence from that attempt is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 177 offset disclosure retry shipped S-215</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This retry measured the defect fresh before the fix: root offsetAvailable, offsetResult, offsetVerified, verifiedOffset and offsetRecords fields claiming 999 verified offset records over the 1 carried evidence record, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, offsetAmount and offsetValue fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, and a bundle root offset object reached VERIFIED, because offset was read from no field at all. It ships the exact offset disclosure boundary as S-215 in the pack below. The live build is Round 177 (prototype-1.0.0-round177-blueprint-v1.0). Shortcomings are 215 total, 207 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No offset disclosure hunt result, fix, measurement or owner evidence from the failed attempt is claimed; the S-215 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 177 pack" group="Rounds 150-179" query={testsQuery}>
            <Round177PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 176 pack" group="Rounds 150-179" query={testsQuery}>
            <Round176PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 175 pack" group="Rounds 150-179" query={testsQuery}>
            <Round175PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 174 pack" group="Rounds 150-179" query={testsQuery}>
            <Round174PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 173 pack" group="Rounds 150-179" query={testsQuery}>
            <Round173PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 172 pack" group="Rounds 150-179" query={testsQuery}>
            <Round172PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 171 pack" group="Rounds 150-179" query={testsQuery}>
            <Round171PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 170 pack" group="Rounds 150-179" query={testsQuery}>
            <Round170PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 169 pack" group="Rounds 150-179" query={testsQuery}>
            <Round169PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 168 pack" group="Rounds 150-179" query={testsQuery}>
            <Round168PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 167 pack" group="Rounds 150-179" query={testsQuery}>
            <Round167PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 166 pack" group="Rounds 150-179" query={testsQuery}>
            <Round166PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 165 pack" group="Rounds 150-179" query={testsQuery}>
            <Round165PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 164 pack" group="Rounds 150-179" query={testsQuery}>
            <Round164PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 163 pack" group="Rounds 150-179" query={testsQuery}>
            <Round163PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 162 pack" group="Rounds 150-179" query={testsQuery}>
            <Round162PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 161 pack" group="Rounds 150-179" query={testsQuery}>
            <Round161PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 160 pack" group="Rounds 150-179" query={testsQuery}>
            <Round160PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 159 pack" group="Rounds 150-179" query={testsQuery}>
            <Round159PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 158 pack" group="Rounds 150-179" query={testsQuery}>
            <Round158PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 157 pack" group="Rounds 150-179" query={testsQuery}>
            <Round157PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 156 pack" group="Rounds 150-179" query={testsQuery}>
            <Round156PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 155 pack" group="Rounds 150-179" query={testsQuery}>
            <Round155PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 154 pack" group="Rounds 150-179" query={testsQuery}>
            <Round154PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 153 pack" group="Rounds 150-179" query={testsQuery}>
            <Round153PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 152 pack" group="Rounds 150-179" query={testsQuery}>
            <Round152PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 151 pack" group="Rounds 150-179" query={testsQuery}>
            <Round151PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 150 pack" group="Rounds 150-179" query={testsQuery}>
            <Round150PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 149 pack" group="Rounds 120-149" query={testsQuery}>
            <Round149PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 148 pack" group="Rounds 120-149" query={testsQuery}>
            <Round148PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 147 pack" group="Rounds 120-149" query={testsQuery}>
            <Round147PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 146 pack" group="Rounds 120-149" query={testsQuery}>
            <Round146PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 145 pack" group="Rounds 120-149" query={testsQuery}>
            <Round145PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 144 pack" group="Rounds 120-149" query={testsQuery}>
            <Round144PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 143 pack" group="Rounds 120-149" query={testsQuery}>
            <Round143PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 142 pack" group="Rounds 120-149" query={testsQuery}>
            <Round142PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 141 pack" group="Rounds 120-149" query={testsQuery}>
            <Round141PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 140 pack" group="Rounds 120-149" query={testsQuery}>
            <Round140PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 139 pack" group="Rounds 120-149" query={testsQuery}>
            <Round139PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 138 pack" group="Rounds 120-149" query={testsQuery}>
            <Round138PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 137 failure ledger card" group="Rounds 120-149 failure ledgers" query={testsQuery}>
            <Card id="round137-failure-ledger">
              <SectionHead
                refCode="ROUND 137 · FAILURE LEDGER"
                title="Round 137 failure ledger"
                lead="The Round 137 saturation disclosure builder attempt and its retry both ended without an outcome and shipped nothing; this further retry measured the defect fresh and shipped the exact saturation disclosure boundary as S-175 in the pack below."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 137 failed attempts">
                ATTEMPT AND RETRY ENDED WITHOUT OUTCOME · THIS FURTHER RETRY SHIPPED S-175 · LIVE ROUND 137
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 137 saturation disclosure attempt failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial work was removed: the round137-panels.tsx pack panel, the probe137.tmp.ts scratch probe, the server saturation disclosure code, the S-175 registry entry and filter wiring, the App wiring and the build version bump. The live build stays at Round 136 (prototype-1.0.0-round136-blueprint-v1.0). Shortcomings stay at 174 total, 166 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No saturation disclosure hunt result, fix, measurement or owner evidence from that attempt is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 137 saturation disclosure retry failed; nothing shipped</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The retry also ended without an outcome. No unshipped partial retry work remained in the source when checked: no round137-panels.tsx pack panel, no probe137.tmp.ts scratch probe, no server saturation disclosure code, no S-175 registry entry or filter wiring, no App pack wiring and no build version bump. The live build stays at Round 136 (prototype-1.0.0-round136-blueprint-v1.0). Shortcomings stay at 174 total, 166 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No saturation disclosure hunt result, fix, measurement or owner evidence from the retry is claimed. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
                  <p className="font-bold">Round 137 saturation disclosure further retry shipped S-175</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    This further retry measured the defect fresh before the fix: root saturationAvailable, saturationResult, saturationVerified, verifiedSaturation and saturationRecords fields claiming 999 verified saturation records over the 1 carried evidence record, while the proof summary disclosed verified 1, invalid 0 and incomplete 0, reached VERIFIED_PAGE in both verifiers, saturationAmount and saturationValue fields claiming 999999 also reached VERIFIED_PAGE in both verifiers, and a bundle root saturation object reached VERIFIED, because saturation was read from no field at all. It ships the exact saturation disclosure boundary as S-175 in the pack below. The live build is Round 137 (prototype-1.0.0-round137-blueprint-v1.0). Shortcomings are 175 total, 167 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No saturation disclosure hunt result, fix, measurement or owner evidence from the failed attempt or retry is claimed; the S-175 measurement is the fresh one in the pack below. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>
            <LazyPanel label="Round 137 pack" group="Rounds 120-149" query={testsQuery}>
            <Round137PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 136 pack" group="Rounds 120-149" query={testsQuery}>
            <Round136PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 135 pack" group="Rounds 120-149" query={testsQuery}>
            <Round135PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 134 pack" group="Rounds 120-149" query={testsQuery}>
            <Round134PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 133 pack" group="Rounds 120-149" query={testsQuery}>
            <Round133PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 132 pack" group="Rounds 120-149" query={testsQuery}>
            <Round132PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 131 pack" group="Rounds 120-149" query={testsQuery}>
            <Round131PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 130 pack" group="Rounds 120-149" query={testsQuery}>
            <Round130PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 129 pack" group="Rounds 120-149" query={testsQuery}>
            <Round129PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 128 pack" group="Rounds 120-149" query={testsQuery}>
            <Round128PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 127 pack" group="Rounds 120-149" query={testsQuery}>
            <Round127PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 126 pack" group="Rounds 120-149" query={testsQuery}>
            <Round126PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 125 pack" group="Rounds 120-149" query={testsQuery}>
            <Round125PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 124 pack" group="Rounds 120-149" query={testsQuery}>
            <Round124PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 123 pack" group="Rounds 120-149" query={testsQuery}>
            <Round123PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 122 pack" group="Rounds 120-149" query={testsQuery}>
            <Round122PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 121 pack" group="Rounds 120-149" query={testsQuery}>
            <Round121PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 120 pack" group="Rounds 120-149" query={testsQuery}>
            <Round120PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 119 pack" group="Rounds 100-119" query={testsQuery}>
            <Round119PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 118 pack" group="Rounds 100-119" query={testsQuery}>
            <Round118PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 117 pack" group="Rounds 100-119" query={testsQuery}>
            <Round117PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 116 pack" group="Rounds 100-119" query={testsQuery}>
            <Round116PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 115 pack" group="Rounds 100-119" query={testsQuery}>
            <Round115PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 114 pack" group="Rounds 100-119" query={testsQuery}>
            <Round114PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 113 pack" group="Rounds 100-119" query={testsQuery}>
            <Round113PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 112 pack" group="Rounds 100-119" query={testsQuery}>
            <Round112PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 111 pack" group="Rounds 100-119" query={testsQuery}>
            <Round111PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 110 pack" group="Rounds 100-119" query={testsQuery}>
            <Round110PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 109 pack" group="Rounds 100-119" query={testsQuery}>
            <Round109PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 108 pack" group="Rounds 100-119" query={testsQuery}>
            <Round108PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 107 pack" group="Rounds 100-119" query={testsQuery}>
            <Round107PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 106 pack" group="Rounds 100-119" query={testsQuery}>
            <Round106PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 105 pack" group="Rounds 100-119" query={testsQuery}>
            <Round105PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 104 pack" group="Rounds 100-119" query={testsQuery}>
            <Round104PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 103 pack" group="Rounds 100-119" query={testsQuery}>
            <Round103PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 104 failure ledger card" group="Rounds 100-119 failure ledgers" query={testsQuery}>
            <Card id="round104-failure-ledger">
              <SectionHead
                refCode="ROUND 104 · FAILURE LEDGER"
                title="Round 104 failure ledger"
                lead="The first Round 104 assessment disclosure builder attempt and its retry both stopped before completion and shipped nothing; this retry measured the defect fresh and shipped the exact assessment disclosure boundary as S-142 in the pack above."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 104 failed attempts">
                FIRST ATTEMPT AND RETRY STOPPED · THIS RETRY SHIPPED S-142 · LIVE ROUND 104
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 104 first attempt stopped; this retry shipped S-142</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The assessment disclosure attempt stopped before completion, so its unshipped partial work was removed: the probe104.tmp.ts scratch probe was deleted, and no Round 104 pack panel, server assessment disclosure code, registry entry, App wiring or build version bump from that attempt was present in the source. That attempt shipped nothing; this retry ships the exact assessment disclosure boundary as S-142. The live build is Round 104 (prototype-1.0.0-round104-blueprint-v1.0). Shortcomings are 142 total, 134 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No assessment disclosure hunt result, fix, measurement or owner evidence from that failed attempt is claimed; the S-142 measurement is the fresh one in the pack above. Release state stays NOT READY.
                  </p>
                </div>
                <div className="px-4 py-3" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
                  <p className="font-bold">Round 104 retry ended without outcome; this retry shipped S-142</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The assessment disclosure retry also ended without an outcome, so its unshipped partial work was removed: the probe104.tmp.ts scratch probe was deleted again, and no Round 104 pack panel, server assessment disclosure code, registry entry, App wiring or build version bump from the retry was present in the source. That attempt shipped nothing; this retry ships the exact assessment disclosure boundary as S-142. The live build is Round 104 (prototype-1.0.0-round104-blueprint-v1.0). Shortcomings are 142 total, 134 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. No assessment disclosure hunt result, fix, measurement or owner evidence from that retry is claimed; the S-142 measurement is the fresh one in the pack above. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>

            <LazyPanel label="Round 102 pack" group="Rounds 100-119" query={testsQuery}>
            <Round102PackPanel notify={showNotice} />
            </LazyPanel>

            <LazyPanel label="Round 102 failure ledger card" group="Rounds 100-119 failure ledgers" query={testsQuery}>
            <Card id="round102-failure-ledger">
              <SectionHead
                refCode="ROUND 102 · FAILURE LEDGER"
                title="Round 102 failure ledger"
                lead="The first Round 102 compliance disclosure builder attempt ended without an outcome and shipped nothing; the retry measured the defect fresh and shipped the exact compliance disclosure boundary as S-140 in the pack above."
                badge={<Badge value="NOT READY" />}
              />
              <div className="cg-confirm-strip mono text-xs font-bold mb-3" role="status" aria-label="Round 102 failed attempt">
                FIRST ATTEMPT ENDED WITHOUT OUTCOME · RETRY SHIPPED S-140 · LIVE ROUND 102
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                <div className="px-4 py-3" style={{ background: "var(--surface)" }}>
                  <p className="font-bold">Round 102 first attempt failed; retry shipped S-140</p>
                  <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>
                    The attempt ended without an outcome, so its unshipped partial work was removed: the Round 102 pack panel, the server compliance disclosure code, the S-140 registry entry and filter wiring, the App wiring and the build version bump. The live build stays at Round 101 (prototype-1.0.0-round101-blueprint-v1.0). Shortcomings stay at 139 total, 131 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Acceptance stays at 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records are unchanged: transport measurements 0, owner phone pack 0 of 24 marked and NOT DONE, Phase 0 reconciliation 0 of 12 recorded. This entry records that first failure only. The retry then measured the compliance defect fresh on the real exported page and shipped the exact compliance disclosure boundary as S-140 in the Round 102 pack above: shortcomings 140 total, 132 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Release state stays NOT READY.
                  </p>
                </div>
              </div>
            </Card>
            </LazyPanel>

            <LazyPanel label="Round 101 pack" group="Rounds 100-119" query={testsQuery}>
            <Round101PackPanel notify={showNotice} />
            </LazyPanel>
            <LazyPanel label="Round 100 pack" group="Rounds 100-119" query={testsQuery}>
            <Round100PackPanel notify={showNotice} />
            </LazyPanel>


            {s.latestRun && (
              <div className="grid grid-cols-4 gap-2 mb-5" role="group" aria-label="Acceptance filter">
                {([
                  ["ALL", t("filterAll")], ["PASS", "PASS"], ["FAIL", "FAIL"], ["NOT_VERIFIED", "NOT VERIFIED"],
                ] as Array<[typeof testFilter, string]>).map(([id, label]) => (
                  <button key={id} type="button" aria-label={`Filter ${label}`} aria-pressed={testFilter === id}
                    onClick={() => setTestFilter(id)}
                    className="rounded-xl px-1 py-3 font-bold text-xs sm:text-sm"
                    style={testFilter === id
                      ? { background: "linear-gradient(180deg, #4be3fa 0%, #17bcd9 100%)", color: "var(--on-accent)", boxShadow: "0 8px 24px rgba(34,211,238,0.28)" }
                      : { background: "var(--surface2)", color: "var(--dim)", border: "1px solid var(--border)" }}>
                    {label}
                  </button>
                ))}
              </div>
            )}

            {s.latestRun?.results
              ?.filter((r) => testFilter === "ALL" || r.status === testFilter)
              .map((r) => (
                <div key={r.id} className="cg-card p-5 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mono font-extrabold text-lg" style={{ color: "var(--accent)" }}>{r.id}</span>
                    <span className="font-extrabold flex-1">{r.title}</span>
                    <Badge value={r.status} big />
                  </div>
                  <p className="text-base leading-relaxed mt-3">{r.detail}</p>
                  {r.status === "NOT_VERIFIED" && (
                    <p className="text-sm font-semibold leading-relaxed mt-2" style={{ color: "var(--amber)" }}>
                      {({
                        "AT-15": "Unlock: production crypto profile with KMS/HSM (Phase 0). Prototype rotation is measured in Assurance; it cannot be faked into a production PASS.",
                        "AT-16": "Unlock: production keys and compromise isolation (Phase 0). Prototype revoked and expired rejection is measured in Assurance; it cannot be faked into a production PASS.",
                        "AT-17": "Unlock: run the partial commit scenario in Execution, then rerun acceptance.",
                        "AT-18": "Unlock: production backup infrastructure with retention and off-site recovery. The prototype encrypted backup and restore drill in Assurance measures the mechanism only.",
                        "AT-22": "Unlock: run guided scenarios so evidence history grows, then rerun acceptance.",
                        "AT-24": "Unlock: run guided scenarios so at least 2 evidence records exist, then rerun acceptance.",
                        "AT-27": "Unlock: run the policy rollback scenario in Execution, then rerun acceptance.",
                        "AT-28": "Unlock: run the unknown timeout scenario in Execution, then rerun acceptance.",
                        "AT-30": "Unlock: a real release with a regression gate. Release state is NOT READY.",
                        "AT-33": "Unlock: run guided scenarios so at least 3 evidence records exist, then rerun acceptance.",
                        "AT-35": "Unlock: independent external release review. Has not happened.",
                      } as Record<string, string>)[r.id] ?? "Unlock: see the state-aware card above."}
                    </p>
                  )}
                  <TechDetails>
                    threat {r.threat} · control {r.control} · requirement: {r.requirement} · build {r.buildVersion} · evidence {r.evidenceRef}
                  </TechDetails>
                </div>
              ))}

            <Card>
              <SectionHead refCode="SECTION 25 · FINAL RELEASE CRITERIA" title={t("releaseGate")} />
              <div className="space-y-2">
                {RELEASE_STATES.map((st, i) => (
                  <div key={st} className="flex items-center gap-3 rounded-xl px-4 py-3"
                    style={i === 0
                      ? { background: "rgba(251,191,36,0.07)", border: "1.5px solid rgba(251,191,36,0.65)" }
                      : { background: "var(--surface2)", border: "1px solid var(--border)", opacity: 0.65 }}>
                    <span className="mono font-extrabold text-sm flex-1">{st}</span>
                    {i === 0 && <span className="text-sm font-bold" style={{ color: "var(--amber)" }}>{"current"}</span>}
                  </div>
                ))}
              </div>
              <p className="text-base font-semibold leading-relaxed mt-4" style={{ color: "var(--amber)" }}>
                {"Current state: NOT READY. A critical failure would move the system to SUSPENDED."}
              </p>
              <h3 className="font-extrabold text-lg mt-5 mb-2">{"Exact blockers"}</h3>
              <ul className="space-y-2.5">
                {BLOCKERS.map((en) => (
                  <li key={en} className="flex gap-2.5 text-base leading-relaxed">
                    <span style={{ color: "var(--amber)" }} className="flex-none mt-0.5"><Icon d={ICONS.alert} size={17} /></span>
                    <span>{en}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        )}

        {tab === "registry" && (
          <div key="registry" className="cg-view-enter">
            <div className="mb-5 cg-card-hero p-6 sm:p-8">
              <HeroTraces />
              <span aria-hidden="true" className="mono pointer-events-none absolute -right-2 -bottom-10 font-extrabold select-none"
                style={{ fontSize: 190, lineHeight: 1, color: "transparent", WebkitTextStroke: "1.5px rgba(103,232,249,0.16)" }}>03</span>
              <div className="relative">
              <p className="mono text-xs font-bold tracking-widest flex items-center gap-2" style={{ color: "var(--accent)" }}>
                <span className="cg-node-live inline-block h-2 w-2 rounded-full flex-none" style={{ background: "var(--accent)", boxShadow: "0 0 10px var(--accent)" }} />
                SECTIONS 03-25 · PHASE 0 PENDING
              </p>
              <h1 className="text-4xl sm:text-5xl font-extrabold mt-3 leading-[1.05]" style={{ letterSpacing: "-0.03em" }}>{t("registryTitle")}</h1>
              <p className="text-base leading-relaxed mt-3" style={{ color: "var(--dim)" }}>{t("registryLead")}</p>
              <div className="mt-4 rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                {PILLARS.map((row, i) => (
                  <button key={row.plane} type="button" aria-label={`Open ${row.planeName}`}
                    onClick={() => goTab(row.tab)}
                    className="w-full text-left px-4 py-3 flex items-baseline gap-3"
                    style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                    <span className="mono font-extrabold flex-none" style={{ color: "var(--accent)" }}>{row.plane}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-extrabold">{row.planeName}</span>
                      <span className="block text-sm" style={{ color: "var(--dim)" }}>{PLANE_SCOPE[row.plane]}</span>
                    </span>
                    <span aria-hidden="true" className="font-extrabold flex-none" style={{ color: "var(--accent)" }}>→</span>
                  </button>
                ))}
              </div>
              </div>
            </div>

            <Phase0Reconciliation notify={showNotice} />
            <Suspense fallback={<Card><p className="text-base font-semibold" role="status" style={{ color: "var(--dim)" }}>Loading shortcomings register and payload audit…</p></Card>}>
              <RegistryPanels />
            </Suspense>
            {!registryExpanded && (
              <Card>
                <SectionHead refCode="SECTIONS 02-25 · LOADED ON DEMAND" title="Blueprint registry sections"
                  lead="Product identity, Core 10, assurance layers, threats, invariants, data governance, candidate registry, roadmap, API contract, Developer Network, deployment, decision register and governance load only when you open them, so the phone renders less first." />
                <Btn primary full label="Show all blueprint registry sections"
                  onClick={() => setRegistryExpanded(true)}>Show all registry sections</Btn>
              </Card>
            )}
            {registryExpanded && (<>

            <Card>
              <SectionHead refCode="SECTION 02 · PRODUCT IDENTITY AND SCOPE" title="Product identity"
                lead="Independent deterministic control layer for existing agent ecosystems. Not a chatbot, marketplace, orchestration platform, mere API gateway, mere monitoring tool, token-dependent authorization system, or custom cryptography laboratory." />
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                {([
                  ["Name", "CIRCUITGUARD"],
                  ["Category", "Agentic Security Infrastructure"],
                  ["Brand", "The Verifiable Security Infrastructure"],
                  ["Core identity", "Independent Deterministic Control Layer"],
                  ["Slogan", "Trust Nothing. Verify Everything."],
                  ["Brand statement", "Where Every Action Must Earn Its Authority."],
                  ["Verification ecosystem", "CIRCUITGUARD Proof"],
                  ["Developer ecosystem", "CIRCUITGUARD Developer Network"],
                ] as Array<[string, string]>).map(([k, v], i) => (
                  <div key={k} className="flex flex-wrap gap-x-3 gap-y-0.5 px-4 py-3"
                    style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                    <span className="text-sm font-bold w-44 flex-none" style={{ color: "var(--dim)" }}>{k}</span>
                    <span className="font-semibold flex-1">{v}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <SectionHead refCode="SECTION 03 · MASTER ARCHITECTURE" title={"Core 10 · existing components only"}
                lead={"No new engine. No new candidate. Original Core 10 definitions await Phase 0 source verification; responsibilities below are the consolidated blueprint baseline."} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CORE10.map(([id, name, en]) => (
                  <div key={id} className="cg-inset p-4">
                    <p><span className="mono font-extrabold" style={{ color: "var(--accent)" }}>{id}</span>{" "}
                      <span className="font-extrabold">{name}</span></p>
                    <p className="text-sm leading-relaxed mt-1.5" style={{ color: "var(--dim)" }}>{en}</p>
                  </div>
                ))}
              </div>
              <p className="text-base leading-relaxed mt-4" style={{ color: "var(--dim)" }}>
                <b style={{ color: "var(--text)" }}>Boundary rule:</b> no Core Component may exceed its own authority boundary.
                C01 cannot grant permission. C02 cannot create permission. C09 cannot authorize execution.
                C08 cannot be the sole verifier of its own evidence.
              </p>
              <p className="mono text-sm mt-3" style={{ color: "var(--dim)" }}>
                A Control: C01 C02 C04 C06 C10 · B Execution: C03 C05 C07 · C Assurance: C08 C09
              </p>
            </Card>

            <Card>
              <SectionHead icon={ICONS.shield} title="Security Assurance Layers SAL-01–SAL-10"
                lead={"Cross-cutting assurance layers over the existing Core 10, not new engines. Each layer carries implementation mapping, test and evidence requirements."} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SAL.map(([id, name]) => (
                  <p key={id} className="cg-inset px-4 py-3">
                    <span className="mono font-bold text-sm" style={{ color: "var(--accent)" }}>{id}</span>{" "}
                    <span className="font-semibold">{name}</span>
                  </p>
                ))}
              </div>
              <ul className="text-base leading-relaxed mt-4 space-y-2" style={{ color: "var(--dim)" }}>
                <li>· {"Every protected action request is verified; authorization cannot be reused for another action."}</li>
                <li>· {"Resource change between authorization and execution is detected (TOCTOU)."}</li>
                <li>· {"Untrusted memory or prompt cannot create permission."}</li>
                <li>· {"Revocation propagation failure forces revalidation of affected authority."}</li>
                <li>· {"Evidence mismatch invalidates the related assurance status."}</li>
              </ul>
            </Card>

            <Card>
              <SectionHead icon={ICONS.alert} title={"Threat baseline TG-01–TG-10"}
                lead={"Initial threat baseline, not an exhaustive threat catalogue."} />
              {THREATS.map(([id, name, control]) => (
                <div key={id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-3" style={{ borderBottom: "1px solid var(--border)" }}>
                  <span className="mono font-bold" style={{ color: "var(--accent)" }}>{id}</span>
                  <span className="font-extrabold flex-1">{name}</span>
                  <span className="text-sm" style={{ color: "var(--dim)" }}>{control}</span>
                </div>
              ))}
            </Card>

            <Card>
              <SectionHead icon={ICONS.key} title={"Proposed invariants INV-A–INV-J"}
                lead={"Proposed implementation invariants only. They do not replace original INV-01–INV-12, whose exact wording is pending source recovery."} />
              {INVARIANTS.map(([id, en]) => (
                <p key={id} className="flex gap-3 py-3 text-base leading-relaxed" style={{ borderBottom: "1px solid var(--border)" }}>
                  <span className="mono font-bold flex-none" style={{ color: "var(--accent)" }}>{id}</span>
                  <span>{en}</span>
                </p>
              ))}
            </Card>

            <Card>
              <SectionHead refCode="SECTION 13 · DATABASE AND DATA GOVERNANCE" title="Data governance"
                lead="Tenant isolation is enforced at data level. Policy versions are immutable, revocation history is never deleted, and secrets are never stored in plaintext." />
              <h3 className="font-extrabold text-lg mb-2">Core entities</h3>
              <div className="flex flex-wrap gap-2">
                {["Tenant", "Principal", "Agent", "Delegation", "Policy", "PolicyVersion", "Authorization", "Approval", "Execution", "Evidence", "Receipt", "Revocation", "Recovery", "AuditEvent", "IntegrityCheckpoint"].map((e) => (
                  <span key={e} className="mono text-sm font-semibold rounded-full px-3.5 py-2" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>{e}</span>
                ))}
              </div>
              <h3 className="font-extrabold text-lg mt-6 mb-2">Storage separation</h3>
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                {([
                  ["Transactional DB", "Operational records"],
                  ["Append-only store", "Evidence"],
                  ["Encrypted object storage", "Artifacts"],
                  ["Independent verification store", "Checkpoints and reports"],
                  ["KMS/HSM", "Cryptographic key custody"],
                ] as Array<[string, string]>).map(([k, v], i) => (
                  <div key={k} className="flex flex-wrap gap-x-3 gap-y-0.5 px-4 py-3"
                    style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                    <span className="font-bold flex-1">{k}</span>
                    <span className="text-sm" style={{ color: "var(--dim)" }}>{v}</span>
                  </div>
                ))}
              </div>
              <p className="text-sm mt-3" style={{ color: "var(--dim)" }}>
                In this prototype all entities live in one internal store; the separated production topology is a Phase 0 deployment decision, not yet built.
              </p>
            </Card>

            <Card>
              <SectionHead icon={ICONS.registry} title={"Candidate and Six Upgrade reconciliation"}
                lead={"Candidate Registry boundary 1–153, pending reconciliation. Known statuses only; contents are not invented."} />
              <ul className="space-y-3 text-base leading-relaxed">
                <li className="flex flex-wrap items-center gap-2">Candidate 101, 103, 153 <Badge value="REQUIRE_APPROVAL" /> merge pending</li>
                <li>Candidate 149: keep · Candidate 150: keep · Candidate 152: keep</li>
                <li>Candidate 151: Verification Module</li>
                <li>{"Candidate 153 is also the Residual Side-effect Recovery proposal. The dual status must be resolved from source, not by assumption."}</li>
                <li className="font-bold" style={{ color: "var(--amber)" }}>
                  {"New candidate: not permitted. New engine: not permitted."}
                </li>
              </ul>
              <h3 className="font-extrabold text-lg mt-6 mb-3">
                {"Six Upgrades · all source reconciliation pending"}
              </h3>
              {UPGRADES.map((u) => (
                <div key={u} className="cg-inset p-4 mb-2.5 flex flex-wrap items-center gap-2">
                  <span className="font-bold flex-1">{u}</span>
                  <Badge value="NOT_VERIFIED" />
                  <span className="text-sm w-full" style={{ color: "var(--faint)" }}>
                    {"Scope must not change without the original specification"}
                  </span>
                </div>
              ))}
            </Card>

            <Card>
              <SectionHead icon={ICONS.layers} title={"Roadmap Phase 0–Phase 7"} />
              {ROADMAP.map(([phase, name, en], i) => (
                <div key={phase} className="flex gap-4 py-3.5" style={{ borderBottom: "1px solid var(--border)" }}>
                  <span className="mono flex h-10 w-10 flex-none items-center justify-center rounded-xl font-extrabold"
                    style={i === 0
                      ? { background: "var(--surface)", color: "var(--amber)", border: "1.5px solid var(--amber)" }
                      : { background: "var(--surface2)", color: "var(--accent)", border: "1px solid var(--border)" }}>
                    {i}
                  </span>
                  <div>
                    <p><span className="mono font-bold text-sm" style={{ color: "var(--faint)" }}>{phase}</span>{" "}
                      <span className="font-extrabold">{name}</span>
                      {i === 0 && <span className="text-sm font-bold ml-2" style={{ color: "var(--amber)" }}>{"blocked here"}</span>}</p>
                    <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>{en}</p>
                  </div>
                </div>
              ))}
            </Card>

            <Card>
              <SectionHead refCode="SECTION 14 · API ARCHITECTURE" title={"Proposed API contract and health"}
                lead={"Proposed API surface from the blueprint. This prototype implements the same lifecycle through internal actions; the /v1 contract is not a deployed public API. The SDK is never a trusted enforcement boundary."} />
              <div className="flex flex-wrap gap-2">
                {API_SURFACE.map((a) => (
                  <span key={a} className="mono text-sm font-semibold rounded-full px-3.5 py-2" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>{a}</span>
                ))}
              </div>
              <p className="text-base leading-relaxed mt-4" style={{ color: "var(--dim)" }}>
                Every endpoint requires versioning, authentication, tenant isolation, input validation, structured
                errors, rate limiting and relevant audit events. None of this is deployed yet; the contract above is
                the proposed blueprint surface.
              </p>
              <h3 className="font-extrabold text-lg mt-6 mb-3">{"Health · real app state"}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {([
                  ["identity", s.health.identity], ["policy", s.health.policy], ["enforcement", s.health.enforcement],
                  ["approval", s.health.approval], ["verifier", s.health.verifier],
                ] as Array<[string, boolean]>).map(([name, ok]) => (
                  <div key={name} className="cg-inset p-3.5 flex items-center gap-2">
                    <span className="inline-block h-2.5 w-2.5 rounded-full flex-none" style={{ background: ok ? "var(--green)" : "var(--red)" }} />
                    <span className="font-bold text-sm">{name}</span>
                  </div>
                ))}
                <div className="cg-inset p-3.5"><Badge value={s.health.operationalState} /></div>
              </div>
              <p className="text-sm mt-3" style={{ color: "var(--dim)" }}>
                Evidence {s.health.evidenceRecords} · chain {s.health.chainOk ? t("chainIntact") : t("chainBroken")} ·
                revocation uncertain: {String(s.health.revocationUncertain)}
              </p>
            </Card>

            <ConformanceHarness refresh={() => qc.invalidateQueries()} />

            <Card>
              <SectionHead icon={ICONS.registry} title="CIRCUITGUARD Developer Network"
                lead={"API documentation, SDKs, agent adapters, policy templates, integration sandbox, test harness, verification CLI, conformance suite, security checklists, migration documentation, sample applications."} />
              <h3 className="font-extrabold text-lg mb-2">{"Proposed conformance levels"}</h3>
              {([
                ["Integration Compatible", "Schema/API compatibility"],
                ["Enforcement Integrated", "Protected execution"],
                ["Assurance Verified", "Evidence tests"],
                ["Independently Assessed", "External assessment"],
              ] as Array<[string, string]>).map(([a, b], i) => (
                <div key={a} className="flex items-center gap-3 py-3" style={{ borderBottom: "1px solid var(--border)" }}>
                  <span className="mono flex h-8 w-8 flex-none items-center justify-center rounded-xl font-extrabold text-sm"
                    style={{ background: "var(--surface2)", color: "var(--accent)" }}>{i + 1}</span>
                  <p className="flex-1"><span className="font-extrabold">{a}</span>{" "}
                    <span className="text-sm" style={{ color: "var(--dim)" }}>· {b}</span></p>
                </div>
              ))}
              <p className="text-base font-bold mt-4" style={{ color: "var(--amber)" }}>
                {"Using an SDK is not security certification. Current conformance level: NONE, below Integration Compatible. The harness above checks internal mapping only."}
              </p>
            </Card>

            <Card>
              <SectionHead refCode="SECTION 16 · DEPLOYMENT AND OPERATIONAL SECURITY" title="Deployment and operational security"
                lead="Development, Testing, Staging, Production. This public prototype demo is not a production deployment." />
              <div className="flex flex-wrap gap-2">
                {["Signed builds", "Dependency provenance", "Least-privilege service accounts", "Network segmentation", "Secret management", "Workload isolation", "Secure configuration", "Backup encryption", "Restore testing", "Deployment audit", "Incident response", "Rollback controls"].map((c) => (
                  <span key={c} className="text-sm font-semibold rounded-full px-3.5 py-2" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>{c}</span>
                ))}
              </div>
              <p className="text-base leading-relaxed mt-4" style={{ color: "var(--dim)" }}>
                <b style={{ color: "var(--text)" }}>Trust separation:</b> policy administration, key management, execution
                enforcement, evidence custody and independent verification sit in separate trust boundaries, so one
                administrator cannot change policy, alter evidence and declare the altered evidence valid.
              </p>
            </Card>

            <Card>
              <SectionHead refCode="SECTION 23 · ARCHITECTURE DECISION REGISTER" title="Decision register" />
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
                {([
                  ["CIRCUITGUARD brand", "Preserved"], ["Core 10", "Preserved"], ["Candidate boundary", "1-153"],
                  ["New engine", "None"], ["Three-plane architecture", "Proposed baseline"],
                  ["Ten assurance layers", "Proposed baseline"], ["Separate agent identity", "Mandatory"],
                  ["Delegation attenuation", "Mandatory"], ["Complete mediation", "Mandatory"],
                  ["TOCTOU protection", "Mandatory"], ["Independent verification", "Mandatory"],
                  ["Evidence integrity", "Mandatory"], ["Recovery assurance", "Mandatory"],
                  ["TapeOut integration", "Optional"], ["BEM dependency", "None"],
                  ["Tokenomics", "Previous decisions preserved; token is never security authority"],
                  ["Trademark and domain", "Pending"],
                ] as Array<[string, string]>).map(([k, v], i) => (
                  <div key={k} className="flex flex-wrap gap-x-3 gap-y-0.5 px-4 py-3"
                    style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
                    <span className="font-bold flex-1">{k}</span>
                    <span className="text-sm font-semibold" style={{ color: v === "Pending" || v === "Proposed baseline" ? "var(--amber)" : "var(--dim)" }}>{v}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <SectionHead icon={ICONS.shield} title={"Governance and boundaries"} />
              <p className="text-base leading-relaxed" style={{ color: "var(--dim)" }}>
                {"Roles: Policy Administrator, Identity Administrator, Security Operator, Execution Operator, Evidence Custodian, Independent Verifier, Auditor. Policy changes are versioned and immutable; critical changes are reviewed; revocation history is preserved; rollback is audited; security claims must be evidence-backed; independent review is mandatory; critical invariant failure prohibits release."}
              </p>
              <ul className="text-base leading-relaxed mt-4 space-y-3">
                <li>· {"CIRCUITGUARD is not a chatbot, agent marketplace, orchestration platform, mere API gateway, mere monitoring tool, token-dependent authorization system, or custom cryptography laboratory."}</li>
                <li>· {"TapeOut integration is optional and removable: evidence checkpoint anchoring and public verification commitments only. Private identity and private keys never go on-chain. An on-chain hash alone does not prove an off-chain event."}</li>
                <li>· {"BEM dependency: none. Token ownership is never security authority."}</li>
                <li>· {"Data governance: tenant isolation enforced at data level, immutable policy versions, append-only evidence, no plaintext secrets."}</li>
                <li>· {"Cryptography: no custom primitives. Canonical serialization, standard signatures and hashing, authenticated encryption, KMS/HSM key custody, secure randomness, nonce plus expiry replay protection, versioned key rotation, cryptographic agility. The production profile freezes in Phase 0."}</li>
              </ul>
            </Card>
            </>)}
          </div>
        )}

        <footer className="cg-card p-6 mt-2">
          <div className="flex items-center gap-3">
            <CircuitMark size={40} />
            <p className="mono font-extrabold text-lg" style={{ letterSpacing: "0.16em" }}>CIRCUITGUARD</p>
          </div>
          <p className="font-extrabold mt-2">{t("slogan")}</p>
          <p className="text-sm font-semibold mt-1" style={{ color: "var(--dim)" }}>{t("category")}</p>
          <p className="text-base leading-relaxed mt-3">
            {"Authority must be earned. Every protected action must be enforced. Every consequential execution must produce verifiable evidence. Security failure must never silently become authorization. Independent verification remains separate from execution."}
          </p>
          <p className="text-base font-bold mt-3" style={{ color: "var(--amber)" }}>
            {"Public prototype demo with seeded test records and a shared demo boundary. Destructive admin actions are owner only. Master Blueprint consolidated · proposed design baseline, not yet source-verified, implemented for production, or independently audited. Phase 0 source reconciliation is pending. Release state NOT READY."}
          </p>
          <div className="mt-5">
            {confirmReset ? (
              <>
                <p className="text-base font-bold leading-relaxed mb-3" style={{ color: "var(--red)" }}>
                  Reset is owner only and clears every seeded test record, including scenario records, evidence, acceptance runs
                  and prototype signing keys, and reseeds the labelled baseline. Owner phone check marks and
                  Phase 0 reconciliation records are preserved. Release state stays NOT READY.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Btn danger full busy={resetM.isPending} label="Confirm reset seeded demo data, owner only"
                    onClick={() => { setConfirmReset(false); resetM.mutate(); }}>
                    {resetM.isPending ? t("working") : "Confirm reset"}
                  </Btn>
                  <Btn full label="Cancel reset" onClick={() => setConfirmReset(false)}>Cancel</Btn>
                </div>
              </>
            ) : (
              <Btn danger full label={t("reset")} onClick={() => setConfirmReset(true)}>
                {t("reset")}
              </Btn>
            )}
          </div>
        </footer>
      </main>

      {/* Floating gate dock: planes A, B, C, then Sections 17 and 03-25 */}
      <nav aria-label="CIRCUITGUARD planes" className="fixed bottom-0 left-0 right-0 z-40 pb-safe px-3">
        <div className="cg-dock mx-auto max-w-3xl rounded-[26px] px-2 py-2 grid grid-cols-5 gap-1.5 mb-2">
          {tabs.map(([id, label, code]) => {
            const active = tab === id;
            return (
              <button key={id} type="button" aria-label={`${code} ${label}`} aria-pressed={active} onClick={() => goTab(id)}
                className={`relative flex flex-col items-center gap-0.5 rounded-[20px] px-1 py-2.5 ${active ? "cg-tab-active" : ""}`}
                style={active ? undefined : { color: "var(--dim)", border: "1px solid transparent" }}>
                <span className="mono text-base font-extrabold leading-none" style={{ color: active ? "var(--accent)" : "var(--faint)" }}>{code}</span>
                <span className="text-xs font-extrabold leading-tight">{label}</span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full" style={{ background: active ? "var(--accent)" : "transparent", boxShadow: active ? "0 0 8px var(--accent)" : "none" }} />
                {id === "pipeline" && pendingApprovals.length > 0 && (
                  <span className="mono absolute top-1.5 right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-extrabold"
                    style={{ background: "var(--amber)", color: "#1a1200" }}>{pendingApprovals.length}</span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
