# Gekkabijin — Test Plan

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/TEST-PLAN.md
**Stage:** A (WO-01, corrected by WO-01A and WO-01B, extended by WO-01C, corrected by WO-01C-A) — specification; implemented stages record their fresh verification results in §2f, §10, §11, §12 and §13
**Status:** Stage A audit corrections, observation-lifecycle rules, boundary-confirmation rules and the BC-19 conflict-state correction applied (WO-01A, WO-01B, WO-01C, WO-01C-A); accepted by the product owner with Stage A (WO-01D, 2026-12-01); Stages B–G implemented under WO-02, WO-03 and WO-03A on `progress`; later verification work (WO-04, WO-05, WO-05A, WO-05A.1, WO-05B) is recorded in §13; implementation status of the case matrix is recorded in §6, §7, §10 and the stage reports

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

## 2d. WO-01C checks actually run after the boundary-confirmation work (2026-12-01)

Environment: Node v24.22.3, npm 11.19.1, git 2.47.3, Linux; Playwright 1.65.1
with Chromium headless shell (build v1255). All commands were run in the
repository after the WO-01C specifications, examples and checker extensions
were applied; none of the results below are carried over from §2, §2b or §2c.

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0; lockfile SHA-256 unchanged (`d8494559…b625`) |
| TypeScript | `npm run typecheck` | Exit 0, no diagnostics |
| Production build | `npm run build` | Exit 0 (clean `dist/`); 612 KB; JS 193.84 kB (60.32 gzip); CSS 31.26 kB (6.18 gzip) — identical to the recorded baseline sizes |
| E2E suite | `npm run test:e2e` | **12 / 12 passed** (6 cases × desktop/mobile Chromium; includes axe zero-violation checks and the zero-external-request check) — regression evidence that the application source remains unchanged |
| Spec arithmetic, schema, eligibility, lifecycle, reminders, precision, questions and conflicts | `node scripts/verify-spec-examples.mjs` | **1091 / 1091 checks passed** — worked examples A–P (including the WO-01C Examples O and P), domain-schema validation including `medicationContext` and the boundary-precision fields, the eight WO-01A eligibility rules, the eligibility-matrix baseline, the twenty lifecycle examples, the eight interaction situations, the twenty-four boundary-confirmation examples (BC-01…BC-24) with the question pacing rules P1–P4, the conflict rules and the notification-independence assertions, calendar sanity |
| Documentation consistency | `node scripts/verify-docs.mjs` | All checks passed — 26 required documents (including the WO-01C completion report), 18 asset files and 20 living documents verified (content, links, terminology, decision IDs D-01…D-25, open item O-07, twenty LC and twenty-four BC example headers, placeholder scan) |
| Git scope review | `git diff --name-only 5f07e35 <work-order tip>` | Only files under `docs/` and the two documentation checkers under `scripts/` changed; no file under `src/`, `tests/` or `public/`, and no `package.json`, `package-lock.json`, `LICENSE`, `index.html` or build/test configuration file was modified |

Limits stated honestly: single e2e run (retries: 0); mobile projects ran in
desktop Chromium with a mobile viewport, not on a real device; no screen-reader
pass; the network check covers development-navigation only. Specification
checks verify the **specifications** (schema, eligibility, examples, question
derivation, conflict rules) through the checkers' executable mirror of them;
they are not evidence that questions, precision fields or conflict handling
are implemented — WO-01C authorizes no implementation. Not performed: no
real-device, screen-reader, cross-browser or notification-channel testing.

## 2e. WO-01C-A checks actually run after the BC-19 conflict-state correction (2026-12-01)

Environment: Node v24.22.3, npm 11.19.1, git 2.47.3, Linux; Playwright 1.65.1
with the Chromium headless shell (build v1255). All commands were run in the
repository after the BC-19 correction was applied; none of the results below
are carried over from §2d. The full checker output of this run is preserved as
`docs/evidence/wo01ca-spec-checker-last-run.txt`.

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0; lockfile SHA-256 unchanged (`d8494559…b625`) |
| TypeScript | `npm run typecheck` | Exit 0, no diagnostics |
| Production build | `npm run build` | Exit 0 (clean `dist/`); 612 KB; JS 193.84 kB (60.32 gzip); CSS 31.26 kB (6.18 gzip) — identical to the recorded baseline sizes |
| E2E suite | `npm run test:e2e` | **12 / 12 passed** in 24.3 s (6 cases × desktop/mobile Chromium; includes axe zero-violation checks and the zero-external-request check) — regression evidence that the application source remains unchanged |
| Spec arithmetic, schema, eligibility, lifecycle, reminders, precision, questions and conflicts | `node scripts/verify-spec-examples.mjs` | **1119 / 1119 checks passed** (up from 1091) — every §2d capability re-verified plus the rewritten BC-19 (preserved pairing while unresolved, no re-pairing, cycle-day and estimate invariance, read-only derivation, the step-3 explicit resolution with recomputed durations, intervals and estimate) and the `pairingWithoutStarts` unresolved-conflict derivation view; zero failures |
| Documentation consistency | `node scripts/verify-docs.mjs` | All checks passed — 27 required documents (including the WO-01C-A completion report), 18 asset files and 20 living documents verified (content, links, terminology, decision IDs D-01…D-25, open item O-07, twenty LC and twenty-four BC example headers, placeholder scan) |
| Git scope review | `git diff --name-only 3787052 <work-order tip>` | Only files under `docs/` and the two documentation checkers under `scripts/` changed; no file under `src/`, `tests/` or `public/`, and no `package.json`, `package-lock.json`, `LICENSE`, `index.html` or build/test configuration file was modified |

Limits stated honestly: single e2e run (retries: 0); mobile projects ran in
desktop Chromium with a mobile viewport, not on a real device; no
screen-reader pass; the network check covers development-navigation only. The
specification checks verify the corrected conflict-state semantics
(BC-19/CC-21) through the checker's executable mirror; they are not evidence
that conflict handling is implemented — WO-01C-A authorizes no implementation.

## 2f. WO-02 checks actually run after the domain-engine implementation (2026-12-01)

Environment: Node v24.22.3, npm 11.19.1, git 2.47.3, Linux; Vitest 3.2.7 with
the Chromium headless shell (build v1255). All commands were run in the
repository after the WO-02 implementation was applied; none of the results
below are carried over from §2e. The full outputs are preserved as
`docs/evidence/wo02-verification.txt`.

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0 (lockfile extended once, deliberately, by the WP0 dev-dependency addition: vitest 3.2.7 + @types/node 24) |
| TypeScript (application) | `npm run typecheck` | Exit 0, no diagnostics (`tsc -b`, `src` only) |
| TypeScript (tests) | `npm run typecheck:tests` | Exit 0, no diagnostics (`tsc -p tsconfig.test.json`) |
| Unit-test suite | `npm run test:unit` | **335 / 335 passed** across 14 files — LC-01…LC-20, BC-01…BC-24, worked Examples A–P, the §5.1 eligibility matrix, the DT-01/DT-03…DT-09 date and timezone cases, immutability and the §3–§3c/§4 matrices, against the production TypeScript implementation with independently authored expected values |
| E2E suite | `CI=1 npm run test:e2e` | **12 / 12 passed** (fresh dev server — the WP0.4 correction prevents any stale-server reuse; includes axe zero-violation and zero-external-request checks) |
| Production build | `npm run build` | Exit 0; bundle byte-identical to the accepted baseline (aggregate SHA-256 `989d4361…69cf` of `dist/assets/*.js|css` unchanged) — the domain layer is not imported by the application, so no runtime behaviour changed |
| Specification checker | `node scripts/verify-spec-examples.mjs` | **1119 / 1119 checks passed** — unchanged, not weakened |
| Documentation checker | `node scripts/verify-docs.mjs` | All checks passed — 29 required documents, 21 asset files, 20 living documents |
| Domain purity scans | `grep` over `src/domain` | 0 React imports, 0 DOM globals (the only `window`-like name is the six-interval window, renamed `windowIntervals`), 0 storage/network/fs/console references; the single `new Date(clock)` converts a caller-supplied instant in `localTodayOf` (the documented clock seam) |
| Git scope review | `git diff --name-only f798030 <tip>` | Only `src/domain/**`, `tests/unit/**`, `package.json`, `package-lock.json`, `playwright.config.ts`, `tsconfig.test.json`, `vitest.config.ts`, `README.md` (development section), `docs/evidence/wo02-*.txt`, `docs/TEST-PLAN.md`, `docs/DECISIONS.md`, `docs/HANDOFF.md`, `docs/README.md`, `docs/future-plan/PROGRESS-LOG.md`, `docs/reports/WO-02-COMPLETION-REPORT.md` — no `src/app`, `src/components`, `src/features`, `src/styles`, `src/data`, `src/lib`, `public/`, `index.html`, `LICENSE` or `scripts/verify-spec-examples.mjs` / `tests/e2e` change |

The unit suite verifies the **production implementation**; the specification
checker remains a separate specification-level regression and was not
replaced or weakened (its file is byte-identical to the accepted baseline).

## 3. Domain and data integrity (Implemented and passing — WO-02 unit suite)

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
| DI-21 | Boundary-precision schema: `menstrualStartApprox`/`menstrualEndApprox` accepted only as `true`; exact + approximate of the same boundary rejected `BOUNDARY_PRECISION_CONFLICT`; different boundaries coexist | VAL §3, LIFECYC BC-16 |
| DI-22 | Recovery answers validated: a date after the recording date rejected `START_AFTER_OBSERVATION`; the same date resolves to the started-today path only after confirmation | VAL §3, LIFECYC BC-17 |
| DI-23 | Approximate assertions never enter any calculation: eligible starts/ends, intervals, durations, estimate, cycle day all unchanged by an approximate boundary | DOM §3.7, CALC §3, LIFECYC BC-03/BC-15 |
| DI-24 | Relationship conflicts: overlapping completed periods and recovered starts inside periods retained and flagged, excluded from durations and affected intervals; ambiguous ends held inert; two open periods never auto-closed | VAL §6, LIFECYC BC-18…BC-21 |

## 3b. Lifecycle, reminder and guidance cases (Implemented and passing — WO-02 unit suite; specification also verified by `scripts/verify-spec-examples.mjs`)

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
| RM-11 | Boundary-question derivation is a pure function of (records, interaction state, event date); no notification-permission input; identical in-app behaviour with notifications never enabled | REM §2, §3.4, LIFECYC BC-23 |
| RM-12 | Presentation counting is shared across channels (event card, catch-up, notification mirror); caps cannot be evaded by switching surfaces; reopening after missed events presents due questions once, in chronological order | REM §3.4, §5–6, LIFECYC BC-24 |
| RM-13 | Interaction answers (continuing, unsure, I don't remember, started earlier) are stored in the interaction store only; records, classifications and assertions bit-identical after every answer | REM §5, DOM §5.2, LIFECYC BC-10/BC-11/BC-04 |
| RM-14 | Question and follow-up content never in URLs, logs or crash reports; default notification content is the application name alone; no badges or sounds for unresolved optional questions | REM §7, D-07/P-05, D-25 |
| HG-01 | No medication question, field or prompt exists in the interface (D-18 revised 2026-12-22) | HEALTH §1; content boundary unit test; e2e |
| HG-02 | Legacy `medicationContext` accepted only as a string ≤ 300 characters; over-limit and non-string values rejected, never truncated; never displayed or used | VAL §3, HEALTH §2; validation unit test |
| HG-03 | The field and question never appear in URLs, analytics, telemetry, or any network request (zero-external-request check extended to their flows) | HEALTH §3, PV-02/03 |
| HG-04 | All user-facing guidance wording (question, options, labels, signposting) passes an appropriate medical-language review before implementation or release — an acceptance precondition, recorded per release | HEALTH §5 |
| HG-05 | No causal, diagnostic, normal/abnormal or reassurance language anywhere in product copy | HEALTH §4 |

## 3c. Boundary-confirmation cases (Implemented and passing — WO-02 unit suite; specification also verified by `scripts/verify-spec-examples.mjs`)

The twenty-four boundary-confirmation examples (WO-01C §12) are specified with
full record sets and interaction answers in `docs/LIFECYCLE-EXAMPLES.md` §4
and are already verified at the specification level by the checker (schema,
derivations, question eligibility, pacing rules, conflict rules). The rows
below are the future implementation tests that will re-verify them in the
application.

| ID | Case | Spec |
|---|---|---|
| BC-01 | Start question at a recording event; "Yes, it started today" creates exactly one exact start assertion; saving never blocked; question suppressed for the period | REM §3.1, LIFECYC BC-01 |
| BC-02 | "No, it started earlier" + exact date: pending assertion, then LC-16 derivations; end-question pacing from the recovered start | REM §3.2, LIFECYC BC-02 |
| BC-03 | "No, it started earlier" + approximate date: approximate assertion retained and displayed, never numeric; end-only catch-up content | DOM §3.7, LIFECYC BC-03 |
| BC-04 | "I don't remember": nothing created; recovery permanently suppressed; catch-up must not re-invite a start date | REM §3.2, LIFECYC BC-04 |
| BC-05 | "I'm not sure": exactly one retry at the next eligible journal event, then suppressed; records bit-identical | REM §3.1, LIFECYC BC-05 |
| BC-06 | Continuation day of a known-open period: no start question; a two-day gap re-arms it | REM §3.1, LIFECYC BC-06 |
| BC-07 | A date already carrying a start assertion never re-asks; a same-date create is rejected `DUPLICATE_DATE`; an edit re-asks nothing | VAL §4, LIFECYC BC-07 |
| BC-08 | Three-day initial threshold (P1): a single date comparison per event; pure calendar arithmetic | REM §3.3.1, LIFECYC BC-08 |
| BC-09 | "Yes, today is the last day" closes the period; duration enters statistics; end question never asked again for the completed period | REM §3.3, LIFECYC BC-09 |
| BC-10 | "No, my period is continuing": no assertion; next enquiry ≥ answer + 2 at a new event; never at the very next entry | REM §3.3 P2, LIFECYC BC-10 |
| BC-11 | "I'm not sure" on the end question: distinct interaction state, identical pacing | REM §3.3, LIFECYC BC-11 |
| BC-12 | Three-presentation cap (P3) per period per epoch and per lifetime; the record stays open and the start stays a valid anchor | REM §3.3 P3, LIFECYC BC-12 |
| BC-13 | Unknown-start pacing: from the episode's first recorded day + 3, requiring two recorded menstrual days; a single-day observation gets the calmer catch-up | REM §3.3 P1, LIFECYC BC-13 |
| BC-14 | End-only records receive the recovery question, never the end question | REM §3.3/§4.3, LIFECYC BC-14 |
| BC-15 | Approximate boundary promoted to exact by explicit confirmation: derivations recompute (Example P); the downgrade is refused | DOM §3.7, LIFECYC BC-15 |
| BC-16 | `BOUNDARY_PRECISION_CONFLICT` and the approximate-flag type rule; different boundaries coexist | VAL §3, LIFECYC BC-16 |
| BC-17 | `START_AFTER_OBSERVATION`; the same-date resolution to "started today" after confirmation | VAL §3, LIFECYC BC-17 |
| BC-18 | Recovered end creating overlapping completed periods: both flagged, both excluded from durations; flagged intervals excluded from the estimate window; P4 suppression | VAL §6, LIFECYC BC-18 |
| BC-19 | Recovered start strictly inside a completed period: retained and flagged; the original pairing is preserved while unresolved (no re-pairing before resolution); the recovered start anchors nothing; explicit resolution (correct, remove or reclassify) is the only recalculation trigger; original start never moved or deleted | VAL §6, DOM §4.2, LIFECYC BC-19 |
| BC-20 | New start while a previous period remains open: resolution opportunity once; never auto-closed; LC-09 derivations | REM §6, LIFECYC BC-20 |
| BC-21 | Ambiguous end association: `ASSOCIATION_AMBIGUOUS`, held calculation-inert, clarification prompt; P4 for both candidate periods | VAL §6, LIFECYC BC-21 |
| BC-22 | End-only observation over six full historical cycles: estimate bit-identical; basis names the historical starts, never the end | CALC §5.8, LIFECYC BC-22 |
| BC-23 | Notification independence: no permission parameter in any derivation; identical in-app questions; default notification content is the app name alone | REM §7, LIFECYC BC-23 |
| BC-24 | Reopening after missed events: one presentation, chronological; an edit begins a new epoch that re-arms pacing while preserving the lifetime cap | REM §6, LIFECYC BC-24 |
| IN-01 | The eight interaction situations map to exactly one stored interaction state each; the priority order (conflict > start > end > catch-up) holds at every journal event | REM §5, LIFECYC §4 (situations) |
| IN-02 | Epoch rules: an edit that changes a boundary value re-arms pacing and grants at most one backstop while preserving the lifetime cap | REM §6, LIFECYC BC-24 |

## 4. Calculation correctness (Implemented and passing — WO-02 unit suite)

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
| CC-13 | All worked examples A–P reproduced by unit tests mirroring `scripts/verify-spec-examples.mjs` | CALC §7 |
| CC-14 | Eligibility gate: only start assertions on menstrual-classified observations are collected; correcting or removing an eligible observation recomputes intervals, estimates and durations | CALC §3–4, §7-K |
| CC-15 | Open periods (start only) anchor intervals, cycle day and estimates while remaining excluded from duration statistics | CALC §3, §7-L, DOM §3.6 C |
| CC-16 | End-only observations never anchor; their end date never manufactures an interval, start or duration | CALC §3, §7-M, DOM §3.6 B |
| CC-17 | Pairing: an end closes the most recent unconsumed start; completed-period formation recomputes duration statistics only | DOM §4.2, §7-N |
| CC-18 | Approximate boundaries never widen, shift or otherwise influence a numeric estimate; only exact assertions are collected | CALC §3–4, §7-P, DOM §3.7 |
| CC-19 | The end-only historical estimate: bit-identical before and after an end-only observation over sufficient history; anchored at the most recent eligible start | CALC §5.8, §7-O |
| CC-20 | Flagged (conflicted) periods: durations excluded and the intervals anchored at flagged starts excluded from the estimate window; the estimate recomputes from unflagged starts | VAL §6, LIFECYC BC-18/BC-19 |
| CC-21 | Unresolved-conflict pairing invariants (BC-19): conflict detection preserves the original completed-period association — no re-pairing of the existing end to the recovered start, no spuriously open start; the recovered start sets no interval, cycle day or estimate anchor while unresolved; the derivation never mutates records; after the user's explicit resolution, durations, intervals and the estimate recompute from the resolved records | VAL §6, DOM §4.2, CALC §4 step 1, LIFECYC BC-19 |

## 5. Date and time behaviour (Implemented and passing — WO-02 unit suite; DT-01/DT-02 device-side remain interface-stage)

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

## 6. User interface and accessibility (Partially implemented under WO-03/WO-03A; remaining cases planned — baseline facts recorded)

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
| UI-17 | Question surfaces are inline and dismissible, never modal for a follow-up, never blocking a save; one question at a time in the priority order; full answer labels; visible skip control; no badges or dots on navigation | VISUAL §4, REM §3.4 |
| UI-18 | Approximate boundaries display an explicit qualifier ("start recorded as approximate — around {date}"), never rendered as an exact date; the date detail panel states the precision | VISUAL §2, DOM §3.7 |
| UI-19 | Conflict-resolution prompts use the calm card treatment with plain language, no warning colours or error styling; both records visibly kept; affected statistics visibly excluded | VISUAL §4, VAL §6 |

## 7. Privacy and PWA (Partially implemented under WO-03/WO-03A; remaining cases planned)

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

- ~~`tsconfig.json` includes only `src`; the test file, Playwright and Vite
  configurations are outside type checking~~ **Closed by WO-02 WP0.2**
  (2026-12-01): `tsconfig.test.json` type-checks `src`, `tests/unit` and
  `vitest.config.ts` via `npm run typecheck:tests`, while the production
  `tsc -b` program still includes `src` only.
- ~~`playwright.config.ts` sets `reuseExistingServer: true`, which can let a
  stale dev server satisfy the webServer check and mask a regression~~
  **Closed by WO-02 WP0.4** (2026-12-01): `reuseExistingServer` is now
  `!process.env.CI`; verification runs use `CI=1` so a fresh server always
  starts (before/after evidence: `docs/evidence/wo02-playwright-*.txt`).
- ~~No unit-test runner is wired into `package.json`~~ **Closed by WO-02
  WP0.1/WP0.3** (2026-12-01, the O-05 engineering-readiness package):
  Vitest 3.2.7 wired with `test:unit` / `typecheck:tests` scripts and an
  `engines.node >= 22.0.0` declaration; 335 unit tests pass.
- Production-build coverage exists (`tests/e2e/security-headers.spec.ts` and
  `tests/e2e/offline.spec.ts` against the production preview); no
  visual-regression comparison; no real-device testing (LR-03, preview-stage
  residual risk accepted by the owner on 2026-12-25); no manual screen-reader
  pass (LR-04, same acceptance); flakiness unmeasured. Automated browser-engine
  coverage exists for Chromium, Firefox and WebKit (desktop and mobile
  projects); Playwright WebKit is not physical iOS Safari verification.

These are recommendations for the next work order, not silent changes.

## 9. Traceability

- Domain cases ← `docs/DOMAIN-MODEL.md`; calculation cases ←
  `docs/CALCULATION-SPEC.md`; validation cases ← `docs/VALIDATION-SPEC.md`;
  lifecycle, reminder and guidance cases ← `docs/LIFECYCLE-EXAMPLES.md`,
  `docs/REMINDER-SPEC.md`, `docs/HEALTH-GUIDANCE.md`; boundary-confirmation
  and interaction cases ← `docs/LIFECYCLE-EXAMPLES.md` §4,
  `docs/REMINDER-SPEC.md` §3–§7, `docs/VALIDATION-SPEC.md` §6; visual-state
  and question-surface cases ← `docs/VISUAL-STATES.md`; interface rules ←
  WO-01 D-06/D-07 and `docs/ARCHITECTURE.md` §7.
- Verification of the baseline numbers in §2: `docs/reports/WO-01-VERIFICATION-EVIDENCE.md`.
- Verification of the WO-01A corrections in §2b: `docs/reports/WO-01A-COMPLETION-REPORT.md`.
- Verification of the WO-01B corrections in §2c: `docs/reports/WO-01B-COMPLETION-REPORT.md`.
- Verification of the WO-01C work in §2d: `docs/reports/WO-01C-COMPLETION-REPORT.md`.
- Verification of the WO-01C-A correction (BC-19 conflict-state consistency) in §2e: `docs/reports/WO-01C-A-COMPLETION-REPORT.md`.
- Verification of the WO-03A work in §10: `docs/reports/WO-03A-COMPLETION-REPORT.md`.

## 10. WO-03A verification record (2026-12-19)

Environment: Windows (Git Bash), Node v26.15.1, npm 11.21.3, Playwright
Chromium (pre-installed browser binary in the user profile). Commands were run
fresh in the repository on the final `progress` worktree; none of the results
below are carried over from WO-03.

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0 (locked dependency set installed; advisory about install scripts for `esbuild` only) |
| TypeScript | `npm run typecheck` | Exit 0 |
| Test TypeScript | `npm run typecheck:tests` | Exit 0 |
| Unit suite | `npm run test:unit` | **398 passed (398)**, 18 files (domain, storage, transfer, calendar states, content boundary) |
| Production build | `npm run build` | Exit 0; `dist/sw.js` generated with content-derived build version |
| E2E suite | `CI=1 npm run test:e2e` | **32 passed (32)**, desktop + mobile Chromium; includes first-use notice and disclosures, merge/conflict/idempotence/override, replace confirmation, rejected records blocking apply, blocked deletion recovery, service-worker update and failed-update fallback, offline reload with return online, external-request scan, accessibility smoke, 320 px overflow |
| Update test stability | `CI=1 npx playwright test tests/e2e/update.spec.ts --repeat-each=5` | **10 passed (10)**, 5 repeats × desktop/mobile Chromium |
| Spec arithmetic | `node scripts/verify-spec-examples.mjs` | ALL CHECKS PASSED (1119 checks), exit 0 |
| Documentation consistency | `node scripts/verify-docs.mjs` | ALL CHECKS PASSED (required documents, assets and living documents; see final report for exact counts) |
| Privacy/network | e2e external-request assertions and production build inspection | No external application requests; Cache Storage holds app-shell files only |
| Git scope | `git status`, `git diff --stat` | Only intended source, test, script, screenshot and documentation files changed; `main` untouched |

WO-03A evidence details:

- Storage tests cover schema v2 migration, unknown newer schema refusal, null transaction
  refusal, atomic import apply (merge and replace), validation failure rollback,
  preference handling, and deleted / blocked / failed deletion outcomes with
  store-clear failure leaving data unchanged.
- Transfer tests cover merge additions/unchanged/conflicts, explicit override,
  idempotent re-import, replace plan, `recordsEqual` ignoring `updatedAt`, and
  legacy or malformed preferences.
- Content-boundary tests verify the exact general and forecast disclosure
  wording, their use on the required surfaces, and the absence of prohibited
  affirmative medical advice, diagnosis, treatment, reassurance or validated
  prediction wording.
- E2E update tests run against a local static server built from `dist`: a broken
  service-worker update keeps the old worker, and a valid waiting update is
  applied only through the user's action. The valid update serves an updated
  app shell and worker version; after reload the test asserts the updated
  shell marker, the new cache and no waiting worker.
- Screenshots `docs/screenshots/wo03a-*.png` were captured from the production
  preview with temporary verification records in a throwaway browser profile.
- **Not verified in WO-03A:** real-device and screen-reader testing, Firefox and
  WebKit, flakiness rate across repeated runs, deployment, and independent review
  (not performed; no reviewer available). D-18 medical-language review was not
  performed. O-06 remains open with provisional markers; O-07 remains open with
  the strict rule retained.

## 11. WO-03A-B verification record (2026-12-20)

Environment: Windows (Git Bash), Node v26.15.1, npm 11.21.3, Playwright
Chromium. Commands were run on the corrected `progress` worktree.

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0; 0 vulnerabilities |
| TypeScript | `npm run typecheck` | Exit 0 |
| Test TypeScript | `npm run typecheck:tests` | Exit 0 |
| Focused storage suite | `npx vitest run tests/unit/storage.test.ts` | **33 passed (33)**, exit 0 |
| Focused deletion E2E | `CI=1 npx playwright test tests/e2e/app.spec.ts -g "delete\|deletion"` | **6 passed (6)**, desktop + mobile Chromium, exit 0 |
| Unit suite | `npm run test:unit` | **402 passed (402)**, 18 files, exit 0 |
| Production build | `npm run build` | Exit 0 |
| Full E2E suite | `CI=1 npm run test:e2e` | **34 passed (34)**, desktop + mobile Chromium, exit 0 |
| Spec arithmetic | `node scripts/verify-spec-examples.mjs` | ALL CHECKS PASSED (1119 checks), exit 0 |
| Documentation consistency | `node scripts/verify-docs.mjs` | ALL CHECKS PASSED (32 required documents, 31 asset files, 21 living documents), exit 0 |
| Privacy/network | e2e external-request assertions unchanged | Passed; no external application requests |
| Git scope | `git status`, `git diff --check` | Only intended source, test and documentation files changed; `main` untouched |

WO-03A-B deletion coverage:

- Repository tests cover immediate success (A), blocked then automatic
  success without retry (B/D), blocked then asynchronous error (C), retry
  after terminal failure without the closed original connection (E), no
  duplicate deletion request while pending (F), and repository lifecycle after
  deletion or failure including fresh empty initialization (G).
- Store-clear failure still leaves records unchanged and reports
  `STORAGE_WRITE_FAILED`; deletion request errors report
  `STORAGE_DELETE_FAILED` and preserve the original cause.
- Browser tests cover blocked deletion staying on Settings, showing the
  waiting state, then updating to success automatically after the other
  connection closes, and failure showing a Try again action that succeeds.
- **Not verified in WO-03A-B:** independent review (not performed), D-18
  medical-language review (not performed), O-06 final marker artwork/wording
  and O-07 confirmation (owner decisions outstanding), Firefox/WebKit,
  real-device and screen-reader testing.

## 12. WO-03C verification record (2026-12-20)

Environment: Windows (Git Bash), Node v26.15.1, npm 11.21.3, Playwright
Chromium. Commands were run on the remediated `progress` worktree.

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0; 0 vulnerabilities |
| TypeScript | `npm run typecheck` | Exit 0 |
| Test TypeScript | `npm run typecheck:tests` | Exit 0 |
| Focused WO-03C unit tests | `npx vitest run tests/unit/transfer.test.ts tests/unit/onboarding.test.ts tests/unit/localDayRefresh.test.ts tests/unit/storage.test.ts tests/unit/contentBoundary.test.ts` | **74 passed (74)**, exit 0 |
| Unit suite | `npm run test:unit` | **422 passed (422)**, 20 files, exit 0 |
| Production build | `npm run build` | Exit 0 |
| Full E2E suite | `CI=1 npm run test:e2e` | **42 passed (42)**, desktop + mobile Chromium, exit 0 |
| Spec arithmetic | `node scripts/verify-spec-examples.mjs` | ALL CHECKS PASSED (1119 checks), exit 0 |
| Documentation consistency | `node scripts/verify-docs.mjs` | ALL CHECKS PASSED (33 required documents, 31 asset files, 21 living documents), exit 0 |
| Privacy/network | e2e external-request assertions unchanged | Passed; no external application requests |
| Git scope | `git status`, `git diff --check` | Only intended source, test, script and documentation files changed; `main` untouched |

WO-03C coverage details are in `docs/reports/WO-03C-REMEDIATION-REPORT.md`.

- **Not verified in WO-03C:** owner acceptance (pending), D-18
  medical-language review (not performed; D-18 remains outstanding), O-06
  final marker artwork/wording and O-07 confirmation (owner decisions
  outstanding), Firefox/WebKit, real-device and screen-reader testing. The
  deletion error transitions remain simulation-only, as recorded in the audit
  (IR-OBS-02).

## 13. Verification history after WO-03C (WO-04, WO-05, WO-05A, WO-05A.1, WO-05B)

This section is a concise index of the verification work recorded after §12.
Each row reports the results recorded in the linked work-order report. The
results in this section were **reported by those work orders**; they were not
re-run for WO-05C (documentation only). Historical records in §2 to §12 keep
their original dates and counts. These runs were local; no GitHub CI workflow
evidence exists for them.

| Work order | Date | Commands and reported results | Report |
|---|---|---|---|
| WO-04 | 2026-12-22 | Typecheck (0), test typecheck (0), `npm run test:unit` (22 files, 430 tests passed), `npm run build` (0), `CI=1 npm run test:e2e` (42 passed, desktop and mobile Chromium), `node scripts/verify-spec-examples.mjs` (1111 / 1111 checks passed), `node scripts/verify-docs.mjs` (all checks passed). Independent audit verdict PASS WITH LOW FINDINGS; WO04-LOW-01 and WO04-LOW-02 were resolved by a documentation correction (the corrected tree was not independently audited). | `docs/reports/WO-04-D18-O06-O07-CLOSURE-REPORT.md`, `docs/reports/WO-04-AUDIT-CORRECTION-ADDENDUM.md` |
| WO-05 | 2026-12-22 | Typecheck (0), test typecheck (0), `npm run test:unit` (22 files, 430 tests passed), `npm run build` (0), `CI=1 npm run test:e2e` (48 passed, desktop and mobile Chromium), `node scripts/verify-spec-examples.mjs` (1111 checks passed), `node scripts/verify-docs.mjs` (all checks passed), `node scripts/audit-wo05.mjs` (network: 0 external requests, 0 personal-data URLs; axe: 31 states, 0 violations; responsive: 92 checks, 0 overflow, 2/2 dialogs fit at 320 px; cache: 0 personal-data entries). Independent audit returned PASS WITH FINDINGS (AUD-01 to AUD-05). | `docs/reports/WO-05-STAGE-G-REPORT.md`, `docs/reports/WO-05-EVIDENCE-INDEX.md` |
| WO-05A | 2026-12-23 | Typecheck (0), test typecheck (0), `npm run test:unit` (22 files, 430 tests passed), `npm run build` (0), `CI=1 npm run test:e2e` (66 passed, desktop and mobile Chromium), `node scripts/verify-spec-examples.mjs` (1111 checks passed), `node scripts/verify-docs.mjs` (all checks passed), `npm run audit:stage-g` (axe: 35 states, 0 violations; responsive: 94 checks, 0 overflow, 4/4 dialogs fit at 320 px; update dialog at 320 px 2/2). AUD-01, AUD-02 and AUD-04 corrected; AUD-03 no change; AUD-05 handled as LR-05. Not tested in WO-05A: loss of an unsaved Log draft on refresh, tab closure, crash or process termination; Firefox and WebKit; real devices; manual screen readers. | `docs/reports/WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md`, `docs/reports/WO-05A-INDEPENDENT-AUDIT-REPORT.md` |
| WO-05A.1 | 2026-12-24 | `npx playwright test tests/e2e/draft-guard.spec.ts` (22 passed in desktop and mobile Chromium: 7 existing + 4 new tests × 2 projects, exit 0); `npm run test:unit` (430 passed, 22 files); `CI=1 npm run test:e2e` (74 passed: 37 desktop + 37 mobile Chromium); `node scripts/verify-spec-examples.mjs` (1111 checks passed); `node scripts/verify-docs.mjs` (all checks passed). Baseline sensitivity check: the four new tests failed without the browser-history guard (8 failed). No application code changed. | `docs/reports/WO-05A1-COMPLETION-REPORT.md` |
| WO-05B | 2026-12-25 | Typecheck (0), test typecheck (0), `npm run test:unit` (22 files, 430 tests passed), `CI=1 npm run test:e2e` (228 passed, 0 failed: 38 tests × 6 projects in Chromium, Firefox and WebKit, desktop and mobile projects), Firefox projects (76 passed, 0 failed), WebKit projects (76 passed, 0 failed after fixing the first-install update-banner defect), `npx playwright test tests/e2e/update.spec.ts` across six projects (24 passed), `node scripts/verify-spec-examples.mjs` (1111 checks passed), `node scripts/verify-docs.mjs` (36 required documents, 31 asset files, 21 living documents), `npm run build` (0), `npm run audit:stage-g` (0). Physical-device testing (LR-03) and manual screen-reader testing (LR-04) were not performed; no production origin exists or was tested (LR-05). | `docs/reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md`, `docs/reports/WO-05B-OWNER-ACCEPTANCE.md` |
| WO-06 | 2026-12-27 | `npm run typecheck` (0), `npm run typecheck:tests` (0), `npm run test:unit` (25 files, 488 tests passed), `npm run build` (0), `CI=1 npm run test:e2e` (348 passed, 0 failed: 58 tests × 6 projects in Chromium, Firefox and WebKit, desktop and mobile projects; includes WO-06 D-01…D-21 and unchanged draft-guard/update/app/offline/security suites), `npm run audit:stage-g` (0: 46 axe states with 0 violations, 94 responsive checks with 0 horizontal overflow, 4/4 dialogs fit and 2/2 update-dialog checks at 320 px, zero external requests, no personal data in URLs or Cache Storage), `node scripts/verify-docs.mjs` (all checks passed), `node scripts/verify-spec-examples.mjs` (1111 checks passed). Agent-run locally; no GitHub Actions workflow is configured. Physical-device testing (LR-03), manual screen-reader testing (LR-04) and production-origin header verification (LR-05) were not performed. | `docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md`, `docs/reports/WO-06-OWNER-DECISIONS.md` |
| WO-06A | 2026-12-28 | `npm run typecheck` (0), `npm run typecheck:tests` (0), `npm run test:unit` (25 files, 488 tests passed), `npm run build` (0), `CI=1 npm run test:e2e` (378 passed, 0 failed: 63 tests × 6 projects in Chromium, Firefox and WebKit, desktop and mobile projects; includes WO-06 D-01…D-21, WO-06A race/deferred-Save/recovery-freshness tests and unchanged draft-guard/update/app/offline/security suites), `npm run audit:stage-g` (0: 46 axe states with 0 violations, 94 responsive checks with 0 horizontal overflow, 4/4 dialogs fit and 2/2 update-dialog checks at 320 px, zero external requests, no personal data in URLs or Cache Storage), `node scripts/verify-docs.mjs` (all checks passed), `node scripts/verify-spec-examples.mjs` (1111 checks passed). Agent-run locally; no GitHub Actions workflow is configured. | `docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md` |
| WO-06A.1 | 2026-12-28 | `npm run typecheck` (0), `npm run typecheck:tests` (0), `npm run test:unit` (25 files, 488 tests passed), `npm run build` (0; no `__gekkabijinTest` string in `dist/`), `CI=1 npm run test:e2e` (402 passed, 0 failed: 67 tests × 6 projects in Chromium, Firefox and WebKit, desktop and mobile projects; includes the four new WO-06A.1 saved-record read-error, date-change, unmount and invalid-draft-discard fencing tests plus all existing suites), `npm run audit:stage-g` (0: 46 axe states with 0 violations, 94 responsive checks with 0 horizontal overflow, 4/4 dialogs fit and 2/2 update-dialog checks at 320 px, zero external requests, no personal data in URLs or Cache Storage), `node scripts/verify-docs.mjs` (all checks passed), `node scripts/verify-spec-examples.mjs` (1111 checks passed). Agent-run locally; no GitHub Actions workflow is configured. | `docs/reports/WO-06A.1-IMPLEMENTATION-COMPLETION-REPORT.md` |
| WO-06A.2 | 2026-12-28 | `npm run typecheck` (0), `npm run typecheck:tests` (0), `npm run test:unit` (25 files, 488 tests passed), `npm run build` (0; no `__gekkabijinTest` string in `dist/`), `CI=1 npm run test:e2e` (450 passed, 0 failed: 75 tests × 6 projects in Chromium, Firefox and WebKit, desktop and mobile projects; includes the eight new WO-06A.2 Not now, Keep editing, Cancel, generic dismissal-route, newer-action, busy-phase and adoption-in-progress cancellation tests plus all existing suites), `npm run audit:stage-g` (0: 46 axe states with 0 violations, 94 responsive checks with 0 horizontal overflow, 4/4 dialogs fit and 2/2 update-dialog checks at 320 px, zero external requests, no personal data in URLs or Cache Storage), `node scripts/verify-docs.mjs` (all checks passed), `node scripts/verify-spec-examples.mjs` (1111 checks passed). Agent-run locally; no GitHub Actions workflow is configured. | `docs/reports/WO-06A.2-IMPLEMENTATION-COMPLETION-REPORT.md` |

### 13.1 Counts, sources and reported versus reproduced

- **Test count from source inventory:** at WO-05B the committed suite has 22 unit-test files (430 tests) and 38 E2E tests in five files (`tests/e2e/app.spec.ts` 20, `tests/e2e/draft-guard.spec.ts` 11, `tests/e2e/update.spec.ts` 4, `tests/e2e/offline.spec.ts` 2, `tests/e2e/security-headers.spec.ts` 1).
- **Reported by the work orders (not reproduced in WO-05C):** every execution count in §13 is taken from the linked work-order report. WO-05C is documentation-only and did not run the application test suites.
- **Changes in counts are not corrections of earlier records:** the WO-03A and WO-03C records in §10 and §12 ran the suite in desktop and mobile Chromium only. Later counts changed because the suite and the project list changed: WO-04 (42 = 21 tests × 2 Chromium projects), WO-05 (48 = 24 × 2), WO-05A (66 = 33 × 2), WO-05A.1 (74 = 37 × 2), WO-05B (228 = 38 × 6 projects), WO-06 (348 = 58 × 6 projects; 25 unit-test files with 488 tests; 46 axe states), WO-06A (378 = 63 × 6 projects; 25 unit-test files with 488 tests; 46 axe states), WO-06A.1 (402 = 67 × 6 projects; 25 unit-test files with 488 tests; 46 axe states) and WO-06A.2 (450 = 75 × 6 projects; 25 unit-test files with 488 tests; 46 axe states).
- **Owners of the remaining limitations:** physical-device testing (LR-03) and manual screen-reader testing (LR-04) were not performed and are preview-stage residual risk accepted by the owner on 2026-12-25; production security-header verification (LR-05) is a deferred deployment-acceptance gate. See `docs/LAUNCH-READINESS.md` and `docs/reports/WO-05B-OWNER-ACCEPTANCE.md`.
