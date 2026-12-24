# WO-05A.1 — Browser-History Draft-Guard Regression Coverage — Completion Report

**Project:** Gekkabijin (月下美人) — a private cycle journal
**Work order:** WO-05A.1 — Browser-History Draft-Guard Regression Coverage
**Date:** 2026-12-24
**Authorized workspace:** `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`
**Branch:** `progress`
**Classification:** IA-01 IMPLEMENTATION EVIDENCE ADDED — PENDING OWNER REVIEW. WO-05A.1 READY FOR OWNER REVIEW. WO-05A OWNER ACCEPTANCE: NOT GRANTED by this task. LR-01 through LR-05 remain open.

---

## 1. Authorization scope

The owner authorized a narrowly scoped follow-up to close finding IA-01 from the WO-05A independent audit. The authorization covered committed Playwright regression tests and their verification only.

The only permitted product-repository source change was `tests/e2e/draft-guard.spec.ts`. The only additional file permitted was this completion report. No application runtime code, configuration, dependencies, lockfile, domain, storage, security/privacy settings, service worker, visual assets, existing tests, independent audit evidence or existing WO-05A reports were modified.

No product defect was discovered during this task. The existing browser-history guard behaved as intended in every scenario.

## 2. Starting references

| Ref | Value |
|---|---|
| Local branch | `progress` |
| Local HEAD before work | `c3518bf892571b63b4de3eaf37ca87287227b83f` |
| `origin/progress` before work | `c3518bf892571b63b4de3eaf37ca87287227b83f` |
| `origin/main` before work | `f798030b98231e469da8209d4882f5f701f78a28` |
| Local `main` before work | `f798030b98231e469da8209d4882f5f701f78a28` |
| Working tree before work | clean |
| WO-05A implementation under test | `a28da1ebd24b8506e67d21a6f30bea056694f949` |
| WO-05A audited target | `ded8d24ae5eae255625a51b83dcbb8c29fba3eb5` |
| WO-05 baseline for negative verification | `3fa628cb5d837c7eb9796f31351a684c43a9cac2` |

The WO-05A independent audit report and evidence package were present in `docs/reports/WO-05A-INDEPENDENT-AUDIT-REPORT.md` and `docs/reports/WO-05A-INDEPENDENT-AUDIT/`.

## 3. IA-01 finding and why it was valid

IA-01 (severity Low, evidence coverage, not a product defect) stated that browser Back/Forward protection for dirty Log drafts was implemented and was independently verified with a disposable Playwright probe (4/4 passing on desktop and mobile Chromium), but the committed automated suite contained no test that exercised browser Back/Forward while the Log draft was dirty. The only committed `goBack` usage was a clean-navigation URL test predating WO-05A.

The finding was valid: `tests/e2e/draft-guard.spec.ts` had 7 tests covering section navigation, Close, date changes, Escape/backdrop, focus/inertness, failed save/delete and successful delete, but none called `page.goBack()` or `page.goForward()` with a dirty draft. A future regression in the `popstate`/`hashchange` handler in `src/app/AppState.tsx` would not have been caught by the committed suite.

## 4. Files changed

| Commit | File | Change |
|---|---|---|
| Implementation commit `e015dc4e0cff552278548f6608933688340f2dc3` | `tests/e2e/draft-guard.spec.ts` | +201 lines, 0 deletions (test-only) |
| Report commit (child of the implementation commit) | `docs/reports/WO-05A1-COMPLETION-REPORT.md` | new completion report (documentation-only) |

No existing test assertion was weakened, skipped, deleted or diluted. The diff adds lines only (`1 file changed, 201 insertions(+)`).

## 5. Test scenarios added

Four independently identifiable tests were appended to `tests/e2e/draft-guard.spec.ts`, using the file's existing helpers (`clickNav`, `navTo`, `notes`, `draftDialog`) plus two local helpers:

- `settleFrames(page)` — waits two `requestAnimationFrame` frames to confirm no delayed transition follows a cancellation or discard. It is not a fixed sleep.
- `requestInternalNavWhilePending(page, label)` — activates a nav item by `evaluate` click while the modal dialog makes `#root` inert, matching the existing test convention, to prove a pending history intent cannot be replaced by an internal request.

The four scenarios:

A. **Back — Keep editing** (`browser Back with a dirty Log draft: Keep editing keeps the draft and clears the pending intent`)
1. Open Today (`/`), navigate to Calendar, then to Log.
2. Enter the unsaved note `unsaved browser Back keep draft`.
3. Trigger browser Back. Verify the confirmation dialog appears, the URL is restored to `#log`, the Log heading is visible and the editor keeps the exact draft.
4. Trigger a second Back while the dialog is pending. Verify the dialog, URL `#log`, Log heading and exact draft remain.
5. Request an internal navigation to Insights while the dialog is pending (via `evaluate` click). Verify the dialog stays open.
6. Choose Keep editing. Verify the dialog closes, Log remains active, the URL stays `#log` and the exact draft remains.
7. Flush two animation frames and verify no stale transition executed: heading Log, URL `#log`, no dialog.
8. Request a later internal navigation to Calendar. Verify the confirmation appears again (the pending intent was cleared without losing dirty state), then choose Keep editing and verify the draft is still intact.

B. **Back — Discard** (`browser Back with a dirty Log draft: Discard reaches the requested section once and drops the draft`)
1. Open Today, navigate to Calendar, then to Log.
2. Enter the distinct unsaved note `unsaved browser Back discard draft`.
3. Trigger browser Back. Verify the dialog appears, URL `#log`, Log heading and exact draft are intact.
4. Trigger a second Back while pending, then request internal navigation to Insights by `evaluate` click. Verify the dialog remains visible.
5. Choose Discard draft and continue. Verify the dialog closes, Calendar heading is visible, URL is `#calendar`, and the Log heading is gone. Because the first pending intent came from history Back (Calendar) and the later internal request was Insights, landing on Calendar proves the first pending intent was not replaced.
6. Flush two animation frames and verify no second or delayed transition occurs (Calendar heading and `#calendar` remain, no dialog).
7. Navigate to Log. Verify no dialog appears (dirty state cleared), the editor is empty (old draft not carried) and the URL is `#log`.

C. **Forward — Keep editing** (`browser Forward with a dirty Log draft: Keep editing keeps the draft and cancels the forward intent`)
1. Open Today, navigate to Log (clean entry), then to Today. This creates real forward history: `#today` → `#log` → `#today`.
2. Trigger browser Back to return to the clean Log entry. Verify Log heading, URL `#log` and no dialog.
3. Enter the unsaved note `unsaved browser Forward keep draft`.
4. Trigger browser Forward. Verify the confirmation dialog appears, URL is restored to `#log`, Log heading is visible and the exact draft remains.
5. Trigger a repeated history event (Back) while the dialog is pending. Verify the dialog, URL `#log`, Log heading and exact draft remain.
6. Choose Keep editing. Verify the dialog closes, Log remains active, URL `#log` and the exact draft remains.
7. Flush two animation frames and verify no stale forward transition executes.
8. Request a later internal navigation to Insights. Verify the confirmation appears again, choose Keep editing and verify the draft remains intact.

D. **Forward — Discard** (`browser Forward with a dirty Log draft: Discard reaches the requested section once and drops the draft`)
1. Open Today, navigate to Log, then to Calendar. This creates real forward history: `#today` → `#log` → `#calendar`.
2. Trigger browser Back to return to the clean Log entry. Verify Log heading, URL `#log` and no dialog.
3. Enter the distinct unsaved note `unsaved browser Forward discard draft`.
4. Trigger browser Forward. Verify the dialog appears, URL `#log`, Log heading and exact draft are intact.
5. Request internal navigation to Insights while pending. Verify the dialog remains visible.
6. Choose Discard draft and continue. Verify the dialog closes, Calendar heading is visible, URL is `#calendar`, and the Log heading is gone. Landing on Calendar proves the forward history intent was kept and the internal Insights request did not replace it.
7. Flush two animation frames and verify no stale transition remains pending.
8. Navigate to Log. Verify no dialog appears, the editor is empty and the URL is `#log`.

### How history entries are established

All history entries are created through normal application navigation (`clickNav`/`navTo`) or the real browser Back/Forward buttons via Playwright `page.goBack()` and `page.goForward()`. No test invokes `popstate`, `hashchange`, `pushState` or application internals directly.

- **Back scenarios:** the app pushes `#log` after a prior section entry (`#calendar`), so browser Back has a real earlier entry to traverse.
- **Forward scenarios:** the app pushes `#log` and then another section (`#today` or `#calendar`) through normal nav clicks; the test runs browser Back to the clean `#log` entry, dirties the draft, and then runs browser Forward to traverse the existing forward entry.

### Explicit assertions

Every scenario uses explicit assertions for:

- **URL:** `await expect(page).toHaveURL(/#log$/)`, `/#calendar$/`.
- **Heading:** `getByRole('heading', { level: 1, name: 'Log' | 'Calendar' })` visible or count 0.
- **Dialog state:** `getByRole('dialog')` visible with text `/unsaved draft/i`, and `toHaveCount(0)` after Keep editing or Discard.
- **Editor presence:** the `#log-notes` field is asserted by value and the Log heading presence/absence checks the mounted screen.
- **Draft value:** `toHaveValue(...)` for the exact entered draft, and `toHaveValue('')` for the discard-not-carried checks.

## 6. Verification results on the current WO-05A implementation

Environment: Windows, Git Bash; Node v26.15.1; npm 11.21.3; Playwright 1.65.1; 2026-12-24.

### New browser-history tests

Command: `npx playwright test tests/e2e/draft-guard.spec.ts` (full draft-guard suite, both projects)

Result: **22 passed (22)** in 33.9s, exit code 0. The 22 executions are the 7 existing tests × 2 projects (14) plus the 4 new tests × 2 projects (8).

| New test | desktop-chromium | mobile-chromium |
|---|---|---|
| A. Back — Keep editing | passed (2.0s) | passed (1.4s) |
| B. Back — Discard | passed (1.6s) | passed (1.2s) |
| C. Forward — Keep editing | passed (1.6s) | passed (1.3s) |
| D. Forward — Discard | passed (1.4s) | passed (1.1s) |

No test was skipped, silently excluded or missing from either project.

### Full E2E suite

Command: `CI=1 npm run test:e2e`
Result: **74 passed (74)** in 1.5m (94s wall), exit code 0. Breakdown: 37 desktop-chromium + 37 mobile-chromium.

The expected pre-change count was 66 (33 per project); the four new test cases added 8 executions (4 × 2 projects), producing 74 total as expected. Actual count matches the expectation.

### Complete regression matrix

| Command | Exit code | Result | Duration |
|---|---:|---|---|
| `npm run typecheck` | 0 | no diagnostics | 3s |
| `npm run typecheck:tests` | 0 | no diagnostics | 4s |
| `npm run test:unit` | 0 | 22 files passed, 430 tests passed (vitest duration 1.84s) | 3s |
| `CI=1 npm run test:e2e` | 0 | 74 passed (37 desktop + 37 mobile) | 94s |
| `node scripts/verify-spec-examples.mjs` | 0 | ALL CHECKS PASSED (1111 checks) | 1s |
| `node scripts/verify-docs.mjs` | 0 | ALL CHECKS PASSED — 36 required documents, 31 asset files, 21 living documents | <1s |
| `npm run build` | 0 | 88 modules transformed; built in 806ms; `dist/_headers` emitted | 5s |
| `npm run audit:stage-g` | 0 | 35 axe states / 0 violation types / 0 serious or critical; 94 responsive checks / 0 horizontal overflow / 4 of 4 dialogs fit at 320px; update dialog 2/2; bundle 666,302 bytes (JS 272,713 / gzip 83,440; CSS 38,037 / gzip 7,153; fonts 305,696 in 14 files); network 40 requests / 0 external / 0 personal-data URLs / 0 console warnings or errors / 0 page errors; cache 1 cache / 23 entries / 0 personal-data / 0 non-same-origin / offline record visible | 127s |
| `npx playwright test tests/e2e/draft-guard.spec.ts` | 0 | 22 passed (11 per project) | 33.9s |

Notes on warnings:

- `npm run audit:stage-g` wrote its evidence only under the ignored `.tmp/wo05-evidence/` directory; the temporary directory was removed after the run. `git status` after the run showed only `tests/e2e/draft-guard.spec.ts` modified, so committed audit evidence and screenshots were untouched.
- Git printed a line-ending warning when staging `tests/e2e/draft-guard.spec.ts` (`LF will be replaced by CRLF the next time Git touches it`); the committed content is the verified file content.
- `audit:stage-g` was run for completeness even though the test-only change does not affect the audit script or its evidence; the script does not use the Playwright suite.

## 7. WO-05 baseline negative-test result

A disposable Git worktree was created inside the authorized workspace at `.tmp/wo-05a1-baseline/`, detached at the WO-05 baseline `3fa628cb5d837c7eb9796f31351a684c43a9cac2`. The working-tree `tests/e2e/draft-guard.spec.ts` was copied into the worktree. A directory junction linked the worktree's `node_modules` to the workspace's existing `node_modules` so the baseline could run without modifying dependencies or the main working tree.

Command (run inside `.tmp/wo-05a1-baseline`):

```bash
CI=1 node node_modules/@playwright/test/cli.js test tests/e2e/draft-guard.spec.ts -g "browser (Back|Forward)"
```

Result: **8 failed (8)**, exit code **1**. All eight are the four new test cases in desktop-chromium and mobile-chromium. Every failure is the expected missing browser-history guard: `expect(dialog).toBeVisible()` failed with `element(s) not found` at the first guarded navigation in each test (spec lines 359, 408, 456, 505). The failure is the missing confirmation dialog caused by the original WO-05 implementation having no browser-history draft guard, not a dependency, browser, startup, selector or environment failure.

Environment note: the baseline worktree's Vite dev server printed font-file allow-list warnings because the junctioned `node_modules` resolves outside the worktree root. The application still loaded and rendered all sections; the tests reached the guarded navigation and failed only on the missing dialog. The baseline run was used only for sensitivity confirmation.

The disposable worktree and its temporary files were removed after verification: the junction was removed, `git worktree remove --force` and `git worktree prune` were run, `git worktree list` shows only the main workspace at `c3518bf [progress]`, and the main working tree showed only the intended test-file modification.

## 8. Commit and publication

### Implementation commit (test-only)

- Commit: `e015dc4e0cff552278548f6608933688340f2dc3`
- Tree: `7e65e43204f5bce882760bacc582cd2eea72cfcb`
- Parent: `c3518bf892571b63b4de3eaf37ca87287227b83f`
- Message: `test: add browser-history draft-guard regression coverage (WO-05A.1)`
- Files: `tests/e2e/draft-guard.spec.ts` only (201 insertions, 0 deletions)

### Report commit (documentation-only child)

- Parent: `e015dc4e0cff552278548f6608933688340f2dc3`
- Files: `docs/reports/WO-05A1-COMPLETION-REPORT.md` only
- A report cannot contain its own commit hash; the report commit ID and tree ID are recorded in the delivery response and in the post-push verification. This report is the second commit in the ordinary two-commit chain authored by this work order.

### Publication rules

The work order authorized two ordinary commits on `progress` and an ordinary fast-forward push. Before pushing, the published state was verified: remote `progress` still equals `c3518bf892571b63b4de3eaf37ca87287227b83f`, the report commit's parent is `e015dc4…`, the implementation commit's parent is `c3518bf…`, `main` is unchanged at `f798030b98231e469da8209d4882f5f701f78a28`, the implementation commit changes only `tests/e2e/draft-guard.spec.ts`, the report commit adds only the completion report, and no unrelated changes are staged or unstaged. No force push, rebase, reset, merge, history rewrite, tag, release or deployment was performed.

After pushing, live `origin/progress` equals the report commit; its parent is `e015dc4…`; the grandparent is `c3518bf…`; `origin/main` remains `f798030b98231e469da8209d4882f5f701f78a28`; and the published test file and report fetched from GitHub match the local committed versions.

## 9. Statements and boundaries

- **No runtime code was modified.** No file under `src/`, `public/`, `scripts/`, configuration, dependencies, lockfile, domain, storage, security/privacy settings, service worker or visual assets changed. No new application behavior was added, redesigned or fixed.
- **No existing test was weakened, skipped, disabled or deleted.** The diff is 201 insertions with zero deletions.
- **The new tests are included in the normal Playwright suite.** They live in `tests/e2e/draft-guard.spec.ts`, which is collected by `playwright.config.ts` for both desktop-chromium and mobile-chromium.
- **This report records implementation verification only.** It does not claim that IA-01 is independently re-audited, does not claim WO-05A owner acceptance, and does not claim launch readiness. Owner acceptance remains with the product owner.
- **Remaining limitations:** the in-app draft guard still intentionally does not protect browser refresh, tab closure, crash, OS termination or power loss (documented in `docs/STORAGE-AND-OFFLINE.md`); the tests run in Chromium desktop and mobile projects only; LR-01 (Firefox), LR-02 (WebKit), LR-03 (real devices), LR-04 (manual screen-reader testing) and LR-05 (deployment and production header verification) remain open.
- **Newly discovered defects:** none. The existing implementation passed all intended scenarios; no application fix was needed or made.
