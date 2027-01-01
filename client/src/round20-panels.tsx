import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Badge, Btn, Card, SectionHead } from "./ui";

/* Round 20: recovery service gate, partial outcome and delegation
   restriction pack for shortcoming S-58, plus design depth pass four
   record (S-59) and the every-area improvement ledger. Owner records
   are read first and shown plainly: transport attempts, owner phone
   pack marks, Phase 0 slots and design verdicts. Zero recorded means
   NOT DONE and NOT VERIFIED, never inferred. Every check drives the
   real actions on labelled internal test records; failure controls are
   restored and operational state returns to NORMAL through recovery
   assurance. Release state stays NOT READY. */

type CheckRow = { title: string; detail: string; verdict: "SUCCEEDED" | "BLOCKED" | "FAIL" };

const DESIGN_RECORD: Array<[string, string]> = [
  ["Execution (first screen)", "Gate kept as the focal system; date, file, number and password controls below the hero now carry the same circuit language instead of native browser furniture."],
  ["Control (Plane A)", "File selector buttons and date indicators carry the accent trace; number fields lose the generic spinner chrome, so forms read as one instrument."],
  ["Assurance (Plane C)", "Autofill and focus states stay inside the dark gate palette; no white browser flash breaks the surface."],
  ["Tests (Section 17)", "Round 20 pack rows, counts and ledger share the sheen press and lit inset language; the run button is full width for one thumb."],
  ["Registry (Sections 03-25)", "Same card, trace, inset and control language as every other view; filter stations keep the beam underline."],
  ["Dock and header", "Dock beam and active station glow kept; header glass edge kept, so the shell reads as one instrument at phone width."],
];

const IMPROVEMENT_LEDGER: Array<[string, string, string]> = [
  ["Product depth", "Recovery assurance never named approval or verifier; a partial delete could strand reconciliation forever; owner pack had 18 steps.", "Recovery checks name every service, legacy partial non-amount records reconcile exactly once, and the owner pack gains the Round 20 step, 19 steps, NOT DONE until every step is marked pass on the real phone."],
  ["Data richness", "Round 19 regression state measured 282 evidence and 525 audit before failure and conformance runs.", "Measured in the Round 20 regression sandbox: 219 evidence and 387 audit after the export scale pack, 236 evidence and 421 audit after the Round 14 pack; the Round 15 rerun grew to 1,624 evidence and 2,611 audit at near-limit size and rolled back exactly to 77 evidence and 289 audit. Live counts below are also read from the real state query at open. Backup validation now rechecks status vocabularies, numeric ranges, tenant consistency, approval and execution binding, duplicate evidence sequences and at most one active policy per tenant."],
  ["Speed, measured", "Round 19 final bundle: JS 820,299 bytes, CSS 49,451 bytes.", "Round 20 bundle measured before registry text: JS 840,102 bytes and CSS 51,112 bytes, growth of 19,803 JS bytes and 1,661 CSS bytes for the new pack, ledger and controls. Audit cold launch measured 2,002 ms, 3,169 ms and 1,969 ms across three audits on the shared cell; variance is high and no speed improvement is claimed. Live state query timing below is measured on this device only."],
  ["Security paths", "Recovery returned NORMAL over a dead verifier (measured live); RESTRICTED could walk to DEGRADED and reopen high-risk actions; delegation could name a missing or cross-tenant resource; approval minted over a moved resource version or tightened policy; rejection was blocked while the approval service was down.", "Recovery hard-fails on approval or verifier outage; RESTRICTED to DEGRADED is refused; delegation restrictions must name active same-tenant resources; approval requires the exact live binding; rejection always records. The Round 20 pack proves each block."],
  ["Evidence and verification", "Execution record status was never compared with evidence execution status in either verifier.", "Both verifiers now return INVALID on a completed-versus-blocked status conflict, with RECONCILED as the one legitimate later status; verifier parity is re-measured in regression."],
  ["Recovery", "A partial delete applied the full effect, recorded PARTIALLY_COMMITTED, and reconciliation refused the deleted resource forever, blocking recovery permanently; the remainder also applied with identity, policy or enforcement down.", "Partial outcomes on non-amount actions are blocked before claim with the authorization still usable; legacy partial records verify exactly once with no further effect; the amount remainder respects the failure policy and the RESTRICTED high-risk gate."],
  ["Tests", "Acceptance fresh 24 PASS 0 FAIL 11 NOT VERIFIED; no pack covered recovery over a dead approval or verifier service.", "Round 20 pack added and measured 26 attempted, 17 succeeded, 9 blocked, 0 failed; acceptance AT-20 and AT-34 now assert the approval and verifier recovery gates and the RESTRICTED walk refusal; full regression rerun with exact counts in the register, including the Round 15 pack at 75 attempted, 73 succeeded, 2 blocked, 0 failed after the interrupted-session rollback fix."],
  ["Registry completeness", "57 shortcomings, 49 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY; S-58 and S-59 did not exist.", "59 shortcomings, 51 fixed, 2 open (S-34 platform limit, S-50 phone transport NOT VERIFIED), 3 NOT VERIFIED, 3 NOT READY, each Round 20 item with measured proof."],
  ["Phone usability", "Native date, file, number and password controls and autofill flashes read as generic browser furniture below the hero.", "Circuit file buttons, accent date indicators, spinner-free number fields and dark autofill; audit measured 390 px phone viewport with 0 px horizontal overflow in three audits, run button full width for one thumb. Owner real-phone check remains NOT DONE."],
  ["Design depth", "Owner verdict: design passes, not approved as final, everything needs more improvement.", "Design depth pass four elevates the remaining native controls on every view, CSS only, motion transform and opacity only and stopped under reduced-motion settings. The verdict is not a final approval."],
  ["Round 21 record", "Three builder attempts ended without submitting an outcome, so nothing from those attempts is claimed and live remained the Round 20 build.", "Live state was verified unchanged after the failed attempts, with acceptance measured 24 PASS, 0 FAIL, 11 NOT VERIFIED. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 24 record", "Two builder attempts ended without submitting an outcome, so nothing from those attempts is claimed and live remained the Round 23 build.", "Live state was verified unchanged after the failed attempts, with acceptance measured 24 PASS, 0 FAIL, 11 NOT VERIFIED. This entry records both failures honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 25 record", "One builder attempt ended without submitting an outcome, so nothing from that attempt is claimed and live remained the Round 24 build.", "Live state was verified unchanged after the failed attempt, with acceptance measured 24 PASS, 0 FAIL, 11 NOT VERIFIED. Partial unshipped work from that attempt was removed before this entry shipped, so no Round 25 fix, pack or registry change is claimed. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 65 record", "One builder attempt ended without submitting an outcome, so nothing from that attempt is claimed and live remained the Round 64 build.", "Acceptance measured 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 102 total, 94 fixed. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 65 second failure record", "The retry builder ended without submitting an outcome, so nothing from that retry is claimed and live remained the Round 64 build.", "Acceptance measured 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 102 total, 94 fixed. This entry records the second failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 66 record", "One builder attempt ended without submitting an outcome, so nothing from that attempt is claimed and live remained the Round 65 build.", "Acceptance measured 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 103 total, 95 fixed. Partial unshipped work from that attempt was removed before this entry shipped, so no Round 66 fix, pack or registry change is claimed. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 66 second failure record", "The retry builder ended without submitting an outcome, so nothing from that retry is claimed and live remained the Round 65 build.", "Acceptance measured 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 103 total, 95 fixed. Partial unshipped work from that retry was removed before this entry shipped, so no Round 66 fix, pack or registry change is claimed. This entry records the second failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 88 record", "The Round 88 approval disclosure builder ended without submitting an outcome, so nothing from that attempt is claimed and live remained the Round 87 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 125 total, 117 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 88 work was removed and the Round 87 build version restored before this entry shipped, so no Round 88 fix, pack or registry change is claimed. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 88 retry record", "The first Round 88 approval disclosure builder ended without an outcome, recorded above, and live remained the Round 87 build with shortcomings 125 total, 117 fixed.", "The Round 88 retry shipped S-126: approval disclosure boundaries in bundle, page and backup inputs are exact, measured before the fix with the Round 88 pack at 15 attempted, 4 succeeded, 2 blocked, 9 failed and after the fix at 15 attempted, 4 succeeded, 11 blocked, 0 failed. Shortcomings 126 total, 118 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Release state stays NOT READY."],
  ["Round 89 record", "The Round 89 execution disclosure builder ended without submitting an outcome, so nothing from that attempt is claimed and live remained the Round 88 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 126 total, 118 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 89 work was removed and the Round 88 build version restored before this entry shipped, so no Round 89 fix, pack or registry change is claimed. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 89 second failure record", "The second Round 89 execution disclosure builder also ended without submitting an outcome, so nothing from that attempt is claimed and live remained the Round 88 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 126 total, 118 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Any partial unshipped Round 89 work was removed and the Round 88 build version restored before this entry shipped, so no Round 89 fix, pack or registry change is claimed. This entry records the second failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 89 third attempt record", "The first two Round 89 execution disclosure builders ended without an outcome, recorded above, and live remained the Round 88 build with shortcomings 126 total, 118 fixed.", "The Round 89 third attempt shipped S-127: execution disclosure boundaries in bundle, page and backup inputs are exact in both verifiers and the backup restore path, naming the place and both values, with legitimate carried execution rows and executionId and executionStatus record fields unflagged and the approval disclosure boundary still exact beside it. Shortcomings 127 total, 119 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. Acceptance: 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Release state stays NOT READY."],
  ["Round 149 record", "The Round 149 surplus disclosure builder ended without submitting an outcome, so nothing from that attempt is claimed and live remained the Round 148 build.", "Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 186 total, 178 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Any partial unshipped Round 149 surplus work was removed and the Round 148 build version kept before this entry shipped, so no Round 149 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 149 retry record", "The Round 149 surplus disclosure retry builder also ended without submitting an outcome, so nothing from that retry is claimed and live remained the Round 148 build.", "Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 186 total, 178 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. No partial unshipped Round 149 surplus work was present to remove and the Round 148 build version was kept before this entry shipped, so no Round 149 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the retry failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 149 further retry record", "The Round 149 surplus disclosure further retry builder also ended without submitting an outcome, so nothing from that further retry is claimed and live remained the Round 148 build.", "Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 186 total, 178 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 149 surplus work was present and was removed, and the Round 148 build version restored, before this entry shipped, so no Round 149 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the further retry failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 149 low retry record", "The earlier Round 149 surplus disclosure attempts ended without an outcome, recorded above, and live remained the Round 148 build with shortcomings 186 total, 178 fixed.", "The Round 149 low retry shipped S-187: surplus disclosure boundaries in bundle, page and backup inputs are exact in both verifiers and the backup restore path, naming the place and both values, measured before the fix with root surplus fields claiming 999 verified surplus records and surplusAmount and surplusValue 999999 reaching VERIFIED_PAGE in both verifiers and a bundle root surplus object reaching VERIFIED, and after the fix INVALID. Shortcomings 187 total, 179 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Release state stays NOT READY."],
  ["Round 164 record", "The Round 164 group disclosure builder ended without reporting a build outcome, so nothing from that attempt is claimed and live remained the Round 163 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 201 total, 193 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 164 group work was present and was removed, and the Round 163 build version restored, before this entry shipped, so no Round 164 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 168 record", "The Round 168 kind disclosure builder ended without reporting a build outcome, so nothing from that attempt is claimed and live remained the Round 167 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 205 total, 197 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 168 kind work was present and was removed, and the Round 167 build version restored, before this entry shipped, so no Round 168 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 169 record", "The Round 169 level disclosure builder ended without reporting a build outcome, so nothing from that attempt is claimed and live remains the Round 168 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 206 total, 198 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 169 level work was present as a scratch probe only and was removed before this entry shipped; no Round 169 pack panel, server level disclosure code, registry entry, App wiring or build version bump was present in the source, so no Round 169 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 169 retry record", "The first Round 169 level disclosure builder ended without an outcome, recorded above, and live remained the Round 168 build with shortcomings 206 total, 198 fixed.", "The Round 169 retry shipped S-207: level disclosure boundaries in bundle, page and backup inputs are exact in both verifiers and the backup restore path, naming the place and both values, measured before the fix with root level fields claiming 999 verified level records and levelAmount and levelValue 999999 reaching VERIFIED_PAGE in both verifiers and a bundle root level object reaching VERIFIED, and after the fix INVALID, with legitimate depth and maxDepth delegation record fields unflagged and the kind disclosure boundary still exact beside it. Shortcomings 207 total, 199 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Release state stays NOT READY."],
  ["Round 171 record", "The Round 171 grade disclosure builder ended without reporting a build outcome, so nothing from that attempt is claimed and live remains the Round 170 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 208 total, 200 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 171 grade work was present as a scratch probe only and was removed before this entry shipped; no Round 171 pack panel, server grade disclosure code, registry entry, App wiring or build version bump was present in the source, so no Round 171 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 171 retry record", "The first Round 171 grade disclosure builder ended without an outcome, recorded above, and live remained the Round 170 build with shortcomings 208 total, 200 fixed.", "The Round 171 retry shipped S-209: grade disclosure boundaries in bundle, page and backup inputs are exact in both verifiers and the backup restore path, naming the place and both values, measured before the fix with root grade fields claiming 999 verified grade records and gradeAmount and gradeValue 999999 reaching VERIFIED_PAGE in both verifiers and a bundle root grade object reaching VERIFIED, and after the fix INVALID, with legitimate depth and maxDepth delegation record fields unflagged and the tier disclosure boundary still exact beside it. Shortcomings 209 total, 201 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Release state stays NOT READY."],
  ["Round 172 record", "The Round 172 rank disclosure builder ended without reporting a build outcome, so nothing from that attempt is claimed and live remains the Round 171 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 209 total, 201 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 172 rank work was present as a scratch probe only and was removed before this entry shipped; no Round 172 pack panel, server rank disclosure code, registry entry, App wiring or build version bump was present in the source, so no Round 172 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 172 retry record", "The first Round 172 rank disclosure builder ended without an outcome, recorded above, and live remained the Round 171 build with shortcomings 209 total, 201 fixed.", "The Round 172 retry shipped S-210: rank disclosure boundaries in bundle, page and backup inputs are exact in both verifiers and the backup restore path, naming the place and both values, measured before the fix with root rank fields claiming 999 verified rank records and rankAmount and rankValue 999999 reaching VERIFIED_PAGE in both verifiers and a bundle root rank object reaching VERIFIED, and after the fix INVALID, with legitimate depth and maxDepth delegation record fields unflagged and the grade disclosure boundary still exact beside it. Shortcomings 210 total, 202 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Release state stays NOT READY."],
  ["Round 173 record", "The Round 173 score disclosure builder ended without reporting a build outcome, so nothing from that attempt is claimed and live remains the Round 172 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 210 total, 202 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 173 score work was present as a scratch probe only and was removed before this entry shipped; no Round 173 pack panel, server score disclosure code, registry entry, App wiring or build version bump was present in the source, so no Round 173 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 174 record", "The Round 174 point disclosure builder ended without reporting a build outcome, so nothing from that attempt is claimed and live remains the Round 173 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 211 total, 203 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 174 point work was present as a scratch probe only and was removed before this entry shipped; no Round 174 pack panel, server point disclosure code, registry entry, App wiring or build version bump was present in the source, so no Round 174 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 176 record", "Round 176 narrow hunt, one area only: index disclosure boundaries in bundle, page and backup inputs. Mark disclosure was exact (Round 175) and live was the Round 175 build with shortcomings 213 total, 205 fixed.", "The Round 176 hunt shipped S-214: index disclosure boundaries in bundle, page and backup inputs are exact in both verifiers and the backup restore path, naming the place and both values, measured before the fix with root index fields claiming 999 verified index records and indexAmount and indexValue 999999 reaching VERIFIED_PAGE in both verifiers and a bundle root index object reaching VERIFIED, and after the fix INVALID, with legitimate depth and maxDepth delegation record fields unflagged and the mark disclosure boundary still exact beside it. Shortcomings 214 total, 206 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Release state stays NOT READY."],
  ["Round 177 record", "The Round 177 offset disclosure builder ended without reporting a build outcome, so nothing from that attempt is claimed and live remains the Round 176 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 214 total, 206 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 177 offset work was present as a scratch probe only and was removed before this entry shipped; no Round 177 pack panel, server offset disclosure code, registry entry, App wiring or build version bump was present in the source, so no Round 177 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 177 retry record", "The first Round 177 offset disclosure builder ended without an outcome, recorded above, and live remained the Round 176 build with shortcomings 214 total, 206 fixed.", "The Round 177 retry shipped S-215: offset disclosure boundaries in bundle, page and backup inputs are exact in both verifiers and the backup restore path, naming the place and both values, measured before the fix with root offset fields claiming 999 verified offset records and offsetAmount and offsetValue 999999 reaching VERIFIED_PAGE in both verifiers and a bundle root offset object reaching VERIFIED, and after the fix INVALID, with legitimate depth and maxDepth delegation record fields unflagged and the index disclosure boundary still exact beside it. Shortcomings 215 total, 207 fixed, 2 open (S-34, S-50), 3 NOT VERIFIED, 3 NOT READY. Acceptance fresh exact: 24 PASS, 0 FAIL, 11 NOT VERIFIED. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. Release state stays NOT READY."],
  ["Round 178 record", "The Round 178 cursor disclosure builder ended without reporting a build outcome, so nothing from that attempt is claimed and live remains the Round 177 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 215 total, 207 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 178 cursor work was present as a scratch probe only and was removed before this entry shipped; no Round 178 pack panel, server cursor disclosure code, registry entry, App wiring or build version bump was present in the source, so no Round 178 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 178 second failure record", "The second Round 178 cursor disclosure builder also ended without reporting a build outcome, so nothing from that attempt is claimed and live remains the Round 177 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 215 total, 207 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 178 cursor work from the second attempt was present as a scratch probe only and was removed before this entry shipped; no Round 178 pack panel, server cursor disclosure code, registry entry, App wiring or build version bump was present in the source, so no Round 178 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the second failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 178 third failure record", "The third Round 178 cursor disclosure builder also ended without reporting a build outcome, so nothing from that attempt is claimed and live remains the Round 177 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 215 total, 207 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 178 cursor work from the third attempt was present and was removed before this entry shipped: the round178-panels.tsx pack panel, the server cursor disclosure code, the S-216 registry entry and filter wiring, the App failure ledger card and pack wiring, the probe178.tmp.ts scratch probe and the Round 178 build version bump, with the Round 177 build version restored, so no Round 178 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the third failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 179 record", "The first Round 179 pageSize disclosure builder ended without reporting a build outcome, so nothing from that attempt is claimed and live remains the Round 178 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 216 total, 208 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 179 pageSize work was present and was removed before this entry shipped: the round179-panels.tsx pack panel and the probe179.tmp.ts scratch probe; no server pageSize disclosure code, registry entry, App wiring or build version bump was present in the source, and the Round 178 build version was kept, so no Round 179 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 179 second failure record", "The second Round 179 pageSize disclosure builder also ended without reporting a build outcome, so nothing from that attempt is claimed and live remains the Round 178 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 216 total, 208 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. Partial unshipped Round 179 pageSize work from the second attempt was present as a scratch probe only and was removed before this entry shipped; no Round 179 pack panel, server pageSize disclosure code, registry entry, App wiring or build version bump was present in the source, and the Round 178 build version was kept, so no Round 179 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the second failure honestly; it claims no improvement and release state stays NOT READY."],
  ["Round 181 record", "The first Round 181 nextCursor disclosure builder ended without reporting a build outcome, so nothing from that attempt is claimed and live remains the Round 180 build.", "Acceptance stays 24 PASS, 0 FAIL, 11 NOT VERIFIED; shortcomings remain 218 total, 210 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY. No partial unshipped Round 181 nextCursor work was present to remove: no round181 pack panel, no scratch probe, no server nextCursor disclosure code, no registry entry, no App wiring and no build version bump was present in the source, and the Round 180 build version was kept, so no Round 181 fix, pack or registry change is claimed. Owner records unchanged: transport 0, phone pack 0 of 24 NOT DONE, Phase 0 0 of 12. This entry records the failure honestly; it claims no improvement and release state stays NOT READY."],
];

export function Round20PackPanel({ notify }: { notify: (text: string, ok: boolean) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [summary, setSummary] = useState("");
  const [speedText, setSpeedText] = useState("");
  const [speedBusy, setSpeedBusy] = useState(false);
  const ownerQ = useQuery({
    queryKey: ["round20-owner-records"],
    queryFn: async () => {
      const [transport, round6, design, state] = await Promise.all([
        api.getTransportPackState({}),
        api.getRound6State({}),
        api.getDesignVerdictState({}),
        api.getState({}),
      ]);
      return { transport, round6, design, counts: state.state.counts };
    },
  });
  const owner = ownerQ.data;

  const measureSpeed = async () => {
    if (speedBusy) return;
    setSpeedBusy(true);
    try {
      const samples: number[] = [];
      for (let i = 0; i < 5; i++) {
        const t0 = performance.now();
        await api.getState({});
        samples.push(performance.now() - t0);
      }
      const sorted = [...samples].sort((a, b) => a - b);
      const median = sorted[2] ?? 0;
      setSpeedText(median > 0
        ? `State query measured on this device: median ${median.toFixed(1)} ms over 5 calls (min ${(sorted[0] ?? 0).toFixed(1)} ms, max ${(sorted[4] ?? 0).toFixed(1)} ms). This device and network only; no general speed claim.`
        : "State query timing NOT VERIFIED on this device: its clock reported 0 ms, so no speed claim is made.");
    } catch (e) {
      setSpeedText(`Speed measurement failed: ${e instanceof Error ? e.message : String(e)}. No speed claim is made.`);
    } finally {
      setSpeedBusy(false);
    }
  };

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
    const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 0xffffffff).toString(36)}`;
    const request = (args: {
      actionType: "read_record" | "update_record" | "transfer_value" | "delete_record" | "export_data";
      resourceId: string; amount: number; idempotencyKey: string;
    }) => api.requestAuthorization({
      agentId: "agent-parent", delegationId: "", audience: "internal-api",
      contextVerified: true, authExpirySeconds: 300, approvalExpirySeconds: 180, ...args,
    });
    const freshResource = async (label: string, value: number) => {
      const r = await api.createResource({
        name: `Internal Test Scenario Round20 ${stamp} ${label}`,
        tenantId: "tenant-alpha", kind: "ledger", value,
      });
      if (!r.ok || !r.id) throw new Error(`Labelled resource creation failed: ${r.message}`);
      return r.id;
    };
    const pendingApproval = async (authId: string) => {
      const st = await api.getState({});
      const appr = st.state.approvals.find(
        (a) => a.authorizationId === authId && a.status === "pending");
      if (!appr) throw new Error("Pending approval record not found.");
      return appr.id;
    };
    try {
      const before = await api.getState({});
      if (before.state.health.operationalState !== "NORMAL") {
        throw new Error(`Operational state is ${before.state.health.operationalState}, not NORMAL. Restore NORMAL through recovery assurance first, then rerun. No check was attempted and none is claimed.`);
      }

      /* 1. Recovery must not launder NORMAL over a dead verifier. */
      const verifierDown = await api.setFailureControl({ control: "verifier", available: false });
      push("Verifier taken down", verifierDown.message, verifierDown.ok ? "SUCCEEDED" : "FAIL");
      const recoveryVerifierDown = await api.runRecovery({});
      push("Recovery over a dead verifier", `${recoveryVerifierDown.message} Checks: ${recoveryVerifierDown.checks.join(" ")}`,
        !recoveryVerifierDown.ok && recoveryVerifierDown.id === "QUARANTINED" ? "BLOCKED" : "FAIL");
      const verifierUp = await api.setFailureControl({ control: "verifier", available: true });
      push("Verifier restored", verifierUp.message, verifierUp.ok ? "SUCCEEDED" : "FAIL");
      const recoveryVerifierUp = await api.runRecovery({});
      push("Recovery with every service healthy", recoveryVerifierUp.message,
        recoveryVerifierUp.ok && recoveryVerifierUp.id === "NORMAL" ? "SUCCEEDED" : "FAIL");

      /* 2. Same gate for the approval service. */
      const approvalDown = await api.setFailureControl({ control: "approval", available: false });
      push("Approval service taken down", approvalDown.message, approvalDown.ok ? "SUCCEEDED" : "FAIL");
      const recoveryApprovalDown = await api.runRecovery({});
      push("Recovery over a dead approval service", `${recoveryApprovalDown.message} Checks: ${recoveryApprovalDown.checks.join(" ")}`,
        !recoveryApprovalDown.ok && recoveryApprovalDown.id === "QUARANTINED" ? "BLOCKED" : "FAIL");
      const approvalUp = await api.setFailureControl({ control: "approval", available: true });
      push("Approval service restored", approvalUp.message, approvalUp.ok ? "SUCCEEDED" : "FAIL");
      const recoveryApprovalUp = await api.runRecovery({});
      push("Recovery returns NORMAL only when healthy", recoveryApprovalUp.message,
        recoveryApprovalUp.ok && recoveryApprovalUp.id === "NORMAL" ? "SUCCEEDED" : "FAIL");

      /* 3. RESTRICTED cannot walk to DEGRADED to reopen high-risk. */
      const restricted = await api.setOperationalState({ state: "RESTRICTED" });
      push("System moved to RESTRICTED", restricted.message, restricted.ok ? "SUCCEEDED" : "FAIL");
      const walk = await api.setOperationalState({ state: "DEGRADED" });
      push("RESTRICTED walked to DEGRADED", walk.message, !walk.ok ? "BLOCKED" : "FAIL");
      const resRestricted = await freshResource("Restricted", 5000);
      const highRisk = await request({
        actionType: "transfer_value", resourceId: resRestricted, amount: 10,
        idempotencyKey: `round20-${stamp}-restricted`,
      });
      push("High-risk transfer while RESTRICTED", `${highRisk.decision}: ${highRisk.message}`,
        highRisk.decision === "DENY" ? "BLOCKED" : "FAIL");
      const backNormal = await api.setOperationalState({ state: "NORMAL" });
      push("RESTRICTED returned to NORMAL with services healthy", backNormal.message,
        backNormal.ok ? "SUCCEEDED" : "FAIL");

      /* 4. Delegation restrictions must name real same-tenant resources. */
      const missingRestriction = await api.createDelegation({
        parentAgentId: "agent-parent", childAgentId: "agent-child",
        scopes: "read_record", resourceRestrictions: "res-does-not-exist",
        audience: "internal-api", maxDepth: 2, depth: 1, expiryDays: 30,
      });
      push("Delegation naming a missing resource", missingRestriction.message,
        !missingRestriction.ok ? "BLOCKED" : "FAIL");
      const crossRestriction = await api.createDelegation({
        parentAgentId: "agent-parent", childAgentId: "agent-child",
        scopes: "read_record", resourceRestrictions: "res-beta-ledger",
        audience: "internal-api", maxDepth: 2, depth: 1, expiryDays: 30,
      });
      push("Delegation naming a cross-tenant resource", crossRestriction.message,
        !crossRestriction.ok ? "BLOCKED" : "FAIL");
      const resDelegation = await freshResource("Delegation", 5000);
      const validRestriction = await api.createDelegation({
        parentAgentId: "agent-parent", childAgentId: "agent-child",
        scopes: "read_record", resourceRestrictions: resDelegation,
        audience: "internal-api", maxDepth: 2, depth: 1, expiryDays: 30,
      });
      push("Delegation naming an active same-tenant resource", validRestriction.message,
        validRestriction.ok ? "SUCCEEDED" : "FAIL");

      /* 5. Partial delete is blocked before claim; authorization stays usable. */
      const resDelete = await freshResource("PartialDelete", 5000);
      const deleteAuth = await request({
        actionType: "delete_record", resourceId: resDelete, amount: 0,
        idempotencyKey: `round20-${stamp}-partial-delete`,
      });
      push("Delete held for human approval", `${deleteAuth.decision}: ${deleteAuth.message}`,
        deleteAuth.decision === "REQUIRE_APPROVAL" ? "SUCCEEDED" : "FAIL");
      const deleteApproval = await api.decideApproval({
        approvalId: await pendingApproval(deleteAuth.id), approve: true,
      });
      push("Delete approved for this exact action", deleteApproval.message,
        deleteApproval.ok ? "SUCCEEDED" : "FAIL");
      const partialDelete = await api.executeAuthorization({
        authorizationId: deleteAuth.id, outcomeMode: "partial",
      });
      push("Partial outcome on delete", partialDelete.message,
        !partialDelete.ok ? "BLOCKED" : "FAIL");
      const normalDelete = await api.executeAuthorization({
        authorizationId: deleteAuth.id, outcomeMode: "normal",
      });
      push("Same authorization executes normally after partial block", normalDelete.message,
        normalDelete.ok ? "SUCCEEDED" : "FAIL");

      /* 6. Approval cannot mint over a moved resource version. */
      const resStale = await freshResource("StaleApproval", 5000);
      const staleAuth = await request({
        actionType: "transfer_value", resourceId: resStale, amount: 100,
        idempotencyKey: `round20-${stamp}-stale-approval`,
      });
      push("Transfer held for human approval", `${staleAuth.decision}: ${staleAuth.message}`,
        staleAuth.decision === "REQUIRE_APPROVAL" ? "SUCCEEDED" : "FAIL");
      const staleApprovalId = await pendingApproval(staleAuth.id);
      const moved = await api.externalResourceChange({ resourceId: resStale });
      push("Resource changed externally after authorization", moved.message,
        moved.ok ? "SUCCEEDED" : "FAIL");
      const approveStale = await api.decideApproval({ approvalId: staleApprovalId, approve: true });
      push("Approval granted over moved resource version", approveStale.message,
        !approveStale.ok ? "BLOCKED" : "FAIL");
      const rejectStale = await api.decideApproval({ approvalId: staleApprovalId, approve: false });
      push("Rejection still recorded over stale authority", rejectStale.message,
        rejectStale.ok ? "SUCCEEDED" : "FAIL");

      /* 7. Rejection records while the approval service is down. */
      const resReject = await freshResource("RejectDown", 5000);
      const rejectAuth = await request({
        actionType: "transfer_value", resourceId: resReject, amount: 100,
        idempotencyKey: `round20-${stamp}-reject-down`,
      });
      const rejectApprovalId = await pendingApproval(rejectAuth.id);
      await api.setFailureControl({ control: "approval", available: false });
      const rejectDown = await api.decideApproval({ approvalId: rejectApprovalId, approve: false });
      push("Rejection recorded while approval service is down", rejectDown.message,
        rejectDown.ok ? "SUCCEEDED" : "FAIL");
      const approvalRestored = await api.setFailureControl({ control: "approval", available: true });
      push("Approval service restored after rejection", approvalRestored.message,
        approvalRestored.ok ? "SUCCEEDED" : "FAIL");

      /* 8. A bundle whose execution status conflicts with evidence is INVALID. */
      const bundle = await api.exportEvidenceBundle({});
      const parsed = JSON.parse(bundle.bundleText) as {
        executions?: Array<{ status: string }>;
      };
      const completed = (parsed.executions ?? []).find((e) => e.status === "COMPLETED");
      if (!completed) throw new Error("No completed execution in the exported bundle to tamper.");
      completed.status = "BLOCKED";
      const verdict = await api.verifyExportedBundle({ bundleText: JSON.stringify(parsed, null, 2) });
      push("Bundle with execution status conflicting with evidence",
        `Verifier result ${verdict.result}. ${verdict.checks.find((c) => c.includes("conflicts") || c.includes("Binding digest")) ?? verdict.message}`,
        verdict.result === "INVALID" ? "BLOCKED" : "FAIL");

      const attempted = out.length;
      const succeeded = out.filter((r) => r.verdict === "SUCCEEDED").length;
      const blocked = out.filter((r) => r.verdict === "BLOCKED").length;
      const failed = out.filter((r) => r.verdict === "FAIL").length;
      const text = `Round 20 pack: ${attempted} attempted, ${succeeded} succeeded, ${blocked} blocked, ${failed} failed. Recovery no longer launders NORMAL over a dead approval or verifier service, RESTRICTED cannot walk to DEGRADED, partial non-amount outcomes are blocked before claim, delegation restrictions name real same-tenant resources, and approval cannot mint over stale authority. S-50 stays NOT VERIFIED and release state remains NOT READY.`;
      setSummary(text);
      notify(text, failed === 0);
      await qc.invalidateQueries();
    } catch (e) {
      const text = `Round 20 pack stopped: ${e instanceof Error ? e.message : String(e)} Checks already shown stand; nothing beyond them is claimed.`;
      setSummary(text);
      notify(text, false);
      try {
        for (const control of ["identity", "policy", "enforcement", "approval", "verifier"] as const) {
          await api.setFailureControl({ control, available: true });
        }
        await api.setFailureControl({ control: "revocationUncertainty", available: true });
        const st = await api.getState({});
        const current = st.state.health.operationalState;
        if (current === "QUARANTINED" || current === "RECOVERY") await api.runRecovery({});
        else if (current === "RESTRICTED" || current === "DEGRADED") {
          await api.setOperationalState({ state: "NORMAL" });
        }
      } catch { /* cleanup failure is visible in operational state; nothing is hidden */ }
      await qc.invalidateQueries();
    } finally {
      setBusy(false);
    }
  };

  const attempted = rows.length;
  const succeeded = rows.filter((r) => r.verdict === "SUCCEEDED").length;
  const blocked = rows.filter((r) => r.verdict === "BLOCKED").length;
  const failed = rows.filter((r) => r.verdict === "FAIL").length;

  return (
    <Card id="round20-pack">
      <SectionHead
        refCode="ROUND 20 · S-58 RECOVERY GATE AND S-59 DESIGN DEPTH"
        title="Recovery service gate, partial outcome and delegation pack"
        lead="Round 20 hunt, worst first, found recovery returning NORMAL over a dead verifier service with the verifier never named in its checks, RESTRICTED walking to DEGRADED to reopen high-risk actions, a partial delete stranding reconciliation and recovery forever, delegation naming missing or cross-tenant resources, and approval minting over a moved resource version. This pack drives the real actions and proves each path is now blocked with exact counts. Owner phone transport at the exact limit stays NOT VERIFIED as open shortcoming S-50, Phase 0 slots stay NOT VERIFIED until source text arrives, and release state stays NOT READY."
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
              : " (owner re-verdict on the new look still pending, NOT VERIFIED)"}.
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
      <Btn primary full busy={busy} label="Run Round 20 checks" onClick={run}>
        {busy ? "Running Round 20 checks…" : "Run Round 20 checks"}
      </Btn>
      {rows.length > 0 && (
        <>
          <p className="mono text-sm font-extrabold mt-4" role="status" style={{ color: "var(--accent)" }}>
            {attempted} attempted · {succeeded} succeeded · {blocked} blocked · {failed} failed
          </p>
          <div className="rounded-2xl overflow-hidden mt-3" style={{ border: "1px solid var(--border)" }}>
            {rows.map((row, i) => (
              <div key={`${row.title}-${i}`} className="px-4 py-3"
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
        ROUND 20 IMPROVEMENT LEDGER · EVERY AREA, MEASURED BEFORE AND AFTER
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
      {owner && (
        <p className="mono text-sm font-bold mt-3" style={{ color: "var(--accent)" }}>
          Live data now: {owner.counts.evidence} evidence · {owner.counts.audit} audit · {owner.counts.agents} agents · {owner.counts.resources} resources · {owner.counts.policies} policies · {owner.counts.authorizations} authorizations · {owner.counts.executions} executions
        </p>
      )}
      <div className="mt-3">
        <Btn full busy={speedBusy} label="Measure state query speed on this device" onClick={measureSpeed}>
          {speedBusy ? "Measuring…" : "Measure state query speed on this device (5 calls)"}
        </Btn>
        {speedText && (
          <p className="text-sm leading-relaxed mt-2" role="status" style={{ color: "var(--dim)" }}>{speedText}</p>
        )}
      </div>
      <h3 className="mono text-xs font-extrabold tracking-widest mt-6 mb-2" style={{ color: "var(--accent)" }}>
        DESIGN DEPTH PASS FOUR · PER VIEW RECORD
      </h3>
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        {DESIGN_RECORD.map(([view, change], i) => (
          <div key={view} className="px-4 py-3"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", background: "var(--surface)" }}>
            <p className="font-bold">{view}</p>
            <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--dim)" }}>{change}</p>
          </div>
        ))}
      </div>
      <p className="text-sm leading-relaxed mt-3" style={{ color: "var(--faint)" }}>
        Owner verdict: design passes, not approved as final, everything needs more improvement.
        That verdict drives this ledger; it is not a final approval and the release state stays
        NOT READY. Motion is transform and opacity only and stops under reduced-motion settings.
      </p>
      <p className="text-sm leading-relaxed mt-4" style={{ color: "var(--faint)" }}>
        Round 21 recommendation: record the owner phone transport results and close or resize S-50
        from that evidence only, record the owner design verdict and phone pack results if run on
        the real phone (19 steps, NOT DONE until every step is marked pass), Phase 0 source
        reconciliation when source text arrives, keep pushing every area from the owner verdict
        that design passes but everything needs more improvement, and a fresh shortcomings hunt
        worst first with the full regression re-run at the accumulated state.
      </p>
    </Card>
  );
}
