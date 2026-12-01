# Gekkabijin (月下美人)

**The Beauty Under the Moon — a private cycle journal**

Gekkabijin is a private, local-first journal for recording menstrual-cycle
observations: bleeding, symptoms, mood and notes, recorded day by day and
summarised only from what you explicitly wrote down.

- **Project identity:** Gekkabijin (月下美人), "the beauty under the moon" — the
  night-blooming cereus that gives the project its visual motif.
- **Licence:** GNU General Public License v3.0 (GPL-3.0-only). See
  [`LICENSE`](LICENSE).

## What Gekkabijin is

Gekkabijin is being built for anyone who menstruates or journals about bleeding
and wants a calm, private record of their own observations — without assuming
regular cycles, a particular age group, or any medical interpretation.

The problem it addresses: most cycle products treat a bleeding day as a period
day by default, push cloud accounts and analytics, and present statistical
guesses with more confidence than the data deserves. Gekkabijin takes the
opposite position:

- **Bleeding is an observation; menstruation is a classification.** You record
  what you saw. Whether it was part of a menstrual period is an explicit,
  separate statement you make — never something the app infers.
- **Incomplete records stay incomplete until you say otherwise.** A period
  whose start you recorded but whose end you have not (an open period) still
  anchors your cycle-day and estimate mathematics; records with unknown
  boundaries are kept and shown as incomplete, never guessed, never silently
  completed, and never counted as completed-period durations. Optional,
  dismissible follow-ups may invite you to add a boundary you know — they are
  never required and never write anything for you.
- **Local-first and privacy-oriented.** Your records stay on your device. There
  is no account, no backend, no sync, no telemetry, no tracking and no
  advertising.
- **You control the record.** You can leave any field unanswered, add history
  later, and correct anything at any time; every derived value is recomputed
  from your records and never stored as the truth.

## Product principles

1. **Private by design.** No accounts, backend, cloud database or
   synchronisation; no analytics, telemetry, tracking or advertising; no
   unnecessary network requests.
2. **Local-first.** Personal records live in storage on your device and nowhere
   else.
3. **User-controlled records.** Nothing is inferred on your behalf: a missing
   day is just a missing day, an unclassified observation stays unclassified,
   and only explicitly classified, boundary-asserted periods influence cycle
   mathematics.
4. **Bleeding observation is distinct from menstrual classification.** A
   spotting day recorded as non-menstrual is a valid, permanent record and never
   enters cycle calculations. An end date is never a substitute for a start
   date: only explicitly classified, boundary-asserted period starts anchor
   cycle mathematics.
5. **No diagnostic or treatment claims.** Gekkabijin does not diagnose
   conditions, recommend treatment, label cycles as normal or abnormal, or
   imply that a symptom combination establishes a medical state. An optional,
   private medication-context note is yours alone: it is never analysed, never
   shown as a cause, and never leaves your device.
6. **No fertility guarantees, ovulation predictions or pregnancy detection.**
   The single forward-looking feature is a clearly labelled estimate window
   derived from your own explicitly recorded period starts.

The full domain rules are specified in
[`docs/DOMAIN-MODEL.md`](docs/DOMAIN-MODEL.md) and
[`docs/CALCULATION-SPEC.md`](docs/CALCULATION-SPEC.md); the observation
lifecycle states and their eligibility matrix are in
[`docs/DOMAIN-MODEL.md`](docs/DOMAIN-MODEL.md) §3.6 and §5.1, the boundary
precision rules (exact, approximate, unknown, not-yet-confirmed) in §3.7, with
twenty validated lifecycle examples and twenty-four validated
boundary-confirmation examples in
[`docs/LIFECYCLE-EXAMPLES.md`](docs/LIFECYCLE-EXAMPLES.md).

## Current project status

**Gekkabijin is not yet a usable product.** The repository currently contains:

- A **visual prototype** (the original UI/UX skeleton): all five screens render
  with fictional demonstration data, in-memory state and no persistence. A
  browser refresh resets everything.
- A completed **specification set** (Stage A): domain model, calculation
  specification, validation specification, architecture baseline, test plan and
  decision register under `docs/`.

Not implemented (and not claimed): persistent storage, production cycle
calculations, data export/import, deletion, service worker or offline
operation, or any production functionality. **Stage A is documentation and
specification work; implementation has not been authorised.** Do not enter real
personal health information into the prototype.

## Application structure

The interface is organised into five sections:

| Section | Purpose |
|---|---|
| **Today** | Current day overview, cycle-day ring, recent activity |
| **Calendar** | Month view of recorded and predicted days, per-date details |
| **Log** | Daily entry: bleeding, flow, symptoms, mood, notes |
| **Insights** | Descriptive summaries and charts of recorded history |
| **Settings** | Appearance, privacy information, data-management controls |

## Technology and architecture

- **React 18** with **TypeScript 5**, built by **Vite 6**
- Plain CSS with design tokens (no component library); light and dark themes
- **PWA-first direction**: web app manifest and icons are in place; the service
  worker and offline behaviour are future authorised work
- **Local-first storage direction**: a versioned local record store (IndexedDB
  behind a repository boundary) is specified but not yet implemented
- **No backend or account system** in the approved architecture — hosting, when
  authorised, delivers application code only, never personal records
- Playwright + axe-core for browser and accessibility testing
- Cormorant Garamond and Source Sans 3 fonts bundled locally under the SIL Open
  Font License (texts in [`licenses/`](licenses/))

Architecture details and the module disposition plan are in
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). The documentation index is
[`docs/README.md`](docs/README.md).

## Development setup

Verified against this repository.

**Prerequisites:** a currently supported Node.js LTS release compatible with
Vite 6, and npm. (The recorded verification environment used Node 24.)

```bash
# Install the exact locked dependency set
npm ci

# Playwright's Chromium binary is required for the e2e suite (once, ~126 MiB)
npx playwright install chromium
```

**Everyday commands:**

```bash
npm run dev          # development server at http://localhost:5173
npm run typecheck    # TypeScript project check (tsc -b)
npm run build        # production build (tsc -b && vite build)
npm run test:e2e     # Playwright suite (desktop + mobile Chromium)
npm run screenshots  # regenerate viewport screenshots into docs/screenshots/

node scripts/verify-spec-examples.mjs   # spec arithmetic + schema + eligibility checks
node scripts/verify-docs.mjs            # documentation consistency checks
```

`npm run test:e2e` starts the Vite development server through the Playwright
configuration unless a compatible server is already listening on port 5173.
Review `scripts/capture-screenshots.mjs` before running the screenshot task;
generated screenshots should not overwrite approved reference evidence without
review.

## Project structure

```text
src/
  app/                 Application shell state and section navigation
  components/
    botanical/         Cereus, moon and cycle-ring visuals
    layout/            Shared application layout
    ui/                Reusable controls, cards, dialogs
  data/                Prototype type definitions and fictional demo data
  features/
    today/             Today overview
    calendar/          Monthly calendar and selected-date details
    log/               Temporary daily-entry interface
    insights/          Descriptive summaries and charts
    settings/          Appearance, privacy and data-management panels
  lib/                 Date helpers
  styles/              Design tokens, global and component styling
  main.tsx             React entry point
public/
  icons/               Application icons (SVG source + generated PNGs)
  manifest.webmanifest PWA manifest (no service worker yet)
licenses/              Bundled font licence texts (SIL OFL)
scripts/               Screenshot, icon, accessibility and documentation checks
tests/e2e/             Playwright browser tests
docs/                  Specifications, plans, asset inventory and reports
  screenshots/         Verification screenshots (not product artwork)
  future-plan/         Vision, roadmap, idea register, progress log
  reports/             Verification evidence and stage reports
```

## Privacy and limitations

- **Browser storage is not automatically encrypted.** Local-first storage means
  your records stay on your device — it does not by itself guarantee
  confidentiality. Physical and operating-system access to the device can
  expose stored data, and exported files are plain data under your control.
  Device security and careful handling of exports are your responsibility; the
  product will state this honestly rather than imply a guarantee it cannot
  make. This applies equally to the optional, free-text medication-context
  journal field, which is stored like any other note and is never transmitted
  anywhere.
- **Current prototype state:** no data is persisted at all (in-memory demo
  state only), and no service worker exists, so the manifest alone does not
  provide offline operation.
- **Intended limitation:** the estimate feature, when implemented, presents a
  labelled range derived from your own explicitly recorded period starts — never
  a certainty, a due date, or a medical statement. An observation whose start
  you know only approximately is kept and shown with its qualifier, but never
  feeds the arithmetic; an end-only observation never disturbs a valid
  historical estimate. Follow-up reminders, when implemented, are optional and
  in-app first; they never require notification permission and never write
  records on your behalf.

## Accessibility and compatibility objectives

- **Target:** WCAG 2.2 AA. This is a target, not a verified result: the
  prototype's automated axe checks pass with zero violations across the five
  sections (desktop and mobile viewports), but full keyboard, screen-reader and
  real-device verification is planned future work.
- **Browser policy** (as specified for the project): the last two major
  versions of Chromium, Firefox and Safari, plus current iOS Safari and Android
  Chrome. Verified results so far cover desktop Chromium only.

## Roadmap and future direction

Planned stages (each begins only with an explicit work order):
domain implementation → persistence → interface connection → export/import and
deletion → service worker and offline → audit and release readiness. Longer-
term ideas — a broader bleeding-event journal, contextual records, appointment
preparation summaries — are recorded as *not approved* directions in
[`docs/future-plan/`](docs/future-plan/), with the current status of every item
in [`docs/future-plan/PRODUCT-ROADMAP.md`](docs/future-plan/PRODUCT-ROADMAP.md).

## Licence

Copyright © 2026 Gekkabijin contributors.

This project's source code is licensed under the **GNU General Public License
v3.0 (SPDX: GPL-3.0-only)**. The full licence text is in
[`LICENSE`](LICENSE). The bundled fonts remain under their own SIL Open Font
License 1.1 texts in [`licenses/`](licenses/), which continue to apply to the
fonts independently of this licence.
