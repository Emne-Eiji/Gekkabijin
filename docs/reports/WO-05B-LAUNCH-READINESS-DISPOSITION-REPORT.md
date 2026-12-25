# WO-05B — Cross-Browser Verification and Launch-Readiness Disposition — Report

**Project:** Gekkabijin (月下美人) — a private cycle journal
**Work order:** WO-05B — Cross-Browser Verification and Launch-Readiness Disposition
**Date:** 2026-12-25
**Authorized workspace:** `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`
**Branch:** `progress`
**Classification:** WO-05B IMPLEMENTATION COMPLETE — READY FOR OWNER REVIEW. WO-05B OWNER ACCEPTANCE: NOT GRANTED by this task. LR-03 and LR-04 residual risk: RECOMMENDED, NOT GRANTED. LR-05: DEFERRED — DEPLOYMENT GATE.

---

## 1. Summary

WO-05B evaluated launch-readiness items LR-01 to LR-05 and recorded one
evidence-based disposition for each in `docs/LAUNCH-READINESS.md`.

- The full committed E2E suite now runs in six projects: desktop and mobile
  Chromium, Firefox and WebKit.
- **LR-01 Firefox:** the full suite passed in Firefox with no browser-specific
  defect. Disposition: **VERIFIED CLOSED** (subject to owner review).
- **LR-02 WebKit:** the full suite exposed one genuine WebKit-specific defect:
  the first service-worker install was shown as an available update. A narrow
  correction in `src/app/useServiceWorkerUpdate.ts` and a regression test in
  `tests/e2e/update.spec.ts` resolved it. Disposition: **VERIFIED CLOSED**
  (engine verification only, not physical iOS Safari; subject to owner
  review).
- **LR-03 Real-device testing:** no physical Android or iOS device is available
  in this environment. No device result is claimed. Disposition:
  **RECOMMENDED: OWNER-ACCEPTED RESIDUAL RISK** for the preview stage; owner
  decision required.
- **LR-04 Manual screen-reader testing:** NVDA/Firefox and VoiceOver/Safari
  are unavailable in this environment. No manual screen-reader result is
  claimed. Disposition: **RECOMMENDED: OWNER-ACCEPTED RESIDUAL RISK** for the
  preview stage; owner decision required.
- **LR-05 Deployment and production security headers:** local build and header
  verification passed; no production origin exists or was tested. HSTS
  `includeSubDomains` implications, pre-enable checks and the deployment-time
  verification procedure are recorded. Disposition: **DEFERRED WITH A
  SPECIFIC TRIGGER — DEPLOYMENT GATE**.

The product owner's acceptance of WO-05A (2026-12-25) is recorded separately
in `docs/reports/WO-05A-OWNER-ACCEPTANCE.md`. Historical reports were not
rewritten.

## 2. Starting state and preconditions

| Ref | Value |
|---|---|
| Local branch | `progress` |
| Local HEAD before work | `8422ae0ad2ebdb3899badee43c949e40263e7a62` |
| `origin/progress` before work | `8422ae0ad2ebdb3899badee43c949e40263e7a62` |
| Local `main` before work | `f798030b98231e469da8209d4882f5f701f78a28` |
| `origin/main` before work | `f798030b98231e469da8209d4882f5f701f78a28` |
| Working tree before work | clean |
| WO-05A.1 report present | yes (`docs/reports/WO-05A1-COMPLETION-REPORT.md`) |

`git fetch origin` was run before work. `progress` had not advanced beyond the
expected starting commit; no reconciliation was needed. `AGENTS.md` was read
before local work. All work was done inside the authorized workspace.

## 3. Files changed and commits

The work was committed as two ordinary commits on `progress` (no force push,
rebase, reset, history rewrite, tag, release or deployment).

### Commit 1 — implementation (test, configuration and narrow compatibility correction)

`8a98708439722ee53c6afbd3b5fccf63c5dee5bf` — parent
`8422ae0ad2ebdb3899badee43c949e40263e7a62`.
Title: `test: add Firefox and WebKit E2E coverage and fix WebKit update banner (WO-05B)`

| File | Change |
|---|---|
| `playwright.config.ts` | Added `desktop-firefox`, `mobile-firefox`, `desktop-webkit`, `mobile-webkit` projects; bounded `workers: 2` for WebKit stability; `retries` stays 0 |
| `src/app/useServiceWorkerUpdate.ts` | Narrow correction: the update state is shown only for a worker that is `registration.waiting` behind a different existing `registration.active` worker with a controller |
| `tests/e2e/update.spec.ts` | Added regression test `first service-worker install does not show the update banner` (+38 lines) |

Diffstat: 3 files changed, 62 insertions(+), 7 deletions(-). No existing test
assertion was weakened, skipped, deleted or diluted. No dependency, lockfile,
security-policy, domain, storage, medical-boundary, visual or architecture
change was made.

### Commit 2 — documentation (direct child of commit 1)

Title: `docs: add launch-readiness register and WO-05B reports (WO-05B)`

| File | Change |
|---|---|
| `docs/LAUNCH-READINESS.md` | New consolidated living register for LR-01 to LR-05, HSTS analysis, owner checklists and deployment-time procedure |
| `docs/README.md` | Linked the register; added WO-05A acceptance and WO-05B report entries; updated current status |
| `docs/HANDOFF.md` | Linked the register; recorded WO-05A acceptance, WO-05B outcomes and updated next-stage text |
| `docs/reports/WO-05A-OWNER-ACCEPTANCE.md` | New record of the owner's WO-05A acceptance on 2026-12-25 |
| `docs/reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md` | This report |

The exact final commit hash is published in the delivery message and can be
verified with `git log progress`; it is the commit that contains this report.

No other file was modified. No change outside the permitted scope was needed.

## 4. LR-01 to LR-05 — final evidence-based disposition

| ID | Item | Final disposition | Evidence outcome | Owner decision |
|---|---|---|---|---|
| LR-01 | Firefox compatibility | **VERIFIED CLOSED** | Full suite in desktop + mobile Firefox: 76 passed, 0 failed; no defect | Review / approve WO-05B |
| LR-02 | WebKit compatibility | **VERIFIED CLOSED** (engine verification, not physical iOS Safari) | Full suite in desktop + mobile WebKit: 76 passed, 0 failed after fixing the first-install update-banner defect | Review / approve WO-05B |
| LR-03 | Real-device testing | **RECOMMENDED: OWNER-ACCEPTED RESIDUAL RISK** (not granted) | Not performed: no physical device available | Accept residual risk for preview, or keep open |
| LR-04 | Manual screen-reader testing | **RECOMMENDED: OWNER-ACCEPTED RESIDUAL RISK** (not granted) | Not performed: no NVDA/Firefox or VoiceOver/Safari environment available | Accept residual risk for preview, or keep open |
| LR-05 | Deployment and production security headers | **DEFERRED WITH A SPECIFIC TRIGGER — DEPLOYMENT GATE** | Local build and local header checks passed; no production origin tested | Authorize deployment preparation later; confirm domain and HSTS includeSubDomains scope |

Detailed entries, checklists, residual risks and reopening triggers are in
`docs/LAUNCH-READINESS.md`.

## 5. WebKit compatibility defect (LR-02)

### Reproduction

Before the correction, `CI=1 npx playwright test --project=desktop-webkit
--project=mobile-webkit` failed on:

`tests/e2e/update.spec.ts` — `service-worker update waits for user choice and
a failed update keeps the old worker`: the "A new version of Gekkabijin is
ready." banner was visible after the initial service-worker installation and
after a deliberately broken update.

Diagnostic probes compared Chromium, Firefox and WebKit on the same build:

| Browser | State at first-install `statechange` → `installed` | Controller set? | Active worker? | Banner shown? |
|---|---|---|---|---|
| Chromium | `waiting === installing` | no | no (null) | no |
| Firefox | `waiting === installing` | no | no (null) | no |
| WebKit 27.2 | `waiting === installing` | **yes** | no (null) | **yes** |

WebKit exposes the first-installing service worker as both
`registration.waiting` and `navigator.serviceWorker.controller` before it
activates, while no active worker exists yet. The hook treated the first
install as a waiting update.

### Cause

`src/app/useServiceWorkerUpdate.ts` set `updateReady` whenever a worker
reached `installed` and `navigator.serviceWorker.controller` existed. On
WebKit that condition is true during the initial install. The user would see
a spurious update banner on first load, with "Update now" bound to the active
worker instead of a waiting update.

### Correction

`markWaitingUpdate` now requires all of:

- a controller exists;
- `registration.waiting === worker`;
- `registration.active` exists and is a different worker.

This is true only when an installed update waits behind an existing active
worker in all three engines. No privacy, security, storage or domain
behaviour changed.

### Regression test and baseline sensitivity

- Added `tests/e2e/update.spec.ts` test `first service-worker install does not
  show the update banner` (visible Today heading, no banner, no "Update now"
  button, no waiting worker after the first worker activates).
- Baseline check: with the old hook restored temporarily in a separate run,
  the new test failed on both WebKit projects (2 failed, exit 1). The existing
  broken-update test also failed on WebKit before the fix.
- After the fix: `CI=1 npx playwright test tests/e2e/update.spec.ts` passed
  24/24 across all six projects (4 tests × 6 projects), and the new test
  passed in Chromium, Firefox and WebKit.

### Test-harness stability note

While running the six-project suite, WebKit headless automation on this
Windows host occasionally showed a browser-process exit at `newPage`
(`Target page, context or browser has been closed`) or a stalled frame at an
element-stability check under parallel browser load. The failing trace showed
the WebKit page stopped producing frames; the browser-process exit happened
before the test body. These are test-harness instabilities, not assertion
failures. Mitigation: bounded `workers: 2` in `playwright.config.ts`;
`retries` remains 0 and no test was skipped. After the bound, the final full
suite and both engine suites passed completely (see §7). These earlier failed
attempts are reported here and were not hidden.

## 6. Test environments and browser versions

| Item | Value |
|---|---|
| Host OS | Windows 11 Home, version 10.0.22000 (12 logical processors, 15.8 GB RAM) |
| Node.js / npm | v26.15.1 / 11.21.3 |
| Playwright | 1.65.1 |
| Chromium | 159.0.8154.6 (Playwright build 1255) |
| Firefox | 159.0 (Playwright Firefox build 1572) |
| WebKit | 27.2 (Playwright WebKit build 2388) |
| Browser install command | `npx playwright install firefox webkit` |

Browser projects (`playwright.config.ts`):

| Project | Engine | Viewport |
|---|---|---|
| `desktop-chromium` | Chromium | 1440×900 |
| `mobile-chromium` | Chromium | 390×844 |
| `desktop-firefox` | Firefox | 1440×900 |
| `mobile-firefox` | Firefox (desktop profile; `isMobile` unsupported) | 390×844 |
| `desktop-webkit` | WebKit | 1440×900 |
| `mobile-webkit` | WebKit (`iPhone 13` device profile) | 390×844 |

All records and files used by tests are synthetic fixtures. No real health or
personal data was entered. No tests were skipped or excluded.

## 7. Verification results

All commands were run in the authorized workspace on 2026-12-25 against the
final code (commit `8a98708439722ee53c6afbd3b5fccf63c5dee5bf`). Logs were kept
in the ignored `.tmp/` folder during the run and removed at the end.

| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` | 0 | `tsc -b` passed |
| `npm run typecheck:tests` | 0 | `tsc -p tsconfig.test.json --noEmit` passed |
| `npm run test:unit` | 0 | 22 test files, 430 tests passed |
| `CI=1 npm run test:e2e` | 0 | **228 passed**, 0 failed (38 tests × 6 projects), 5.9 min |
| `CI=1 npx playwright test --project=desktop-firefox --project=mobile-firefox` | 0 | **76 passed**, 0 failed (38 × 2), 2.2 min |
| `CI=1 npx playwright test --project=desktop-webkit --project=mobile-webkit` | 0 | **76 passed**, 0 failed (38 × 2), 2.5 min |
| `CI=1 npx playwright test tests/e2e/update.spec.ts` (all six projects, after fix) | 0 | 24 passed (4 × 6), 0 failed |
| `node scripts/verify-spec-examples.mjs` | 0 | ALL CHECKS PASSED (1111 checks) |
| `node scripts/verify-docs.mjs` | 0 | 36 required documents, 31 asset files, 21 living documents verified |
| `npm run build` | 0 | 88 modules transformed; `dist/_headers` emitted |
| `npm run audit:stage-g` | 0 | See below |

E2E coverage per browser includes: application startup; Today, Calendar,
Insights, Log and Settings workflows; record creation, update, deletion and
validation; merge and replace import, rejected-record blocking, file-size
limit; export; IndexedDB persistence and reload; dirty Log draft protection
for section navigation, Close, date change and browser Back/Forward; dialogs,
focus trap, inert background and keyboard interaction; service-worker
registration, update and offline behaviour; security headers and CSP under the
local header server with zero CSP violations and zero external requests; axe
smoke checks; 320 px overflow; letter-case preservation; and blocked/failed
database deletion.

### Production audit (`npm run audit:stage-g`)

| Check | Result |
|---|---|
| Bundle | 666,303 bytes total; JS 272,714 bytes (83,473 gzip); CSS 38,037 bytes (7,153 gzip); fonts 305,696 bytes in 14 files |
| Network (G-01) | 40 requests, 0 external, 0 personal-data URLs, 0 console warnings/errors, 0 page errors |
| Accessibility (G-04) | 35 states, 0 violations (0 serious/critical) |
| Responsive (G-05) | 94 checks, 0 horizontal overflow failures; 4/4 dialogs fit at 320 px; update dialog at 320 px light+dark 2/2 passed |
| Cache (G-07) | 1 cache, 23 entries, 0 personal-data entries, 0 non-same-origin entries; offline record visible = true |

### Build and headers

- `npm run build` emitted `dist/_headers`; it is byte-identical to
  `public/_headers` (`cmp` equal; SHA-256
  `5671872f2d283992be2a99819fc6829604d1770c97ad23c01567d16e4b8e9309`).
- `tests/e2e/security-headers.spec.ts` passed in all six browser projects as
  part of the E2E runs.

## 8. HSTS review and deployment limitations (LR-05)

`public/_headers` sets `Strict-Transport-Security: max-age=31536000;
includeSubDomains` under `/*`, plus the restrictive CSP, `nosniff`,
`no-referrer`, `Permissions-Policy`, `X-Frame-Options: DENY`,
`Cross-Origin-Opener-Policy: same-origin` and `Cache-Control: no-cache` for
`/sw.js`.

- The header takes effect only over HTTPS and commits the host and, with
  `includeSubDomains`, every subdomain under it to HTTPS-only for 365 days.
  Certificate errors on covered subdomains cannot be bypassed while active.
- `includeSubDomains` covers all subdomains of the eventual deployment
  hostname's domain, whether or not this project uses them. Every subdomain
  must serve HTTPS with a valid certificate; an HTTP-only subdomain becomes
  unreachable for returning users. The directive was not changed in WO-05B.
- No `preload` token is present.
- Before enabling in production, the owner and deployment operator must
  confirm: the exact production hostname and registrable domain; the complete
  subdomain inventory; HTTPS and valid-certificate status of every subdomain;
  that the hosting provider serves the `_headers` values on the real origin;
  and the owner's explicit acceptance of the includeSubDomains scope (or a
  later authorized change to remove it).
- Deployment-time verification procedure (exact `curl` commands for `/`,
  `/sw.js`, `/manifest.webmanifest` and an asset, HTTP→HTTPS redirect check,
  per-subdomain checks when includeSubDomains is kept, browser console/CSP/SW/
  offline checks, and evidence recording) is in `docs/LAUNCH-READINESS.md`
  § LR-05. It must be run only after an authorized deployment.

**No deployment occurred.** No production origin was assumed or tested. No
DNS, domain, hosting configuration or production secret was modified.
Production-header verification is not claimed from the local server.

## 9. LR-03 and LR-04 — availability findings and owner checklists

- **LR-03:** `adb` was not found; no Android SDK `adb.exe` was present; no
  Android device, iPhone/iPad or portable media device was connected to the
  Windows host. iOS Safari/simulators are not available on Windows. No
  physical-device result is claimed. The owner-executable checklist (device,
  OS, browser, date, scenarios for PWA load, navigation, records, calendar,
  dirty-draft guard, touch/dialogs, orientation/safe areas, reload/offline,
  export/import) is in `docs/LAUNCH-READINESS.md` § LR-03.
- **LR-04:** NVDA and JAWS are not installed; macOS/iOS VoiceOver with Safari
  is not available on the Windows host. Windows Narrator exists as an OS
  component but was not operated or listened to manually and is not one of
  the required combinations. No screen-reader result is claimed; automated
  axe and keyboard tests are not reported as screen-reader coverage. The
  owner-executable checklist (navigation landmarks/headings, Log labels,
  errors, dialogs, Calendar date details, general interaction and status
  feedback) is in `docs/LAUNCH-READINESS.md` § LR-04.
- No claim of complete WCAG 2.2 AA conformity is made.

## 10. Residual risks, owner decisions and reopening triggers

| Item | Residual risk | Owner decision needed | Reopening trigger |
|---|---|---|---|
| LR-01 | Firefox desktop verification on Windows only; no manual screen-reader or physical-device coverage | Approve WO-05B closure | Reproduced Firefox defect, relevant browser API change, new Firefox platform/version range |
| LR-02 | Playwright WebKit is engine verification, not physical iOS Safari; WebKit headless is load-sensitive on this host | Approve WO-05B closure | Reproduced WebKit/Safari defect, relevant browser API change, new Safari/WebKit version range |
| LR-03 | Physical-device issues (touch, safe areas, keyboard overlap, iOS storage eviction, installability, file handling, low-end performance) unverified | Accept residual risk for preview stage, or keep open | Broader public release/GA, release origin selection, device-specific defect report, device availability |
| LR-04 | Screen-reader announcements, dialog verbosity and focus order unverified manually | Accept residual risk for preview stage, or keep open | Broader public release/GA, accessibility defect report, WCAG 2.2 AA conformance claim, NVDA/VoiceOver availability |
| LR-05 | Whether the chosen host serves all headers, HTTPS/redirect behaviour, subdomain compatibility with includeSubDomains | None now; owner authorizes deployment preparation later | Production hosting provider and origin selected AND owner authorizes deployment preparation; or a production header defect report |

LR-01 and LR-02 do not block the current preview stage or a future release
subject to owner review. LR-03 and LR-04 do not block the preview stage once
the owner accepts the recommended residual risk; they block a future release
until tested or accepted for that release scope. LR-05 blocks deployment
acceptance.

## 11. Confirmations

- **No deployment occurred.** No release or tag was created.
- **`main` was not modified.** `main` and `origin/main` remain at
  `f798030b98231e469da8209d4882f5f701f78a28`.
- No DNS, domain, hosting or production-secret change was made.
- No secret, credential or real health data is present in the changes; all
  test data is synthetic.
- Historical reports were not rewritten; the WO-05A acceptance is recorded in
  a new document.
- Publication used an ordinary fast-forward push to `progress` only. After
  pushing, `origin/progress` was fetched and checked to equal the final local
  `progress` HEAD; the two new report/register files were fetched from GitHub
  and matched the committed versions; `origin/main` was confirmed unchanged.

## 12. Publication

- Implementation commit: `8a98708439722ee53c6afbd3b5fccf63c5dee5bf`
- Starting `progress`: `8422ae0ad2ebdb3899badee43c949e40263e7a62`
- Starting and final `main`: `f798030b98231e469da8209d4882f5f701f78a28`
- Published paths:
  - `docs/reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md`
  - `docs/LAUNCH-READINESS.md`
  - `docs/reports/WO-05A-OWNER-ACCEPTANCE.md`
  - `docs/README.md`, `docs/HANDOFF.md`
  - `playwright.config.ts`, `src/app/useServiceWorkerUpdate.ts`,
    `tests/e2e/update.spec.ts`
