# WO-01 Verification and Evidence Report (historical development record)

**Project:** Gekkabijin 0.1.0 UI/UX skeleton  
**Evidence source:** the baseline `workspace.tar.gz` archive, as delivered  
**Review activity:** Archive inspection and documentation completion

> **Historical development record (2026-11-29).** This report records the
> baseline archive review as it was performed at that time. It is preserved as
> verification evidence and provenance, not as a statement of current project
> status. Where it conflicts with the current specifications, the
> specifications (`docs/DOMAIN-MODEL.md`, `docs/CALCULATION-SPEC.md`,
> `docs/VALIDATION-SPEC.md`) and the corrected decision register
> (`docs/DECISIONS.md`) govern.

**Important:** This report separates evidence present in the archive from checks independently reproduced during this review.

## 1. Supplied evidence inventory

| Evidence | Present in archive | Notes |
|---|---:|---|
| Playwright configuration | Yes | Desktop Chromium and iPhone-sized Chromium projects |
| Playwright test source | Yes | Six named test cases in `tests/e2e/app.spec.ts` |
| Last-run status file | Yes | `docs/evidence/qwen-playwright-last-run.json` (copied unchanged from the supplied `test-results/.last-run.json`) reports `status: passed` and `failedTests: []` |
| Per-test execution report / detailed counts | No | The supplied last-run JSON does not contain a test count or individual test results |
| Screenshots | Yes | 12 PNGs in `docs/screenshots/` |
| axe-core checks | Test code present | Test runs axe on each primary section; detailed violation output/report not included |
| Network-request check | Test code present | Checks external requests during navigation through the five sections |
| Build log | No | No captured `npm run build` output supplied |
| TypeScript log | No | No captured `npm run typecheck` output supplied |
| Full Playwright output | No | Only last-run summary JSON supplied |

## 2. Screenshot coverage supplied

The archive contains 12 screenshots:

- `desktop-1440-today.png`
- `desktop-1440-calendar.png`
- `desktop-1440-log.png`
- `desktop-1440-insights.png`
- `desktop-1440-settings-privacy.png`
- `mobile-390-today.png`
- `mobile-390-calendar.png`
- `mobile-390-log.png`
- `mobile-390-insights.png`
- `mobile-390-settings-privacy.png`
- `mobile-320-today.png`
- `tablet-820-today.png`

These files establish that screenshots were supplied at 1440px desktop, 390px mobile, 320px narrow mobile and 820px tablet widths. They do not by themselves establish that every screenshot was freshly generated from the exact archived source revision or that all intermediate viewport states were checked.

## 3. Test-source coverage

`tests/e2e/app.spec.ts` defines six test cases:

1. Navigation through all five primary sections.
2. Calendar date selection and month navigation.
3. Temporary daily log entry save.
4. Settings appearance, privacy and planned data-management dialogs.
5. No external application asset/personal-data requests during section navigation.
6. axe accessibility smoke checks across all five primary sections.

The Playwright configuration defines two projects: desktop Chromium at 1440×900 and mobile Chromium using an iPhone 13 device profile with a 390×844 viewport.

The test source therefore describes a nominal six-test suite across two projects. **Do not infer an exact number of executed test instances from that configuration.** The supplied last-run JSON reports only an overall passed status and an empty failed-tests list.

## 4. Independent verification attempted in this review

The archive was extracted and the following were inspected:

- `package.json`, `package-lock.json`, TypeScript and Vite configuration.
- React application state and navigation.
- Current data types, fictional data and demo selectors.
- Date utilities.
- Playwright tests and configuration.
- HTML metadata and web app manifest.
- Supplied font licence texts.
- Screenshot inventory.

An independent dependency installation was attempted using:

```bash
npm ci --ignore-scripts --no-audit --no-fund
```

The command timed out in the review environment. As a result, a fresh independent `npm run typecheck`, `npm run build` and `npm run test:e2e` could not be completed here. This is an environment limitation and must not be interpreted as either a passing or failing application build.

## 5. Verification status matrix

| Check | Archive evidence | Independent result in this review |
|---|---|---|
| TypeScript | Config and source supplied; no captured output | Not reproduced; dependency installation timed out |
| Production build | Build script defined; no captured output | Not reproduced; dependency installation timed out |
| Playwright E2E | Six test definitions; last-run status says passed, no failures listed | Not reproduced |
| Accessibility | axe test code covers five sections | Not independently run; no detailed violation report supplied |
| External network requests | Test code checks external requests during section navigation | Not independently run; coverage is not a full production privacy audit |
| Responsive screenshots | 12 supplied screenshots at four viewport widths | Files inspected as supplied; generation not independently reproduced |
| PWA offline | Manifest/icons present | Not implemented; no service worker supplied |
| Production data integrity | Mock-only data model supplied | Not applicable in UI skeleton; production persistence not implemented |

## 6. Known limitations and cautions

- `src/data/mockData.ts` fixes `DEMO_TODAY` at `2026-11-29` for repeatable demonstration behavior. Production must use the device's actual local date and handle timezone/DST boundaries correctly.
- `src/data/mockSelectors.ts` contains simple demonstration averages and estimates. It is not a production cycle-calculation engine.
- `src/app/AppState.tsx` keeps temporary data in React state only; no personal records persist across reloads.
- No IndexedDB, service worker, production offline support, production export/import or production deletion is present in the archive.
- The network test covers navigation in the development browser test. It is not sufficient by itself to establish that every production workflow or dependency is free of outbound requests.
- No project-wide source licence was supplied. Font licence files are present; do not infer a licence for the application source.

## 7. Overall assessment

The archive provides credible implementation artifacts and screenshot coverage for the WO-01 UI/UX phase. The supplied test-run summary is positive but lacks detailed counts and logs. Independent build/test reproduction was blocked by dependency-install timeout in this review environment.

The documentation gap has been addressed with `README.md`, `docs/HANDOFF.md`, this report and a root `.gitignore`.

**Recommended status at review time:** ready for a separate production-engineering inspection and planning phase, subject to the product owner's authorization. This is not a declaration that production functionality is complete, nor a public-release approval. (The subsequent staged plan is recorded in `docs/future-plan/PRODUCT-ROADMAP.md`; the review's recommendation to hand the project to a specific external engineering service is obsolete and was not adopted.)
