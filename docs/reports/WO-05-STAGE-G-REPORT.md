# WO-05 — Stage G Production Audit, Hardening and Release-Readiness Evidence

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/reports/WO-05-STAGE-G-REPORT.md
**Date:** 2026-12-22
**Branch:** `progress` (not pushed, not merged, not deployed)
**Status:** Delivered for owner review. Independent review has not been performed. The product owner is the sole acceptance authority.

> **Correction note (2026-12-23, WO-05A):** The independent audit of this WO-05 target returned PASS WITH FINDINGS. AUD-01 (incomplete preservation of user-entered text casing in the Calendar date detail, Today custom-symptom detail and Insights pattern labels) and AUD-02 (unsaved Log draft lost on in-app navigation, Close or date change) were corrected under WO-05A; AUD-04 added the previously missing Calendar date-detail axe states and 320 px update-dialog checks. The historical WO-05 claims in this report are preserved unchanged. See `docs/reports/WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md`. AUD-03 needed no correction; AUD-05 remains the LR-05 deployment decision.

---

## 1. Starting state

| Item | Value |
|---|---|
| Branch | `progress` |
| Full HEAD at start | `0bbca150aa5c7f1bf3b219f302f6420f49da4261` |
| Working tree at start | Clean (`git status --porcelain` empty) |
| Tracking state at start | `progress...origin/progress [ahead 9]`; remote `origin/progress` = `7c379aa644a7588570d3a412190d924f67e8720c` |
| `main` / `origin/main` | `f798030b98231e469da8209d4882f5f701f78a28` (unchanged) |
| Accepted WO-04 baseline | WO-04 accepted by the owner; implementation and documentation corrections on local `progress` up to `0bbca15`; WO-04 review archive `review-archive/wo-04-review` = `88a9e223ce9895f9e8f1cb2319c11ceefaf17b96` |
| Environment | Windows, Git Bash; Node v26.15.1 (`engines.node >= 22`); Playwright 1.65.1 with bundled Chromium (headless); date 2026-12-22 |

No unexpected Git state or uncommitted changes were present at the start. All temporary files and evidence stayed inside `.tmp/` under the authorized workspace root.

## 2. Scope and changes

WO-05 audited the implemented application against the documented privacy, security, accessibility, responsive, visual, data-lifecycle, offline and performance requirements. No redesign, feature phase, new runtime dependency, merge, release or deployment was performed.

| File | Change | Purpose |
|---|---|---|
| `public/_headers` | New | Cloudflare Pages / Netlify header configuration: restrictive CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, `Cross-Origin-Opener-Policy`, HSTS, and `Cache-Control: no-cache` for `/sw.js` |
| `vite.config.ts` | Changed | Service-worker precache excludes hosting files whose names start with `_` (so `dist/_headers` is never a shell asset) |
| `src/app/AppState.tsx` | Changed | Tracks `draftDirty` for the daily-log editor and exposes `setDraftDirty` |
| `src/features/log/LogScreen.tsx` | Changed | Reports unsaved-draft state; clears it after save, delete, day change and unmount |
| `src/components/layout/AppShell.tsx` | Changed | A service-worker update never reloads over an unsaved draft without an explicit confirmation dialog |
| `src/styles/components.css` | Changed | Dark-theme contrast corrections (active nav description, future calendar day numbers); notes and reminder sentences keep their original letter case |
| `src/features/today/TodayScreen.tsx` | Changed | Adds the non-title-cased class for journal-note detail in Recent activity |
| `scripts/audit-wo05.mjs` | New | Reproducible Stage G audit: network inventory, axe states, nine-width responsive audit, cache inventory, bundle review, screenshots |
| `tests/e2e/security-headers.spec.ts` | New | Regression test: production build works under the shipped CSP and headers, offline, with no external requests and a clean cache |
| `tests/e2e/update.spec.ts` | Extended | Regression test: update never reloads over an unsaved draft without an explicit choice |
| `tests/e2e/app.spec.ts` | Extended | Regression test: reminder follow-ups and journal notes keep their original letter case |
| `package.json` | Changed | Adds the `audit:stage-g` script (`node scripts/audit-wo05.mjs`) |
| Documentation | Changed | `README.md`, `docs/HANDOFF.md`, `docs/README.md`, `docs/STORAGE-AND-OFFLINE.md`, `docs/ASSETS.md`, `docs/future-plan/PRODUCT-ROADMAP.md`, `docs/future-plan/PROGRESS-LOG.md`, `scripts/verify-docs.mjs`; new evidence index and this report |

No application source outside these files was changed. The accepted visual identity, five-section layout, domain rules, schema and data model are unchanged.

## 3. Findings

All findings below were corrected in WO-05. No Critical or High security/privacy finding remains unresolved.

| ID | Severity | File / line (pre-correction) | Reproduction evidence | Expected vs observed | User impact | Origin | Correction and regression test |
|---|---|---|---|---|---|---|---|
| WO05-F01 | Medium | Repository had no hosting security-header configuration (`public/_headers` absent) | `git ls-files` showed no headers/hosting configuration; audit server without `_headers` returned no CSP | Expected: restrictive CSP and security headers configured for the hosting layer. Observed: none present; deployment would rely on host defaults only | Weaker defence-in-depth against injected content and framing when hosted | Pre-existing | Added `public/_headers` with restrictive CSP (no `unsafe-eval`, no `unsafe-inline`, no wildcards), `nosniff`, `no-referrer`, `Permissions-Policy`, `X-Frame-Options: DENY`, COOP, HSTS; excluded from SW precache in `vite.config.ts`. Verified by `tests/e2e/security-headers.spec.ts` and `.tmp/wo05-evidence/` header evidence. Hosting-dependent: not active until deployment verification (LR-05) |
| WO05-F02 | High | `src/components/layout/AppShell.tsx` (Update now handler) and `useServiceWorkerUpdate.ts` | Existing update flow reloaded the page immediately on "Update now"; audit and new test confirmed an unsaved Log draft would be discarded without warning | Expected: updates never silently discard an unsaved draft. Observed: clicking "Update now" while a draft was dirty reloaded and lost the draft | Possible loss of unsaved user text | Pre-existing | `draftDirty` state in `AppState`, dirty tracking in `LogScreen`, and a confirmation dialog in `AppShell` ("Keep editing" / "Discard draft and update"). Regression test in `tests/e2e/update.spec.ts` ("update never reloads over an unsaved daily-log draft without an explicit choice") |
| WO05-F03 | High (accessibility) | `src/styles/components.css` (dark theme): active sidebar description, `.calendar-day--future` number on estimated background | `node scripts/audit-wo05.mjs` found axe `color-contrast` (impact serious): active nav description 3.61:1 (#a2948e on #4a3a45) and future predicted-day numbers below 4.5:1 in dark theme | Expected: WCAG 2.2 AA text contrast in both themes. Observed: 7 axe states failed in dark theme (desktop sections, import-rejected state, mobile dark calendar) | Harder to read navigation context and estimated dates in dark mode | Pre-existing | Dark-theme-only overrides to `--color-text-secondary` in `components.css` (ratios 5.77:1 and 5.80:1). Re-audit: 31 states, 0 violations. Evidence: `.tmp/wo05-evidence/a11y.json` |
| WO05-F04 | Low | `public/_headers` `Permissions-Policy` line | Chromium console warning "Error with Permissions-Policy header: Unrecognized feature: 'browsing-topics'." (5 occurrences) in the first audit run | Expected: no console warnings. Observed: header contained a feature Chromium does not recognize | Console noise only; no functional or privacy impact | Introduced and fixed within WO-05 | Removed the unsupported `browsing-topics` token before delivery. Re-audit: 0 console warnings/errors. Evidence: `.tmp/wo05-evidence/console-errors.json` |
| WO05-F05 | Low (visual/copy) | `src/styles/components.css` `.activity-item__detail { text-transform: capitalize }` applied to reminder sentences and journal notes, and `TodayScreen.tsx` note detail | Runtime screenshot showed "You Recorded A Menstrual Observation…" title case in a follow-up and title-cased note text | Expected: user notes and sentences keep their original letter case. Observed: every word appeared capitalised | User-entered note text displayed differently from what was typed | Pre-existing | Added `.activity-item__detail--note` and `.reminder-item .activity-item__detail { text-transform: none }`; `TodayScreen` applies the note modifier. Regression test in `tests/e2e/app.spec.ts` ("follow-up reminders and journal notes keep their original letter case (WO-05 G-05)") |

No finding required an unapproved architecture change or a new product decision.

## 4. Audit results

### G-01 — Privacy and network audit

Method: production build served by a local static server with `dist/_headers` applied; throwaway Chromium profile; deterministic fictional fixtures (no real records); request listener recorded every request with step, method, path, resource type and origin; console, warning and page-error listeners were attached. Evidence: `.tmp/wo05-evidence/request-inventory.json`, `.tmp/wo05-evidence/console-errors.json`.

- Total requests across the exercise: **40**, all `GET`, all same-origin. External requests: **0**.
- First launch loads only `/`, the bundled JS, the bundled CSS and five local font files (8 requests). No external fonts, scripts, images, stylesheets, analytics, telemetry, tracking or third-party requests were observed.
- Exercise covered: first launch, welcome acknowledgement, navigation across all five sections, record creation and editing, calendar month navigation and date selection, Insights, Settings theme changes, Export (local Blob download), Import preview and merge apply, reload, offline reload and offline navigation, service-worker update detection and activation, and full deletion.
- Personal records in request URLs or query parameters: **0**. URLs carry only the section hash (`#today`, `#calendar`, …). The final URL contained no dates or notes.
- Console warnings/errors and page errors after the final correction: **0** (before removing the unsupported `Permissions-Policy` token: 5 warnings, 0 errors).
- IndexedDB stored only `records` and `preferences` (application data). Cache Storage contained only application-shell resources (see G-07).
- Export creates a local Blob download; import reads a local file; neither invokes a remote service. Verified by request capture and by `tests/e2e/app.spec.ts` and `tests/e2e/security-headers.spec.ts`.
- Cross-tab broadcast: no `BroadcastChannel` or application `postMessage` exists; the service-worker `postMessage` is used only for the `SKIP_WAITING` control message, never for record data.

### G-02 — Content Security Policy and security headers

Added `public/_headers` (read by Cloudflare Pages and Netlify, matching the D-11 hosting direction). Header set:

- `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; media-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: no-referrer`
- `Permissions-Policy: accelerometer=(), autoplay=(), camera=(), display-capture=(), encrypted-media=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), midi=(), payment=(), picture-in-picture=(), publickey-credentials-get=(), screen-wake-lock=(), usb=(), xr-spatial-tracking=()`
- `X-Frame-Options: DENY`
- `Cross-Origin-Opener-Policy: same-origin`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `/sw.js`: `Cache-Control: no-cache`

No wildcard, no `unsafe-eval`, no `unsafe-inline`. Verified locally: a static server applied the exact `dist/_headers` file; `tests/e2e/security-headers.spec.ts` asserted the response headers and CSP header on `/sw.js`, exercised all five sections, record saving, reload, service-worker registration, offline reload, update and cache inventory under the CSP, and found **0 CSP violations**, **0 console errors** and **0 external requests**. The service worker precaches same-origin shell files only and remains compatible with `connect-src 'self'`; `dist/_headers` is excluded from its precache list (22 shell entries, no `_headers`).

**Hosting-dependent limitation:** these headers are defined in the repository and verified against a local server that applies them. They are **not** active on any deployed origin until a separate, owner-authorized deployment verifies the actual HTTP response. That remains LR-05.

### G-03 — Input and stored-data security

Reviewed `src/domain/validation.ts`, `src/data/transfer.ts`, `src/storage/indexedDbRepository.ts`, `src/storage/schema.ts`, `src/data/recordDraft.ts`, `src/domain/localDate.ts` and the Settings/Log input paths:

- Dates pass the strict `LocalDate` validating constructor; impossible dates (for example 2026-02-30) are rejected.
- Record fields are allow-listed; unknown fields are rejected. Enums (classification, flow, mood, symptom, energy, pain) are validated. String and collection limits are enforced (notes, custom symptoms, serialized record size). The legacy `medicationContext` field is accepted read-only, validated and never displayed or used.
- Import is validated as a trust boundary: 10 MB size limit checked before reading/parsing (`validateImportFileSize`), format and version checks, per-record validation with a rejected list, rejected records block apply, duplicate dates rejected, and apply/replace run in one IndexedDB transaction with validation before the transaction. Unit tests cover rollback on write failure (quota) and invalid/duplicate input.
- Corrupt stored records are quarantined: reported, left unchanged, excluded from trusted reads; corrupt preferences reported. A database from a newer schema is never downgraded (`STORAGE_VERSION_TOO_NEW`); failed migrations abort and report `STORAGE_MIGRATION_FAILED`.
- Rendering uses React text nodes; the codebase contains no `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `localStorage`, `sessionStorage` or HTML-string injection path. `Object.keys`/spread usage is over validated allow-listed shapes; no prototype-pollution assignment was found.
- Error messages show validation text and record dates, not stored note content.

No new G-03 defect was found. Existing unit tests (22 files, 430 tests, including `validation`, `transfer`, `storage`, `approximate-dates`, `contentBoundary`) pass. This is a source review and automated test result, not a penetration test.

### G-04 — Automated accessibility audit

Method: `@axe-core/playwright` against the production build with the shipped headers applied; deterministic clock (2026-12-22) and fictional fixtures. Evidence: `.tmp/wo05-evidence/a11y.json`.

- **31 states audited**, covering: desktop 1440 light and dark × five sections (10); mobile 390 light and dark × five sections (10); import preview with rejected records; replace confirmation dialog; delete confirmation dialog; empty first-launch welcome; empty Today, Calendar and Insights (insufficient-data) states; storage-unavailable error state; update-ready banner; dirty-draft update dialog; mobile dark Log with a dirty draft.
- Final result: **0 violation types, 0 serious or critical violations** (after correcting WO05-F03; the first run found 7 dark-theme contrast states).
- Keyboard and focus behavior: existing e2e coverage verifies dialog focus trap, `inert` background, Escape/Cancel closing and focus restoration (`tests/e2e/app.spec.ts`); the new update confirmation dialog is tested in `tests/e2e/update.spec.ts` for focus-managed interaction; the existing smoke test checks skip link, landmarks, headings and keyboard reachability of primary controls. The calendar markers use shape plus accessible labels and are not colour-only (implementation and `docs/VISUAL-STATES.md`); `prefers-reduced-motion` handling is present in CSS.
- This is automated evidence only. Manual screen-reader testing is **excluded** and remains LR-04. No claim of complete WCAG 2.2 AA conformity is made.

### G-05 — Responsive and visual regression audit

Method: production build, deterministic clock, fictional fixtures, viewport emulation, light and dark themes. Evidence: `.tmp/wo05-evidence/responsive.json` and 14 runtime screenshots in `docs/screenshots/wo05/`.

- Widths inspected: **320, 360, 390, 430, 768, 820, 1024, 1280, 1440 px**. Themes: light and dark.
- Checks: 9 widths × 2 themes × 5 sections = 90 section checks, plus the delete dialog at 320 px in both themes = **92 checks**.
- Document-level and body horizontal overflow failures: **0**.
- Delete dialog at 320 px: fits within the viewport (width 288 px, left 16 px, right 304 px) in both themes.
- Captured and inspected runtime screenshots (production build, curated set in `docs/screenshots/wo05/`):
  - `desktop-1440-light-today.png`, `desktop-1440-light-calendar.png`, `desktop-1440-light-log.png`, `desktop-1440-light-insights.png`, `desktop-1440-light-settings.png`
  - `desktop-1440-light-delete-dialog.png`
  - `desktop-1440-light-empty.png`, `desktop-1440-light-insufficient-insights.png`, `desktop-1440-light-storage-error.png`
  - `mobile-390-dark-today.png`, `mobile-390-dark-calendar.png`, `mobile-390-light-insights.png`
  - `mobile-320-light-calendar.png`, `mobile-320-dark-today.png`
- Visual identity, artwork, five-section layout, calendar markers, legend and disclosures are preserved. The intentional removal of demo notices is not a regression.
- Corrections from this audit: WO05-F03 (dark-theme contrast) and WO05-F05 (letter case of user notes and reminder sentences).
- Viewport emulation is not real-device testing; physical-device behavior remains LR-03.

### G-06 — Data lifecycle and failure-path audit

Reviewed the implemented lifecycle and ran the existing unit/e2e suites plus the G-01 exercise:

- First launch with an empty database, welcome acknowledgement persistence, record creation, editing, reload persistence, import merge, import replace, invalid/rejected import, failed import transaction rollback, export, full deletion, blocked deletion with automatic completion, failed deletion with retry, corrupt-record quarantine, storage unavailable, quota failure rollback, migration failure, newer unsupported schema, and service-worker update.
- UI success messages are shown only after the repository call returns success; failure paths show the repository error message. Deletion outcomes use the discriminated `DeleteOutcome` where failure is never success.
- Atomicity: `replaceAll` and `applyImport` validate before the transaction and write in one transaction; unit tests cover rollback when a write fails (quota) and when the whole import transaction fails. Rejected records block apply in the UI and preview.
- Only defect found in this area: WO05-F02 (update reload over an unsaved draft), corrected and covered by a new regression test.
- No change was made to accepted deletion semantics or the data model.

### G-07 — Offline and service-worker verification

Method: production build under the shipped headers, seeded fictional records, service worker ready and controlling, offline mode through Playwright context. Evidence: `.tmp/wo05-evidence/cache-inventory.json`, `tests/e2e/offline.spec.ts`, `tests/e2e/update.spec.ts`, `tests/e2e/security-headers.spec.ts`.

- Cache Storage after normal use: **1 cache** (`gekkabijin-shell-<build version>`), **23 entries** = 22 precached application-shell files + the cached `/` navigation shell. Entries are same-origin only. Personal-data entries: **0**; non-same-origin entries: **0**; cache keys contain no dates, notes or query data. `_headers` is not in the cache.
- Offline reload works and shows seeded existing records ("Period recorded today" visible). Offline navigation across sections works.
- Update lifecycle: a new worker installs, waits, and activates only on user choice; failed updates keep the old worker; old caches are removed on activation (`tests/e2e/update.spec.ts`). Under the shipped CSP the update banner, activation and reload were exercised in `scripts/audit-wo05.mjs` and `tests/e2e/security-headers.spec.ts`.
- Dirty-draft protection: WO05-F02 corrected; the new test verifies that "Update now" opens a confirmation dialog while a draft is dirty, "Keep editing" preserves the draft, and only the explicit "Discard draft and update" choice reloads into the new shell.

### G-08 — Performance and bundle review

Evidence: `.tmp/wo05-evidence/bundle.json`. Final production build (`npm run build`, Vite 6.4.6, 88 modules transformed, no build warnings):

- Total `dist/` output: **663,406 bytes** across 25 files.
- JavaScript: application `assets/index-*.js` **266,230 bytes** (gzip **81,199 bytes**); service worker `sw.js` **3,818 bytes** (gzip 1,503 bytes).
- CSS: `assets/index-*.css` **37,806 bytes** (gzip **7,105 bytes**).
- Fonts: **305,696 bytes** in **14 files** (Cormorant Garamond and Source Sans 3, WOFF2 and WOFF fallback, 7 files each, bundled locally via Fontsource). Largest single emitted asset is the application JS; the largest font file is 31,372 bytes.
- Source maps in `dist/`: none. Service-worker precache: 22 entries (app shell only).
- Runtime dependencies unchanged: `react`, `react-dom`, `@fontsource/cormorant-garamond`, `@fontsource/source-sans-3`. No new runtime dependency was added.
- No duplicated emitted assets and no unexpected runtime dependency were found. Font fallback duplication (WOFF + WOFF2) is the Fontsource packaging choice; no change was made without a demonstrated need.
- Startup, IndexedDB loading, calendar rendering, Insights calculation and large-history import validation were inspected at source level only; no concrete performance defect was demonstrated and **no timing benchmark was run**. No performance claim is made beyond the measured bundle sizes.

### G-09 — Documentation and evidence

Updated living documentation to match verified behavior:

- `README.md`: current status, verified checks, Stage G audit command, security-header statement and limitations, accessibility statement (automated only), launch-readiness list.
- `docs/HANDOFF.md`: current state, run commands (including `npm run audit:stage-g`), security-header note, known limitations and next-stage recommendation.
- `docs/README.md`: documentation index entries for the WO-05 report and evidence index; project status.
- `docs/STORAGE-AND-OFFLINE.md`: security headers and CSP section, update never discards an unsaved draft without a choice, cache contents unchanged.
- `docs/ASSETS.md`: WO-05 verification screenshot inventory.
- `docs/future-plan/PRODUCT-ROADMAP.md` and `docs/future-plan/PROGRESS-LOG.md`: WO-05 delivery recorded; launch-readiness items remain open.
- `scripts/verify-docs.mjs`: requires the WO-05 report and evidence index.
- New: `docs/reports/WO-05-STAGE-G-REPORT.md` (this report) and `docs/reports/WO-05-EVIDENCE-INDEX.md`.
- Curated screenshots: `docs/screenshots/wo05/` (14 PNGs).
- Evidence package: review archive branch `review-archive/wo-05-review`, directory `docs/review-archives/WO-05/` (patch, report, evidence index, evidence JSON summaries, screenshots, manifest and checksums). See the evidence index.

## 5. Verification matrix

All commands below were executed in this session on the production repository in the environment stated in §1. The production build was rebuilt after the final source change before the audit, unit and e2e runs. Exit codes are the actual process exit codes.

| Command | Purpose | Exit code | Actual result |
|---|---|---|---|
| `npm run typecheck` | TypeScript project check (`tsc -b`) | 0 | No diagnostics |
| `npm run typecheck:tests` | Unit-test type check (`tsc -p tsconfig.test.json --noEmit`) | 0 | No diagnostics |
| `npm run test:unit` | Vitest unit suite | 0 | **22 files passed, 430 tests passed** |
| `npm run build` | Production build (`tsc -b && vite build`) | 0 | Built in ~1 s; 88 modules; no build warnings; `dist/_headers` emitted; `_headers` absent from `dist/sw.js` precache |
| `node scripts/verify-spec-examples.mjs` | Specification arithmetic/schema/eligibility checker | 0 | **ALL CHECKS PASSED (1111 checks)** |
| `node scripts/verify-docs.mjs` | Documentation consistency checker | 0 | **ALL CHECKS PASSED** (35 required documents, 31 asset files, 21 living documents) |
| `CI=1 npm run test:e2e` | Playwright e2e, desktop and mobile Chromium | 0 | **48 passed** (24 per project; 57.7 s); includes new CSP/headers test, dirty-draft update test and letter-case test |
| `node scripts/audit-wo05.mjs` | Stage G audit against production build with shipped headers | 0 | network: 40 requests, 0 external, 0 personal-data URLs, 0 console warnings/errors, 0 page errors; axe: 31 states, 0 violations; responsive: 92 checks, 0 overflow, 2/2 dialogs fit at 320 px; cache: 1 cache, 23 entries, 0 personal data, offline record visible; 14 screenshots captured |

Test counts are the actual counts produced by the current repository, not acceptance targets. No command was run against Firefox, WebKit or a deployed origin.

## 6. Known limitations and open launch-readiness items

- **LR-01 Firefox compatibility — OPEN.** Not tested; only Chromium was exercised.
- **LR-02 WebKit compatibility — OPEN.** Not tested; only Chromium was exercised.
- **LR-03 Real-device testing — OPEN.** The responsive audit uses viewport emulation, not physical devices.
- **LR-04 Manual screen-reader testing — OPEN.** Automated axe checks and keyboard tests do not replace manual NVDA/VoiceOver testing.
- **LR-05 Deployment and production verification — OPEN.** No deployment occurred. CSP and security headers are configured and locally verified only; actual production response headers, HTTPS, service-worker behavior on the host and rollback remain unverified until a separate owner-authorized deployment work order.
- Browser storage is not automatically encrypted (unchanged).
- Automated accessibility results do not establish complete WCAG 2.2 AA conformity.
- The G-08 review is size-based; no runtime performance benchmark was performed.
- The independent review of Stage G is not part of this work order and has not been performed by the implementation side.

## 7. Git and publication state

- Local `progress` contains the WO-05 changes and documentation; it is **not pushed**, merged or deployed. `main` and `origin/main` remain at `f798030b98231e469da8209d4882f5f701f78a28`.
- The review package is published separately on the dedicated review-archive branch, based on the public `origin/progress` baseline (`7c379aa644a7588570d3a412190d924f67e8720c`), without requiring unpublished `progress` commits. The exact archive commit, target tree hash, manifest and checksums are recorded in the archive README and in the final WO-05 report to the owner.
- No tag, release, merge, force-push or history rewrite was performed. No hosting deployment occurred.
