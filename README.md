<p align="center">
  <img src="docs/assets/gekkabijin-hero.svg" width="880"
       alt="Gekkabijin hero artwork: a layered night-blooming cereus blossom beneath a warm moon, on a deep aubergine night background with a faint asanoha pattern and drifting sakura petals">
</p>

# Gekkabijin (月下美人)

> **The Beauty Under the Moon — a private cycle journal**

**Gekkabijin — A private, local-first cycle journal for recording, organizing, and understanding your own cycle history through transparent mathematical estimates. No accounts, cloud sync, tracking, or medical advice.**

Gekkabijin is a private, local-first personal cycle journal. It records and
organizes information you enter — bleeding, flow, symptoms, mood and notes,
recorded day by day — and provides mathematical estimates based on your
recorded history. It is explicitly **not a medical app and not a
medical-advisory service**. It is built for anyone who menstruates or
journals about bleeding and wants a calm, private record of their own
observations — without assuming regular cycles, a particular age group, or
any medical interpretation.

## Why Gekkabijin exists

Most cycle products treat a bleeding day as a period day by default, push
cloud accounts and analytics, and present statistical guesses with more
confidence than the data deserves. Gekkabijin takes the opposite position:

- **Bleeding is an observation; menstruation is a classification.** You
  record what you saw. Whether it was part of a menstrual period is an
  explicit, separate statement you make — never something the app infers.
- **Incomplete records stay incomplete until you say otherwise.** A period
  whose start you recorded but whose end you have not (an open period) still
  anchors cycle-day and estimate mathematics; records with unknown
  boundaries are kept and shown as incomplete, never guessed, never silently
  completed, and never counted as completed-period durations. Optional,
  dismissible follow-ups may invite you to add a boundary you know — they
  are never required and never write anything for you.
- **You control the record.** Leave any field unanswered, add history later,
  correct anything at any time; every derived value is recomputed from your
  records and never stored as the truth.
- **Nothing leaves your device.** No account, no backend, no sync, no
  telemetry, no tracking, no advertising.

## Core principles

1. **Private by design.** No accounts, backend, cloud database or
   synchronisation; no analytics, telemetry, tracking or advertising; no
   unnecessary network requests.
2. **Local-first.** Personal records live in storage on your device and
   nowhere else. Browser storage is **not automatically encrypted** — see
   [Privacy and limits](#privacy-and-limits).
3. **User-controlled records.** Nothing is inferred on your behalf: a
   missing day is just a missing day, an unclassified observation stays
   unclassified, and only explicitly classified, boundary-asserted periods
   influence cycle mathematics. No missing dates or boundaries are ever
   invented, and conflicts between records are flagged for you to resolve —
   never silently repaired.
4. **Bleeding observation is distinct from menstrual classification.** A
   spotting day recorded as non-menstrual is a valid, permanent record and
   never enters cycle calculations. An end date is never a substitute for a
   start date.
5. **No diagnostic or treatment claims.** Gekkabijin does not diagnose
   conditions, recommend treatment, label cycles normal or abnormal, or
   imply that a symptom combination establishes a medical state.
6. **No fertility guarantees, ovulation predictions or pregnancy detection.** The single forward-looking feature is a clearly labelled estimate window derived from your own explicitly recorded period starts.

## What Gekkabijin is — and is not

Gekkabijin is a private personal journal, **not a medical app or
medical-advisory service**. It records and organizes information you enter and
provides mathematical estimates based on your recorded history; it does not
provide medical advice, diagnosis, treatment or clinical interpretation, and it
never presents estimates as clinically validated or medically meaningful. This
is a permanent product boundary (`docs/MEDICAL-BOUNDARY.md`, D-26; D-18 revised
by the owner on 2026-12-22).

> Gekkabijin is a private personal journal, not a medical app or
> medical-advisory service. It records information you enter and provides
> mathematical estimates based on your recorded history. It does not provide
> medical advice, diagnosis, treatment, or clinical interpretation.

> Cycle estimates are mathematical estimates based on your recorded history.
> They are not medical advice, diagnosis, treatment, clinical predictions,
> guarantees, or medically validated results. Your actual cycle patterns may
> differ.

There is no medication functionality: no medication notes, context fields or
prompts exist in the interface, and no health guidance or
healthcare-professional signposting is shown.

The first disclosure is shown at first use and in Settings / About; both are
shown beside forecasts on Today, Calendar and Insights.

The binding domain rules are specified in
[`docs/DOMAIN-MODEL.md`](docs/DOMAIN-MODEL.md) and
[`docs/CALCULATION-SPEC.md`](docs/CALCULATION-SPEC.md), with worked
lifecycle examples in
[`docs/LIFECYCLE-EXAMPLES.md`](docs/LIFECYCLE-EXAMPLES.md).

## The journal

The interface is organised into five sections:

| | Section |
|---|---|
| <img src="docs/screenshots/wo03a-today-desktop-1440.png" width="430" alt="Today screen: cycle-day ring, next-period forecast card labelled estimate only with its forecast disclosure, today's journal and recent activity"> | **Today** — your day at a glance: the cycle-day ring, the next-period estimate window with the forecast disclosure, today's journal and recent activity |
| <img src="docs/screenshots/wo03a-calendar-desktop-1440.png" width="430" alt="Calendar screen: month grid with completed, open, incomplete, unclassified and non-menstrual markers, a dashed estimate, journal-entry markers, the legend with disclosure and a selected-date panel"> | **Calendar** — a month view that distinguishes recorded days, estimated days and journal entries, with a legend, forecast disclosure and per-date details |
| <img src="docs/screenshots/wo03a-log-desktop-1440.png" width="430" alt="Log screen: bleeding classification and flow, exact period boundaries, mood and energy, physical symptoms and personal notes"> | **Log** — the daily entry surface: bleeding and flow, optional exact or approximate boundaries, symptoms, mood and energy and personal notes |
| <img src="docs/screenshots/wo03a-insights-desktop-1440.png" width="430" alt="Insights screen: next-period forecast card with forecast disclosure, recorded interval and duration summaries, historical comparison chart, symptom patterns and a how-to-read-this card with the general disclosure"> | **Insights** — descriptive summaries and charts of your recorded history, with a forecast card and an explicit note that this is not a medical tool |
| <img src="docs/screenshots/wo03a-settings-desktop-1440.png" width="430" alt="Settings screen: cycle preferences, appearance, privacy panel, import and export controls, honest full deletion warning and an about card with the general disclosure"> | **Settings** — cycle preferences, appearance (light and dark themes), privacy information, merge/replace import, export, full deletion and the About disclosure |

<p align="center">
  <img src="docs/screenshots/wo03a-calendar-markers-closeup.png" width="330"
       alt="Close-up of the December 2026 calendar with all five marker types and the legend">
  <img src="docs/screenshots/wo03a-calendar-320.png" width="150"
       alt="Calendar on a narrow 320-pixel mobile viewport">
  <img src="docs/screenshots/wo03a-today-mobile-390.png" width="230"
       alt="Today screen on a 390-pixel mobile viewport with bottom navigation">
  <br><sub>The same sections adapt to phone viewports (390 × 844 and 320 × 568 shown). All WO-03A screenshots were captured from the running production build with temporary verification records in a throwaway browser profile; no sample data is shipped. The original 12 Stage A baseline screenshots remain in `docs/screenshots/` as historical evidence.</sub>
</p>

## Current status

**Gekkabijin is implemented on the `progress` branch as a local-first journal. The product owner accepted the four-work-order Log Draft Durability and Recovery Correctness milestone (WO-06, WO-06A, WO-06A.1, WO-06A.2) on 2026-12-30 (`docs/reports/WO-06-OWNER-ACCEPTANCE.md`). The overall product is not merged to `main`, not deployed and not publicly released.**

| State | Content |
|---|---|
| **Working on `progress`** | The five sections (Today, Calendar, Log, Insights, Settings) run on the pure domain engine and a local IndexedDB store (schema v3): records, boundary questions, reminders, estimates, validated **merge-by-default import** with conflict choices and explicit replacement confirmation, atomic apply, export, a tracked full-deletion lifecycle (deleting, waiting for an open connection, deleted, failed with retry), the owner-accepted calendar markers, an app-shell service worker for offline use with a waiting-update banner, restrictive security headers and Content Security Policy configured in `public/_headers`, update protection for an unsaved daily-log draft, and durable local Log drafts (WO-06: `drafts`/`draftMeta` stores with database epoch, per-date revision and owner-token fencing; 500 ms autosave; explicit startup/per-date recovery; explicit overwrite; drafts excluded from export/import and cleared by full deletion; WO-06A follow-up verifies the pending-debounce races, deferred-Save busy state and recovery classification against the fresh saved record; WO-06A.1 closes stale saved-record fallback and fences every asynchronous recovery handler against date, load and operation changes; WO-06A.2 makes user dismissal (Not now, Keep editing, Cancel, dialog close, Escape, backdrop) cancel pending recovery reads and loads, and fences adoption results after cancellation; the four-work-order milestone was accepted by the owner on 2026-12-30) |
| **Decisions in force** | O-01 is resolved: merge is the default import mode; replacement is an explicit destructive action with confirmation. **O-06** is resolved (2026-12-22): the owner accepts the existing calendar marker artwork and wording; mechanical verification passed. **O-07** is resolved (2026-12-22): exact dates remain eligible, approximate dates are retained as approximate and never anchor intervals, cycle day, forecasts or durations until explicitly corrected to an exact date. **D-18** is revised (2026-12-22): Gekkabijin is explicitly non-medical and has no medication functionality; a legacy stored value is read-only. **D-26** records the permanent medical boundary (`docs/MEDICAL-BOUNDARY.md`) |
| **Verified** | Typecheck, test typecheck, unit tests (25 files, 488 tests: including WO-06 C-01…C-30, L-01…L-12 and contract tests), production build, Playwright e2e in Chromium, Firefox and WebKit (desktop and mobile projects for each engine; 75 tests × 6 projects = 450 passed, including WO-06 D-01…D-21, the WO-06A pending-debounce races, deferred-Save UI barrier and recovery-freshness tests, the WO-06A.1 saved-record read-error and fenced recovery completion tests, and the WO-06A.2 dismissal, cancellation, dismissal-route and adoption-in-progress tests as recorded in `docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md`, `docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md`, `docs/reports/WO-06A.1-IMPLEMENTATION-COMPLETION-REPORT.md` and `docs/reports/WO-06A.2-IMPLEMENTATION-COMPLETION-REPORT.md`), both specification checkers, and the WO-05/WO-05A/WO-06 Stage G audit (46 axe states with zero violations including draft recovery, conflict, busy and calendar date-detail states in both themes, 94 responsive checks with zero horizontal overflow at nine widths in light and dark including the update dialog at 320 px in both themes, 320 px recovery-dialog fit, no external requests, no personal data in URLs or Cache Storage, production build working under the shipped CSP and security headers applied locally) |
| **Not done** | Deployment and production-origin security-header verification (LR-05: deferred deployment-acceptance gate; no production origin exists or was tested); physical-device testing (LR-03) and manual screen-reader testing (LR-04) were not performed and remain unperformed and unverified; owner testing is deferred until a genuinely ready-to-test prototype is available and neither is a current implementation task or blocker for the WO-06 acceptance. They remain required before broader public release, and manual screen-reader testing also remains required before any WCAG 2.2 AA conformity claim (preview-stage residual risk accepted by the owner on 2026-12-25). LR-05 production security headers and HSTS remains a separate deployment-acceptance gate. WO-06 durable Log drafts are stored locally, unencrypted and without automatic expiry; the last committed draft survives refresh, tab closure and crash, but edits inside the 500 ms debounce window, a crash before a transaction commits, storage eviction, cleared browser data and private windows can still lose recent or all drafts; recovery never saves a record and requires explicit Save; a v2 build cannot open a v3 database (fix forward); Stage 7/WO-06 Stage 5 cross-tab `BroadcastChannel` notification is excluded |

Nothing is claimed that was not run: see
[`docs/reports/WO-05-STAGE-G-REPORT.md`](docs/reports/WO-05-STAGE-G-REPORT.md)
and
[`docs/reports/WO-05-EVIDENCE-INDEX.md`](docs/reports/WO-05-EVIDENCE-INDEX.md)
for the Stage G audit, exact commands and evidence, and
[`docs/reports/WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md`](docs/reports/WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md)
for the WO-05A closure of the independent audit findings,
[`docs/reports/WO-05A-OWNER-ACCEPTANCE.md`](docs/reports/WO-05A-OWNER-ACCEPTANCE.md)
for the WO-05A owner acceptance,
[`docs/reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md`](docs/reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md)
for the WO-05B cross-browser verification and launch-readiness evaluation,
[`docs/LAUNCH-READINESS.md`](docs/LAUNCH-READINESS.md) for the LR-01 to LR-05
register and
[`docs/reports/WO-05B-OWNER-ACCEPTANCE.md`](docs/reports/WO-05B-OWNER-ACCEPTANCE.md)
for the WO-05B owner acceptance, and
[`docs/reports/WO-03A-COMPLETION-REPORT.md`](docs/reports/WO-03A-COMPLETION-REPORT.md)
and
[`docs/reports/WO-03A-B-COMPLETION-REPORT.md`](docs/reports/WO-03A-B-COMPLETION-REPORT.md)
for the earlier stage results, and
[`docs/STORAGE-AND-OFFLINE.md`](docs/STORAGE-AND-OFFLINE.md) for storage,
export/import and offline behaviour. **Browser storage is not automatically
encrypted** — see [Privacy and limits](#privacy-and-limits).

The status of every plan item is tracked in
[`docs/future-plan/PRODUCT-ROADMAP.md`](docs/future-plan/PRODUCT-ROADMAP.md).

## Development

Verified against this repository.

**Prerequisites:** Node.js **>= 22.0.0** and npm. The supported range is
declared in `package.json` (`engines.node`) and reflects the dependency tree:
Vite 6 requires `^18 || ^20 || >=22`, Playwright requires `>=20`, and Node 18
and 20 are end-of-life at the time of writing — so the supported set is every
currently supported Node line (22, 24, …). The recorded verification
environment used Node 24.

```bash
# Install the exact locked dependency set
npm ci

# Playwright browser binaries are required for the e2e suite (once; Chromium is ~126 MiB)
npx playwright install chromium firefox webkit
```

**Everyday commands:**

```bash
npm run dev                  # development server at http://localhost:5173
npm run typecheck            # TypeScript project check (tsc -b)
npm run typecheck:tests      # type check of the unit-test suite
npm run build                # production build (tsc -b && vite build)
npm run test:unit            # Vitest unit suite (pure domain engine)
npm run test:unit:watch      # Vitest in watch mode
npm run test:e2e             # Playwright suite (Chromium, Firefox and WebKit; desktop and mobile projects)
npm run screenshots          # capture WO-03A verification screenshots from the preview server (127.0.0.1:4173)
npm run audit:stage-g        # WO-05 Stage G audit against dist/ with the shipped headers (run `npm run build` first)

node scripts/verify-spec-examples.mjs   # spec arithmetic + schema + eligibility checks
node scripts/verify-docs.mjs            # documentation consistency checks
```

`npm run audit:stage-g` runs `scripts/audit-wo05.mjs`. It serves the production build from `dist/` with `dist/_headers` applied by a local static server and writes temporary evidence under `.tmp/wo05-evidence/` (request inventory, axe results, responsive results, cache inventory, bundle sizes and runtime screenshots). It uses a fixed clock and fictional fixtures only.

`npm run test:e2e` starts two servers through the Playwright configuration: the
Vite development server on port 5173 and the production preview (`npm run
build && npm run preview`) on port 4173, which serves the service worker used
by `tests/e2e/offline.spec.ts`. For verification runs, set `CI=1` (for example
`CI=1 npm run test:e2e`): the configuration then never reuses an existing
server and always starts fresh servers, so stale processes cannot silently
satisfy the readiness checks and conceal a regression.
`npm run screenshots` runs `scripts/capture-wo03a-screenshots.mjs`, which needs
the production preview running at `http://127.0.0.1:4173` (for example
`npm run build` then `npm run preview -- --host 127.0.0.1`). It writes the fresh
`wo03a-*` verification images with temporary verification records in a
throwaway browser profile; it does not touch the Stage A baseline files or any
real browser profile. The older `scripts/capture-screenshots.mjs` is retained
only as the historical Stage A capture script and is not used for WO-03A
evidence.

### Technology

- **React 18** with **TypeScript 5**, built by **Vite 6**
- Plain CSS with design tokens (no component library); light and dark themes
- **PWA-first**: web app manifest, icons and a production service worker that
  precaches the app shell and supports offline startup and use
- **Local-first storage**: IndexedDB behind a repository boundary with a
  versioned schema, ordered migrations, validation at every write, atomic
  replace and full deletion; no data leaves the device
- **Export and import**: a versioned local JSON backup format with per-record
  validation, a rejected-record list, merge by default with explicit conflict
  choices and idempotent re-import, replace only after destructive
  confirmation, and atomic import apply; rejected records block apply
- **No backend or account system**: hosting, when authorised, delivers
  application code only, never personal records
- Playwright + axe-core for browser and accessibility testing
- Cormorant Garamond and Source Sans 3 fonts bundled locally under the SIL
  Open Font License (texts in [`licenses/`](licenses/))

### Project structure

```text
src/
  app/                 Application state (repository-backed) and section navigation
  components/
    botanical/         Cereus, moon and cycle-ring visuals
    layout/            Shared application layout
    ui/                Reusable controls, cards, dialogs
  data/                Draft/record bridge, selectors, calendar states, transfer format
  domain/              Pure domain engine (LocalDate, validation, lifecycle, pairing, estimate, questions, reminders)
  features/
    today/             Today overview
    calendar/          Monthly calendar and selected-date details
    log/               Daily log editor and boundary-question card
    insights/          Descriptive summaries and charts
    settings/          Appearance, privacy and data-management panels
  lib/                 Presentation date helpers (local calendar dates)
  storage/             Repository contract, schema/migrations and IndexedDB repository
  styles/              Design tokens and component styling
  main.tsx             React entry point
  sw.js (public/)      App-shell service worker (production only)
public/
  icons/               Application icons (SVG source + generated PNGs)
  manifest.webmanifest PWA manifest
  sw.js                Service worker source (precache list filled at build)
docs/
  assets/              Original repository artwork (hero, emblem, social preview)
  screenshots/         Verification screenshots (WO-03A fresh evidence + Stage A baseline)
  specifications, guides, reports and plans — see the documentation index
licenses/              Bundled font licence texts (SIL OFL)
scripts/               Screenshot, icon, accessibility and documentation checks
tests/
  unit/                Vitest unit tests (domain, storage, transfer, calendar states)
  e2e/                 Playwright browser tests (app and offline)
```

## Documentation

The full documentation index is [`docs/README.md`](docs/README.md). Key
entry points:

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — verified baseline state,
  target layering, module disposition and policies
- [`docs/DOMAIN-MODEL.md`](docs/DOMAIN-MODEL.md) — observations,
  classifications, boundary assertions and lifecycle states
- [`docs/CALCULATION-SPEC.md`](docs/CALCULATION-SPEC.md) — date semantics,
  statistics and estimate rules with worked examples
- [`docs/MEDICAL-BOUNDARY.md`](docs/MEDICAL-BOUNDARY.md) — the permanent
  medical boundary and explicitly non-medical identity, required general and
  forecast disclosures, and the removal of medication functionality (D-26,
  D-18 revised 2026-12-22)
- [`docs/DECISIONS.md`](docs/DECISIONS.md) — the decision register: approved
  decisions and open items
- [`docs/HANDOFF.md`](docs/HANDOFF.md) — the contributor guide: workflow,
  binding preservation contract and operating rules
- [`docs/ASSETS.md`](docs/ASSETS.md) — provenance and licence status of every
  artwork, icon, screenshot and font asset
- [`docs/STORAGE-AND-OFFLINE.md`](docs/STORAGE-AND-OFFLINE.md) — local
  storage, export/import format and offline behaviour of the implementation

## Privacy and limits

- **Browser storage is not automatically encrypted.** Local-first storage
  means your records stay on your device — it does not by itself guarantee
  confidentiality. Physical and operating-system access to the device can
  expose stored data, and exported files are plain data under your control.
  Device security and careful handling of exports are your responsibility;
  the product states this honestly rather than imply a guarantee it cannot
  make. A legacy `medicationContext` value in an old stored record or export
  is kept read-only, stored on this device only and never displayed or used.
- **Storage state:** records and preferences are saved in IndexedDB in this
  browser on this device. The production service worker caches application
  shell files only; journal records never enter Cache Storage. The app makes
  no network requests to other origins. Clearing this site's data in the
  browser removes the journal, so export a backup if you want to keep it.
- **Security headers are defined in the repository, verified locally only.**
  `public/_headers` configures a restrictive Content Security Policy (no
  `unsafe-eval`, no `unsafe-inline`, no wildcards) and related security
  headers for the hosting layer. The production build was verified locally
  under those headers with zero CSP violations and zero external requests.
  The headers are not active on any deployed origin until a deployment
  verifies the actual response; deployment is still pending.
- **Estimates are labelled estimates.** The estimate presents a labelled
  range derived from your own explicitly recorded period starts — never a
  certainty, a due date, or a medical statement. An observation whose start
  you know only approximately is kept and shown with its qualifier, but never
  feeds the arithmetic; an end-only observation never disturbs a valid
  historical estimate. Follow-up reminders are optional and in-app only; they
  never require notification permission and never write records on your
  behalf.
- **Import is merge by default.** Merge adds missing dates, lists unchanged
  records, never overwrites an existing record silently, surfaces conflicts
  for an explicit per-date choice and is idempotent. Replacement is available
  only after selecting it and confirming a destructive dialog. A file with
  rejected records cannot be applied. Import apply is atomic.
- **Deletion reports honestly.** The confirmation explains that browser or
  device backups and earlier export files cannot be deleted by the app. A
  deletion waits when another open app connection blocks it, then finishes
  automatically when that connection closes. A failed deletion stays visibly
  failed and offers a working retry; no success is reported when the operation
  did not succeed.

### Accessibility

**Target:** WCAG 2.2 AA. This is a target, not a verified result. The Stage G
audit and its WO-05A extension ran axe on 35 states of the production build
(five sections at desktop and mobile widths in light and dark themes, dialogs,
empty and insufficient-data states, storage error, import rejection, update
banner, dirty-draft update dialog and calendar date detail in both themes) and
found zero violations. Keyboard and focus behaviour of dialogs and primary
controls is covered by automated tests. Manual screen-reader testing,
real-device verification and a full manual accessibility audit have not been
performed; the owner accepted the preview-stage residual risk for these on
2026-12-25, and manual screen-reader testing is still required before broader
public release or any WCAG 2.2 AA conformity claim
(`docs/reports/WO-05B-OWNER-ACCEPTANCE.md`). **Browser
policy:** the last two major versions of Chromium, Firefox and Safari, plus
current iOS Safari and Android Chrome; automated browser-engine results cover
Chromium, Firefox and WebKit (desktop and mobile Playwright projects). Playwright
WebKit is engine coverage, not physical iOS Safari verification.

## Roadmap and contributing

Completed stages: domain engine (WO-02) → persistence → interface connection →
export/import and deletion → service worker and offline → audit and release
readiness (WO-03), followed by WO-03A (O-01 import apply, honest deletion,
permanent medical boundary and disclosures, dialog accessibility, update
verification and fresh screenshots), WO-03A-B (IndexedDB deletion lifecycle
correction and verification), WO-03C-F (accepted and closed by the owner on
2026-12-22), the D-18 / O-06 / O-07 closure (accepted by the owner) and WO-05
Stage G production audit, hardening and release-readiness evidence
(2026-12-22), WO-05A independent audit finding closure (2026-12-23; accepted
by the owner on 2026-12-25) and WO-05A.1 browser-history draft-guard
regression coverage (2026-12-24), all on `progress` and not merged to `main`.
WO-05B (2026-12-25) added Firefox and WebKit verification (six Playwright
projects) and corrected a WebKit first-install update-banner defect; the owner
accepted WO-05B on 2026-12-25: LR-01 Firefox and LR-02 WebKit are closed as
verified (browser-engine coverage, not physical iOS Safari), LR-03 real-device
testing and LR-04 manual screen-reader testing are preview-stage residual risk
accepted by the owner and were not tested, and LR-05 production headers is a
deferred deployment-acceptance gate. Owner testing for LR-03 and LR-04 is
deferred until a genuinely ready-to-test prototype is available; neither is a
current implementation task, and both remain unperformed and unverified and
required before broader public release (and LR-04 before any WCAG 2.2 AA
conformity claim). WO-06 Log Draft Durability and its follow-ups WO-06A,
WO-06A.1 and WO-06A.2 were accepted by the owner on 2026-12-30 together as the
Log Draft Durability and Recovery Correctness milestone
([`docs/reports/WO-06-OWNER-ACCEPTANCE.md`](docs/reports/WO-06-OWNER-ACCEPTANCE.md));
this acceptance does not change the LR series and is not merge, deployment or
public-release authorization. See
[`docs/LAUNCH-READINESS.md`](docs/LAUNCH-READINESS.md).
Each stage begins only with an explicit work order. Longer-term ideas are recorded as *not approved*
directions in
[`docs/future-plan/`](docs/future-plan/).

Gekkabijin is an owner-governed project: the product owner is the sole
acceptance authority, and contributions cannot override owner decisions. If
you would like to contribute, start with
[`docs/HANDOFF.md`](docs/HANDOFF.md) (workflow and binding rules) and
[`docs/DECISIONS.md`](docs/DECISIONS.md) (what is already decided), then
open an issue to discuss the change before writing code. Recommendations
are welcome; recommendations are not approvals.

## Licence

Copyright © 2026 Gekkabijin contributors.

This project's source code is licensed under the **GNU General Public License
v3.0 (SPDX: GPL-3.0-only)**. The full licence text is in
[`LICENSE`](LICENSE). The bundled fonts remain under their own SIL Open Font
License 1.1 texts in [`licenses/`](licenses/), which continue to apply to the
fonts independently of this licence. All repository artwork (hero, emblem,
icons, botanical motifs) is original project work under the project licence;
provenance for every asset is recorded in
[`docs/ASSETS.md`](docs/ASSETS.md).

---

<p align="center">
  <img src="docs/assets/gekkabijin-emblem.svg" width="170"
       alt="Gekkabijin identity emblem: a circular night seal with a cereus blossom under the moon, the kanji wordmark 月下美人 and the project name">
</p>
