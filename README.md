<p align="center">
  <img src="docs/assets/gekkabijin-hero.svg" width="880"
       alt="Gekkabijin hero artwork: a layered night-blooming cereus blossom beneath a warm moon, on a deep aubergine night background with a faint asanoha pattern and drifting sakura petals">
</p>

# Gekkabijin (月下美人)

> **The Beauty Under the Moon — a private cycle journal**

Gekkabijin is a private, local-first journal for recording menstrual-cycle
observations: bleeding, flow, symptoms, mood and notes, recorded day by day
and summarised only from what you explicitly wrote down. It is being built
for anyone who menstruates or journals about bleeding and wants a calm,
private record of their own observations — without assuming regular cycles,
a particular age group, or any medical interpretation.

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
6. **No fertility guarantees, ovulation predictions or pregnancy
   detection.** The single forward-looking feature is a clearly labelled
   estimate window derived from your own explicitly recorded period starts.

The binding domain rules are specified in
[`docs/DOMAIN-MODEL.md`](docs/DOMAIN-MODEL.md) and
[`docs/CALCULATION-SPEC.md`](docs/CALCULATION-SPEC.md), with worked
lifecycle examples in
[`docs/LIFECYCLE-EXAMPLES.md`](docs/LIFECYCLE-EXAMPLES.md).

## The journal

The interface is organised into five sections:

| | Section |
|---|---|
| <img src="docs/screenshots/desktop-1440-today.png" width="430" alt="Today screen: date heading, cycle-day ring card with a botanical illustration, estimate card labelled 'Estimate only', journal empty state and recent activity list"> | **Today** — your day at a glance: the cycle-day ring, the next-period estimate window (clearly labelled as an estimate only), today's journal and recent activity |
| <img src="docs/screenshots/desktop-1440-calendar.png" width="430" alt="Calendar screen: month grid with recorded period days in rose, estimated days dashed, journal-entry markers, a legend and a selected-date panel"> | **Calendar** — a month view that distinguishes recorded days, estimated days and journal entries, with a legend and per-date details |
| <img src="docs/screenshots/desktop-1440-log.png" width="430" alt="Log screen: period status, flow and cramps, mood and energy, symptom chips and personal notes cards"> | **Log** — the daily entry surface: bleeding and flow, symptoms, mood and energy, and personal notes |
| <img src="docs/screenshots/desktop-1440-insights.png" width="430" alt="Insights screen: average cycle length, average period duration and variability stat cards, a cycle comparison chart and symptom patterns, with a 'how to read this' note"> | **Insights** — descriptive summaries and charts of your recorded history, with an explicit note that they are not medical conclusions |
| <img src="docs/screenshots/desktop-1440-settings-privacy.png" width="430" alt="Settings screen: cycle preferences, appearance with light and dark themes, privacy panel and data management with 'next phase' markers"> | **Settings** — cycle preferences and estimate visibility, appearance (light and dark themes), privacy information and data-management controls |

<p align="center">
  <img src="docs/screenshots/mobile-390-today.png" width="230"
       alt="Today screen on a narrow 390-pixel mobile viewport with bottom navigation">
  <br><sub>The same sections adapt to phone viewports (shown: 390 × 844). The screenshots are the Stage A visual baseline; the implemented app keeps the same layout and shows your own local records.</sub>
</p>

## Current status

**Gekkabijin is implemented on the `progress` branch as a local-first journal and awaits the owner's review. It is not merged to `main` and not yet deployed.**

| State | Content |
|---|---|
| **Working on `progress`** | The five sections (Today, Calendar, Log, Insights, Settings) run on the pure domain engine and a local IndexedDB store: records, boundary questions, reminders, estimates, export, full deletion, provisional calendar markers, and an app-shell service worker for offline use |
| **Paused pending owner decisions** | **Import apply** waits for the owner's choice of default import mode (O-01); the preview and rejected-record list are shown. Calendar marker artwork and wording are provisional (O-06). Approximate-boundary display follows the strict rule (O-07 is open, non-blocking). Medication-context guidance wording awaits medical-language review (D-18) |
| **Verified** | Typecheck, unit tests (domain, storage, transfer, calendar states), production build, Playwright e2e on desktop and mobile Chromium (including offline reload, accessibility smoke checks, no external requests, 320 px overflow), and both specification checkers |
| **Not done** | Independent review of the WO-03 diff, deployment, real-device and screen-reader testing, and regeneration of the reference screenshots |

Nothing is claimed that was not run: see
[`docs/reports/WO-03-COMPLETION-REPORT.md`](docs/reports/WO-03-COMPLETION-REPORT.md)
for the exact commands and results, and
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

# Playwright's Chromium binary is required for the e2e suite (once, ~126 MiB)
npx playwright install chromium
```

**Everyday commands:**

```bash
npm run dev                  # development server at http://localhost:5173
npm run typecheck            # TypeScript project check (tsc -b)
npm run typecheck:tests      # type check of the unit-test suite
npm run build                # production build (tsc -b && vite build)
npm run test:unit            # Vitest unit suite (pure domain engine)
npm run test:unit:watch      # Vitest in watch mode
npm run test:e2e             # Playwright suite (desktop + mobile Chromium)
npm run screenshots          # regenerate viewport screenshots into docs/screenshots/

node scripts/verify-spec-examples.mjs   # spec arithmetic + schema + eligibility checks
node scripts/verify-docs.mjs            # documentation consistency checks
```

`npm run test:e2e` starts two servers through the Playwright configuration: the
Vite development server on port 5173 and the production preview (`npm run
build && npm run preview`) on port 4173, which serves the service worker used
by `tests/e2e/offline.spec.ts`. For verification runs, set `CI=1` (for example
`CI=1 npm run test:e2e`): the configuration then never reuses an existing
server and always starts fresh servers, so stale processes cannot silently
satisfy the readiness checks and conceal a regression.
Review `scripts/capture-screenshots.mjs` before running the screenshot task;
generated screenshots should not overwrite approved reference evidence
without review.

### Technology

- **React 18** with **TypeScript 5**, built by **Vite 6**
- Plain CSS with design tokens (no component library); light and dark themes
- **PWA-first**: web app manifest, icons and a production service worker that
  precaches the app shell and supports offline startup and use
- **Local-first storage**: IndexedDB behind a repository boundary with a
  versioned schema, ordered migrations, validation at every write, atomic
  replace and full deletion; no data leaves the device
- **Export and import**: a versioned local JSON backup format with per-record
  validation, a rejected-record list and a merge/replace plan (apply paused
  pending O-01)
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
  screenshots/         Verification screenshots (Stage A reference evidence)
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
  make. This applies equally to the optional, free-text medication-context
  journal field, which is stored like any other note and is never
  transmitted anywhere.
- **Storage state:** records and preferences are saved in IndexedDB in this
  browser on this device. The production service worker caches application
  shell files only; journal records never enter Cache Storage. The app makes
  no network requests to other origins. Clearing this site's data in the
  browser removes the journal, so export a backup if you want to keep it.
- **Estimates are labelled estimates.** The estimate presents a labelled
  range derived from your own explicitly recorded period starts — never a
  certainty, a due date, or a medical statement. An observation whose start
  you know only approximately is kept and shown with its qualifier, but never
  feeds the arithmetic; an end-only observation never disturbs a valid
  historical estimate. Follow-up reminders are optional and in-app only; they
  never require notification permission and never write records on your
  behalf.
- **Import apply is paused:** the import preview validates a backup file and
  lists rejected records, but applying an import waits for the owner's
  decision on the default import mode (O-01).

### Accessibility

**Target:** WCAG 2.2 AA. This is a target, not a verified result: the
automated axe checks pass with zero violations across the five sections
(desktop and mobile Chromium viewports), and a practical smoke check covers
skip link, headings, landmarks and keyboard reachability of primary controls.
Full keyboard, screen-reader, contrast-in-all-states and real-device
verification has not been performed. **Browser
policy:** the last two major versions of Chromium, Firefox and Safari, plus
current iOS Safari and Android Chrome; verified results so far cover Chromium
(desktop and emulated mobile) only.

## Roadmap and contributing

Completed stages: domain engine (WO-02) → persistence → interface connection →
export/import and deletion → service worker and offline → audit and release
readiness (WO-03, on `progress` pending owner review). Each stage begins only
with an explicit work order. Longer-term ideas are recorded as *not approved*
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
