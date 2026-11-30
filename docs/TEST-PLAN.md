# Gekkabijin — Test Plan

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/TEST-PLAN.md
**Stage:** A (WO-01, corrected by WO-01A and WO-01B) — specification only; no tests are implemented or run by this document beyond the checks recorded in §2, §2b and §2c
**Status:** Stage A audit corrections and observation-lifecycle rules applied (WO-01A, WO-01B); awaiting product-owner acceptance

---

## 1. Status convention and honesty rule

Every test case carries a status:

- **Passing** — implemented, run, result available.
- **Implemented** — code exists; not run in the recorded environment.
- **Planned** — specified here; no code yet.
- **Failing** — implemented, run, fails (with the failure recorded).
- **Not verified** — anything else.

**No test may be reported as passing unless it was actually run and its result is
available.** Environment limitations and flakiness are reported explicitly. The
current suite runs with `retries: 0`, so a single pass is a single observation.

## 2. Baseline checks actually run in Stage A (2026-11-30)

Environment: Node v24.22.3, npm 11.19.1, Linux; Playwright Chromium headless shell
v1255 (125.7 MiB download — a clean machine needs this before the suite runs; the
required build is determined by the lockfile).

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0; lockfile SHA-256 unchanged (`d8494559…b625`) |
| TypeScript | `npm run typecheck` | Exit 0, no diagnostics |
| Production build | `npm run build` | Exit 0; 612 KB; JS 193.84 kB (60.32 gzip); CSS 31.26 kB (6.18 gzip) |
| E2E suite | `npm run test:e2e` | **12 / 12 passed** in 23.9 s (6 cases × 2 projects) |
| Spec arithmetic | `node scripts/verify-spec-examples.mjs` | 44 / 44 assertions passed |

The 12 passing e2e cases include: navigation of all five sections; calendar date
selection and month navigation; temporary daily-log save; settings appearance,
privacy and planned data dialogs; **no external requests during navigation**
(desktop + mobile); **axe accessibility checks with zero violations across all five
sections** (desktop + mobile).

Known limits of these results: single run (flakiness not measured); mobile projects
run in desktop Chromium with a mobile viewport, not on a real device; the network
check covers development-navigation only, not the production build or data
workflows; no screen-reader pass was performed.

## 2b. WO-01A checks actually run after the corrections (2026-11-30)

Environment: Node v24.22.3, npm 11.19.1, Linux; Playwright Chromium headless
shell 159.0.8154.6 (build v1255, 125.7 MiB download). All commands were run in
the repository after the WO-01A corrections were applied; none of the results
below are carried over from §2.

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0; lockfile SHA-256 unchanged (`d8494559…b625`) |
| TypeScript | `npm run typecheck` | Exit 0, no diagnostics |
| Production build | `npm run build` | Exit 0 (clean `dist/`); 612 KB; JS 193.84 kB (60.32 gzip); CSS 31.26 kB (6.18 gzip) — sizes identical to the recorded baseline |
| E2E suite | `npm run test:e2e` | **12 / 12 passed** in 24.4 s (6 cases × 2 projects) |
| Spec arithmetic, schema and eligibility | `node scripts/verify-spec-examples.mjs` | **158 / 158 checks passed** (worked examples A–K, domain-schema validation, the eight WO-01A eligibility rules, calendar sanity) |
| Documentation consistency | `node scripts/verify-docs.mjs` | All checks passed — required documents, D-01…D-14, twelve scenarios, examples A–K, classification terminology, asset presence, internal links, absence of obsolete model-name references in living documents |
| Asset inventory | `docs/ASSETS.md` file-presence check (part of `verify-docs.mjs`) | 18 asset files verified present (3 icons + SVG, 12 screenshots, 2 font licence texts) |

Limits stated honestly: single e2e run (retries: 0); mobile projects ran in
desktop Chromium with a mobile viewport, not on a real device; no screen-reader
pass; the network check covers development-navigation only. The "date helper
checks: 66/66" recorded in an earlier external review has no corresponding
script in this repository and could not be re-run; the closest in-repository
equivalent (the calendar-sanity section of `verify-spec-examples.mjs`) is
included in the 158 checks above.

## 2c. WO-01B checks actually run after the lifecycle corrections (2026-11-30)

Environment: Node v24.22.3, npm 11.19.1, git 2.47.3, Linux; Playwright 1.65.1
with Chromium headless shell 159.0.8154.6 (build v1255, 125.7 MiB download).
All commands were run in the repository after the WO-01B specifications,
examples and checker extensions were applied; none of the results below are
carried over from §2 or §2b.

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0; lockfile SHA-256 unchanged (`d8494559…b625`) |
| TypeScript | `npm run typecheck` | Exit 0, no diagnostics |
| Production build | `npm run build` | Exit 0 (clean `dist/`); 612 KB; JS 193.84 kB (60.32 gzip); CSS 31.26 kB (6.18 gzip) — identical to the recorded baseline sizes |
| Browser install | `npx playwright install chromium` | Exit 0 (build v1255) |
| E2E suite | `npm run test:e2e` | **12 / 12 passed** in 24.1 s (6 cases × desktop/mobile Chromium; includes axe zero-violation checks and the zero-external-request check) — regression evidence that the application source remains unchanged |
| Spec arithmetic, schema, eligibility, lifecycle, reminders and medication field | `node scripts/verify-spec-examples.mjs` | **535 / 535 checks passed** — worked examples A–N, domain-schema validation including `medicationContext`, the eight WO-01A eligibility rules, the eligibility-matrix baseline, the twenty lifecycle examples (LC-01…LC-20) with reminder derivation, calendar sanity |
| Documentation consistency | `node scripts/verify-docs.mjs` | All checks passed — 25 required documents, 18 asset files and 20 living documents verified (content, links, terminology, placeholders) |
| Git scope review | `git diff --name-only 8fb5ab8 <work-order tip>` | Only files under `docs/` and the two documentation checkers under `scripts/` changed; no file under `src/`, `tests/` or `public/`, and no `package.json`, `package-lock.json`, `LICENSE`, `index.html` or build/test configuration file was modified |

Limits stated honestly: single e2e run (retries: 0); mobile projects ran in
desktop Chromium with a mobile viewport, not on a real device; no screen-reader
pass; the network check covers development-navigation only. The existing
application tests are regression checks: they confirm the prototype is
unchanged — they are not evidence that the reminder, visual-state or
health-guidance requirements have been implemented, because WO-01B authorizes
specification work only. No real-device, screen-reader or cross-browser
testing was performed.

## 3. Domain and data integrity (Planned — Stage B+)

| ID | Case | Spec |
|---|---|---|
| DI-01 | Valid local dates accepted (month/year boundaries, leap days) | CALC §2.4 |
| DI-02 | Impossible dates rejected (2026-02-30, 2027-02-29, 2100-02-29; 2000-02-29 accepted) | CALC §2.4 |
| DI-03 | Duplicate dates rejected explicitly; no overwrite | VAL §4 |
| DI-04 | Unsorted historical records produce identical derived data | CALC §9 |
| DI-05 | Historical correction (edit a start) recomputes all projections | DOM §8 |
| DI-06 | Missing journal days break episodes; no bridging | DOM §4.1 |
| DI-07 | Incomplete observations retained; excluded where ineligible; open periods anchor where eligible | DOM §4.3, §3.6 |
| DI-08 | Explicit start/end semantics: only assertions associated with a menstrual classification anchor or complete (D-14) | DOM §3.3–3.4 |
| DI-09 | Observation without known start or end retained | DOM §7-G, LIFECYC LC-01 |
| DI-10 | Non-menstrual spotting stored, never enters cycle maths | DOM §5 |
| DI-11 | Unclassified bleeding never classified automatically | DOM §2 |
| DI-12 | Conflicting observations and boundary assertions coexist; conflicts flagged | VAL §6 |
| DI-13 | Import validation: envelope, records, duplicates, atomicity | VAL §5 |
| DI-14 | The twelve scenarios of DOMAIN-MODEL §7, one test each | DOM §7 |
| DI-15 | An unclassified bleeding observation cannot create a cycle start (with or without a start assertion) | DOM §3.3, CALC §7-K |
| DI-16 | An explicitly non-menstrual observation cannot create a cycle start; a boundary assertion on it is flagged as a conflict | DOM §3.3, VAL §6 |
| DI-17 | A start assertion without a menstrual-classified observation never anchors an interval, a cycle day or an estimate (pending stays inert; correcting the classification promotes it) | DOM §3.3, CALC §7-K |
| DI-18 | Invalid classification values (`true`, `false`, `sp`, free text) and malformed records rejected without coercion | VAL §3 |
| DI-19 | Lifecycle-state derivation matches DOMAIN-MODEL §3.6 (A/B/C/D per episode, from that episode's own assertions; never stored) | DOM §3.6, §5.2 |
| DI-20 | Pairing rule: an eligible end closes the most recent unconsumed eligible start; a start-only period followed by a completed period is never mis-paired | DOM §4.2, LIFECYC LC-10 |

## 3b. Lifecycle, reminder and guidance cases (Planned — staged; specification verified now by `scripts/verify-spec-examples.mjs`)

The twenty lifecycle examples are specified with full record sets in
`docs/LIFECYCLE-EXAMPLES.md` and are already verified at the specification
level by the checker (schema, derivations, eligibility matrix, reminder
eligibility). The rows below are the future implementation tests that will
re-verify them in the application.

| ID | Case | Spec |
|---|---|---|
| LC-01 | Menstrual observation, no start or end: retained, displayed as incomplete, eligible for nothing | DOM §3.6 A, LIFECYC LC-01 |
| LC-02 | End known, start unknown: end retained and displayed; never an anchor; completes nothing on its own | DOM §3.6 B, LIFECYC LC-02 |
| LC-03 | Start known, end unknown: open period; anchors cycle day; excluded from durations | DOM §3.6 C, LIFECYC LC-03 |
| LC-04 | Completed period: duration and anchor eligibility; summary presentation | DOM §3.6 D, LIFECYC LC-04 |
| LC-05 | Unclassified observation with a start assertion (pending, inert) | DOM §3.3, LIFECYC LC-05 |
| LC-06 | Non-menstrual observation with a start assertion (conflicted, excluded) | VAL §6, LIFECYC LC-06 |
| LC-07 | Observation-less start assertion (pending, retained, inert) | DOM §3.3, LIFECYC LC-07 |
| LC-08 | Observation-less end assertion (pending; completes nothing) | DOM §3.4, LIFECYC LC-08 |
| LC-09 | Start-only period followed by a later eligible start: interval formed; estimate present; durations exclude both | DOM §4.4, LIFECYC LC-09 |
| LC-10 | Start-only period followed by a later completed period: pairing correct; only the completed period contributes a duration | DOM §4.2, LIFECYC LC-10 |
| LC-11 | End-only observation with sufficient prior history: intervals, estimate and cycle day unchanged | DOM §3.6 B, LIFECYC LC-11 |
| LC-12 | End-only observation without prior history: calm insufficient state; nothing manufactured | LIFECYC LC-12 |
| LC-13 | Ignored 4–7-day follow-up: no record change; no re-asking | REM §3.1, §5, LIFECYC LC-13 |
| LC-14 | Ignored seven-day open-period check-in: start still anchors; no end inferred; no duration | REM §3.2, LIFECYC LC-14 |
| LC-15 | Correcting an incomplete observation: state A → C → D; derived values recompute at each step | DOM §8, LIFECYC LC-15 |
| LC-16 | Historical start assertion added: intervals and estimate recompute; no fabricated history | DOM §8, LIFECYC LC-16 |
| LC-17 | Reminder dismissal then later edit: dismissal alters no record; completion supersedes the check-in | REM §4, LIFECYC LC-17 |
| LC-18 | Browser notifications never enabled: identical in-app behaviour; no permission prompt required | REM §2, LIFECYC LC-18 |
| LC-19 | Application reopened after the due date: one in-app follow-up presented; nothing created by time passage | REM §5, LIFECYC LC-19 |
| LC-20 | Missing journal day between observations: gap breaks episodes; each episode judged on its own assertions | DOM §4.1, LIFECYC LC-20 |
| RM-01 | Incomplete-observation follow-up offered inside the 4–7-day window, based only on recorded dates | REM §3.1 |
| RM-02 | Open-period check-in offered from start + 7; end-only question optional; never required to continue | REM §3.2–3.3 |
| RM-03 | Dismissal is stored in the preference store only; records, classifications and assertions bit-identical after | REM §4 |
| RM-04 | Ignored reminders change nothing and are not re-presented for the same unedited record | REM §5 |
| RM-05 | Reopening after a missed window presents each due follow-up once, in chronological order, in-app | REM §5 |
| RM-06 | Editing or deleting observations recomputes reminder eligibility; no orphaned follow-ups | REM §4–5 |
| RM-07 | Reminder derivation is channel-independent: with notification permission denied/never requested, in-app behaviour identical | REM §2, §5 |
| RM-08 | No reminder path performs network requests, stores records, or writes boundary assertions | REM §2, DOM §8 |
| RM-09 | Reminder content and keys never appear in URLs, logs or crash reports | REM §5, D-07/P-05 |
| RM-10 | Follow-up timing uses local calendar arithmetic; travel and DST never shift a due date | REM §5, CALC §2.3 |
| HG-01 | The medication question is optional, dismissible, separate from classification, and never required to save an observation | HEALTH §2 |
| HG-02 | `medicationContext` accepted only as a string ≤ 300 characters; over-limit and non-string values rejected, never truncated | VAL §3, HEALTH §3 |
| HG-03 | The field and question never appear in URLs, analytics, telemetry, or any network request (zero-external-request check extended to their flows) | HEALTH §3, PV-02/03 |
| HG-04 | All user-facing guidance wording (question, options, labels, signposting) passes an appropriate medical-language review before implementation or release — an acceptance precondition, recorded per release | HEALTH §5 |
| HG-05 | No causal, diagnostic, normal/abnormal or reassurance language anywhere in product copy | HEALTH §4 |

## 4. Calculation correctness (Planned — Stage B+)

| ID | Case | Spec |
|---|---|---|
| CC-01 | Exactly three and exactly four eligible intervals: mean + min–max | CALC §5.2 |
| CC-02 | Five and six intervals: median + Type-7 IQR | CALC §5.2 |
| CC-03 | Type-7 interpolation at fractional positions (28.25 / 32.5 reproduced) | CALC §7-C |
| CC-04 | Outward rounding of range bounds (floor / ceiling) | CALC §5.3 |
| CC-05 | Exact half-day centre ties resolve toward the later date | CALC §7-D |
| CC-06 | More than six intervals: only the most recent six count | CALC §7-E |
| CC-07 | Expired window replaced by explanatory state | CALC §5.6 |
| CC-08 | Window with passed start but unpassed final date still displayed (D-08) | CALC §7-H |
| CC-09 | Incomplete periods excluded from duration statistics | CALC §7-I, §7-N |
| CC-10 | Non-menstrual bleeding excluded from **every** menstrual calculation (interval, cycle-day, durations, statistics, estimate) | DOM §5 |
| CC-11 | Estimate anchored to the most recent eligible start, independent of array order | CALC §5.5, §9 |
| CC-12 | Below three intervals: no estimate, calm insufficient state | CALC §7-J |
| CC-13 | All worked examples A–N reproduced by unit tests mirroring `scripts/verify-spec-examples.mjs` | CALC §7 |
| CC-14 | Eligibility gate: only start assertions on menstrual-classified observations are collected; correcting or removing an eligible observation recomputes intervals, estimates and durations | CALC §3–4, §7-K |
| CC-15 | Open periods (start only) anchor intervals, cycle day and estimates while remaining excluded from duration statistics | CALC §3, §7-L, DOM §3.6 C |
| CC-16 | End-only observations never anchor; their end date never manufactures an interval, start or duration | CALC §3, §7-M, DOM §3.6 B |
| CC-17 | Pairing: an end closes the most recent unconsumed start; completed-period formation recomputes duration statistics only | DOM §4.2, §7-N |

## 5. Date and time behaviour (Planned — Stage B+)

| ID | Case |
|---|---|
| DT-01 | Midnight rollover: a PWA left open overnight does not keep writing to yesterday's date (start, visibilitychange, midnight timer) |
| DT-02 | Device clock changes (manual and NTP jumps) recompute "today" without moving records |
| DT-03 | DST spring-forward and fall-back in the northern hemisphere: day arithmetic unchanged |
| DT-04 | DST transitions in the southern hemisphere (e.g., Australia/Lord Howe with its 30-minute shift) |
| DT-05 | Half-hour offset zones (e.g., Asia/Kolkata, Australia/Lord Howe) |
| DT-06 | UTC+14 (Pacific/Kiritimati) and UTC−11 (Pacific/Pago_Pago): the same instant falls on different local dates; records stay anchored |
| DT-07 | Leap days (2028-02-29) and century rules (2000 yes, 1900/2100 no) |
| DT-08 | Historical dates: entry of records years in the past; year range boundary |
| DT-09 | International date-line travel: today may jump a day; records unchanged |

The existing date helpers already construct local midnight and round millisecond
differences (correct for ±1 h shifts); the production module moves to explicit
calendar arithmetic, removing even that assumption. Tests run with `process.env.TZ`
switched per zone.

## 6. User interface and accessibility (Planned — staged; baseline facts recorded)

Viewports: 320, 390, 820 (tablet), 1280–1440 (desktop).

| ID | Case |
|---|---|
| UI-01 | No horizontal document overflow at any supported viewport, including 320 px (baseline defect: calendar card 326 px wide, right edge 342 px at 320 px — to be corrected per D-06) |
| UI-02 | Compact 320 px calendar remains usable; 36 px cells retained if accessible |
| UI-03 | Touch targets ≥ 44×44 CSS px (baseline defect: "View calendar" under 44 px in mobile viewports) |
| UI-04 | Keyboard-only journeys complete (all five sections, log save, dialogs) |
| UI-05 | Screen-reader labels; live regions announce concise status (baseline defect: whole detail panel announced) |
| UI-06 | Modal focus management: background inert, unique dialog ids, focus restore (baseline defects) |
| UI-07 | Reduced-motion preferences respected |
| UI-08 | WCAG 2.2 AA: axe zero violations across sections, dialogs and states; contrast of every text pair (baseline: 23 pairs measured, all ≥ 4.68:1; gold and sakura fail as text and are decorative only) |
| UI-09 | Light and dark themes both pass the full UI check set |
| UI-10 | Estimates always visually and semantically labelled as estimates |
| UI-11 | The five record states (completed period, open period, incomplete observation, unclassified bleeding, non-menstrual bleeding) are distinguishable at a glance using shape and label, never colour alone | VISUAL §2–3 |
| UI-12 | The open-period live marker is fully recognisable without animation; its optional pulse is disabled under `prefers-reduced-motion` and never flashes | VISUAL §3.2, §5 |
| UI-13 | A calendar legend (or equivalent) lists every marker meaning as accessible text | VISUAL §3.5 |
| UI-14 | At most one primary marker per day cell; no overflow, cell growth or unreadable day numbers at any supported viewport | VISUAL §3.5, §6, D-06 |
| UI-15 | Day-cell states are announced concisely to screen readers (date + state, stable order); the open-period meaning is perceivable non-visually | VISUAL §5 |
| UI-16 | Day cells are keyboard-focusable; the state is conveyed on focus; the legend is reachable | VISUAL §5 |

## 7. Privacy and PWA (Planned — staged)

| ID | Case |
|---|---|
| PV-01 | No personal dates, symptoms, notes or records in URLs, history entries, fragments or referrers (D-07) |
| PV-02 | No analytics, telemetry or tracking code or network calls anywhere |
| PV-03 | Zero external requests across every workflow on the production build (extends the current dev-navigation check) |
| PV-04 | No personal records in Cache Storage (service-worker stage) |
| PV-05 | App-shell offline: reload works offline after one prior online load; empty-database offline shows empty states, not errors |
| PV-06 | Service-worker updates detected; never reload over a dirty draft; old caches removed on activation |
| PV-07 | Export contains all user-owned records; is generated locally; never transmitted |
| PV-08 | Import validates before writing; atomic; never executes content |
| PV-09 | Complete deletion removes all app-owned stores; verifies; reports failures honestly |
| PV-10 | Browser-storage limitations (no automatic encryption; private-browsing restrictions; quota errors) documented in-product honestly |

## 8. Known suite gaps (recorded for the next stage)

- `tsconfig.json` includes only `src`; the test file, Playwright and Vite
  configurations are outside type checking (type errors in tests currently surface
  as runtime failures).
- `playwright.config.ts` sets `reuseExistingServer: true`, which can let a stale
  dev server satisfy the webServer check and mask a regression.
- No unit-test runner is wired into `package.json` (Stage A is documentation-only;
  wiring one is a small code change requiring owner approval).
- No project against the production build; no visual-regression comparison; no
  real-device testing; no screen-reader pass; flakiness unmeasured.

These are recommendations for the next work order, not silent changes.

## 9. Traceability

- Domain cases ← `docs/DOMAIN-MODEL.md`; calculation cases ←
  `docs/CALCULATION-SPEC.md`; validation cases ← `docs/VALIDATION-SPEC.md`;
  lifecycle, reminder and guidance cases ← `docs/LIFECYCLE-EXAMPLES.md`,
  `docs/REMINDER-SPEC.md`, `docs/HEALTH-GUIDANCE.md`; visual-state cases ←
  `docs/VISUAL-STATES.md`; interface rules ← WO-01 D-06/D-07 and
  `docs/ARCHITECTURE.md` §7.
- Verification of the baseline numbers in §2: `docs/reports/WO-01-VERIFICATION-EVIDENCE.md`.
- Verification of the WO-01A corrections in §2b: `docs/reports/WO-01A-COMPLETION-REPORT.md`.
- Verification of the WO-01B corrections in §2c: `docs/reports/WO-01B-COMPLETION-REPORT.md`.
