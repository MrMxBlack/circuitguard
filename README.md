# CIRCUITGUARD

Trust Nothing. Verify Everything.

CIRCUITGUARD checks whether an AI agent is allowed to take a consequential
action, controls how that action runs, and keeps evidence that can be
verified independently. Where every action must earn its authority.

Repository: https://github.com/MrMxBlack/circuitguard
Website: https://mrmxblack.github.io/circuitguard/ (the static site in
`docs/`, published with GitHub Pages from this repository).

## Read this first

This is a public prototype demo. It is not a production security product.

- Release state: **NOT READY**
- Not source verified. The original Core 10 definitions, Candidate Registry
  1 to 153, INV-01 to INV-12 and the Six Upgrade specifications are still
  pending Phase 0 source reconciliation (0 of 12 recorded).
- Not independently audited. No independent security review has happened.
- Every record in the demo is a seeded internal test record created by the
  system. There are no real customers and no real agent traffic.
- No wallet, seed phrase, private key or token purchase is involved. Token
  ownership is never security authority. BEM dependency is none. TapeOut
  integration is optional and removable.
- No license file is included in this repository.

## The numbers, as they stand

| Measure | Exact state |
| --- | --- |
| Build | prototype-1.0.0-round202-blueprint-v1.0 |
| Acceptance AT-01 to AT-35, fresh run | 24 PASS, 0 FAIL, 11 NOT VERIFIED |
| Shortcomings register | 240 total, 232 fixed, 2 open, 3 NOT VERIFIED, 3 NOT READY |
| Core components | Core 10, no new engine, no new candidate |
| Assurance layers | SAL-01 to SAL-10 |
| Threat baseline | TG-01 to TG-10 |
| Candidate registry boundary | 1 to 153, reconciliation pending |
| Owner phone check pack | 0 of 24 marked, NOT DONE |
| Owner phone transport measurements | 0 |
| Phase 0 source reconciliation | 0 of 12 recorded |
| Server actions inventoried | 83: 29 read, 14 guided demo writes, 40 owner only destructive admin |

The 11 NOT VERIFIED acceptance tests are AT-15, AT-16, AT-17, AT-18, AT-22,
AT-24, AT-27, AT-28, AT-30, AT-33 and AT-35. They need production key
custody, a production backup system, exercised scenario records, release
regression and independent review. They are reported as NOT VERIFIED, never
as a fake pass. The full table is in
`documentation/ACCEPTANCE-AT01-35.md`.

## Run the website

The website in `docs/` is plain HTML, CSS and JavaScript. No build step.

```sh
python3 -m http.server 8000 --directory docs
```

Then open http://localhost:8000 in a browser.

On GitHub Pages the same `docs/` folder is the published site. The guided
demo and the evidence verification on that site run in your local browser
only. Pages has no server, so nothing on the website enforces anything, and
the site says so where the demo runs. The demo shows the decision logic and
the evidence chain honestly; it does not claim server enforcement.

## Run the full application

`client/` and `server/` are the exact source of the working prototype:
a React client, typed server actions, and the SQLite schema in
`server/src/schema.ts` with migrations in `drizzle/`.

The application runs inside the Muse space runtime, which provides the
`@hatch/space-sdk` package, the action transport, the per space database
and the verified viewer signal behind the visitor boundary. That runtime is
not part of this repository and is not on npm, so the full application does
not build standalone from this repo alone. The source is published complete
for reading, review and audit. Nothing was removed to make it public:
destructive admin actions are owner only and enforced on the server from
the verified viewer signal, while read views, verification and guided
scenarios stay open to visitors in the shared demo.

## What is in here

- `docs/` the static website: full core content, guided demo, local
  evidence verification, registry search, real screenshots of the product.
- `client/` the full client source, every round panel included.
- `server/` the full server action source and schema.
- `drizzle/` the 13 SQL migrations and the migration journal.
- `documentation/` architecture, blueprint summary, the full shortcomings
  register, the acceptance table and the publish readiness record.
- `data/seeded-demo.json` the seeded internal test records, labelled.
- `MANIFEST.md` every file in this package with exact bytes.
- `SECRET-SCAN.md` the secret scan over exactly this package.

The local database, build output, audit scratch, sync metadata and any
credential are not in this package.

## How it is put together

Three planes. Authority, enforcement and proof stay separate, and no
component may exceed its own authority boundary.

- **A, Control Plane.** Identity, delegation and policy. C01 Policy
  Compiler, C02 Circuit Identity, C04 Stateful Policy, C06 Human Approval,
  C10 Policy Lifecycle. The compiler cannot grant permission. Identity
  cannot create permission.
- **B, Execution Plane.** C03 Deterministic Execution, C05 Agent
  Interception Gateway, C07 Execution Enforcement. The gateway is the only
  execution path. Direct execution with no authorization is blocked and
  written to evidence.
- **C, Assurance Plane.** C08 Evidence / Receipt, C09 Replay /
  Verification. Evidence cannot be its own sole verifier. The verifier
  cannot authorize execution.

Decisions are ALLOW, DENY, REQUIRE_APPROVAL and INDETERMINATE. Untrusted
context creates no authority and blocks as INDETERMINATE. An authorization
is bound to one exact action and one resource version, expires in five
minutes, and can be used exactly once. A resource change between
authorization and execution fails revalidation. High risk actions hold for
a human decision bound to that exact action, and approval can never be
reused.

More detail: `documentation/ARCHITECTURE.md` and
`documentation/BLUEPRINT.md`.

## Status and what is still missing

Phase 0 is where this project is blocked: source reconciliation of the
original definitions. After that come the production cryptographic profile
with KMS/HSM key custody, privacy and jurisdictional review, trademark and
domain review, a real phone check by the owner, and independent security
review. Until those are done the release state stays NOT READY, and this
repository will keep saying so.

Security claims here are evidence backed or they are not made. If you find
a claim in this repo that the code and the records do not support, that is
a defect worth reporting in the repository issues.
