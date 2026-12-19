# WO-03 — Stages C–G Delivery Report

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-03 (Stages C–G), issued 2026-12-18
**Branch:** `progress` (extends `b23f56f`; `main` remains `f798030`, untouched)
**Report date:** 2026-12-19
**Status:** Delivered on `progress` for owner review. **Not merged to `main`.**
Three owner decisions remain open (O-01, O-06, O-07) plus the D-18 wording
review; **independent review of this delivery was not performed.**

---

## 1. What was delivered

| WP | Stage | Result | Commit |
|---|---|---|---|
| WP0 | Baseline recovery | Clean baseline: kept the Stage D types, `recordDraft`, `selectors`, `dateUtils`; repaired the readonly assignment in `recordFromDraft`; temporary demo shim (removed in WP3); `.reconcile/` ignored | `54b28e1` |
| WP1 | C — persistence | IndexedDB repository `src/storage/` with schema v1, migrations, validation boundary, quarantine, atomic replace, typed errors, full deletion; 19 storage unit tests | `2649e0a` |
| WP2 + WP3 | D — interface connection | Repository-backed `AppState`; all five sections rewritten on the domain engine; boundary-question card; reminders; provisional calendar day states; demo data, demo selectors and demo notice removed | `436bfc9` |
| WP4 | E — export/import/deletion | Export format (`gekkabijin-export` v1), import parse/validation/preview with rejected list, pure merge/replace planning (`planMergeImport`), delete-all with confirmation. **Import apply paused pending O-01** | `436bfc9` |
| WP5 | F — service worker/offline | Versioned app-shell service worker, Vite precache injection, production-only registration, update banner, offline startup and navigation, offline e2e tests on the production preview | `c192c43` |
| WP6 | G — audit/docs | Full verification (this report), privacy/network audit, living docs updated, `docs/STORAGE-AND-OFFLINE.md` added, delivery archive + SHA-256 | this commit |

### 1.1 New and changed modules

- `src/storage/contract.ts` — typed `StorageErrorCode` extended with
  `VALIDATION_FAILED`, `DUPLICATE_DATE`, `RECORD_NOT_FOUND`.
- `src/storage/schema.ts` — database `gekkabijin`, version `1`, `records`
  (keyPath `date`) and `preferences` (keyPath `key`, row `app`), ordered
  `MIGRATIONS`, `runMigrations`.
- `src/storage/indexedDbRepository.ts` — `createIndexedDbRepository`:
  `open`, `loadRecords`, `createRecord`, `updateRecord`, `deleteRecord`,
  `replaceAll`, `loadPreferences`, `savePreferences`, `deleteEverything`,
  `close`. Quarantine on read; `VersionError` → `STORAGE_VERSION_TOO_NEW`;
  `QuotaExceededError` → `STORAGE_QUOTA`.
- `src/app/AppState.tsx` — repository-backed state; derived `CycleView`,
  reminders and interaction state; recovered-start conflicts computed with
  `detectRecoveredStartConflict`; section-hash history (D-07); theme
  application; database reopen after full deletion.
- `src/app/useServiceWorkerUpdate.ts`, `public/sw.js`, `vite.config.ts` —
  service worker registration (production only) and update flow.
- `src/data/recordDraft.ts`, `src/data/selectors.ts`,
  `src/data/calendarStates.ts` (provisional `MARKERS`, `buildDayStates`),
  `src/data/transfer.ts` (export/import/preview/merge plan).
- Screens: `TodayScreen`, `CalendarScreen`/`CalendarGrid`/`DateDetailPanel`,
  `LogScreen`/`FlowSelector`/`MoodEnergySelector`/`SymptomSelector`/
  `BoundaryQuestionCard`, `InsightsScreen`/`CycleComparisonChart`/
  `SymptomPatternList`, `SettingsScreen`/`AppearancePanel`/`PrivacyPanel`/
  `DataManagementPanel`.
- Removed: `src/components/ui/DemoNotice.tsx`, `src/data/mockData.ts`,
  `src/data/mockSelectors.ts`, temporary `src/data/legacyDemo.ts`.
- Tests added: `tests/unit/storage.test.ts` (19), `tests/unit/transfer.test.ts`,
  `tests/unit/calendarStates.test.ts`; rewritten `tests/e2e/app.spec.ts`;
  new `tests/e2e/offline.spec.ts`.

### 1.2 How approved decisions are preserved

- **D-01/D-05/D-13/D-14:** observation ≠ classification; only explicitly
  menstrual-classified records with eligible assertions feed calculations
  (domain engine unchanged since WO-02).
- **D-02/D-03/D-08:** estimate computed by the existing domain engine; no
  typical-length input exists; the Today screen hides expired windows.
- **D-04:** duplicate dates rejected by the repository (`DUPLICATE_DATE`) and
  by import parsing; no silent overwrite, discard or repair.
- **D-06:** layout preserved; dialog traps focus and marks the background
  inert; 320 px overflow tested.
- **D-07:** URLs carry only `#section`; no personal data in URLs, cache names
  or cache entries.
- **D-16/D-22:** reminders and boundary questions are optional and never block
  saving; answers are stored as interaction state; assertions are written only
  through the domain creation paths after explicit confirmation.
- **D-18:** the medication field is labelled neutrally ("Medication or
  contraception context (optional)") with a non-diagnostic hint; final wording
  review is still outstanding.
- **D-19/D-20/D-21/D-24:** approximate claims are stored, shown with their
  qualifier and excluded from arithmetic; conflicts are flagged, not repaired.
- **D-25:** no notification permission request, no push, no badge.
- **O-06:** markers use provisional shapes and labels inside the existing
  tokens; the legend carries a visible note; every day has a text label.
- **O-07:** the strict rule is applied (approximate boundaries excluded from
  arithmetic); it is non-blocking.
- **O-01:** import apply is not enabled; the preview states why.

## 2. Owner decisions, independent review, and what is paused

| Item | State | Action needed |
|---|---|---|
| **O-01** import default mode | **Open.** Import preview works; apply is paused | Owner decides merge or replace as default (recommendation: merge default, explicit confirmation before replace). Then apply is implemented and tested |
| **O-06** calendar marker artwork/wording | **Open.** Provisional treatment in use | Owner approves or revises shapes and labels |
| **O-07** approximate-boundary display rule | **Open, non-blocking.** Strict rule applied | Owner confirms |
| **D-18** medication-context wording | **Review outstanding** | Medical-language review of the user-facing label and hint before release |
| Independent review of WO-03 | **Not performed** | Arrange an independent review of the `progress` diff before acceptance |

No open decision was silently resolved. No reviewer tool or person was
available in this run, so no independent-review claim is made.

## 3. Privacy and network audit

- **No backend, account, sync, analytics, telemetry, advertising or remote
  asset.** A Playwright e2e test records every request made by the production
  app and fails on any request to another origin or any personal-data endpoint
  (`app.spec.ts`, "does not request external application assets or
  personal-data endpoints").
- **Storage:** records and preferences live in IndexedDB only. Cache Storage
  holds the app-shell file list only; the offline test inspects every cached
  URL and checks that no date-like or record-like entry is present.
- **Service worker:** other-origin requests are not intercepted or cached;
  the precache list is generated from the build output.
- **URLs:** section hash only.
- **Exports:** produced locally as a Blob download; nothing is uploaded.
- **Third-party packages:** no new runtime dependency was added in WO-03
  (`fake-indexeddb` was already a test dependency).
- **Encryption:** none claimed; the app states in the Privacy panel and README
  that browser storage is not automatically encrypted.

## 4. Accessibility and responsive checks

- Automated axe-core checks pass with zero violations on all five sections at
  desktop (1440×900) and mobile (390×844) viewports.
- A practical smoke check verifies skip link, one visible `h1`, landmarks and
  keyboard reachability of primary controls.
- No horizontal overflow at 320 px on all five sections.
- **Not performed:** manual keyboard walkthrough, screen-reader pass, contrast
  measurement in every state, real-device testing. The reference screenshots
  in `docs/screenshots/` are still the Stage A baseline and were not
  regenerated.

## 5. Verification results (fresh run, 2026-12-19)

Environment: Windows (Git Bash), Node v26.15.1, npm 11.21.3, Playwright
Chromium (pre-installed browser binary in the user profile).

| Command | Result |
|---|---|
| `npm ci` | exit 0 (locked dependency set installed) |
| `npm run typecheck` | exit 0 |
| `npm run typecheck:tests` | exit 0 |
| `npm run test:unit` | **376 passed (376)**, 17 files, exit 0 |
| `npm run build` | exit 0; `index-*.js` 247.22 kB (gzip 76.18 kB), `index-*.css` 35.72 kB (gzip 6.81 kB); `dist/sw.js` generated with precache list and build version |
| `CI=1 npm run test:e2e` | **20 passed (20)**, desktop + mobile Chromium, exit 0 (includes offline reload test against the 4173 preview, accessibility smoke, 320 px overflow, external-request check) |
| `node scripts/verify-spec-examples.mjs` | ALL CHECKS PASSED (1119 checks), exit 0 |
| `node scripts/verify-docs.mjs` | ALL CHECKS PASSED (29 required documents, 21 asset files, 20 living documents), exit 0 |
| `git status --short` | clean before the delivery archive was made |

Notes:
- The first offline test run failed because the cached asset responses carry a
  `Vary` header; the service worker now matches cached files with
  `ignoreVary: true`, and the test passes. This was a real defect found and
  fixed by the test.
- `npm ci` printed an advisory warning about install scripts for `esbuild`;
  installation and all checks succeeded.
- Flakiness is unmeasured (single run per check, Playwright `retries: 0`).

## 6. Known limitations and gaps

1. **Import apply** waits for O-01; `planMergeImport`, `replaceAllRecords` and
   `updatePreferences` exist and are unit-tested, the Settings panel shows the
   preview only.
2. **Calendar markers** are provisional (O-06).
3. **Medication wording** (D-18) has not had a medical-language review.
4. **No independent review** of the WO-03 diff.
5. **Screenshots** were not regenerated; they show the Stage A baseline.
6. **Not deployed**; hosting is a later decision (D-11).
7. **Browser coverage:** only Chromium (desktop and emulated mobile) was
   tested; Firefox and WebKit are untested for the service worker and
   IndexedDB paths.
8. **Storage tests** use `fake-indexeddb`; real-browser IndexedDB is exercised
   only by the e2e flows.
9. Real-device, screen-reader and long-run stability testing remain open.

## 7. Deliverable and archive

- Branch `progress` is pushed to `origin`; `main` is unchanged at `f798030`.
- Delivery archive: `Gekkabijin-WO-03-StagesCG-Delivery.tar.gz`, created with
  `git archive` from the `progress` tip (tracked files only; no
  `node_modules`, `dist`, caches, test output or credentials), with a SHA-256
  checksum file beside it in the workspace folder. Size and checksum are
  recorded in the delivery manifest beside the archive.
- No secrets, tokens or personal data are present in the repository, this
  report or the archive.

**Stage boundary:** the delivery is complete for Stages C–G as far as owner
decisions and independent review allow. Nothing is merged to `main`; the
product owner remains the sole acceptance authority.
