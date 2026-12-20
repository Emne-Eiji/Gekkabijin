# WO-03A — Completion Report

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-03A, issued by the product owner on 2026-12-19
**Branch:** `progress` (extends WO-03 tip `9e12672`)
**Report date:** 2026-12-19
**Status:** Delivered on `progress` for owner review. **Not merged to `main`.**
O-01 is resolved; **O-06** and **O-07** remain open; the **D-18** wording review
was not performed; **independent review was not performed**.

---

## 1. Executive summary

WO-03A completed the approved O-01 import flow (merge by default, explicit
conflict choices, rejected records blocking apply, replacement behind explicit
destructive confirmation, atomic apply), added a schema v2 migration and honest
deletion outcomes, applied the permanent medical boundary with the required
general and forecast disclosures, and improved dialog accessibility and
service-worker versioning. Fresh unit, browser and documentation verification
passes, and ten fresh screenshots were captured from the production build.

The product remains a local-first journal with no backend, accounts, telemetry
or remote assets. O-06 calendar marker artwork and wording are still
provisional. O-07 remains open and the strict rule is retained. The D-18
medical-language review was not performed, and the product is not described as
medically reviewed or validated. Independent review of the diff was not
performed in this run; the owner retains acceptance and merge authority.

## 2. Initial assessment

The WO-03 baseline on `progress` was `9e12672`, with a clean worktree. `main`
and `origin/main` were `f798030`. Baseline checks reproduced the WO-03 report:
`npm ci` exit 0, typecheck and test typecheck exit 0, **376 unit tests passed**,
build exit 0, specification checker passed (1119 checks), documentation checker
passed (29 required documents, 21 asset files, 20 living documents).

The WO-03 implementation had the O-01 preview and planning functions but import
apply was paused. Deletion collapsed database-removal failures into a boolean.
There was no first-use acknowledgement and no schema migration. The required
general and forecast disclosures were absent, and some screen copy used
reassurance or certainty wording. Dialogs were rendered inline without making
the rest of the page inert. Service-worker versioning used file sizes. The
README still showed Stage A baseline screenshots. Merge/replace apply,
deletion-failure recovery and the update flow had no browser coverage.

Valid WO-03 work was preserved: the domain engine, repository structure,
screens, provisional markers, offline service worker and existing tests were
kept and extended rather than replaced. No open decision was silently resolved.

## 3. Work packages and commits

| WP | Content | Result | Commit |
|---|---|---|---|
| WP0 | Agreement review and baseline recovery | Baseline verified, no previous work discarded | `9e12672` (baseline) |
| WP1 | O-01 import apply | Merge default; preview separates additions, existing unchanged, conflicts and rejected; per-conflict choice defaults to keep existing; rejected blocks apply; replace requires explicit destructive confirmation; atomic record + optional preference transaction; legacy preferences normalized; idempotent merge | `a9b7b67`, `7cc0769` |
| WP2 | Persistence and deletion hardening | Schema v2 ordered migration (`onboardingAcknowledged`); validation before transaction; failed apply rolls back; deletion returns `deleted`, `blocked` or `failed` and the UI reports each honestly; blocked recovery after closing other connection | `a9b7b67`, `7cc0769` |
| WP3 | Permanent medical boundary and disclosures | `src/content/disclosures.ts`; first-use notice; forecast disclosure on Today, Calendar and Insights; general disclosure in Settings/About and Insights "How to read this"; forecast card on Insights; neutral wording replaces reassurance/certainty; `docs/MEDICAL-BOUNDARY.md`; D-26; boundary unit tests | `7cc0769` |
| WP4 | Accessibility and PWA/offline | Dialog portal, unique `useId` ids, inert background, focus trap/restore; content-hash service-worker version; e2e tests for failed update keeping old worker, waiting update applied by user with updated app-shell verification after reload, offline return online, external-request scan | `7cc0769`, `9d2b3b4` |
| WP5 | Screenshots and documentation | Ten `wo03a-*` screenshots from the production build; README, living docs, decision register, test plan, asset inventory and this report updated | docs commit |
| WP6 | Final verification, push and archive | Fresh verification run, push to `origin/progress`, delivery archive + SHA-256 + manifest, `main` confirmed unchanged | delivery step |

## 4. Functionality delivered

### 4.1 Import (O-01)

- **Merge is the default.** It is deterministic and idempotent: re-importing the
  same file adds nothing and changes nothing.
- **Preview** shows separate counts and lists for records to add, existing
  records unchanged, conflicts and rejected records.
- **Existing records are never overwritten silently.** A date with different
  content is a conflict with an explicit choice per date: keep the existing
  record (default) or use the imported one.
- **Rejected records block apply.** The Apply control is disabled and the
  journal is not changed when any record fails validation or duplicates occur
  within the file.
- **Replace** is an explicit selection requiring confirmation in a destructive
  dialog that states the consequences. It replaces the whole valid incoming
  journal.
- **Preferences** from the file restore only when the user keeps the restore
  checkbox selected; otherwise current preferences are kept.
- **Atomic apply:** records and preferences are written in one transaction;
  invalid input or a transaction failure leaves the previous journal unchanged.
- **Legacy preferences** without `onboardingAcknowledged` normalize to `false`;
  malformed preferences reject the file.

### 4.2 Persistence, migration and deletion

- Schema version 2 adds `onboardingAcknowledged` to the existing preferences
  row through an ordered migration; all other values remain unchanged.
  A newer schema is refused without downgrade, and a null transaction is
  refused rather than treated as success.
- `deleteEverything` clears both stores in one transaction, then reports
  whether the database itself was `deleted`, `failed` to delete or was
  `blocked` by another open connection. Store-clear failure reports no success
  and keeps the data. The UI explains that browser/device backups and earlier
  exports cannot be deleted by the app, and offers retry after a blocked
  deletion.

### 4.3 Permanent medical boundary and disclosures

- The required general and forecast disclosures are centralized in
  `src/content/disclosures.ts` and shown at first use, beside forecasts on
  Today, Calendar and Insights, in Insights "How to read this", and in the
  Settings About card. The first-use notice is an inline card, not a modal,
  and its acknowledgement is stored as a preference.
- Today, Calendar, Date detail, Insights and Settings wording was made neutral:
  reassuring and certainty language such as "not a certainty… medical or
  fertility indicator", "that is okay" and "does not by itself mean something
  is wrong" was removed.
- Insights now includes a forecast card with the estimate range, the
  "Estimate only" label, the recorded interval count, the range basis and the
  forecast disclosure in both insufficient and sufficient states.
- `docs/MEDICAL-BOUNDARY.md` records the permanent principle, prohibited
  claims and conclusions, required wording, surfaces, medication-context rules
  and enforcement. D-26 records the owner's permanent boundary decision.

### 4.4 Accessibility, PWA and offline

- `Dialog` renders through a portal, uses unique `useId` ids, marks other body
  children inert while open, traps focus and restores focus on close.
- The service-worker build version is a SHA-256 over the relative path and
  content of every precached file plus the worker source, so content changes
  always produce a new cache version.
- The e2e suite checks the first-use notice, disclosures, import dialog focus
  and inert background, merge/conflict/idempotence/override, replace
  confirmation, rejected-record blocking, blocked deletion recovery, a broken
  waiting worker keeping the old worker, a valid update applied only by the
  user with the reloaded page verified as the updated app shell, offline
  reload with local records and return online, external-request absence,
  accessibility smoke checks and 320 px overflow.

### 4.5 Privacy and network

- No backend, account, sync, analytics, telemetry, advertising or remote asset
  was added; no runtime dependency was added.
- The production app requests no external assets or personal-data endpoints
  (e2e request scan); Cache Storage holds app-shell files only; journal records
  stay in IndexedDB and never enter URLs or caches.
- Exports are local Blob downloads. Browser storage is stated as not
  automatically encrypted.

## 5. Decisions

| Item | State after WO-03A |
|---|---|
| **O-01** import default mode | **Resolved 2026-12-19** by the owner: merge default, explicit destructive confirmation for replace; implemented and tested |
| **O-06** calendar marker artwork/wording | **Open.** Provisional shapes and labels remain in use with the legend note; fresh screenshots prepared for owner review |
| **O-07** approximate-boundary display rule | **Open, non-blocking.** Strict rule retained: approximate observations stay qualified and calculation-inert |
| **D-18** medication-context wording | **Review not performed.** The field is neutral, optional and descriptive only; the medical-language review remains an acceptance item |
| **D-26** permanent medical boundary | **Approved** by owner instruction WO-03A §2.1/§4.4 (2026-12-19) |

No other open decision was changed.

## 6. Medical boundary verification

The exact product wording is:

> Gekkabijin is a personal journal, not a medical tool. It does not provide
> medical advice, diagnosis, treatment recommendations, health assessments, or
> clinical interpretation. It records, organizes, and displays information that
> you choose to report. It does not determine what those records mean
> medically.

> Cycle estimates are mathematical forecasts calculated from your previously
> recorded history. They are not medical advice, clinical predictions,
> guarantees, or medically validated results. Your actual cycle patterns may
> differ.

`tests/unit/contentBoundary.test.ts` verifies the disclosure meaning, their use
on the required surfaces, and that prohibited affirmative medical advice,
diagnosis, treatment, reassurance or clinically validated prediction wording
is absent. `tests/e2e/app.spec.ts` verifies the first-use notice and the
disclosures on Today, Calendar, Insights and Settings.

The medication context field is optional descriptive context only. It is never
required, never parsed, never used to infer a cause and never transmitted.
**No medical-language review was performed in WO-03A. The product is not
claimed to be medically reviewed, medically validated or clinically
validated.** Observation remains distinct from classification; missing records
are never interpreted.

## 7. Verification results (fresh run, 2026-12-19)

Environment: Windows (Git Bash), Node v26.15.1, npm 11.21.3, Playwright
Chromium (pre-installed browser binary in the user profile).

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0; locked dependency set installed; advisory about install scripts for `esbuild` only |
| TypeScript | `npm run typecheck` | Exit 0, no diagnostics |
| Test TypeScript | `npm run typecheck:tests` | Exit 0, no diagnostics |
| Unit suite | `npm run test:unit` | **398 passed (398)**, 18 files, exit 0 |
| Production build | `npm run build` | Exit 0; `dist/sw.js` generated with content-derived build version |
| E2E suite | `CI=1 npm run test:e2e` | **32 passed (32)**, desktop + mobile Chromium, exit 0 (includes app, offline and update specs) |
| Update test stability | `CI=1 npx playwright test tests/e2e/update.spec.ts --repeat-each=5` | **10 passed (10)**, 5 repeats × desktop/mobile, exit 0 |
| Specification checker | `node scripts/verify-spec-examples.mjs` | ALL CHECKS PASSED (1119 checks), exit 0 |
| Documentation checker | `node scripts/verify-docs.mjs` | ALL CHECKS PASSED (31 required documents, 31 asset files, 21 living documents), exit 0 |
| Privacy/network | e2e external-request assertions | Passed; no external application requests |
| Git scope and branch state | `git status`, `git diff`, branch checks | Intended files only; `progress` pushed; `main` untouched at `f798030` |
| Archive integrity | extraction tree hash vs `git rev-parse progress^{tree}` | Verified; manifest records size and SHA-256 beside archive |

Notes:
- The first e2e run failed one strict-locator assertion in the rejected-import
  test (the text "Rejected records" appeared in four places). The test was
  tightened to an exact locator; the two affected cases then passed in the
  focused run.
- A later full run failed the mobile service-worker update case because the
  page reloaded during polling and destroyed the evaluate context. The test
  server now serves an updated app shell and worker version for the valid
  update, and the test waits for the actual reload, then asserts that the
  reloaded page contains the updated shell marker, that the old cache is gone
  and that no worker is waiting. The update test passed 10/10 across five
  repeats on desktop and mobile, and the complete suite passed in the final
  fresh run.
- The complete suite was run once with Playwright `retries: 0`; the update
  test alone was repeated five times. Flakiness of the other cases is not
  measured.
- Screenshots were captured from the production build using temporary
  verification records in a throwaway browser profile. Those records are not
  product sample data and are not shipped.

## 8. Independent review

**Independent review was not performed.** The work order requires review by
DeepSeek V4.1 Flash or another owner-approved independent reviewer. No such
reviewer tool or person was available in this run, and no reviewer approval is
claimed.

The owner should arrange an independent review of the WO-03A diff
(`9e12672..progress` tip), with particular attention to O-01 import semantics,
atomic apply and deletion outcomes, the permanent medical boundary and
disclosures, dialog accessibility and service-worker update behaviour, before
acceptance or merge.

## 9. Known limitations and gaps

1. **O-06** calendar marker artwork and wording remain provisional; the owner
   has not approved final glyphs or labels.
2. **O-07** remains open; the strict rule is used and approximate boundaries do
   not influence calculations.
3. **D-18** medical-language review of medication wording was not performed.
4. **No independent review** of the WO-03A or complete `progress` diff.
5. **Browser coverage:** only Chromium (desktop 1440×900, mobile 390×844 and
   narrow 320×568) was tested. Firefox, WebKit and real devices were not
   tested; service-worker update tests run in Chromium against a local static
   server built from `dist`.
6. **Manual accessibility:** automated axe smoke checks, keyboard reachability
   and focus tests pass in the covered flows, but a manual full keyboard
   walkthrough, screen-reader pass and long-run testing were not performed.
7. **Not deployed.** Hosting remains a later owner decision; nothing was
   merged to `main`.
8. **Deletion limits:** browser or device backups and earlier export files
   cannot be deleted by the app; the UI states this. Background database
   deletion can be blocked by another open app connection, which the UI
   reports and allows retry.
9. **Screenshot data:** screenshots show temporary verification records in a
   throwaway browser profile, not product sample data.

## 10. Screenshots (fresh, production build)

All ten files are in `docs/screenshots/` and inventoried in
`docs/ASSETS.md` §4b:

| File | Purpose |
|---|---|
| `wo03a-calendar-desktop-1440.png` | Calendar at 1440×900 with December 2026 records, estimate and disclosures |
| `wo03a-calendar-markers-closeup.png` | Close-up of the five provisional marker types, estimate and journal markers and legend |
| `wo03a-calendar-320.png` | Calendar at 320×568 narrow mobile |
| `wo03a-calendar-mobile-390.png` | Calendar at 390×844 mobile |
| `wo03a-calendar-legend-detail.png` | Legend with disclosure plus selected-date detail panel |
| `wo03a-today-desktop-1440.png` | Today at 1440×900 with forecast disclosure |
| `wo03a-today-mobile-390.png` | Today at 390×844 mobile |
| `wo03a-log-desktop-1440.png` | Log for an open period at 1440×900 |
| `wo03a-insights-desktop-1440.png` | Insights with forecast card and general disclosure |
| `wo03a-settings-desktop-1440.png` | Settings with privacy, data management, deletion warning and About disclosure |

## 11. Git commits and branch state

- Baseline: `9e12672` (WO-03 tip on `progress`).
- `a9b7b67` — `feat(storage): atomic import apply, schema v2 and honest deletion outcomes`
- `7cc0769` — `feat(ui): complete O-01 import flow, medical disclosures and dialog accessibility`
- `9d2b3b4` — `test(e2e): verify updated app shell after service-worker reload`
- The documentation, screenshots, checker and report commit is the commit that
  adds this report on `progress`.
- Work is committed and pushed to **`progress` only**. No force-push, no new
  branch, no merge, no tag or release.
- **`main` and `origin/main` remain `f798030`, untouched.** The owner retains
  acceptance and merge authority.

## 12. Delivery archive

- Archive: `Gekkabijin-WO-03A-Delivery.tar.gz`, beside the repository in
  `D:/Alien_Workspace/Cherry Studio Workspace/` (alongside the earlier WO-03
  archive and manifest).
- Source: `git archive` of the final `progress` tip; tracked files only, with
  no `node_modules`, `dist`, caches, test output, credentials or personal
  data.
- Checksum and size: recorded in
  `Gekkabijin-WO-03A-Delivery.tar.gz.sha256` and
  `Gekkabijin-WO-03A-Delivery.manifest.txt` beside the archive. The extracted
  tree hash was verified against `git rev-parse progress^{tree}`.
- The final delivery message states the exact archive size and SHA-256.

## 13. Outstanding owner items

| # | Item | Action needed |
|---|---|---|
| 1 | **O-06** calendar markers | Review fresh `wo03a-*` screenshots and approve or revise marker shapes and wording |
| 2 | **O-07** approximate-boundary rule | Confirm the retained strict rule or issue a later decision |
| 3 | **D-18** medication wording | Arrange the medical-language review before release; no review is claimed |
| 4 | **Independent review** | Arrange review of `9e12672..progress` tip before acceptance |
| 5 | Acceptance, merge and deployment | Owner decision only; nothing is merged to `main` or deployed |

## 14. What was not done or blocked

- Independent review of the WO-03A and complete `progress` diff — **not
  performed; blocked by absence of an independent reviewer**.
- D-18 medical-language review — **not performed**.
- O-06 final artwork/wording — **owner decision outstanding**; provisional
  treatment remains.
- O-07 confirmation — **owner decision outstanding**; strict rule retained.
- Firefox, WebKit, real-device, screen-reader and long-run/flakiness testing —
  **not performed**.
- Merge to `main`, release, deployment and hosting — **not performed**.

**Stage boundary:** WO-03A work is delivered on `progress` for owner review.
Nothing is merged to `main`; the product owner remains the sole acceptance
authority.

## 15. Correction note (WO-03C, 2026-12-20)

WO-03C remediated the independent WO-03 audit findings IR-01 through IR-06 and
hardened the deletion result contract (IR-OBS-07). One correction concerns a
statement in this report and in `docs/HEALTH-GUIDANCE.md` §5 that the guidance
signposting wording was not added to the interface. That statement was not
fully accurate: the unreviewed sentence "For questions about your health,
speak with a qualified healthcare professional." was present on the Insights
screen. WO-03C removed the sentence. It is excluded pending the D-18
medical-language review; no replacement health-related copy was added, and the
approved general and forecast disclosures remain in place. D-18 remains
outstanding and no medical review is claimed. See
`docs/reports/WO-03C-REMEDIATION-REPORT.md`. This dated note is added; the
historical report text above is unchanged.
