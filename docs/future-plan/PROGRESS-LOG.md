# Gekkabijin — Future-Plan Progress Log

**Document:** `docs/future-plan/PROGRESS-LOG.md`

Chronological record of significant product-direction changes and progress.
Maintainers add an entry whenever a future-plan item is researched, approved,
started, completed, deferred or rejected, and when a decision changes the
product direction.

This log records direction, not technical implementation detail — implementation
evidence lives in stage reports under `docs/reports/`.

---

## 2026-11-29 — WO-00 completed (baseline verification and clean restart)

- The original UI/UX baseline archive was verified against its recorded
  SHA-256; the repository direction shifted from continuing the previously
  reported but undelivered Stage B work to a clean restart on the verified
  baseline.
- The central domain lesson was settled and carried forward: menstrual-period
  **observations** are not the same thing as **complete periods**; partial records
  are valid and must be preserved; boundaries are only ever explicit user
  assertions; missing days are never interpreted.
- Estimate rules settled: ≥3 eligible intervals; mean for 3–4 with min–max range;
  median for 5–6 with Type-7 IQR; outward rounding; half-day ties toward the later
  date; anchor = most recent explicit start; expired windows are not shown.
- Decision that the previously reported production code is not accepted as
  baseline (no complete deliverable was ever received).

## 2026-11-30 — WO-01 D-05 clarification: bleeding is an observation; menstruation is a classification

- The owner approved the foundational distinction between bleeding observations
  and menstrual-period classifications (D-05): a user can record bleeding or
  spotting without claiming it is menstruation; cycle calculations operate only on
  explicitly classified menstrual events; unclassified or non-menstrual bleeding
  never enters any cycle calculation.
- The broader bleeding-event platform was explicitly deferred: current scope is
  menstrual-cycle journaling; future expansion is documented, not implemented.
- Related decisions recorded: D-03 (typical-length preferences removed), D-04
  (explicit duplicate/invalid rejection), D-06 (calendar/touch-target
  corrections), D-07 (section-level history, no personal data in URLs), D-08
  (estimate window status semantics).

## 2026-11-30 — WO-01 Stage A: foundation established

- GitHub repository initialized from the verified baseline (`main`); Stage A work
  on `progress` (see `docs/reports/WO-01-STAGE-A-COMPLETION-REPORT.md`).
- Stage A specifications written: architecture baseline, domain model
  (observations vs. classifications vs. boundary assertions; the twelve required
  scenarios), calculation specification (all worked examples verified by
  `scripts/verify-spec-examples.mjs`), validation specification, comprehensive
  test plan, decision register (D-01…D-12 plus open items), and this future-plan
  folder.
- Future direction registered: F-001 bleeding-event journal (Documented, not
  approved), F-002 contextual records, F-003 appointment-preparation summary,
  F-004 safety-oriented guidance (Research needed).
- Next direction decision: owner acceptance of Stage A, then a Stage B work order
  for the pure domain implementation.

## 2026-11-30 — Publication authorization: repository public, GPL-3.0-only

- The owner authorized publishing the completed Stage A work to GitHub and
  superseded D-10's private-repository requirement: the repository remains
  public.
- Project licence fixed as GPL-3.0-only (SPDX): full GNU GPL version 3 text
  added as `LICENSE`, `package.json` declares the SPDX identifier, and the
  README licence section was updated. No prior project licence existed;
  O-02 (licence) and O-04 (visibility) are resolved.
- `main` and `progress` published to GitHub. `progress` was not merged into
  `main`: Stage A remains subject to independent review and formal owner
  acceptance.
- At publication time the then-available API-based connection transferred text
  sources only, so the 15 binary baseline files were initially excluded
  (O-03 open) and the local single baseline commit was published as a short
  sequence of size-bounded commits with a byte-identical final tree. *(This
  described the publication-time state; the binaries were restored later the
  same day by WO-01A, which resolved O-03.)*

## 2026-11-30 — WO-01A: Stage A audit corrections applied

- The independent Stage A audit was addressed on the `progress` branch
  (WO-01A). The domain model now carries an explicit three-state bleeding
  classification — unclassified / menstrual / non-menstrual (D-13) — replacing
  the boolean sketch that conflated "not classified" with "classified
  non-menstrual".
- Boundary assertions are gated by association (D-14): a start assertion alone
  can never anchor a cycle interval, the cycle day, or an estimate; only
  start assertions on explicitly menstrual-classified observations are
  calculation inputs. The audited Example F encoding was corrected; the
  specification checker now validates example records against the domain
  schema and demonstrates the eight mandatory eligibility rules.
- The public README was rewritten as a product introduction; the obsolete
  development-prompt document was removed from the repository; historical
  reports were labelled as development records; a documentation index was
  added (`docs/README.md`).
- The 15 binary baseline assets (3 icons, 12 screenshots) were restored to
  the repository over a binary-capable connection after checksum verification;
  `docs/ASSETS.md` inventories them (O-03 resolved).
- Direction unchanged: menstrual-cycle journaling is the current scope; the
  broader bleeding-event platform remains future direction, not approved
  implementation; Stage B remains unauthorized until the owner accepts
  Stage A.

## 2026-11-30 — WO-01B: observation lifecycle, eligibility and user guidance

- The owner approved the menstrual-observation lifecycle (D-15): four derived
  lifecycle states — no boundaries; end-only; start-only (open period);
  completed period — with calculation-specific eligibility instead of any
  global boolean. Start-only open periods anchor cycle intervals, the cycle
  day and estimates; end-only and boundary-less observations never anchor;
  only completed periods enter duration statistics. The earlier WO-01A-era
  sentence excluding all partial periods from interval anchoring was
  superseded; the "confirmed period" terminology was unified to "completed
  period"; the end-to-start pairing rule was made explicit (an end closes the
  most recent unconsumed start).
- Reminders and follow-ups were specified (D-16): optional, non-blocking,
  in-app first, derived from explicit recorded dates, never writing records
  or boundary assertions; dismissals live in the preference store. Visual
  differentiation of the five record states was specified within the existing
  design system (D-17; final glyphs are open decision O-06). Optional,
  private, non-diagnostic medication-context guidance was specified with the
  new optional `medicationContext` journal field (D-18) and a medical-wording
  review precondition.
- Twenty lifecycle examples (LC-01…LC-20) with full record sets were added
  (`docs/LIFECYCLE-EXAMPLES.md`) and the specification checker was extended
  to validate them, the eligibility matrix and the reminder rules (535
  checks, up from 158).
- Direction unchanged: specification and documentation only — no application
  source, reminder, notification, storage or visual implementation; Stage B
  remains unauthorized until the owner accepts Stage A.

## 2026-12-01 — WO-01C: boundary confirmation, precision and conflict rules

- Boundary precision was specified (D-19, proposed): a boundary assertion
  carries one knowledge state — exact, approximate, unknown (an answer that
  suppresses the question permanently) or not yet confirmed (an open
  question) — and the states are never interchangeable. Approximate
  assertions are retained and displayed with an explicit qualifier but are
  never numeric calculation inputs; exact and approximate claims for the same
  boundary on one record are rejected (`BOUNDARY_PRECISION_CONFLICT`).
  Whether approximate data may ever widen displayed ranges remains open item
  O-07.
- The boundary-confirmation questions were specified (D-20/D-21/D-22,
  proposed): start confirmation and start recovery at journal events, end
  confirmation with event-driven pacing (three-day threshold, two-day
  spacing, three-presentation cap), one question per event in a fixed
  priority order, and an interaction-state store in which answers live
  alongside preferences and never write records. The end-only historical
  estimate was fixed (D-23, proposed): a valid start-based estimate remains
  bit-identical after an end-only observation. Relationship conflicts were
  specified (D-24, proposed): flagged and excluded, never silently repaired.
  Notification independence was strengthened (D-25, proposed): no permission
  preconditions, no badges, default notification content is the application
  name alone.
- Twenty-four boundary-confirmation examples (BC-01…BC-24) with full record
  sets and interaction answers were added
  (`docs/LIFECYCLE-EXAMPLES.md` §4) and the specification checker was extended
  to validate them, the precision schema, the question derivation, the
  conflict rules and the notification-independence invariants (1091 checks,
  up from 535).
- Direction unchanged: specification and documentation only — no application
  source, question, reminder, notification, storage or visual implementation;
  Stage B remains unauthorized until the owner accepts Stage A (with the
  WO-01A, WO-01B and WO-01C corrections).

## 2026-12-01 — WO-01C-A: BC-19 conflict-state consistency correction

- The independent review of WO-01C found a material contradiction in
  lifecycle example BC-19: its derived-state description re-paired the
  existing end with the recovered start (and left the original start open)
  at the moment of conflict detection — before any user resolution —
  contradicting the published conflict rules ("flagged, never silently
  repaired"; D-24, proposed). The published statistics were already correct;
  only the pairing semantics and their machine-checkable mirror were wrong.
- The correction establishes one consistent lifecycle
  (`docs/LIFECYCLE-EXAMPLES.md` BC-19, `docs/VALIDATION-SPEC.md` §6,
  `docs/DOMAIN-MODEL.md` §4.2, `docs/CALCULATION-SPEC.md` §4 step 1):
  while the conflict is unresolved, the original completed-period pairing is
  preserved (the end keeps closing the original start; the recovered start
  pairs with nothing, anchors no interval, sets no cycle day and never
  becomes the estimate anchor; the affected duration and estimate-window
  exclusions stand); detection, flagging, user resolution and recalculation
  remain distinct operations; and the user's explicit resolution — correct
  the recovered date, remove the assertion, or reclassify (the three
  existing options; none selected for the user) — is the only transition
  that permits reassociation and recalculation. After resolution, every
  derived value recomputes from the resolved records.
- The specification checker was extended with the unresolved-conflict
  derivation view (`pairingWithoutStarts`) and BC-19 now asserts the full
  conflict invariant set, including a step-3 explicit resolution
  (1119 checks, up from 1091; CC-21 added to the test plan). No application
  source was touched; `main` was not modified; D-19…D-25 remain proposed
  pending owner acceptance.

## 2026-12-01 — WO-01D: Stage A acceptance, publication, README refresh and artwork

- The product owner formally accepted WO-01 Stage A, including the WO-01A,
  WO-01B, WO-01C and WO-01C-A corrections and completion work, and the
  decisions D-19…D-25 (work order WO-01D §1). No implementation stage was
  authorised: Stage B remains locked pending its own work order.
- The accepted 20-commit `progress` history was verified (exactly 20 ahead
  of `main`, 0 behind, clean tree, all work-order commits present) and
  published to `main` by fast-forward only — `main` advanced from
  `cf8435d` to the accepted `progress` tip `b40adfa` with no merge commit,
  no squash, no history rewrite and no branch changes.
- The public README was refreshed on `progress`: hero and identity artwork,
  the real five-section screenshots, an honest current-status table
  (prototype / accepted-but-unimplemented specifications / not started), and
  verified development commands. All claims are checked against the actual
  application and the accepted specifications.
- Original repository presentation artwork was added under `docs/assets/`
  (hero banner, identity emblem, social preview) — drawn entirely from the
  project design tokens and botanical motifs, all text baked into vector
  paths, no third-party material, no external dependencies. Provenance is
  inventoried in `docs/ASSETS.md` §3.
- Documentation directly affected by these events was updated: the
  documentation index, the handoff guide, this roadmap's statuses, the asset
  inventory and the documentation checker's deliverables list. The decision
  register still records D-19…D-25 as "Proposed (WO-01C)"; the owner's
  WO-01D acceptance statement is recorded here and in the WO-01D completion
  report, and flipping the register statuses is left as an explicit
  owner-directed follow-up recommendation.
- Verification was re-run fresh after the changes (install with the
  existing lockfile, typecheck, production build, Playwright e2e, both
  specification checkers, artwork and link checks); exact commands and
  results are recorded in
  `docs/reports/WO-01D-COMPLETION-REPORT.md`.

## 2026-12-01 — WO-01D-A: decision-register acceptance correction and final publication

- The inconsistency between the owner's formal acceptance and the decision
  register was corrected. The owner had accepted WO-01 Stage A — including
  decisions D-19…D-25 — under WO-01D (2026-12-01), but the register still
  described those decisions as proposed and awaiting acceptance. WO-01D-A
  recorded them as **Approved**, each citing the WO-01D owner acceptance of
  2026-12-01 as the approval authority and source, with every decision's
  substantive wording preserved unchanged.
- The specification status headers and the living documentation were aligned
  with the three distinct statuses: decisions D-19…D-25 approved; Stage A
  specifications accepted and published on `main`; and no implementation
  begun — Stage B remains unauthorized until a separate work order. Historical
  reports and earlier progress-log entries were left accurate to their
  original publication context.
- The owner approved the WO-01D README and artwork direction subject to this
  correction; after the correction and a full verification pass, the completed
  WO-01D work (README refresh, original artwork, asset inventory,
  documentation updates) and the WO-01D-A correction were published to `main`
  by fast-forward only. No application source, runtime behaviour, calculation,
  domain or validation rule changed.
- The documentation checker's decision-register assertion was updated to
  assert the corrected Approved status (an equivalent-strength assertion of
  the post-correction state, not a weakened check); no other check was
  weakened or removed. Open items O-01, O-05, O-06 and O-07 remain open.


## 2026-12-01 — WO-02: Stage B, the pure domain engine (delivered on `progress`)

- The owner authorized WO-02 (engineering readiness as the mandatory first
  package, the pure TypeScript domain engine, comprehensive automated testing,
  an independent review and a delivery report). Baseline `f798030` verified
  (both branches; clean tree) before any change.
- O-05 was executed as WP0: Vitest 3.2.7 wired as the unit-test runner
  (dev-dependency only), `tsconfig.test.json` separating test type checking
  from the production program, `engines.node >= 22.0.0` declared from the
  dependency evidence (Vite 6 `^18 || ^20 || >=22`; Playwright `>=20`; Node
  18/20 end-of-life), and the Playwright `reuseExistingServer: !CI`
  correction with before/after stale-server evidence.
- The domain layer was implemented in `src/domain/` (eleven modules):
  validating `LocalDate` and calendar arithmetic; the schema-version-1
  `DayRecord` validation with typed errors; episodes and the D-15 lifecycle
  states; the D-15 most-recent-unconsumed-start pairing with the D-24
  conflict rules (preserved pairing while unresolved, explicit user
  resolution as the only recalculation trigger, ambiguous ends held); the
  D-02 estimate engine (mean + min–max for 3–4 intervals, median + Type-7
  IQR for 5–6, three-interval threshold, half-up centre rounding, outward
  bounds, most-recent-eligible-start anchor) and D-08 window status; the
  D-20/D-21 answer creation paths; and the boundary-question and reminder
  derivations with the P1–P4 pacing rules, interaction-state isolation and
  notification independence.
- 335 unit tests (14 files) cover LC-01…LC-20, BC-01…BC-24, worked Examples
  A–P, the DOMAIN-MODEL §5.1 eligibility matrix, the WO-01A eligibility
  checks, and the DT date/time cases, with independently authored expected
  values. The specification checker is unchanged (1119/1119) and the
  application bundle is byte-identical to the accepted baseline.
- An independent review approved the delivery with three low-severity
  findings (an error code outside the VALIDATION-SPEC §7 table; a
  resolution-opportunity guard that matches the checker exactly but not the
  stricter reading of REMINDER-SPEC §6; a DOMAIN-MODEL §5.1 wording tension
  with D-24) — all reported with proposed dispositions in
  `docs/reports/WO-02-COMPLETION-REPORT.md`, none blocking.
- Open items after WO-02: O-01, O-06 and O-07 (O-05 resolved). Stage C and
  later remain unauthorized; the `progress` branch awaits the owner's review
  and is NOT merged to `main`.

## 2026-12-19 — WO-03: Stages C–G implemented on `progress` (pending owner decisions)

- The owner authorized WO-03 (2026-12-18) for Stages C–G on the `progress`
  branch, with `main` untouched. WP0 recovered a clean baseline (kept the
  Stage D types and selectors, repaired the readonly assignment in
  `recordFromDraft`, ignored local `.reconcile` copies).
- **Stage C (WP1):** IndexedDB repository (`src/storage/`): schema v1 with
  `records` and `preferences` stores, ordered migrations, validation at the
  persistence boundary, stamped `updatedAt`, explicit create/update modes,
  atomic replace-all, typed storage errors, quarantine of malformed stored
  records, and full deletion including the database itself. 19 storage unit
  tests with `fake-indexeddb`.
- **Stage D (WP2/WP3):** the application state now loads from and writes to
  the repository; all five sections were rewritten on the real domain engine
  (today status, estimate card with D-08 window status, reminders, calendar
  day states, insights, settings). Demo data, demo selectors and the demo
  notice were removed. Boundary questions are optional and never block saving;
  answers are stored as interaction state only. URLs carry only the section
  hash (D-07). Calendar markers use provisional shapes and wording; the
  legend says so (O-06 still open, not resolved by implementation).
- **Stage E (WP4):** local JSON export (`gekkabijin-export` v1), import
  parsing and validation with a rejected-record list, merge/replace planning,
  and full deletion with confirmation. **Import apply is paused pending O-01**;
  the UI shows the preview and states that applying awaits the owner decision.
- **Stage F (WP5):** versioned app-shell service worker built by a Vite
  plugin (`dist/sw.js` gets the hashed asset list and build version),
  production-only registration, non-blocking update banner, offline startup
  and navigation with records preserved. Cache Storage holds shell files only.
  Navigation matching ignores the `Vary` header so cached files work offline.
- **Stage G (WP6):** full verification (recorded in
  `docs/reports/WO-03-COMPLETION-REPORT.md`), living documentation updated,
  `docs/STORAGE-AND-OFFLINE.md` added, privacy/network audit recorded, delivery
  archive and SHA-256 prepared.
- Open items unchanged: O-01 (import default mode), O-06 (marker artwork and
  wording), O-07 (non-blocking), D-18 medication wording review. Independent
  review of the WO-03 diff was not performed. Nothing was merged to `main`.

## 2026-12-19 — WO-03A: O-01 import apply, honest deletion, permanent medical boundary

- **O-01 resolved by the owner:** merge is the approved default import mode;
  replacement is available only as an explicitly selected destructive action
  with explicit confirmation. Merge is deterministic and idempotent, never
  silently overwrites existing records, previews additions, unchanged records,
  conflicts and rejected records separately, surfaces conflicts for user
  resolution (default: keep existing), blocks apply when rejected records are
  present, and applies atomically with optional preference restoration.
  Implementation and tests were delivered on `progress`.
- **Permanent medical boundary (D-26):** Gekkabijin is a journal and
  reflection tool, not a medical tool or medical-advice platform. Required
  general and forecast disclosures were added at first use, on Today, in
  Calendar, on Insights and in Settings / About, with a visible forecast card
  on Insights. Medication context remains descriptive only. The D-18
  medication wording review was not performed and remains an acceptance item;
  no medical-review or validation claim is made.
- **Persistence and deletion hardening:** schema version 2 adds
  `onboardingAcknowledged` via an ordered migration; import apply writes
  records and preferences in one transaction; deletion reports `deleted`,
  `blocked` or `failed` honestly, including blocked database deletion by
  another open connection and retry recovery.
- **Accessibility and update verification:** dialogs render in a portal, mark
  the rest of the page inert, use unique ids and restore focus; the service
  worker version is derived from file contents; e2e tests cover waiting
  updates, failed updates keeping the old worker, offline return to online,
  rejected imports, replace confirmation and blocked deletion.
- **O-06 remains open:** provisional marker shapes and wording remain in use,
  with the legend note; fresh WO-03A screenshots were captured from the
  production build for owner review. **O-07 remains open, non-blocking:** the
  strict rule is retained (approximate boundaries stay calculation-inert).
- Independent review of the WO-03A / complete `progress` diff was not
  performed. Nothing was merged to `main`; the owner retains acceptance.

## 2026-12-20 — WO-03A-B: IndexedDB deletion lifecycle correction

- **Confirmed defect:** blocked database deletion was resolved as final and its
  pending request was lost; retry depended on a connection the first attempt
  had closed; later success or asynchronous error could not update the UI; a
  failed deletion could look like an empty fresh journal.
- **Correction:** one tracked deletion request stays pending through `blocked`
  until its actual `success` or `error`. `blocked` is non-terminal and updates
  the UI to a waiting state; closing the other connection lets the same request
  finish and update automatically. Calls while pending return the same promise,
  so duplicate requests cannot start. Retry after failure works without the
  closed original connection. A fresh connection is opened after terminal
  outcomes, and failed status stays visible after reopening.
- **Tests and verification:** storage tests cover immediate success, blocked
  then automatic success, blocked then asynchronous error, retry after failure,
  duplicate-request protection and repository lifecycle (A–G). E2E tests cover
  blocked-to-success and failure-to-retry on desktop and mobile Chromium.
  Full verification: 402 unit tests, 34 E2E tests, build, 1119 specification
  checks and documentation checks passed.
- **Scope:** source, tests and directly related documentation only; WO-03A
  commits preserved; no merge to `main`; independent review not performed under
  this work order.

## 2026-12-20 — WO-03C: independent audit remediation

- **Confirmed Low findings corrected:** IR-01 first-use acknowledgement now
  awaits the IndexedDB write and shows saving, failure and retry states, with
  duplicate activation blocked; IR-02 import files over 10 MB (10,485,760
  bytes) are rejected before reading or parsing; IR-03 the unreviewed Insights
  signposting sentence was removed pending D-18 and the living documentation
  was reconciled; IR-04 today is refreshed at the next local midnight using
  local calendar fields, rescheduled after each refresh, and tested across
  month/year, leap-day and DST boundaries; IR-05 quarantine entries discovered
  after open are reported by normal reads and update Settings in the current
  session; IR-06 same-date recovery requires explicit confirmation before any
  write.
- **API hardening (IR-OBS-07):** `deleteEverything()` now resolves to a
  discriminated `DeleteOutcome` whose primary `status` is `deleted` or
  `failed`; a terminal failure is never represented as success. The verified
  blocked-to-success lifecycle is preserved.
- **Tests and verification:** new unit tests cover the acknowledgement gate,
  import size boundaries, midnight/DST scheduling, quarantine propagation and
  the deletion discriminator; E2E tests cover oversized import rejection,
  same-date confirmation and cancel, earlier-date recovery, and current-session
  quarantine visibility. Full verification results are recorded in
  `docs/reports/WO-03C-REMEDIATION-REPORT.md`.
- **Scope:** source, tests, scripts and documentation only; existing commits
  preserved; O-06, O-07, D-18 and all other excluded observations unchanged;
  no merge to `main`; owner review pending.

## 2026-12-22 — WO-04: consolidated product decisions (D-18 / O-06 / O-07 / repository description)

- **D-18 revised by the owner:** Gekkabijin is explicitly non-medical — a
  private, local-first personal cycle journal, not a medical app or
  medical-advisory service. The general product disclosure was updated. All
  medication functionality was removed (Log field, date-detail display, draft
  field, selectors, journal model and the medication-question derivation). A
  legacy `medicationContext` value in old stored records or exports is accepted
  read-only, preserved unchanged and never displayed or used.
- **O-06 accepted and closed:** the owner accepted the existing marker artwork
  and wording. The existing markers, labels, legend and calendar integration
  were reused; the provisional label was removed; mechanical verification
  covered state mapping, observed versus forecast, approximate qualifiers,
  accessible labels, legend, light/dark and mobile/desktop rendering.
- **O-07 approved and implemented:** exact dates keep their eligibility;
  approximate dates are retained as approximate observations, never converted or
  guessed, and never anchor intervals, cycle day, forecasts or completed-duration
  statistics; unknown stays unknown; an explicit correction to an exact date
  restores eligibility; import/export preserves precision. The UI explains the
  exclusion until the user supplies an exact date.
- **Repository description:** set and verified on GitHub; README introduction
  and `package.json` description aligned.
- **Verification and scope:** full typecheck, unit, e2e, build, specification and
  documentation checks recorded in `docs/reports/WO-04-D18-O06-O07-CLOSURE-REPORT.md`;
  nothing pushed, merged or deployed; `main` untouched.

## 2026-12-22 — WO-04 independent audit closure: Low documentation findings corrected

- **Independent audit:** verdict PASS WITH LOW FINDINGS on the original WO-04 target tree
  (`30f25b4`, tree `f96c5b23403f8332e796319044ad316db356956f`); the audit report is kept
  unchanged in the review package.
- **WO04-LOW-01 resolved:** `docs/STORAGE-AND-OFFLINE.md` now states that calendar marker
  artwork and wording are accepted and implemented under O-06 (2026-12-22).
- **WO04-LOW-02 resolved:** `docs/VISUAL-STATES.md` status line and §5 now describe the
  accepted and implemented marker direction; open-decision/owner-review wording removed.
- **Other stale O-06 wording corrected:** `docs/ASSETS.md`, `docs/ARCHITECTURE.md` and
  `docs/HANDOFF.md`; dated historical reports and progress-log entries are unchanged.
- **Provenance:** the corrections were made and verified by the implementation side; the
  corrected tree is not independently audited and no re-audit was performed. See
  `docs/reports/WO-04-AUDIT-CORRECTION-ADDENDUM.md`.
- **Status:** D-18, O-06 and O-07 implementation complete, subject to owner acceptance;
  WO-04 owner acceptance still pending; five launch-readiness items stay open (Firefox,
  WebKit, real devices, screen readers, deployment); documentation only; nothing pushed,
  merged or deployed; `main` untouched.

## 2026-12-22 — WO-05 Stage G production audit, hardening and release-readiness evidence

- **Scope:** Stage G audit against the production build on `progress`: privacy/network,
  CSP and security headers, input and stored-data security, automated accessibility,
  responsive and visual regression, data lifecycle, offline service worker, performance
  and bundle, documentation and evidence. No redesign, feature phase or deployment.
- **Findings corrected:** WO05-F01 missing hosting security-header configuration
  (`public/_headers` added with restrictive CSP, no `unsafe-eval`, no
  `unsafe-inline`, no wildcards; excluded from the service-worker precache);
  WO05-F02 service-worker update could reload over an unsaved daily-log draft
  (draft tracking and explicit confirmation dialog added); WO05-F03 dark-theme
  contrast failures on the active nav description and future estimated calendar day
  numbers (dark-only overrides added); WO05-F04 unsupported `browsing-topics`
  Permissions-Policy token removed before delivery; WO05-F05 CSS title-casing of user
  notes and reminder sentences corrected. Regression tests added for F02, F03 audit
  states, F05 and the CSP/headers compatibility.
- **Evidence:** `scripts/audit-wo05.mjs` (`npm run audit:stage-g`): 40 same-origin
  requests, 0 external, 0 personal-data URLs, 0 console errors; axe 31 states with 0
  violations; 92 responsive checks across 320–1440 px in light and dark with 0
  horizontal overflow and dialogs fitting 320 px; 1 cache with 23 shell entries and
  0 personal-data entries; 14 curated screenshots in `docs/screenshots/wo05/`. Report
  and evidence index in `docs/reports/WO-05-STAGE-G-REPORT.md` and
  `docs/reports/WO-05-EVIDENCE-INDEX.md`.
- **Limitations:** automated accessibility checks do not establish complete WCAG 2.2 AA
  conformity; Firefox, WebKit, real-device testing, manual screen-reader testing and
  deployment verification remain open as LR-01 to LR-05. Production security headers
  are configured and verified locally only until deployment.
- **Status:** delivered on `progress` for owner review; independent review of the
  Stage G package is not performed; nothing pushed, merged, released or deployed;
  `main` untouched.

## 2026-12-23 — WO-05A independent audit finding closure

- **Scope:** narrow corrective pass on the WO-05 target after the independent audit
  verdict PASS WITH FINDINGS. No redesign, data-model change, feature phase, new
  runtime dependency, general refactor or new architecture.
- **AUD-01 corrected:** remaining user-entered text casing paths fixed without
  changing stored data: Today Recent activity custom symptom detail, Calendar
  date-detail notes and custom symptoms, Insights recorded symptom pattern labels,
  and Log custom-symptom chips. Static application labels keep their label casing;
  a dedicated `detail-list__user-text` / `--user-text` / `--name--user` separation
  marks user-controlled content. New regression test covers all four views plus the
  stored record.
- **AUD-02 corrected:** centralized in-app draft-transition guard in `AppState` /
  `AppShell` uses the shared `Dialog` for navigation to any section, Close,
  previous/next day, opening another day and browser history. The dialog offers
  Keep editing (cancel and preserve date/draft) or Discard draft and continue
  (perform the requested transition once). Clean drafts do not prompt; failed
  save/delete keeps the dirty draft; successful save/delete clears it; repeated
  requests cannot replace a pending transition; the existing service-worker
  update confirmation remains and the two dialogs do not open together. Remaining
  limit: refresh, tab closure, crash or process termination can still discard an
  unsaved in-memory draft; no `beforeunload` prompt or automatic recovery.
- **AUD-04 corrected:** `scripts/audit-wo05.mjs` now runs axe on the Calendar
  date-detail panel with fictional notes and a custom symptom in light and dark
  on desktop and mobile (35 states total, 0 violations) and checks the dirty-draft
  update dialog at 320 px in light and dark (94 responsive checks total, 0
  horizontal overflow, 4/4 dialogs fit, update-dialog actions and essential
  content inside the viewport, draft kept after Keep editing).
- **AUD-03:** informational; no implementation change. **AUD-05:** deployment
  decision; remains LR-05.
- **Status:** delivered on `progress` for independent review; not owner-accepted;
  archive branch `review-archive/wo-05a-review`; nothing pushed to `progress`,
  merged to `main`, released or deployed; LR-01 to LR-05 remain open.

## 2026-12-25 — WO-05B owner acceptance and WO-05C documentation reconciliation

- **Owner decision (2026-12-25):** WO-05B accepted; LR-01 Firefox and LR-02
  WebKit CLOSED — VERIFIED (Playwright engine coverage, not physical iOS
  Safari); LR-03 real-device testing and LR-04 manual screen-reader testing
  PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY OWNER (not tested); LR-05 production
  headers and HSTS DEFERRED — DEPLOYMENT-ACCEPTANCE GATE. Recorded in
  `docs/reports/WO-05B-OWNER-ACCEPTANCE.md` and `docs/LAUNCH-READINESS.md`.
- **WO-05C (documentation only, 2026-12-25):** living documents reconciled with
  the accepted WO-05B state; verification history for WO-04 to WO-05B added to
  `docs/TEST-PLAN.md`; unsaved Log draft limitation retained; no application,
  test, configuration or migration change. Report:
  `docs/reports/WO-05C-DOCUMENTATION-RECONCILIATION-REPORT.md`.
- **Future direction recorded (not approved):** Log draft durability across
  refresh, tab closure and crash is a recommendation in
  `docs/reports/POST-WO-05B-NEXT-WORK-ORDER-ASSESSMENT.md`; no work order is
  issued.

## 2026-12-27 — WO-06 Log draft durability implementation (R1 design)

- **Authorized work order:** implement the R1 Log draft durability design
  (`docs/reports/WO-06D-LOG-DRAFT-DURABILITY-DESIGN.md`, commit `e5ee41e`) on
  `progress`; Stages 1–4 and 6, Stage 5 (`BroadcastChannel`) excluded.
- **Implemented:** schema v3 adds `drafts` (one slot per date with monotonic
  revision, owner token and base snapshot; cleared tombstones retain date and
  revision) and `draftMeta` (database epoch). The repository implements the
  exact transactional fence protocol (`loadDrafts`, `getDraft`, `putDraft`,
  `adoptDraft`, `discardDraft`, `discardInvalidDraft`,
  `saveRecordAndClearDraft`, `overwriteRecordAndClearDraft`), atomic record
  delete with tombstone, replace/import epoch invalidation, import merge
  preservation and full deletion with `draftsCleared`. The Log controller adds
  500 ms trailing-debounce autosave, one serialized queue, finalization and
  generation fencing, plus an explicit successor-session reset after Save.
  Startup and per-date recovery lists, saved-record conflict and overwrite
  dialogs, draft-conflict status, invalid-row discard-only handling, and
  conditional discard on every in-app discard path are wired. Migration IDs and
  owner tokens use the injected random-ID generator (no `Math.random()`).
- **Privacy:** drafts are local, unencrypted, have no automatic expiry, are
  excluded from export and import, and are cleared (with tombstones and a new
  epoch) by full deletion; recovery never saves a record; no backend,
  telemetry, third-party dependency or CSP change. Downgrade limitation: a v2
  build cannot open a v3 database (fix forward).
- **Deferred:** Stage 5 live cross-tab notification (`BroadcastChannel`);
  manual screen-reader testing, physical-device testing and production-header
  verification remain as previously recorded (LR-03, LR-04, LR-05).
- **Status:** implemented and verified on `progress`; awaits owner review and
  acceptance. Reports: `docs/reports/WO-06-OWNER-DECISIONS.md`,
  `docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md`.

## 2026-12-28 — WO-06A Draft race verification and recovery freshness

- **Follow-up:** narrow owner-authorized follow-up to WO-06 on `progress`.
  No R1 protocol, schema, epoch/revision/owner-token, export/import, CSP,
  service-worker, domain or dependency change; no `BroadcastChannel`.
- **Verification added:** two-window pending-debounce Save and Discard race
  tests using a deterministic per-page development-build barrier (Playwright's
  fake clock is per BrowserContext and would freeze both windows), a
  deterministic deferred-Save UI test using the same development-build-only
  barrier mechanism (absent from production builds), and the existing D-21
  failure-path assertions kept.
- **Recovery freshness:** the Log reads the authoritative saved record through
  the repository before classifying a stored draft as ordinary recovery or
  "Saved record changed", refreshes in-memory records, shows an honest error
  and keeps the draft untouched if the read fails, and preserves the stored
  draft's original base snapshot. Covered by a long-lived-tab regression test
  and a read-failure test.
- **Status:** implemented and verified on `progress`; awaits owner review.
  Report: `docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md`.

## 2026-12-28 — WO-06A.1 Recovery async fencing and read-failure handling

- **Corrective follow-up:** closes the two WO-06A review defects on `progress`
  without changing the R1 protocol, schema, epoch/revision/owner-token rules,
  autosave debounce, export/import, CSP, service worker, domain or dependency
  set; no `BroadcastChannel`.
- **Defect A:** Review saved record now requires a successful authoritative
  repository read. A failed read shows an explicit error inside the still-open
  saved-record conflict dialog, preserves the conflict state and leaves the
  draft and its base snapshot unchanged; no cached in-memory record is used.
  A later successful review works normally.
- **Defect B:** every asynchronous recovery/Log handler captures the active
  date, load generation and operation generation before its first await and
  checks them after every await, so a stale completion cannot update a newer
  date's UI, prompt, conflict state, session or stored draft, or display an
  error/clear busy state for a newer operation. A development-build-only
  record-read and invalid-discard barrier (absent from production builds)
  supports four new deterministic browser tests: read-error review, pending
  recovery review after date change, pending completion after leaving the Log,
  and pending invalid-draft discard after date change.
- **Status:** implemented and verified on `progress`; awaits owner review.
  Report: `docs/reports/WO-06A.1-IMPLEMENTATION-COMPLETION-REPORT.md`.

## 2026-12-28 — WO-06A.2 Recovery dismissal and cancellation fencing

- **Corrective follow-up:** makes user dismissal authoritative over pending
  recovery actions on `progress` without changing the R1 protocol, schema,
  epoch/revision/owner-token rules, autosave debounce, export/import, CSP,
  service worker, domain or dependency set; no `BroadcastChannel`.
- **Dismissal cancellation:** `Not now` cancels a pending recovery review,
  `Keep editing here without autosave` cancels a pending Load latest draft,
  and `Cancel` cancels a pending Review saved record. The dialog header close,
  Escape and backdrop run the same cancellation handler as each explicit
  dismissal. The protected Restore/Discard busy phase disables Not now and
  close and ignores Escape and backdrop consistently.
- **Adoption in progress:** a cancelled adoption result is never installed into
  the editor, local draft or session. An adoption transaction that already
  committed may advance the stored revision and owner token, but the stored
  draft content and base remain intact and recoverable through normal recovery
  or Review latest draft. A development-build-only adoption barrier (absent
  from production builds) supports the deterministic regression test.
- **Status:** implemented and verified on `progress`; awaits owner review.
  Report: `docs/reports/WO-06A.2-IMPLEMENTATION-COMPLETION-REPORT.md`.

## 2026-12-30 — Consolidated owner acceptance: WO-06, WO-06A, WO-06A.1 and WO-06A.2

- **Owner decision (2026-12-30):** the product owner accepted all four work
  orders together as the Log Draft Durability and Recovery Correctness
  milestone on `progress`: WO-06 Log Draft Durability, WO-06A Draft Race
  Verification and Recovery Freshness, WO-06A.1 Recovery Async Fencing and
  Read-Failure Handling, and WO-06A.2 Recovery Dismissal and Cancellation
  Fencing. Recorded in `docs/reports/WO-06-OWNER-ACCEPTANCE.md`.
- **Accepted scope:** IndexedDB schema v3 draft stores and database epoch;
  transactional epoch/revision/owner-token fencing; 500 ms autosave and
  serialized session lifecycle; explicit Save, overwrite, discard and recovery;
  deletion and import/replace integration; secure random-ID injection;
  local-only draft storage with documented privacy and downgrade properties;
  the WO-06A pending-debounce races, deferred-Save busy-state coverage and
  authoritative saved-record refresh; the WO-06A.1 read-failure handling and
  async action fencing; and the WO-06A.2 dismissal/cancellation fencing,
  protected busy phases and adoption-result handling.
- **Agreed limitations:** a committed adoption transaction is not rolled back by
  UI cancellation (the stored draft stays recoverable); the literal WO-06A.2
  deferred-prompt `Not now` sequence is unreachable and the reachable pending
  recovery-classification refresh is tested instead; validation evidence is
  local as reported in the four completion reports, no CI result is claimed and
  the R0 sensitivity baseline was not run; WO-06 Stage 5 `BroadcastChannel`
  cross-tab notification remains excluded.
- **LR separation:** the acceptance applies only to WO-06 and its follow-ups
  and does not reopen, close or otherwise change LR-01 to LR-05. LR-03
  physical-device testing and LR-04 manual screen-reader testing are not
  current implementation tasks or blockers for this acceptance; revisit them
  when a genuinely ready-to-test prototype is available for the owner to test.
  They remain unperformed and unverified and keep their requirements before
  broader public release (and LR-04 before any WCAG 2.2 AA conformity claim).
  LR-05 production security headers and HSTS remains a separate
  deployment-acceptance gate.
- **Authority limits:** acceptance does not authorize merge to `main`,
  deployment, release, tagging, DNS, hosting or production
  security-configuration changes, and creates no new `D-xx` decision.
- **Publication:** acceptance record `docs/reports/WO-06-OWNER-ACCEPTANCE.md`;
  publication report
  `docs/reports/WO-06-OWNER-ACCEPTANCE-PUBLICATION-REPORT.md`. Living documents
  reconciled: `PROGRESS.md`, `README.md`, `docs/HANDOFF.md`, `docs/README.md`
  and this log. Documentation only; no source, test, dependency, configuration
  or workflow change; `main` untouched at `f798030`.
