# Gekkabijin — Architecture Baseline

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/ARCHITECTURE.md
**Stage:** A (WO-01, corrected by WO-01A and WO-01B, extended by WO-01C) — specification only; no implementation is authorized by this document
**Status:** Stage A audit corrections, observation-lifecycle rules and boundary-confirmation rules applied (WO-01A, WO-01B, WO-01C); accepted by the product owner with Stage A (WO-01D, 2026-12-01); implemented under WO-02 (Stage B, pure domain engine), WO-03 (Stages C–F functionality) and WO-03A (O-01 import apply implemented with merge default, honest deletion outcomes, permanent medical boundary and required disclosures, dialog accessibility; O-06 marker artwork accepted 2026-12-22; D-18 revised 2026-12-22 with medication functionality removed; O-07 implemented and verified 2026-12-22) on `progress`; WO-05 Stage G audit, WO-05A corrections and WO-05B cross-browser verification and launch-readiness dispositions (owner-accepted 2026-12-25, see `docs/LAUNCH-READINESS.md`) are recorded in the reports under `docs/reports/`
**Precedence:** The work orders govern. Where earlier reports or proposals conflict with the approved decisions, the decisions (`docs/DECISIONS.md`) win.

---

## 1. Purpose

This document records the architecture baseline for all subsequent implementation
stages: the verified state of the original UI/UX skeleton, the target layering,
the rules that keep the product local-first and private, and the disposition of every
existing module (preserve / extend / replace / retire).

Nothing in this document authorizes code changes. Implementation begins only under a
work order; Stage A has been accepted (WO-01D, 2026-12-01) and later stages were
implemented and verified under WO-02 to WO-05B, recorded in the reports under
`docs/reports/`.

## 2. Product context

Gekkabijin is a private, local-first cycle journal. It supports personal
record-keeping and awareness. It is not a diagnostic or treatment product:

- No diagnosis, treatment recommendation, pregnancy detection, or fertility or
  ovulation guarantees.
- No inference of the medical cause of bleeding.
- No pressure on users to provide information they do not know.
- Estimates are always labelled as estimates and never presented as recorded facts.

**Permanent medical boundary (WO-03A §2.1/§4.4, D-26):** Gekkabijin is a journal
and reflection tool, not a medical tool or medical-advice platform. It must
never claim or imply medical advice, diagnosis, treatment recommendations,
clinical interpretation, health assessments, medical risk assessments,
fertility advice or guarantees, pregnancy detection, medical reassurance or
warnings, or clinically validated predictions. It records, organizes, calculates
from and displays only what the user reports; it does not infer medical meaning
from records and must not be described as medically reviewed or medically
validated. The required general product disclosure and forecast disclosure are
product requirements and appear at first use, beside forecasts on Today, in
Calendar, on Insights and in Settings / About (`docs/MEDICAL-BOUNDARY.md`).
There is no active medication functionality or medication field (D-18 revised,
2026-12-22); a legacy `medicationContext` value in an old record is preserved
read-only and is never displayed or used.

Privacy architecture follows the product principles:

- Personal records stay on the user's device.
- No accounts, backend, cloud database, cloud synchronisation, telemetry, analytics,
  tracking, or advertising.
- No unnecessary network requests; hosting may deliver application code and updates
  only, never personal records.
- Browser storage is **not automatically encrypted**; the product must say so
  honestly and explain the user's responsibility for device security and exported
  files.
- No backend may be introduced to solve a deployment or security-header problem.

Follow-ups and reminders (WO-01B, D-16) follow the same architecture: reminder
eligibility is a pure derivation over records and dismissal preferences
(no backend, no cloud service, no transmission), the in-app presentation is the
always-available channel, and browser notifications are an optional on-device
enhancement. No medication field exists in the active model; a legacy stored
`medicationContext` value never leaves the device and is never displayed
(`docs/HEALTH-GUIDANCE.md`).

## 3. Verified baseline state

The starting point is the original UI/UX skeleton, verified against the recorded
baseline archive (SHA-256
`293f7976d15791a7425fe76a3542409b2241063ab8161532fa2ea743a72a9ba6`).

Verified on 2026-11-30 (commands and full outputs in
`docs/reports/WO-01-VERIFICATION-EVIDENCE.md`):

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0; lockfile byte-identical before and after |
| TypeScript | `npm run typecheck` | Exit 0, no diagnostics |
| Production build | `npm run build` | Exit 0; 612 KB dist; JS 193.84 kB (60.32 kB gzip); CSS 31.26 kB (6.18 kB gzip) |
| E2E suite | `npm run test:e2e` | 12 / 12 passed in 23.9 s (desktop-chromium 1440×900, mobile-chromium 390×844) |

Stack: React 18 + TypeScript 5 + Vite 6, plain CSS custom properties (no component
library), Playwright + axe-core, Cormorant Garamond and Source Sans 3 bundled locally
via Fontsource (OFL licence texts in `licenses/`).

The skeleton is demonstration software: in-memory state, fictional records, fixed
`DEMO_TODAY = '2026-11-29'`, no persistence, no service worker. See
`docs/DOMAIN-MODEL.md` §9 for how the demo model is replaced.

The WO-01A corrections did not touch application source; the baseline checks were
re-run after them and the fresh results are recorded in
`docs/reports/WO-01A-COMPLETION-REPORT.md`.

## 4. Module inventory and disposition

| Module | Role | Disposition |
|---|---|---|
| `src/main.tsx` | Entry point, provider composition | **Preserve** |
| `src/app/App.tsx` | Section composition | **Preserve** |
| `src/app/AppState.tsx` | Context, in-memory state, demo actions | **Extend** — becomes a thin container over the repository; `DEMO_TODAY` removed; today computed from the device clock |
| `src/app/navigation.ts` | Five-section navigation definitions | **Preserve**; section-level browser history (D-07) added in the interface stage |
| `src/components/layout/` | App shell, section header, skeleton | **Preserve** |
| `src/components/ui/` | Buttons, cards, chips, dialogs, toggles | **Preserve** (a11y fixes D-06 only: see §7) |
| `src/components/botanical/` | Cereus, moon header, asanoha, cycle ring | **Preserve** |
| `src/features/today/` | Today screen | **Preserve**; reads domain selectors instead of mock selectors |
| `src/features/calendar/` | Calendar, grid, date detail | **Preserve** (compact-layout defect fix D-06 only) |
| `src/features/log/` | Daily log and selectors | **Preserve**; validation wiring per `docs/VALIDATION-SPEC.md` |
| `src/features/insights/` | Descriptive summaries | **Preserve**; mock selectors replaced |
| `src/features/settings/` | Appearance, privacy, data management | **Preserve**; typical-length preference controls removed (D-03) |
| `src/data/types.ts` | Demo domain types | **Replace** — versioned production schema (see `docs/DOMAIN-MODEL.md` §6) |
| Demo data module (removed in WO-03) | Fictional records, fixed demo date | **Retired from production paths** — the demo data module was removed in WO-03; unit tests use their own fixtures |
| Demo selectors module (removed in WO-03) | Demo averages and estimates | **Replaced** — pure domain calculation engine (`docs/CALCULATION-SPEC.md`) |
| `src/lib/dateUtils.ts` | Date-only helpers | **Extend** — validating `LocalDate` module; existing local-midnight approach preserved |
| `src/styles/tokens.css` | Design tokens (light + dark) | **Preserve** byte-for-byte |
| `src/styles/global.css`, `src/styles/components.css` | Global and component styles | **Preserve**; only the D-06 compact-calendar correction may touch them |
| `public/manifest.webmanifest`, `public/icons/` | PWA metadata and icons | **Preserve**; the app-shell service worker is implemented in `public/sw.js` (WO-03; `docs/STORAGE-AND-OFFLINE.md` §5) |
| `licenses/` | Font licence texts | **Preserve** |
| `scripts/` | Icon generation, screenshots, a11y summary | **Preserve**; `scripts/verify-spec-examples.mjs` and `scripts/verify-docs.mjs` added in Stage A and extended in WO-01A (schema and eligibility checks), WO-01B (lifecycle states, pairing rule, reminder derivation, medication field, twenty lifecycle examples) and WO-01C (boundary-precision schema, question derivation and interaction state, conflict rules, Examples O–P, the eight interaction situations, twenty-four boundary-confirmation examples) |
| `tests/e2e/app.spec.ts` | Six e2e cases | **Extend** in later stages per `docs/TEST-PLAN.md` |
| `docs/HANDOFF.md` | Contributor guide and implementation handoff | **Updated** in Stage A and WO-01A; earlier editions preserved in the branch history |

## 5. Target layering

Four layers; dependencies point downward only. No layer reaches upward, and no
UI component may bypass the layers beneath it.

```
┌─────────────────────────────────────────────────────────────┐
│ 4. UI features (src/features/**, src/components/**)         │
│    Existing five sections; visual system unchanged          │
├─────────────────────────────────────────────────────────────┤
│ 3. Application state (src/app/AppState)                     │
│    Thin container over the repository; provenance-tagged    │
│    view models; section navigation and history; reminder    │
│    presentation (dismissals in the preference store)        │
├─────────────────────────────────────────────────────────────┤
│ 2. Persistence (repository boundary; IndexedDB)             │
│    Versioned schema, migrations, transactional writes,      │
│    typed errors; no UI knowledge                            │
├─────────────────────────────────────────────────────────────┤
│ 1. Domain (pure TypeScript)                                 │
│    LocalDate, validation, episodes, lifecycle states,       │
│    intervals, completed-period pairing, reminder            │
│    derivation, statistics, estimates; no React, no I/O,     │
│    no storage                                               │
└─────────────────────────────────────────────────────────────┘
```

Rules:

1. **The domain layer is pure.** Date logic, lifecycle-state derivation, episode
   derivation, reminder derivation, statistics and estimates are plain
   TypeScript modules with no React, no DOM, no network, no storage. They are
   unit-testable in isolation and deterministic. The executable specification of
   these derivations already exists in `scripts/verify-spec-examples.mjs` (Stage
   B implements the same rules as production code).
2. **Persistence sits behind a repository boundary.** UI components never touch
   IndexedDB transactions. The repository interface is defined in the domain layer's
   terms (records in, records out), so storage can be exercised and tested without
   the UI.
3. **The application state layer is thin.** `AppState` loads from the repository,
   exposes commands that write through it, and derives view data via domain
   selectors. It holds no authoritative data of its own.
4. **One source of truth.** Recorded observations, classifications and boundary
   assertions are the only stored personal records. Everything else — episodes,
   intervals, statistics, estimates, cycle day — is derived on demand and is always
   reproducible from the records. The demo-era parallel `CycleRecord` table is
   retired; cycles become projections.
5. **Date logic is independent of React** and of the storage layer; it is shared by
   the UI, the import validator and any migration code, so the application has
   exactly one definition of a valid date.

## 6. Provenance model

Every value a screen can render carries an explicit provenance kind:

| Kind | Meaning | Examples |
|---|---|---|
| `recorded` | A user-entered fact | Bleeding observation, menstrual classification, start/end assertion, journal content |
| `derived` | Reproducible from records | Episodes, intervals, cycle day, completed-period durations, historical statistics |
| `estimate` | A forward-looking model output | Next-period window, its centre and its basis |

Rules:

- A component cannot render an estimate through a record-rendering path without an
  explicit assertion; the view model carries the kind marker.
- There is no code path from estimate to record. Estimates are never written to the
  record store and never silently converted into records.
- Estimates are recomputed from records whenever records change; no stored estimate
  can go stale.

## 7. Interface, navigation and accessibility

- The five sections (Today, Calendar, Log, Insights, Settings), the visual identity,
  typography, colour tokens, spacing scale, radii and layout breakpoints are
  preserved. See the preservation contract in `docs/HANDOFF.md`.
- **Record-state visualisation (D-17, WO-01B):** the calendar must distinguish
  completed periods, open periods (a distinctive live/open marker with an
  optional reduced-motion-safe slow pulse), incomplete observations,
  unclassified bleeding and non-menstrual bleeding using shape plus accessible
  label — never colour alone — with a legend and one primary marker per day cell.
  The requirements and the accepted marker direction are specified in
  `docs/VISUAL-STATES.md`; the markers are accepted and implemented (O-06
  resolved 2026-12-22).
- **Browser history (D-07):** section-level back/forward navigation via the History
  API. URLs carry section identity only — never dates, symptoms, notes or any other
  personal record.
- **Compact layout (D-06):** the 36 px calendar cells are kept at 320 px if they
  remain usable and accessible; the known overflow defect (calendar card 326 px wide
  with right edge at 342 px in a 320 px viewport) is corrected in the affected
  compact layout only. Primary interactive targets aim for 44×44 CSS pixels. No
  horizontal page overflow. No redesign of the calendar or visual system.
- Accessibility defects from the baseline interface have been corrected and are
  covered by automated checks (calendar reflow at 320 px, "View calendar" touch
  target, live-region verbosity, dialog background inert and unique dialog ids;
  WO-03/WO-03A, WO-05). Manual screen-reader testing has not been performed
  (LR-04; preview-stage residual risk accepted by the owner on 2026-12-25:
  `docs/reports/WO-05B-OWNER-ACCEPTANCE.md`).
- Accessibility target: WCAG 2.2 AA. Decorative accent colours (gold, sakura) must
  never be used for text.

## 8. PWA and offline (implemented, WO-03 / WO-05 / WO-05B)

- PWA-first product; manifest and icons exist. The app-shell service worker is
  implemented (`public/sw.js`): app-shell precache, content-hash versioned cache
  names, safe activation and an update flow that never discards an unsaved
  daily-log draft without an explicit choice (see `docs/STORAGE-AND-OFFLINE.md`
  §5–§6). The E2E suite runs in Chromium, Firefox and WebKit projects; WO-05B
  corrected a WebKit first-install update-banner defect with a regression test.
- Unsaved Log draft durability (WO-06, R1): IndexedDB schema v3 adds `drafts`
  (one slot per date with a monotonic revision, owner token and base snapshot;
  cleared tombstones retain date and revision) and `draftMeta` (one database
  epoch row). Every concurrency check runs in one readwrite transaction over
  epoch, revision and owner token; there is no timestamp conflict resolution.
  The Log controller autosaves after a 500 ms debounce through a serialized
  queue and finalizes Save, discard and clean reversion with generation
  fencing. After a successful Save the old generation ends and a successor
  session starts with no owner token at the returned tombstone revision.
  Recovery is explicit (startup list by date only, per-date prompt, `Not now`
  keeps the date read-only, unreadable rows are discard-only) and never saves
  a record. WO-06A: before choosing between the ordinary recovery prompt and
  the "Saved record changed" conflict prompt, the Log reads the authoritative
  saved record through the repository and refreshes the in-memory records; a
  failed read shows an honest error, keeps the stored draft untouched and
  blocks the recovery decision (no silent fallback to stale in-memory state). WO-06A.1: the saved-record review action also requires a successful authoritative read (a failed read shows an explicit error inside the still-open conflict dialog and changes neither the draft nor its base snapshot), and every asynchronous recovery/Log handler fences its result against the captured date, load generation and operation generation after each await, so stale completions never update a newer date, prompt, session or storage. WO-06A.2: every user dismissal route (the explicit control, dialog header close, Escape and backdrop) advances the operation generation before closing, so Not now cancels a pending recovery review, Keep editing cancels a pending Load latest draft, and Cancel cancels a pending Review saved record; the prompt's protected Restore/Discard busy phase disables all dismissal routes consistently, and a cancelled adoption result is rejected without replacing the editor, local draft or session (an already-issued adoption transaction may still commit and remain recoverable). Drafts are unencrypted, excluded from export/import, have no
  automatic expiry, and are cleared (with tombstones and a new epoch) by full
  deletion; import replace and `replaceAll` clear slots and regenerate the
  epoch while merge preserves them. `BroadcastChannel` is excluded. A v2 build
  cannot open a v3 database (fix forward).
- No personal records in Cache Storage; IndexedDB remains the authoritative store.
- Offline first launch requires one prior online load; this limitation is stated
  honestly in the product, not hidden.
- No claims of universal offline or install behaviour without a tested
  browser/platform matrix. Physical iOS Safari and real-device behaviour are
  not verified (LR-03, preview-stage residual risk accepted by the owner on
  2026-12-25; `docs/LAUNCH-READINESS.md`).

## 9. Asset and dependency policy

- All fonts and visual assets are locally bundled with verified licences
  (`licenses/`). No remote fonts, scripts, illustrations or third-party runtime
  assets. The moon is metaphor only.
- The lockfile is the reproducibility contract; claims about the tested dependency
  set cite the lockfile, not the manifest ranges.
- Node.js: use a currently supported LTS release compatible with Vite 6.
- No new runtime dependency without owner approval. Dev dependencies only where
  clearly required (e.g., a unit-test runner — subject to its own approval note).
- Icons are regenerable from the committed SVG via `scripts/generate-icons.mjs`;
  screenshots via `scripts/capture-screenshots.mjs` against a running dev server.

## 10. Deployment direction (D-11)

- Cloudflare Pages is the preferred hosting direction; Netlify is the secondary
  option. One canonical production origin, because browser storage, service workers
  and installation are origin-scoped.
- Security headers (CSP and related) are hosting-platform configuration, delivered
  with the application code. They are not a reason to add a backend.
- No public production deployment in this or any stage without separate owner
  approval.

## 11. Browser and platform targets

- Last two major versions of Chromium, Firefox and Safari, plus current iOS Safari
  and Android Chrome.
- WCAG 2.2 AA; light theme is the primary quality target, dark mode secondary.
- Viewports from 320 px up; no horizontal overflow at any supported width.

## 12. Non-goals (architectural)

No backend, accounts, cloud sync, remote backup, analytics, telemetry, advertising,
AI interpretation of records, symptom-based medical inference, social features, or
sharing of personal records. No redesign of the baseline interface. No native apps. No
app-store packaging. None of these may be introduced without an explicit owner
decision.

## 13. Stage A boundary

This document describes, but does not implement. In particular, Stage A does not
wire a unit-test runner into `package.json` scripts, does not add an `engines`
field, and does not tighten the Playwright configuration — those small code changes
are recommended for the next stage (see `docs/HANDOFF.md` §8) and require owner
approval because WO-01 authorizes documentation work only.
