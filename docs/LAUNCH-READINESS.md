# Gekkabijin — Consolidated Launch-Readiness Register

**Project:** Gekkabijin (月下美人) — a private cycle journal
**Document:** docs/LAUNCH-READINESS.md
**Maintained since:** WO-05B (2026-12-25)
**Branch:** `progress`

This is the single living register for launch-readiness items LR-01 to LR-05.
It records evidence-based dispositions only. A recommendation is not an owner
decision. The product owner is the sole acceptance authority.

## Status vocabulary

| Term | Meaning |
|---|---|
| **VERIFIED CLOSED** | The required test was performed and evidence demonstrates that it passed. |
| **OWNER-ACCEPTED RESIDUAL RISK** | The test was not performed or could not be completed, and the product owner has explicitly accepted the documented limitation for the current release scope. This entry is not closed until that owner decision is recorded. |
| **DEFERRED WITH A SPECIFIC TRIGGER** | The item is not applicable to the current phase and returns to active consideration automatically when the documented trigger occurs. |
| **OPEN BLOCKER** | An actual defect, failed verification, or unresolved safety or security concern prevents closure. |

The evaluations below were performed on 2026-12-25 under WO-05B. The product
owner formally accepted WO-05B on 2026-12-25 and approved all five dispositions
below; the owner decision is recorded in
`docs/reports/WO-05B-OWNER-ACCEPTANCE.md`. The original WO-05B recommendations
and evidence are retained.

## Summary

| ID | Item | Current disposition | Owner decision needed | Blocks preview stage? | Blocks deployment or release? |
|---|---|---|---|---|---|
| LR-01 | Firefox compatibility | **CLOSED — VERIFIED** | None (owner accepted WO-05B, 2026-12-25) | No | No (subject to reopening triggers) |
| LR-02 | WebKit compatibility | **CLOSED — VERIFIED** (engine verification, not physical iOS Safari) | None (owner accepted WO-05B, 2026-12-25) | No | No (subject to reopening triggers) |
| LR-03 | Real-device testing | **PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY OWNER** (2026-12-25) | None for preview stage; physical-device testing still required before broader public release | No, residual risk accepted for preview stage | Yes, until tested for a broader release scope |
| LR-04 | Manual screen-reader testing | **PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY OWNER** (2026-12-25) | None for preview stage; manual screen-reader testing still required before broader public release or any WCAG 2.2 AA claim | No, residual risk accepted for preview stage | Yes, until tested for a broader release scope or WCAG claim |
| LR-05 | Deployment and production security headers | **DEFERRED — DEPLOYMENT-ACCEPTANCE GATE** | None now; owner authorizes deployment preparation later | No | Yes, at deployment acceptance |

## Test environment (2026-12-25)

| Item | Value |
|---|---|
| Host | Windows 11 Home, version 10.0.22000, 12 logical processors, 15.8 GB RAM |
| Repository | `https://github.com/Emne-Eiji/Gekkabijin`, branch `progress` |
| Workspace | `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN` |
| Node.js | v26.15.1 |
| npm | 11.21.3 |
| Playwright | 1.65.1 |
| Chromium | 159.0.8154.6 (Playwright build 1255) |
| Firefox | 159.0 (Playwright Firefox build 1572) |
| WebKit | 27.2 (Playwright WebKit build 2388) |

Playwright browsers were installed with `npx playwright install firefox webkit`
into the existing Playwright browser cache used by the project.

## Configuration

`playwright.config.ts` now runs the same committed E2E suite in six projects:

| Project | Browser | Viewport |
|---|---|---|
| `desktop-chromium` | Chromium | 1440×900 |
| `mobile-chromium` | Chromium | 390×844 |
| `desktop-firefox` | Firefox | 1440×900 |
| `mobile-firefox` | Firefox | 390×844 |
| `desktop-webkit` | WebKit | 1440×900 |
| `mobile-webkit` | WebKit | 390×844 |

The `mobile-firefox` project uses the desktop Firefox device profile with a
390×844 viewport because Playwright Firefox does not support mobile device
emulation (`isMobile`) on the desktop Firefox build. `mobile-webkit` uses the
`iPhone 13` Playwright device profile (WebKit engine). No test was skipped,
excluded or retried for any browser. The worker count is bounded to 2 so the
six projects share the machine without overloading WebKit; `retries` remains 0.

---

## LR-01 — Firefox compatibility

- **ID and title:** LR-01 — Firefox compatibility.
- **Original reason opened:** The WO-05 Stage G audit and the WO-05A
  independent audit ran only in Chromium. Firefox was listed as an open
  launch-readiness item because no Firefox verification had been performed.
- **Work performed:**
  1. Installed Playwright Firefox (159.0, build 1572).
  2. Added `desktop-firefox` and `mobile-firefox` projects to
     `playwright.config.ts`, running the full committed suite unchanged.
  3. Ran the full E2E suite against both Firefox projects, covering startup,
     navigation, Today/Calendar/Insights/Log/Settings, record create/update/
     delete/validation, merge and replace import, export, dirty Log draft
     protection (including browser Back/Forward), IndexedDB persistence and
     reload, service-worker update flow and offline behaviour, dialogs, focus
     and keyboard interaction, the shipped CSP and security headers, axe
     checks, responsive overflow at 320 px and external-request checks.
  4. No browser-specific defect was exposed in Firefox. No source change and
     no assertion change was needed for Firefox.
- **Exact verification commands:**
  - `npx playwright install firefox webkit`
  - `CI=1 npx playwright test --project=desktop-firefox --project=mobile-firefox`
  - `CI=1 npm run test:e2e` (all six projects, final regression)
- **Browser/tool versions:** Firefox 159.0 (Playwright Firefox 1572),
  Playwright 1.65.1, Windows 11 Home 10.0.22000.
- **Pass/fail outcome:** PASS — 76 passed, 0 failed (38 tests × 2 projects),
  exit code 0. The earlier run before the new browser-agnostic regression test
  was added had 74 passed, 0 failed.
- **Evidence location:** WO-05B completion report
  (`docs/reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md`); project
  configuration in `playwright.config.ts`; raw local run logs in the ignored
  `.tmp/` folder during the run (not committed).
- **Current disposition:** **CLOSED — VERIFIED** (owner accepted WO-05B on
  2026-12-25; original WO-05B recommendation was VERIFIED CLOSED, subject to
  owner review).
- **Residual risk:** Playwright Firefox is a desktop engine on Windows; macOS
  and Linux Firefox and physical mobile Firefox are not covered by this run.
  Automated coverage does not replace manual screen-reader testing (LR-04) or
  physical-device testing (LR-03).
- **Owner decision required:** None — the owner closed LR-01 as **CLOSED —
  VERIFIED** on 2026-12-25 (WO-05B owner acceptance).
- **Exact reopening trigger:** A reproduced Firefox-specific defect, a change to
  a browser API used by the application, or a request to support a new Firefox
  platform or version range.
- **Blocks:** The current preview stage? No. A future deployment or release? No,
  subject to owner review of this evidence.

## LR-02 — WebKit compatibility

- **ID and title:** LR-02 — WebKit compatibility.
- **Original reason opened:** Only Chromium had been exercised. Safari/WebKit
  behaviour, including service-worker lifecycle, IndexedDB, history and CSS
  layout, was unverified.
- **Work performed:**
  1. Installed Playwright WebKit (27.2, build 2388).
  2. Added `desktop-webkit` and `mobile-webkit` projects to
     `playwright.config.ts`, running the full committed suite unchanged.
  3. Ran the full E2E suite against both WebKit projects: navigation and
     URL/hash history, IndexedDB and transactions, service-worker
     installation, update and offline behaviour, dialogs and focus
     management, CSS layout and 320 px overflow, import/export and file
     handling, CSP and security headers.
  4. **Defect found and corrected (narrowly):** On WebKit, the first
     service-worker installation exposed the installing worker as
     `registration.waiting` and as `navigator.serviceWorker.controller` while
     no active worker existed yet (the worker was still in the `installed`
     state before `activating`). The update hook in
     `src/app/useServiceWorkerUpdate.ts` treated that as an available update
     and showed the "A new version of Gekkabijin is ready." banner on first
     load, with "Update now" tied to the active worker instead of a waiting
     update. The hook now shows the update state only when a worker is
     `registration.waiting` behind a different, existing `registration.active`
     worker and the page has a controller.
  5. Added a browser-agnostic regression test in `tests/e2e/update.spec.ts`
     (`first service-worker install does not show the update banner`) that
     asserts no banner, no "Update now" button and no waiting worker after the
     first installation activates.
  6. Confirmed the new test fails on both WebKit projects against the
     unfixed hook (2 failed) and passes after the fix. The existing
     `service-worker update waits for user choice and a failed update keeps
     the old worker` test also failed on WebKit before the fix and passes
     after it.
- **Exact verification commands:**
  - `npx playwright install firefox webkit`
  - `CI=1 npx playwright test --project=desktop-webkit --project=mobile-webkit`
  - `CI=1 npx playwright test tests/e2e/update.spec.ts` (all six projects)
  - `CI=1 npm run test:e2e` (all six projects, final regression)
- **Browser/tool versions:** WebKit 27.2 (Playwright WebKit 2388), Playwright
  1.65.1, Windows 11 Home 10.0.22000.
- **Pass/fail outcome:** PASS after the compatibility correction — 76 passed,
  0 failed on the separate WebKit suite (38 tests × 2 projects, exit code 0)
  and 228 passed, 0 failed on the full six-project regression suite, which
  includes 76 WebKit tests. Before the fix, 2 WebKit tests failed (the
  broken-update worker test and the new first-install regression test).
- **Evidence location:** WO-05B completion report; `playwright.config.ts`;
  `src/app/useServiceWorkerUpdate.ts`; `tests/e2e/update.spec.ts`.
- **Current disposition:** **CLOSED — VERIFIED** (Playwright WebKit engine
  verification, not physical iOS Safari; owner accepted WO-05B on 2026-12-25;
  original WO-05B recommendation was VERIFIED CLOSED, subject to owner
  review).
- **Residual risk:** Playwright WebKit is browser-engine verification on
  Windows, **not** a physical iOS Safari test. WebKit headless automation on
  this host is sensitive to parallel browser load: during WO-05B runs, an
  occasional WebKit browser-process exit or stalled rendering appeared when
  several browser projects ran at once. The worker count is bounded and runs
  are not retried; the final suites passed completely. This is test-harness
  behaviour, not evidence of a product defect in real Safari. Real iPhone/iPad
  behaviour
  (safe areas, installability, touch, iOS storage eviction, Safari
  version-specific behaviour) remains under LR-03. Manual VoiceOver testing
  remains under LR-04.
- **Owner decision required:** None — the owner closed LR-02 as **CLOSED —
  VERIFIED** on 2026-12-25 (WO-05B owner acceptance). This is engine
  verification only, not physical iOS Safari.
- **Exact reopening trigger:** A reproduced WebKit or Safari defect, a change to
  a browser API used by the application, or a request to support a new Safari
  or WebKit version range.
- **Blocks:** The current preview stage? No. A future deployment or release? No,
  subject to owner review of this evidence; physical iOS remains LR-03.

## LR-03 — Real-device testing

- **ID and title:** LR-03 — Real-device testing.
- **Original reason opened:** All prior UI verification used Chromium desktop
  and viewport emulation. No physical Android device and no physical iPhone or
  iPad had been tested.
- **Work performed (environment determination, 2026-12-25):**
  1. Checked for Android tooling and connected devices: `adb` was not found;
     no Android SDK `adb.exe` was present.
  2. Checked Windows Plug-and-Play devices for connected Android devices,
     iPhone/iPad or portable media devices: only HID portable-device control
     entries were present; no phone or tablet was connected.
  3. The host is Windows 11; iOS Safari and iOS simulators are not available
     on this host.
  4. Therefore no genuine physical device test could be performed. No device
     result is recorded or invented. Viewport emulation (including the
     `mobile-webkit` Playwright project) is supplementary evidence only and
     does not close LR-03.
- **Exact verification procedure for the owner (manual checklist):**
  - Devices: one physical Android phone with Chrome; one physical iPhone or
    iPad with Safari.
  - Record for each run: exact device model, OS version, browser version, test
    date, tested scenarios and pass/fail result.
  - Scenarios:
    1. Initial load and PWA behaviour: open the deployed or preview URL, check
       the onboarding disclosure, check installability ("Add to Home Screen" /
       "Install app") where supported, launch from the home screen.
    2. Navigation: Today, Calendar, Log, Insights and Settings; active section
       indication.
    3. Record creation and editing: bleeding switch/classification, flow,
       journal fields, save confirmation, edit an existing day, delete record.
    4. Date selection and calendar interactions: month navigation, date
       detail panel, selecting dates in the Log.
    5. Dirty-draft confirmation: edit a Log note, then navigate by section,
       Close, previous/next day and browser Back/Forward; verify Keep editing
       and Discard draft outcomes.
    6. Touch target usability and dialogs: all buttons and dialog actions are
       reachable, readable and not hidden by the keyboard or viewport edges.
    7. Portrait and landscape layout where applicable; safe-area and viewport
       behaviour (notches, rounded corners, bottom navigation).
    8. Reload, offline access and persistence: enable airplane mode, reload,
       navigate sections, confirm saved records remain; return online.
    9. Export/import where the platform permits file download and file
       selection; verify the exported file and import preview.
  - Record the result in this register and attach evidence in the usual
    evidence location.
- **Browser/device/tool versions:** No physical device available; none tested.
- **Pass/fail outcome:** Not performed (environment unavailable).
- **Evidence location:** This register; WO-05B completion report (environment
  checks).
- **Current disposition:** **PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY OWNER**
  (2026-12-25). The owner accepted the documented residual risk for the
  preview stage only. Physical-device testing was not performed and this item
  is not tested or verified; it remains required before broader public release.
  The original WO-05B recommendation was OWNER-ACCEPTED RESIDUAL RISK.
- **Residual risk:** Physical-device issues (touch targets, safe areas,
  virtual-keyboard overlap, iOS Safari storage eviction, installability,
  file handling, performance on low-end hardware) remain unverified. The
  application is local-only, non-medical and currently a preview, so the
  recommended view is that the preview stage may proceed with this risk
  accepted while real-device testing precedes a broader public release.
- **Owner decision required:** Recorded — the owner accepted the residual risk
  for the preview stage only on 2026-12-25. Physical-device testing remains
  required before broader public release; the checklist above stays in force.
- **Exact reopening trigger:** Any broader public release or general
  availability; selection of a deployment origin for release; any
  device-specific defect report; or availability of a physical test device.
- **Blocks:** The current preview stage? No, once the owner accepts the
  recommended residual risk. A future deployment or release? Yes, until tested
  or explicitly accepted for that release scope.

## LR-04 — Manual screen-reader testing

- **ID and title:** LR-04 — Manual screen-reader testing.
- **Original reason opened:** Automated axe checks (35 states, zero
  violations) and keyboard-only E2E tests do not replace manual
  screen-reader testing. No NVDA or VoiceOver session had been performed, and
  no claim of complete WCAG 2.2 AA conformity is made.
- **Work performed (environment determination, 2026-12-25):**
  1. Checked for NVDA and JAWS installed on Windows: neither is installed
     (no NVDA installation folder; no NVDA/JAWS entries in the uninstall
     registry). No Firefox screen-reader session with NVDA is available.
  2. The host is Windows 11, so macOS/iOS VoiceOver with Safari is not
     available.
  3. Windows Narrator (`Narrator.exe`) is present as an operating-system
     component, but it cannot be listened to or operated manually from this
     non-interactive execution environment, and it is not one of the required
     NVDA/Firefox or VoiceOver/Safari combinations.
  4. Therefore no genuine manual screen-reader test could be performed. No
     screen-reader result is recorded or invented. Automated axe and
     keyboard tests are not reported as screen-reader coverage.
- **Exact verification procedure for the owner (manual checklist):**
  - Required combinations: NVDA with Firefox (or another supported Windows
    browser) on Windows; VoiceOver with Safari on macOS or iOS. Record the
    screen reader and its version, browser version, OS version, date,
    scenarios and results. Do not claim VoiceOver coverage from an NVDA run,
    and do not claim screen-reader coverage from keyboard-only testing.
  - Scenarios:
    A. Application navigation: landmark and navigation announcements; page and
       section headings; active-section identification; navigation between
       Today, Calendar, Log, Insights and Settings.
    B. Log: date and form-field labels; input instructions and validation
       errors; bleeding, flow, symptom and journal controls; save and delete
       feedback; the dirty-draft confirmation dialog (title, description,
       available actions, focus behaviour); Keep editing and Discard outcomes.
    C. Calendar and date details: date selection and selected-date
       identification; date-detail heading and content; meaningful
       announcement of record details.
    D. General interaction: meaningful accessible names on buttons and
       controls; state changes announced appropriately; no inaccessible
       keyboard or focus traps; understandable offline and application-status
       feedback.
  - Record findings and file defects with the screen reader, browser and
    scenario. Do not claim complete WCAG 2.2 AA conformity from a partial
    session.
- **Browser/device/tool versions:** No supported screen-reader combination
  available; none tested.
- **Pass/fail outcome:** Not performed (environment unavailable).
- **Evidence location:** This register; WO-05B completion report (environment
  checks).
- **Current disposition:** **PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY OWNER**
  (2026-12-25). The owner accepted the documented residual risk for the
  preview stage only. Manual screen-reader testing was not performed and this
  item is not tested or verified; it remains required before broader public
  release or any WCAG 2.2 AA conformity claim. The original WO-05B
  recommendation was OWNER-ACCEPTED RESIDUAL RISK.
- **Residual risk:** Screen-reader users may encounter unannounced state
  changes, verbose or ambiguous dialog announcements, or focus-order
  confusion that automated axe checks cannot detect. The application uses
  semantic landmarks, headings, labelled controls, native controls and a
  focus-trapped modal dialog, which reduces the risk but does not remove it.
  The recommended view is that the preview stage may proceed with this risk
  accepted, while manual screen-reader testing precedes a broader public
  release and any accessibility-conformance claim.
- **Owner decision required:** Recorded — the owner accepted the residual risk
  for the preview stage only on 2026-12-25. Manual screen-reader testing
  remains required before broader public release or any WCAG 2.2 AA conformity
  claim; the checklist above stays in force.
- **Exact reopening trigger:** Any broader public release or general
  availability; any accessibility or screen-reader defect report; any claim
  of WCAG 2.2 AA conformity; or availability of NVDA/Firefox or
  VoiceOver/Safari for manual testing.
- **Blocks:** The current preview stage? No, once the owner accepts the
  recommended residual risk. A future deployment or release? Yes, until tested
  or explicitly accepted for that release scope.

## LR-05 — Deployment and production security headers

- **ID and title:** LR-05 — Deployment and production security-header
  verification (includes the HSTS `includeSubDomains` decision).
- **Original reason opened:** `public/_headers` defines the hosting security
  headers, but they are only verified locally against a server that applies
  the file. No production origin has been authorized, selected or tested, and
  the HSTS `includeSubDomains` directive needs a deployment-domain decision.
- **Work performed (2026-12-25):**
  1. Verified that the Vite build copies `public/_headers` to `dist/_headers`
     and that both files are byte-identical (SHA-256
     `5671872f2d283992be2a99819fc6829604d1770c97ad23c01567d16e4b8e9309`).
  2. Reviewed `public/_headers`: restrictive CSP (no `unsafe-inline`, no
     `unsafe-eval`, no wildcards), `X-Content-Type-Options: nosniff`,
     `Referrer-Policy: no-referrer`, restrictive `Permissions-Policy`,
     `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`,
     `Strict-Transport-Security: max-age=31536000; includeSubDomains`, and
     `Cache-Control: no-cache` for `/sw.js`.
  3. Verified the local security-header checks: `tests/e2e/security-headers.spec.ts`
     (serves `dist/` with the shipped `_headers` applied, checks the headers,
     CSP violation-free operation, service worker, offline reload and Cache
     Storage) passed in all six browser projects, and
     `node scripts/verify-docs.mjs` checks the required header tokens and
     rejects `unsafe-eval`/`unsafe-inline`.
  4. Ran `npm run build` and `npm run audit:stage-g` against the production
     build with the shipped headers (results in the WO-05B completion report).
  5. Reviewed HSTS `includeSubDomains` implications and wrote the
     deployment-time verification procedure below.
  6. No deployment was performed. No DNS, domain, hosting, secret or production
     configuration was changed. `public/_headers` was not modified.
- **HSTS `includeSubDomains` — meaning and implications:**
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains` takes
    effect only over HTTPS. A browser that receives it treats the host and
    every subdomain under it as HTTPS-only for 31,536,000 seconds (365 days).
    Plain-HTTP URLs are upgraded or blocked internally, and certificate errors
    on those hosts cannot be bypassed by the user until the policy expires.
  - With `includeSubDomains`, the directive applies to **all** subdomains of
    the deployment hostname's domain, whether or not they are part of this
    project. If the application is served at `example.com` or
    `app.example.com`, every subdomain under `example.com` (for example
    staging, API, mail, blog, internal or customer-managed subdomains) is
    covered. Every covered subdomain must serve HTTPS with a valid
    certificate; a subdomain that serves only HTTP, has an expired certificate
    or uses a non-HTTP service on 443 will become unreachable for returning
    users while the policy is active. A host-provided subdomain
    (for example `project.pages.dev`) scopes the directive to subdomains of
    that host; the hosting platform's HSTS behaviour and any custom-domain
    subdomains must still be confirmed.
  - No `preload` token is present, so this directive does not submit the
    domain to browser preload lists. Remove or adjust the directive only in a
    separate owner-authorized change after the domain is known; it was
    deliberately not changed in WO-05B.
- **What must be confirmed before enabling `includeSubDomains` in production:**
  1. The exact production hostname and its registrable domain.
  2. A complete inventory of current and planned subdomains under that domain.
  3. Every such subdomain serves HTTPS with a valid, renewed-in-time
     certificate and no subdomain depends on plain HTTP or an incompatible
     service on port 443.
  4. The hosting provider actually serves the `Strict-Transport-Security`
     header from `_headers` (and all other headers) on the real origin.
  5. The product owner explicitly accepts the includeSubDomains scope (or
     authorizes a later change to remove it if a subdomain cannot support
     HTTPS).
- **Exact deployment-time verification procedure (to run only after an
  authorized deployment):**
  1. Record the origin, deployment date and operator.
  2. Inspect real HTTPS responses (raw headers):
     - `curl -sS -D - -o /dev/null https://<origin>/`
     - `curl -sS -D - -o /dev/null https://<origin>/sw.js`
     - `curl -sS -D - -o /dev/null https://<origin>/manifest.webmanifest`
     - For a built asset: `curl -sS -D - -o /dev/null https://<origin>/assets/<file>`
  3. Confirm every header from `public/_headers` is present with the intended
     value: CSP (all directives, no `unsafe-inline`/`unsafe-eval`/wildcards),
     `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, the
     `Permissions-Policy`, `X-Frame-Options: DENY`,
     `Cross-Origin-Opener-Policy: same-origin`,
     `Strict-Transport-Security: max-age=31536000; includeSubDomains`, and
     `Cache-Control: no-cache` on `/sw.js`.
  4. Confirm HTTP redirects to HTTPS:
     `curl -sS -D - -o /dev/null http://<origin>/`.
  5. If `includeSubDomains` is kept, check each inventoried subdomain:
     `curl -sS -D - -o /dev/null https://<subdomain>/` — it must complete a
     valid HTTPS handshake and serve without certificate errors.
  6. In a browser on the real origin: confirm zero CSP violations in the
     console, the service worker registers and controls the page, offline
     reload works, records persist, no external requests occur, and the
     response headers seen in the network panel match the `curl` output.
  7. Save the raw header output and the origin/date in the deployment evidence
     record, and update this register with the verified result.
- **Browser/device/tool versions:** Local verification used Chromium
  159.0.8154.6, Firefox 159.0, WebKit 27.2 via Playwright 1.65.1 (local
  servers only). No production origin exists in this work order.
- **Pass/fail outcome:** Local build and local header verification PASS. No
  production response could be tested (no authorized production origin).
- **Evidence location:** This register; WO-05B completion report;
  `public/_headers`; `tests/e2e/security-headers.spec.ts`;
  `scripts/audit-wo05.mjs`; `scripts/verify-docs.mjs`.
- **Current disposition:** **DEFERRED — DEPLOYMENT-ACCEPTANCE GATE** (owner
  accepted WO-05B on 2026-12-25; no production origin selected or verified).
  Not an open blocker for the current preview stage. No deployment, DNS,
  hosting or HSTS change is authorized.
- **Residual risk:** Until deployed responses are inspected, it is unverified
  whether the chosen hosting provider actually serves every header, how
  HTTPS/redirects behave, and whether any subdomain conflicts with
  `includeSubDomains`. The local CSP/header configuration reduces risk but
  is not a production verification.
- **Owner decision required:** None now. Later, when a hosting provider and
  production origin are selected, the owner must authorize deployment
  preparation and accept or adjust the includeSubDomains scope.
- **Exact reopening trigger:** Both of these occur: (1) a production hosting
  provider and origin are selected, and (2) the product owner authorizes
  deployment preparation. The item is also reopened by any production-origin
  header defect report.
- **Blocks:** The current preview stage? No. A future deployment or release?
  Yes — it is a deployment gate and must be verified before deployment
  acceptance.

## Owner decision summary

Owner decision recorded 2026-12-25 in
`docs/reports/WO-05B-OWNER-ACCEPTANCE.md`. The owner formally accepted WO-05B
and approved all five dispositions.

| Decision | Item | Status (2026-12-25) |
|---|---|---|
| Accept WO-05B evidence and close LR-01 and LR-02 | LR-01, LR-02 | **CLOSED — VERIFIED** |
| Accept real-device testing residual risk for the preview stage | LR-03 | **PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY OWNER** (not tested; required before broader public release) |
| Accept manual screen-reader testing residual risk for the preview stage | LR-04 | **PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY OWNER** (not tested; required before broader public release or any WCAG 2.2 AA claim) |
| Authorize deployment preparation and confirm the production domain and HSTS includeSubDomains scope | LR-05 | **DEFERRED — DEPLOYMENT-ACCEPTANCE GATE** |

## Related documents

- `docs/reports/WO-05B-OWNER-ACCEPTANCE.md` — owner acceptance record for
  WO-05B and the five launch-readiness dispositions (2026-12-25).
- `docs/reports/WO-05B-OWNER-ACCEPTANCE-PUBLICATION-REPORT.md` — publication
  report for the owner acceptance record.
- `docs/reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md` — WO-05B
  disposition report and full verification results.
- `docs/reports/WO-05A-OWNER-ACCEPTANCE.md` — owner acceptance of WO-05A and
  closure of IA-01 (2026-12-25).
- `public/_headers` — hosting security headers.
- `tests/e2e/security-headers.spec.ts` — local header and CSP checks.
- `docs/STORAGE-AND-OFFLINE.md` — storage, offline and header documentation.
