# WO-05 — Evidence Index and Reproduction Guide

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/reports/WO-05-EVIDENCE-INDEX.md
**Date:** 2026-12-22
**Updated:** 2026-12-23 (WO-05A independent audit finding closure)
**Companion reports:** `docs/reports/WO-05-STAGE-G-REPORT.md`; `docs/reports/WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md`

This index lists every Stage G evidence artifact, how it was produced, what it establishes, and how an independent reviewer can reproduce it from the public baseline without unpublished `progress` commits.

---

## 1. Environment

- Windows, Git Bash; Node v26.15.1; npm with the committed `package-lock.json`.
- Playwright 1.65.1 with the bundled Chromium (headless). Firefox and WebKit were not installed or exercised.
- Deterministic date in the audit script: 2026-12-22 (Playwright clock); test fixtures are fictional records inserted into a throwaway browser profile. No real personal records were used.
- Audit server: a local Node HTTP server serves the production `dist/` build and applies `dist/_headers` (parsed from `public/_headers`) to every response, with section-only navigation fallback. This reproduces the hosting header behavior locally; it does not prove the deployed origin's response (LR-05 remains open).

## 2. Reproduction steps

From a clean clone of the public repository at the accepted baseline (`origin/progress` = `7c379aa644a7588570d3a412190d924f67e8720c`), or from the reconstructed WO-05 target tree:

```bash
npm ci
npx playwright install chromium
npm run typecheck
npm run typecheck:tests
npm run test:unit
npm run build
node scripts/verify-spec-examples.mjs
node scripts/verify-docs.mjs
CI=1 npm run test:e2e
npm run audit:stage-g        # = node scripts/audit-wo05.mjs
```

`npm run audit:stage-g` requires `dist/` from `npm run build`. It writes all temporary evidence under `.tmp/wo05-evidence/` (ignored by Git). The code and documentation tests are deterministic; the audit uses a fixed clock and local fixtures.

To reproduce the audit from the review archive package, apply the full patch (`WO-05-FULL-DIFF.patch`, generated with binary support from `7c379aa` to the WO-05 target tree) to a worktree at `7c379aa`, then run the commands above. Verify package integrity first with `sha256sum -c SHA256SUMS` inside the archive directory.

## 3. Evidence artifacts

### 3.1 Network and privacy inventory (G-01)

- Local file: `.tmp/wo05-evidence/request-inventory.json`
- Producer: `scripts/audit-wo05.mjs` (request listener on every HTTP(S) request, recorded per workflow step)
- Contents: 40 requests, all `GET` and same-origin; `externalRequests: []`; `personalDataInUrls: []`; first-launch requests (document, JS, CSS, five local fonts); per-step list for first launch, acknowledgement, section navigation, record create/edit, calendar navigation, Insights, Settings theme change, export, import preview/apply, reload, service-worker ready, offline reload and navigation, online return, update check/activation, deletion.
- Console: `.tmp/wo05-evidence/console-errors.json` — 0 console warnings/errors and 0 page errors after the final correction.
- Related automated tests: `tests/e2e/app.spec.ts` (no external requests; personal data not in URLs), `tests/e2e/security-headers.spec.ts` (same checks under the shipped CSP, including offline and cache).

### 3.2 CSP and security headers (G-02)

- Source: `public/_headers` (emitted as `dist/_headers`; excluded from the service-worker precache in `vite.config.ts`).
- Local evidence: `tests/e2e/security-headers.spec.ts` asserts `Content-Security-Policy` directives (`default-src 'self'`, `script-src 'self'`, `style-src 'self'`, `font-src 'self'`, `connect-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, no `unsafe-eval`/`unsafe-inline`/wildcards), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy`, `Strict-Transport-Security`, and `Cache-Control: no-cache` on `/sw.js`. It records `securitypolicyviolation` events (0) and console errors (0) across all sections, record save, reload, service-worker control, offline reload and cache inspection.
- Not covered: the actual response headers of a deployed host. Deployment verification is LR-05.

### 3.3 Input and stored-data security (G-03)

- Source review of `src/domain/validation.ts`, `src/data/transfer.ts`, `src/storage/indexedDbRepository.ts`, `src/storage/schema.ts`, `src/data/recordDraft.ts`.
- Automated tests: `tests/unit/validation.test.ts`, `tests/unit/transfer.test.ts`, `tests/unit/storage.test.ts` (schema migration, quota rollback, corrupt quarantine, deletion lifecycle, atomic import), `tests/unit/approximate-dates.test.ts`, `tests/unit/contentBoundary.test.ts`.
- Result: no new G-03 defect. Source review and automated tests only; not a penetration test.

### 3.4 Accessibility (G-04)

- Local file: `.tmp/wo05-evidence/a11y.json`
- Producer: `scripts/audit-wo05.mjs` using `@axe-core/playwright` on the production build under the shipped headers.
- Result (WO-05A refresh): 35 states audited; 0 violation types total; 0 serious or critical. States: desktop 1440 light/dark × five sections; mobile 390 light/dark × five sections; **four Calendar date-detail states** (desktop 1440 and mobile 390, light and dark, rendered with seeded user notes and a custom symptom name) added in WO-05A for AUD-04; import preview with rejected records; replace confirmation dialog; delete confirmation dialog; empty first-launch welcome; empty Today/Calendar/Insights; storage-unavailable error; update-ready banner; dirty-draft update dialog; mobile dark Log with a dirty draft.
- Before correction: 7 states had dark-theme `color-contrast` violations (WO05-F03), now fixed. The four date-detail states were added under WO-05A; all reported 0 violations.
- Keyboard/focus coverage: dialog focus/inert/Escape/Cancel tests in `tests/e2e/app.spec.ts`; the dirty-draft update dialog test and the update-versus-navigation race test in `tests/e2e/update.spec.ts`; the in-app draft guard suite in `tests/e2e/draft-guard.spec.ts` (Keep editing / Discard draft and continue, keyboard activation, Escape, backdrop, focus trap and restore, failed save/delete).
- Not covered: manual screen-reader testing (LR-04). No claim of complete WCAG 2.2 AA conformity.

### 3.5 Responsive and visual (G-05)

- Local file: `.tmp/wo05-evidence/responsive.json`
- Producer: `scripts/audit-wo05.mjs`
- Result (WO-05A refresh): widths 320, 360, 390, 430, 768, 820, 1024, 1280, 1440 px × light and dark × five sections = 90 section checks, plus delete dialog at 320 px in both themes = 2 checks, plus dirty-draft **update confirmation dialog** at 320 px in both themes = 2 checks; **94 checks total**; 0 horizontal overflow failures; 4/4 dialogs fit 320 px (288 px wide). The update-dialog rows record: bounding box inside the viewport, document and body horizontal overflow 0, both actions visible/enabled/inside the viewport and operable, essential heading/description/body content inside the viewport, no internal horizontal overflow, not clipped, dialog closes after Keep editing, and the draft is kept.
- Screenshots: 14 runtime PNGs captured by the audit script and stored in `docs/screenshots/wo05/` (also copied into the WO-05 and WO-05A review archive packages). Refreshed on 2026-12-23 with the same file list and viewports; two files changed bytes after the WO-05A fixture/letter-case update (calendar and delete-dialog captures):
  - desktop 1440 light: Today, Calendar, Log, Insights, Settings, delete dialog, empty Today, insufficient-data Insights, storage error
  - mobile 390 dark: Today, Calendar; mobile 390 light: Insights
  - mobile 320 light: Calendar; mobile 320 dark: Today
- Visual inspection: performed on the captured screenshots; the accepted visual identity is preserved. Two pre-existing visual defects were corrected (dark-theme contrast; title-casing of notes and reminder sentences).
- Not covered: physical-device testing (LR-03).

### 3.6 Data lifecycle and failure paths (G-06)

- Automated tests: `tests/unit/storage.test.ts` (migration, newer schema, unavailable storage, corrupt quarantine, quota rollback, deletion states A–G, import atomicity), `tests/e2e/app.spec.ts` (first launch, save/reload, import merge/replace/rejected/oversized, blocked deletion, failed deletion retry, quarantine, recovery confirmation), `tests/e2e/offline.spec.ts`, `tests/e2e/update.spec.ts`.
- Audit exercise: create/edit/import/export/delete/update/offline in `scripts/audit-wo05.mjs`.
- Only WO-05 defect: WO05-F02 (update over a dirty draft), fixed with a regression test. WO-05A AUD-02 corrected the separate in-app loss paths (section navigation, Close, date change, browser history) with the centralized confirmation dialog and `tests/e2e/draft-guard.spec.ts`; failed save/delete retains the dirty draft, successful save/delete clears it, and the update and navigation dialogs cannot open together.

### 3.7 Offline and service worker (G-07)

- Local file: `.tmp/wo05-evidence/cache-inventory.json`
- Result: 1 cache (`gekkabijin-shell-<build version>`), 23 entries (22 precached shell files + `/` navigation shell), same-origin only, 0 personal-data entries, offline seeded record visible (`offlineTodayRecordVisible: true`).
- Tests: `tests/e2e/offline.spec.ts` (registration, manifest, offline reload, cache hygiene, no external requests), `tests/e2e/update.spec.ts` (failed update keeps old worker; waiting worker; explicit activation; old cache removal; dirty-draft confirmation; update-versus-navigation guard race), `tests/e2e/security-headers.spec.ts` (offline under CSP).

### 3.8 Performance and bundle (G-08)

- Local file: `.tmp/wo05-evidence/bundle.json`
- Result (WO-05A refresh): `dist/` total 666,302 bytes; JavaScript 272,713 bytes (gzip 83,440; includes service worker 3,818 bytes / gzip 1,503); CSS 38,037 bytes (gzip 7,153); fonts 305,696 bytes in 14 files; no source maps; 22 precache entries; no new runtime dependency. The increase over WO-05 is the draft guard and letter-case markup (about +2,896 bytes total).
- Scope: bundle measurement only; no runtime timing benchmark was performed.

### 3.9 Test logs

- E2E run log (WO-05A session): **66 passed**, exit 0 (48 existing + 18 new runs: 9 new test cases × 2 projects; `tests/e2e/draft-guard.spec.ts`, one new AUD-01 test in `tests/e2e/app.spec.ts`, one new update/navigation race test in `tests/e2e/update.spec.ts`; in `.tmp/wo05a-e2e.log`, not committed).
- Unit run: 22 files / 430 tests passed, exit 0 (unchanged; no new unit tests were needed).
- Specification checker: 1111 checks passed, exit 0 (unchanged).
- Documentation checker: exit 0 after WO-05A.
- Audit run log: `.tmp/wo05-evidence/audit-run.log` (WO-05A refresh; 40 requests, 0 external, 0 personal-data URLs, 0 console errors; 35 axe states, 0 violations; 94 responsive checks, 0 overflow; 2/2 update-dialog checks passed; cache 1 cache / 23 entries / 0 personal data).
- New in WO-05A: `.tmp/wo05-evidence/` refresh includes the four date-detail axe entries and the two `update-dirty-dialog` responsive rows. The full patches, target tree and reconstruction check for WO-05A are in the separate archive below.

## 4. Review archive package

Published separately on branch `review-archive/wo-05-review` (based on `7c379aa644a7588570d3a412190d924f67e8720c`) under `docs/review-archives/WO-05/`, with `.gitattributes` (`* -text`) to keep patch and evidence bytes stable:

- `README.md` — package purpose, baseline, reconstruction and verification steps
- `MANIFEST.txt` — every package file with size and SHA-256
- `SHA256SUMS` — checksums for all package files except `MANIFEST.txt` and `SHA256SUMS`
- `WO-05-STAGE-G-REPORT.md`, `WO-05-EVIDENCE-INDEX.md`
- `WO-05-FULL-DIFF.patch` — binary-capable diff from public `7c379aa` to the WO-05 target tree
- `WO-05-SUBSET-DIFF.patch` — binary-capable diff from the accepted WO-04 corrected tree (`0bbca150aa5c7f1bf3b219f302f6420f49da4261`) to the WO-05 target tree (supplementary; reconstruction uses the full diff)
- `evidence/` — the JSON evidence summaries, audit log and console log listed above
- `screenshots/` — the 14 curated runtime screenshots

Reconstruction verification compares the tree object ID produced by `git write-tree` after applying the full patch to `7c379aa` with the WO-05 target tree recorded in the archive README and `MANIFEST.txt`. The archive is independent of unpublished `progress` commits; `progress` remains unpushed.

**WO-05A closure archive (2026-12-23):** a separate package is published on branch `review-archive/wo-05a-review` under `docs/review-archives/WO-05A/`, with `WO-05A-SUBSET-DIFF.patch` from the WO-05 target tree `9bd9ca40f52aa3666c116ea1d6630591e85794c6` to the corrected WO-05A target tree and `WO-05A-FULL-DIFF.patch` from public `7c379aa644a7588570d3a412190d924f67e8720c` to the same corrected tree. Both reconstruction routes were verified in fresh clones/worktrees to produce the same corrected target tree; checksums cover the package. See `docs/reports/WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md`.

## 5. Cleanliness

The evidence contains only fictional test fixtures, generated audit output, local `127.0.0.1` audit-server URLs and application screenshots. It contains no real user records, credentials, tokens, environment files, private browser profiles or unrelated workspace data. `.tmp/` remains ignored by Git; no `.tmp` artifact is committed to `progress` or to the review archive.
