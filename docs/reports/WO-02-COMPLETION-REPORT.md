# Gekkabijin — WO-02 Completion Report

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-02 — Engineering Readiness and Pure Domain Engine Implementation
**Authorization:** Approved by the product owner, 2026-12-01
**Branch:** `progress` (not merged to `main`; awaiting owner review)
**Baseline:** `f798030b98231e469da8209d4882f5f701f78a28`
**Primary implementation agent:** LOKI
**Independent reviewer:** an isolated reviewer agent instance (no access to the implementation agent's reasoning; reviewed the specifications, the diff and the tests directly)

---

## 1. Executive summary

WO-02 is delivered in full on the `progress` branch. The work order authorized
two things and both are complete:

1. **Engineering readiness (O-05, work package 0, delivered first):** the
   Vitest unit-test runner wired with dedicated scripts, a separate test
   TypeScript configuration, the `engines` field declared from the dependency
   evidence, and the Playwright web-server correction — each verified, with
   before/after evidence for the stale-server problem the correction closes.
2. **The pure TypeScript domain engine (work packages 1–4):** eleven modules
   under `src/domain/` implementing the accepted Stage A specifications —
   the validating `LocalDate`, record validation with typed errors, episodes
   and the D-15 lifecycle states, the most-recent-unconsumed-start pairing
   with the D-24 conflict rules (preserved pairing while unresolved;
   explicit user resolution as the only recalculation trigger), the D-02
   estimate engine, the D-20/D-21 answer creation paths, and the
   boundary-question and reminder derivations with the P1–P4 pacing rules.

Work package 5 delivered **335 unit tests across 14 files** covering every
lifecycle example (LC-01…LC-20), every boundary-confirmation example
(BC-01…BC-24), every worked calculation example (A–P), the DOMAIN-MODEL §5.1
eligibility matrix, the WO-01A eligibility checks and the date/time cases —
with independently authored expected values. The specification checker is
byte-for-byte unchanged and still passes (1119/1119); the Playwright E2E
suite still passes (12/12, run with `CI=1` so no server is reused); the
production build succeeds and **the application bundle is byte-identical to
the accepted baseline** (aggregate SHA-256 `989d4361…69cf`), because the
domain layer is not imported by the application — WO-02 shipped zero runtime
behaviour change, exactly as the UI preservation contract requires.

An independent review of the delivery returned **approve-with-findings**:
zero critical, high or medium findings; three low-severity findings, each
reported with a proposed disposition in §8. Nothing blocks the owner's
review. Stage C and all later stages remain unauthorized; `progress` was not
merged to `main`.

## 2. Baseline verification

Verified before any change (all commands run in the fresh clone; the two
previously reported states from earlier handoffs were treated as unverified
claims and checked directly):

| Check | Result |
|---|---|
| Remote branch tips | `origin/main` = `origin/progress` = `f798030b98231e469da8209d4882f5f701f78a28` — exactly the WO-02 baseline; the two branches were level (0/0 ahead/behind), and the WO-01D-A completion commits were present on both |
| Working tree | Clean after normalizing a sandbox permission-bit artifact (`git config core.fileMode false`): 111 files showed mode-only changes (100644→100755, 0 insertions/deletions) — no content divergence from the baseline |
| Pre-change gates | `npm ci` exit 0; `npm run typecheck` exit 0; `npm run build` exit 0 (193.84 kB JS / 60.32 kB gzip; 31.26 kB CSS — identical to the recorded baseline); `npm run test:e2e` **12/12 passed** (after the documented one-time `npx playwright install chromium`, build v1255); `node scripts/verify-spec-examples.mjs` **1119/1119**; `node scripts/verify-docs.mjs` all checks passed |
| Configurations inspected | `package.json` (Vite 6.4.6, React 18, TS 5.9, Playwright 1.65 per the lockfile), `tsconfig.json` (strict, `include: ["src"]`), `playwright.config.ts` (`reuseExistingServer: true` — the O-05 defect), `vite.config.ts`, `scripts/` (both checkers), `tests/e2e/app.spec.ts`, `src/` structure |

## 3. WP0 — Engineering readiness (O-05): changes and rationale

**WP0.1 — Unit-test runner: Vitest 3.2.7** (dev dependency; the only
dependency addition of the delivery). Rationale: the project is Vite 6 +
TypeScript 5.9 with bundler module resolution; Vitest shares that transform
pipeline, so tests compile exactly like production code; it is mature,
actively maintained and lightweight; it runs in plain Node with no DOM
(environment `node` — a stray browser dependency would fail loudly); the
runtime dependency footprint is unchanged (dev-only); Playwright E2E remains
the separate browser suite. `vitest.config.ts` restricts the include to
`tests/unit/**` so Vitest can never pick up the Playwright specs. Scripts:
`test:unit` (run), `test:unit:watch`, `typecheck:tests`.

**WP0.2 — Test TypeScript configuration:** `tsconfig.test.json` extends the
application `tsconfig.json` unchanged (application compiler settings
preserved) and adds `include: ["src", "tests/unit", "vitest.config.ts"]` with
`@types/node`. The production program (`tsc -b`) still includes `src` only,
so no test file can enter a production build — verified by the unchanged
bundle.

**WP0.3 — Node.js engine declaration:** `"engines": { "node": ">=22.0.0" }`.
Evidence: Vite 6.4.6 declares `^18.0.0 || ^20.0.0 || >=22.0.0`;
@playwright/test 1.65.1 declares `>=20`; TypeScript requires `>=14.17`; Node
18 and 20 are end-of-life at the authorization date, so every currently
supported Node line (22, 24, …) satisfies `>=22.0.0`; the recorded
verification environment is Node 24.22.3. Documented in the README
development section. The lockfile changed once, deliberately, for the
dev-dependency addition — recorded in the §2f run record.

**WP0.4 — Playwright configuration tightening:**
`reuseExistingServer: !process.env.CI`. Before/after evidence
(`docs/evidence/wo02-playwright-stale-server-{before,after}.txt`): a static
server was started on port 5173 serving the last good production build while
`src/main.tsx` was made to throw; with the old configuration the E2E suite
**passed 12/12 against the stale server** (the regression was completely
concealed); with the corrected configuration and `CI=1`, the run fails
immediately ("http://localhost:5173 is already used") because Playwright
insists on starting its own dev server and Vite's `strictPort` refuses the
occupied port. Local development (no `CI` set) still reuses a running server.

**WP0.5 — Verification gate:** all nine gates passed before domain
implementation began (clean install, application typecheck, test typecheck,
unit runner with a minimal infrastructure test, `CI=1` E2E, production build,
specification checker, documentation checker, git scope review). The exit
condition was met; domain implementation then started on a verified
foundation.

## 4. Domain architecture and module inventory

Eleven modules under `src/domain/` (imported nowhere in the application —
verified by grep over `src/main.tsx`, `src/app`, `src/features`,
`src/components`, `src/lib`, `src/data`, and by the byte-identical bundle):

| Module | Responsibility |
|---|---|
| `localDate.ts` | The branded `LocalDate` type; the single validating constructor `fromInput` (format, Gregorian calendar, 1900–current-year, not-future — typed result, never a `NaN`); pure Hinnant civil-date arithmetic (`addDays`, `diffDays` — no `Date` object, no timezone, no DST); `localTodayOf` as the only clock seam; `parseLocalDate` as the trusted internal parse that throws on invariant violations |
| `types.ts` | The schema-version-1 `DayRecord` (bleeding observation with the D-13 three-state classification; exact and approximate boundary presence flags; journal content with `medicationContext`), the documented enum domains, content limits, the typed validation-error contract and provenance kinds |
| `validation.ts` | `validateDayRecord` — the one definition of a valid record; `createRecord` (DUPLICATE_DATE); `validateRecoveryDate` (START_AFTER_OBSERVATION, started-today resolution); `validateEndForPeriod` (END_BEFORE_START) |
| `observations.ts` | Episodes (maximal consecutive menstrual runs; a gap breaks the run, never bridged); the four D-15 lifecycle states derived per episode and never stored; pending/conflicted assertion views (D-14); approximate start/end views (D-19); episode lookup; recording-history counting |
| `pairing.ts` | Eligible starts/ends (the D-14 association gate — exact assertions on menstrual-classified days only); the D-15 most-recent-unconsumed-start pairing; completed periods (inclusive duration); open periods; `endPairingTarget`; overlap detection; `detectRecoveredStartConflict` (event-boundary, read-only); `pairingWithoutStarts`/`pairingWithoutEnds` (the preserved-pairing and held-end views); interval/duration exclusion views; cycle day; the D-20 continuation rule |
| `estimate.ts` | Type-7 percentile; half-up centre rounding; the exact D-02 estimate (six-interval window; mean + min–max for 3–4; median + Type-7 IQR for 5–6; three-interval threshold; outward floor/ceil bounds); D-08 window status; completed-period duration statistics |
| `cycle.ts` | `deriveCycleView` — the single deterministic facade over one record snapshot: episodes, lifecycle, assertion views, calculation-eligible starts, intervals, the preserved pairing, duration statistics, cycle day, the estimate and the derived conflict state, with the D-24 conflict integration |
| `questions.ts` | The interaction-state model (answers, shared presentation counters, conflict flags — never `DayRecord` fields) with pure transitions; `startQuestionDue` (D-20); `endQuestionDue` with P1–P4; `openPeriodResolutionOpportunity` (D-24); `questionAtEvent` (the D-22 priority order, at most one per event, no permission parameter — D-25); `remapStartEdit` (BC-24 epoch re-arming) |
| `answers.ts` | The D-20/D-21 creation paths as pure record edits: `applyStartConfirmation`, `applyRecoveredStart` (validated, pending records on observation-less dates, never overwriting), `applyEndConfirmation` |
| `reminders.ts` | `deriveReminders` (the 4–7-day incomplete-observation window, the 7-day open-period check-in with the epoch backstop suppression, the end-only follow-up with its suppression, dismissals); `medicationQuestionEligibility` (HEALTH-GUIDANCE §2) |
| `index.ts` | The barrel export of the domain layer's public API |

Purity, verified by scan and by test: no React, no DOM, no storage, no
network, no filesystem, no console, no hidden global state, and no implicit
current-date reads inside deterministic functions — `today` (and the device
clock, at the single seam) is always passed explicitly. All derivation
functions are order-independent and never mutate their inputs (frozen-record
tests).

## 5. Implemented capabilities by work package

| Work package | Delivered |
|---|---|
| WP1 — Date and domain primitives | Validated `LocalDate` construction (format, calendar, leap and century rules, year range, future rejection — typed results, never a NaN, never a repair); device-local today semantics at the explicit seam; the `DayRecord` types and the three-state classification; exact/approximate boundary representation with mutual exclusivity; observation-lifecycle derivation (A/B/C/D); calculation-specific eligibility derivation; content and field validation with typed machine-readable errors; duplicate rejection at the input boundary |
| WP2 — Boundary association and conflict handling | Explicit start/end assertions; start-only open periods; end-only observations; boundary-less observations; completed periods; pending assertions; explicitly non-menstrual observations; deterministic end-to-start association (the most-recent-unconsumed-start rule, surviving episode gaps); unresolved relationship conflicts (overlapping periods both flagged and excluded; recovered starts inside completed periods retained, flagged, and held inert with the original pairing preserved — no re-pairing, no spurious open start, no silent resolution); ambiguous end associations held calculation-inert; two open periods coexisting (never auto-closed); recalculation after explicit user correction |
| WP3 — Calculation engine | Eligible cycle starts; start-to-start intervals; cycle day (day 1 inclusive, null before any eligible start, no default borrowed); completed-period duration statistics (mean rounded half-up, min–max, two-period threshold); the D-02 estimate exactly (six-interval window; mean + min–max for 3–4; median + Type-7 IQR for 5–6; three-interval threshold; half-day ties toward the later date; floor/ceil outward bounds; anchor at the most recent eligible start; D-08 window status with expiry); insufficient-history states; open periods anchoring but excluded from durations; end-only observations changing nothing (D-23 bit-identical); unclassified/non-menstrual/approximate inputs never collected; unresolved conflicts excluded from the affected statistics |
| WP4 — Reminder and boundary-question derivation | Questions derived from records and interaction state; answers as interaction state only; only explicit qualifying confirmation creating assertions (the D-20/D-21 creation paths); no repeat for a confirmed start; no start question for a known-open continuation; end-question timing and presentation limits (P1–P4); continuing/unsure suppression with distinct states; at most one question per event in the D-22 priority order; dismissals never modifying records; notification permission having no influence (structurally — no permission input exists) |
| WP5 — Test coverage | 335 tests / 14 files: all LC-01…LC-20, all BC-01…BC-24, worked Examples A–P, the §5.1 eligibility matrix with its qualifications, the eight WO-01A eligibility checks, DI-01…DI-24 equivalents, the DT-01/DT-03…DT-09 date/time cases (real `TZ` switching), the eight REMINDER-SPEC §5 interaction situations, recalculation after correction, and read-only-derivation proofs |

## 6. Traceability from approved decisions and specifications

| Decision / specification | Implementation | Tests |
|---|---|---|
| D-01/D-05 (observations vs. classification) | `types.ts`, `observations.isMenstrual` | observations, eligibility-matrix suites |
| D-02 (exact estimate method) | `estimate.ts` (window, methods, threshold, rounding, anchor) | estimate, cycle, boundary-examples (Examples A–P, BC-22) |
| D-03 (no typical-length preference) | no preference parameter exists anywhere in the engine | structural — no parameter to pass |
| D-04 (duplicates) | `validation.createRecord` | validation (BC-07, scenario 10) |
| D-08 (window status) | `estimate.windowStatus` | estimate (Example H), cycle |
| D-13 (three-state classification) | `types.BleedingClassification`, validation | validation, observations |
| D-14 (assertion association) | `pairing.eligibleStarts/eligibleEnds`, pending/conflicted views | pairing, observations (LC-05…LC-08, Example K) |
| D-15 (lifecycle + pairing + eligibility) | `observations.deriveLifecycleObservations`, `pairing.periodPairing` | observations, pairing, lifecycle-examples (LC-03/04/09/10) |
| D-16 (reminders optional, non-blocking) | `reminders.deriveReminders` | reminders, lifecycle-examples (LC-13/14/17/19) |
| D-18 (medicationContext) | `types`, validation (≤300), `reminders.medicationQuestionEligibility` | validation (HG-02), reminders |
| D-19 (boundary precision) | approx fields never read by calculation paths; `BOUNDARY_PRECISION_CONFLICT` | validation (BC-16), cycle (Example P, BC-03/BC-15) |
| D-20 (start creation paths) | `answers.applyStartConfirmation`, `applyRecoveredStart`, `questions.startQuestionDue` | answers/reminders tests (BC-01/02/03/04/05/06/07/17) |
| D-21 (end creation paths, pacing) | `answers.applyEndConfirmation`, `questions.endQuestionDue` (P1–P4) | questions (BC-08…BC-14) |
| D-22 (answers are interaction state) | `questions.InteractionState`, pure transitions | questions, reminders, immutability |
| D-23 (end-only estimate invariance) | structural (end-only records contribute no start) | cycle (Example O bit-identical, BC-22) |
| D-24 (conflicts flagged, never repaired) | `pairing.detectRecoveredStartConflict`, conflict views, `cycle` integration | pairing, cycle, boundary-examples (BC-18/19/20/21) |
| D-25 (notification independence) | no permission input in any derivation signature | questions (BC-23, interaction situation 8) |
| VALIDATION-SPEC §2–§7 | `localDate.fromInput`, `validation` | validation, localDate |
| CALCULATION-SPEC §4–§5 | `cycle.deriveCycleView` (the derivation steps) | cycle, eligibility-matrix |
| REMINDER-SPEC §3–§6 | `questions`, `reminders`, `answers` | questions, reminders, boundary-examples |
| LIFECYCLE-EXAMPLES §3/§4 | — | lifecycle-examples (all 20), boundary-examples (all 24 + the eight situations) |
| TEST-PLAN §3–§5 matrices | — | eligibility-matrix, localDate, timezone, estimate suites |

## 7. Test coverage and exact verification results

Commands and full outputs are recorded in `docs/evidence/wo02-verification.txt`
and summarized in `docs/TEST-PLAN.md` §2f.

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0 |
| Application typecheck | `npm run typecheck` | Exit 0 (`tsc -b`, `src` only) |
| Test typecheck | `npm run typecheck:tests` | Exit 0 |
| Unit suite | `npm run test:unit` | **335 / 335 passed** (14 files) |
| E2E | `CI=1 npm run test:e2e` | **12 / 12 passed** (fresh server) |
| Production build | `npm run build` | Exit 0; bundle byte-identical to baseline (`989d4361…69cf`) |
| Specification checker | `node scripts/verify-spec-examples.mjs` | **1119 / 1119** (file unchanged: `git diff f798030 HEAD -- scripts/verify-spec-examples.mjs` empty) |
| Documentation checker | `node scripts/verify-docs.mjs` | All checks passed |
| Purity scans | `grep` over `src/domain` | 0 React / 0 DOM globals / 0 storage / 0 network / 0 fs / 0 console; one deliberate `new Date(clock)` at the documented seam |

Test quality: every expected value is an independently authored literal
transcribed from the accepted specifications (the tests never call a
production function to generate an expectation; the only same-function
comparisons are the invariance requirements themselves — D-23
bit-identity and order independence). Table-driven `it.each` cases and
matrix loops carry the date, statistics, validation and eligibility
suites. The unit suite exercises the production TypeScript implementation;
`scripts/verify-spec-examples.mjs` remains a separate specification-level
regression, neither replaced nor weakened.

## 8. Independent reviewer findings

The reviewer read the governing specifications, the executable mirror
(`scripts/verify-spec-examples.mjs`), the full diff and every domain and
test file; re-derived Examples A–P by hand; walked the pairing on the
LC-09/LC-10/BC-18/BC-19/BC-21 record sets; re-ran all commands; and hunted
the requested defect classes. **Verdict: approve-with-findings — no
critical, high or medium findings.** The full report is preserved at
`docs/evidence/wo02-independent-review.txt`. The three low-severity
findings and their proposed dispositions:

1. **`ANSWER_INAPPLICABLE` is outside the VALIDATION-SPEC §7 error table.**
   The code guards the D-20/D-21 answer paths (an answer never overwrites an
   existing assertion) and contradicts no example. *Disposition:* reported
   here; the code is kept because mapping it to an existing code would
   mislabel the failure. Proposed: record the code in a dated VALIDATION-SPEC
   §7 amendment in a future owner-approved documentation pass (the guard
   itself is an engineering detail, not a product-behaviour change).
2. **`openPeriodResolutionOpportunity` can be triggered by a pending
   (unassociated) start assertion.** The production guard matches the
   executable mirror exactly (`scripts/verify-spec-examples.mjs` has the
   identical check) and no worked example exercises the input. *Disposition:*
   no change in WO-02 — production and the checker must change together; a
   paired tightening (adding the menstrual-association check to both) is
   recommended for the next work order that touches either.
3. **DOMAIN-MODEL §5.1 qualification 5 ("all 'No' in every column") reads
   against D-24/BC-19's cycle-day rule.** The implementation follows the more
   specific rules (D-24 enumerates the exclusions — durations and
   estimate-window intervals — and BC-19 explicitly requires the cycle day
   to stay anchored at the preserved start, day 5). *Disposition:* no code
   change (changing it would contradict BC-19); a future documentation pass
   should qualify the §5.1 row-5 wording to the D-24 enumeration.

## 9. Git commits and remote branch state

Eight commits on `progress` (baseline `f798030`, each a coherent unit of work):

| Commit | Subject |
|---|---|
| `355a1ca` | WO-02 WP0: engineering readiness — unit-test runner, test tsconfig, engines, Playwright tightening (O-05) |
| `ec4d440` | WO-02 WP1: date and domain primitives — LocalDate, types, validation, observations |
| `2535ec8` | WO-02 WP2: boundary association and conflict handling |
| `70a4c5c` | WO-02 WP3: calculation engine — D-02 statistics, estimate, window status, cycle facade |
| `52f7b7e` | WO-02 WP4: reminder and boundary-question derivation |
| `118d376` | WO-02 WP5: comprehensive test coverage — LC/BC examples, matrix, timezones, immutability |
| `c46809f` | WO-02 WP5 follow-up: window-local rename and full verification evidence |
| `77138ae` | WO-02 documentation alignment, independent review evidence and completion report |

No force-push, no history rewrite, no branch creation or deletion, no
settings change. `main` was not modified (it remains at `f798030`). The
`progress` branch is pushed and awaits the owner's review; **merging to
`main` requires the owner's explicit acceptance of this delivery.**

## 10. Scope audit

| Prohibited in WO-02 | Present? | Evidence |
|---|---|---|
| Persistence / IndexedDB | No | 0 storage references in `src/domain`; no repository module |
| React/UI integration; five-section changes | No | No file under `src/app`, `src/components`, `src/features`, `src/styles` changed; no domain import anywhere in the application; the bundle is byte-identical |
| New screens / visual redesign | No | `src/styles`, `public/`, `index.html` untouched |
| Export/import/deletion/backup | No | Not implemented (O-01 remains open) |
| Service worker / offline | No | Not implemented |
| Notifications / permission flows | No | No permission input exists in any derivation (D-25 structural) |
| Production deployment / release | No | No deployment; no release; no tags |
| Changes to approved product rules | No | All decision wording preserved; the three review findings are reported, not silently applied |
| Weakened checks | No | `scripts/verify-spec-examples.mjs` and `tests/e2e/` byte-identical to baseline |

Files changed since `f798030`: `src/domain/**` (11 new files),
`tests/unit/**` (14 new files), `package.json`, `package-lock.json`
(deliberate dev-dependency addition), `playwright.config.ts`,
`tsconfig.test.json` (new), `vitest.config.ts` (new), `README.md`
(development and status sections), `docs/TEST-PLAN.md`, `docs/DECISIONS.md`,
`docs/HANDOFF.md`, `docs/README.md`, `docs/future-plan/PROGRESS-LOG.md`,
`docs/evidence/wo02-*.txt` (4 new), and this report. Nothing else.

## 11. Known limitations and deferred work

1. **The application does not use the domain layer yet.** The UI still reads
   `src/data/mockSelectors.ts` and the fixed `DEMO_TODAY`; wiring is Stage D
   (unauthorized). This is why the bundle is unchanged — by design.
2. **The interaction store is a typed value, not a persistence layer.** The
   preference/interaction store (answers, presentations, dismissals,
   unresolved-conflict flags) is a pure data structure the caller holds;
   persisting it is Stage C work.
3. **Conflict detection is event-boundary based.** A recovered-start conflict
   is detected at the event that adds the assertion
   (`detectRecoveredStartConflict`) and its state is threaded to the cycle
   view as `recoveredStarts` input — the final record set alone cannot
   distinguish a recovered start from a legitimate second start (review
   finding 2 relates: the production and the executable mirror agree).
4. **DT-01/DT-02 (device-clock and midnight-rollover behaviour in the
   application)** are interface-stage tests; the domain seam (`localTodayOf`)
   is tested.
5. **The three review findings of §8** are open documentation/paired-change
   items for the next work orders.
6. **Flakiness remains unmeasured** (single E2E run, `retries: 0` — the
   honesty rule of TEST-PLAN §1 applies).

## 12. Stage boundary confirmation

Stage C (persistence), Stage D (interface integration), Stage E (data
management), Stage F (service worker/offline) and Stage G (release audit)
remain **unauthorized**. This delivery does not merge `progress` into `main`;
the owner's explicit acceptance of the WO-02 delivery is required first. The
product owner remains the sole authority for product decisions, scope
changes, acceptance and release.

---

**Delivery archive:** `Gekkabijin-WO-02-StageB-Delivery.tar.gz` (size and
SHA-256 in the delivery manifest beside this report; extraction and branch
tips verified against the published remote refs). Excludes generated
dependencies, build output, caches and credentials. No secrets, tokens or
personal data are present in the repository, this report or the archive.
