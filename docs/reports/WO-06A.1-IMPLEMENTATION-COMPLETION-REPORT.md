# WO-06A.1 — Recovery Async Fencing and Read-Failure Handling: Implementation Completion Report

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-06A.1 — Recovery Async Fencing and Read-Failure Handling (2026-12-28)
**Implementation branch:** `progress`
**Stable branch:** `main`, unchanged at `f798030b98231e469da8209d4882f5f701f78a28`
**Parent work:** `docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md`, `docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md`
**Status:** Corrective implementation complete and agent-verified; **awaits owner review**. WO-06, WO-06A and WO-06A.1 are not owner-accepted. Owner acceptance is not claimed.

> **Follow-up note:** this report records the narrow corrective follow-up to
> WO-06A. The original WO-06 and WO-06A reports are preserved as historical
> records; each carries a short link to this follow-up.

---

## 1. Work-order objective and disposition

The work order asked for two correctness corrections on `progress`:

1. **Defect A:** remove the stale in-memory record fallback from the saved-record review action (`handleReviewSavedRecord`) in `src/features/log/LogScreen.tsx`.
2. **Defect B:** fence every asynchronous recovery-related handler in `LogScreen.tsx` against date, load-generation and operation-generation changes, including component unmount, so stale completions cannot update another date's UI, prompt, conflict state, session or stored draft.

**Disposition: implemented and verified locally.** Both defects are corrected, documented and covered by new deterministic browser-level regression tests. No R1 protocol, schema, migration, epoch/revision/owner-token, export/import, CSP, service-worker, domain logic, dependency or product-feature change was made. No new technology or service was added.

## 2. Starting progress and main commit hashes

Verified live before work (working tree clean, branch `progress`):

- `progress` (local and `origin/progress`): `2fbbde6a93e9a56f58be2ad6986b3d50f9a21e6f`
- `main` (local and `origin/main`): `f798030b98231e469da8209d4882f5f701f78a28`
- WO-06 implementation baseline `bc29203208640ab498fa45e4497e608594601522` is an ancestor of `progress`.

Both refs matched the work order exactly. No reset, rebase, force push, history rewrite, merge into `main`, tag, release, deployment, hosting, DNS or security-header change occurred.

## 3. Final progress commit hash

- Implementation, tests and living-documentation commit: `81ca81de046b041378ec81c07f66d1c8ca740224`
- Report commit: the commit that adds this report; it is the final `progress` head. Its exact SHA is verified against `origin/progress` and reported in the final response, because a commit cannot contain its own hash. The parent of the report commit is the implementation commit above.

After publication, `origin/progress` was verified at the report commit, `origin/main` remained `f798030b98231e469da8209d4882f5f701f78a28`, the WO-06 baseline and WO-06A head are ancestors, and the push was a fast-forward without divergence.

## 4. Exact files changed

- `src/features/log/LogScreen.tsx`: removed the stale saved-record fallback; added the read-error state inside the saved-record conflict dialog; added date/load/operation-generation fencing to every asynchronous handler; reset prompt/review/busy state and records error on date change and reload.
- `src/app/AppState.tsx`: awaits the development/test-only record-read barrier before `refreshRecord` and the invalid-discard barrier before `discardInvalidDraft`; records a development-only read-complete marker.
- `src/app/testSaveBarrier.ts`: added the development/test-only record-read barrier, invalid-discard barrier and read-complete marker alongside the existing Save and draft-write barriers.
- `tests/e2e/draft-durability.spec.ts`: added four deterministic regression tests; all existing tests unchanged.
- `README.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/STORAGE-AND-OFFLINE.md`, `docs/TEST-PLAN.md`, `docs/README.md`, `docs/HANDOFF.md`, `docs/future-plan/PROGRESS-LOG.md`: living documentation updated to the corrected behaviour, test counts and report link.
- `docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md`: short follow-up link added; original content preserved.
- `docs/reports/WO-06A.1-IMPLEMENTATION-COMPLETION-REPORT.md` (new): this report.

No change to `src/storage/*`, schema version 3, migrations, `src/domain/*`, export/import format, CSP, `public/_headers`, service worker, `package.json`/`package-lock.json`, or any existing test file other than the additive tests in `draft-durability.spec.ts`.

## 5. Defect A — saved-record review root cause, correction and coverage

**Root cause:** `handleReviewSavedRecord` used

```ts
const fresh = await refreshRecord(logDate);
const current = fresh.ok
  ? fresh.value ?? undefined
  : recordsRef.current.find((item) => item.date === logDate);
```

When the authoritative repository read failed, it silently used the possibly stale in-memory `recordsRef` array and continued as though the record had been freshly inspected. It also cleared the saved-record conflict dialog before the read completed.

**Correction:**

- `handleReviewSavedRecord` now captures the action (date, load token, operation generation) and awaits `refreshRecord(date)`.
- On a **failed read** it sets an explicit read-error message (`SAVED_RECORD_READ_ERROR`: “The saved record for this date could not be read. Nothing was changed.”), displayed as `role="alert"` inside the saved-record conflict dialog. The dialog stays open, so the existing saved-record conflict state is preserved.
- No cached or in-memory record is used for classification, comparison or baseline update. The user's draft (`draft`, `draftRef`) and its base snapshot (`draftBaseRef`) are not changed, discarded, adopted or reclassified.
- On a **successful read** the conflict dialog closes, the editor's saved baseline (`savedDraft`) is updated from the fresh record, the dirty flag is recomputed, and the existing status message is shown; the draft itself is unchanged.
- A stale completion from a superseded date/load/action returns before any of these updates. The read-error state is cleared when the dialog is opened, cancelled, closed, or on date change/reload.

**Other branches inspected:** `openRecordConflict` already used only `refreshRecord` with no cached fallback. `handleShowSavedRecord`, `handleLoadLatestDraft`, `handleDiscardStoredDraft` and `handleDiscardInvalid` already use fresh reads only. The remaining `recordsRef.current.find` uses are the initial per-date editor baseline for the current date, the post-Save question refresh, and an unused local in `handleDelete`; none is a saved-record review fallback.

**Regression test:** `WO-06A.1 saved-record review shows a read error, keeps the conflict and draft intact, and succeeds later` in `tests/e2e/draft-durability.spec.ts`. It reaches the saved-record conflict dialog through a Save conflict, injects a failure only on `records` reads, clicks **Review saved record**, and verifies the explicit error, the still-open conflict dialog, the unchanged draft in the editor and in IndexedDB, the unchanged stored record, and the still-active draft row. It then restores the read and verifies that a later **Review saved record** works normally, closes the dialog, shows the existing status message and keeps the draft. Existing WO-06A initial-classification read-failure coverage is retained unchanged.

## 6. Defect B — root cause, correction and handler-by-handler audit

**Root cause:** several asynchronous recovery handlers in `LogScreen.tsx` did not capture the active date and load token before their first await, or captured the token only after an await (`handleDiscardStoredDraft`, `handleDiscardInvalid`), so a date transition during an earlier await could let the stale handler mutate the newly active date's UI, prompt, busy state or session. Other handlers (`handleRestore`, `openReviewLatest`, `handleLoadLatestDraft`, `handleShowSavedRecord`, `handleReviewSavedRecord`, `handleSave`, `handleOverwrite`, `handleDelete`) had no token check at all.

**Correction (smallest scoped guard):**

- Added `logDateRef` (updated on every render) and an operation sequence `actionSeqRef`.
- `beginAction()` captures `{ date, token: loadTokenRef.current, seq: ++actionSeqRef.current }` at the beginning of each asynchronous user action, before any await.
- `isActionCurrent(action)` requires all three to still match the current date, load token and operation generation. `isLoadCurrent(token, date)` is the equivalent date+load check for the load effect and reload path.
- Every handler checks `isActionCurrent` after **every** await and returns before any state update, error display, busy clearing, session creation, adoption, discard, reload or storage side effect if the action is stale.
- Nested prompt-refresh calls (`refreshPromptState`) inherit the caller's captured action, so one user action stays one generation; a different user action bumps the sequence and invalidates the older one even on the same date.
- Date-change and unmount cleanups increment the load token (and unmount also increments the operation sequence), so completions from an obsolete component instance cannot modify the active instance's state or create an active session.

### Handler-by-handler audit

| Handler / path | Async work | Fencing and behaviour |
|---|---|---|
| Per-date load effect (`[logDate]`) | `getDraft`, `refreshRecord` for active slot | Load token incremented at start; `isLoadCurrent` after each await; resets prompt/review/busy/conflict-error state on date change. |
| `refreshPromptState` | `getDraft`, `refreshRecord` (active reclassification and free-slot path) | Uses inherited action or starts one; checks after each await; no state updates or error/classification writes when stale. |
| `handleReviewDeferred` | Calls `refreshPromptState` | Captures action before clearing prompt error and passes it to `refreshPromptState`; stale results ignored there. |
| `handleRestore` | `adoptDraft`; conflict refresh | Captures action, prompt row, epoch and classified record before await; checks after `adoptDraft`; stale completion creates no session, restores nothing and clears no busy state. Conflict refresh inherits the action. |
| `handleDiscardStoredDraft` | `getDraft`, `adoptDraft`, `discardDraft`, `refreshRecord` | Captures action/date before first await; checks after every await; busy is cleared only when current; conflict refreshes inherit the action. |
| `handleDiscardInvalid` | `discardInvalidDraft`, `getDraft`, `refreshRecord` | Captures action, date, epoch and invalid info before await; checks after every await in both success and failure/reclassification paths; stale completion does not enter the editor or clear a newer busy state. |
| `openRecordConflict` | `refreshRecord` | Captures action; check after await; sets conflict/error only when current. |
| `handleSave` | `finalizeSave` | Captures action and session before await; check after; busy clear, success apply and error/conflict handling only when current. |
| `handleOverwrite` | `finalizeOverwrite` | Captures action and session; check after; busy/success/conflict only when current. |
| `handleReviewSavedRecord` | `refreshRecord` | Captures action/date; check after; failure shows error only and preserves conflict/draft; success updates baseline only when current. |
| `openReviewLatest` | `getDraft` | Captures action/date; check after; loading/slot/error updates only when current. |
| `handleLoadLatestDraft` | `refreshRecord`, `adoptDraft` | Captures action, date, slot and epoch; checks after each await; conflict refresh inherits the action. |
| `handleShowSavedRecord` | `refreshRecord` | Captures action, date, epoch and revision; check after; error/editor changes only when current. |
| `handleReloadDate` | `getDraft`, `refreshRecord` | Increments load token, bumps operation sequence, captures date, resets review/busy/conflict/error state; `isLoadCurrent` after each await. |
| `handleDelete` | `deleteRecord`, `getDraft` | Captures action/date; checks after each await; editor/error/status updates only when current. |
| `handleNotNow` | none (synchronous) | No async work; existing busy guard retained. |
| Draft finalizer (`registerDraftFinalizer`) | `session.finalizeDiscard`, `refreshDrafts` | Transition guard owned by the shell; it returns an outcome and does not mutate another date's editor or session. Unchanged. |
| `LogRecoveryDialog` (separate startup component) | Get/adopt/discard of fixed startup rows | Reviewed: operates on fixed startup-row dates, has no date navigation while its modal is open, and does not touch the Log editor, active session or another date. Unchanged. |

## 7. How stale asynchronous completions are prevented

1. **Captured before await:** date, load token and operation generation are read synchronously before the first await in every asynchronous handler.
2. **Checked after every await:** a stale completion returns immediately. It cannot update UI state, clear or set busy/error state, alter a prompt/conflict, create, adopt or dispose a session, enter a free slot, or write draft/record data.
3. **Date change becomes stale:** a new render updates `logDateRef`, and the `[logDate]` effect increments the load token; both checks fail for an older-request completion even if a promise resumes before the effect runs.
4. **Overlapping same-date actions:** `actionSeqRef` invalidates an older action when a newer action starts; nested prompt refresh inherits the same action generation.
5. **Unmount/remount:** cleanup increments the load token and operation sequence, so a completion from an obsolete component instance fails the check and cannot modify the active instance's state or create an active recovery session.
6. **Storage safety:** repository operations keep their own transactional epoch/revision/owner-token checks. A transaction already issued for the original date may still complete (for example, an invalid-row discard commits its tombstone); its stale UI/session result is then discarded, and the new date's data is never touched.

## 8. Deterministic race-test design and assertions

All tests are in `tests/e2e/draft-durability.spec.ts` and use the existing development/test-only barrier architecture. No arbitrary sleeps are used: tests poll IndexedDB state, barrier-held state and the read-complete marker.

- **`WO-06A.1 saved-record review shows a read error, keeps the conflict and draft intact, and succeeds later`** — Defect A: explicit error, preserved conflict, unchanged draft/record/draft row, no stale fallback, later success.
- **`WO-06A.1 pending recovery completion after date change does not mutate the new date`** — starts `Review draft` for date A from the deferred state, holds the authoritative record read at `__gekkabijinTestRecordReadBarrier`, navigates to date B, releases the barrier, waits for `__gekkabijinTestRecordReadComplete`, then asserts B's editor text, enabled state, no dialogs, no Review draft action and default status are unchanged; date A's draft and both dates' records are unchanged; B can be edited, autosaved and saved, and A's draft and record remain untouched (no session for A in B).
- **`WO-06A.1 pending recovery completion after leaving the Log does not change stored data`** — holds the same read, navigates to Today (unmounts the Log), releases, waits for the marker, asserts `drafts` and `records` are byte-identical to before, then returns to the Log and verifies the normal recovery prompt with the draft intact and restorable.
- **`WO-06A.1 pending invalid-draft discard after date change does not mutate the new date`** — the pre-fix `handleDiscardInvalid` path: starts **Discard unreadable draft** for date A, holds `discardInvalidDraft` at `__gekkabijinTestDiscardInvalidBarrier`, navigates to date B, releases, waits for the corrupt row removal, then asserts B's editor, status and dialogs are unchanged, no error appears, A has no active draft and both records are unchanged; B can be edited, autosaved and saved.

## 9. Full validation commands and results

All results are **agent-run locally** on Windows Git Bash (Node v26.15.1) in `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`. No GitHub Actions workflow exists in this repository, so there is no GitHub CI result. `retries: 0` in `playwright.config.ts`; no test is skipped or retried.

| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` | 0 | Passed |
| `npm run typecheck:tests` | 0 | Passed |
| `npm run test:unit` | 0 | 25 test files, 488 tests passed |
| `npm run build` | 0 | Passed; `dist/` built |
| `CI=1 npm run test:e2e` | 0 | **402 passed, 0 failed** (67 tests × 6 projects; 12.7 m) |
| `npm run audit:stage-g` | 0 | 46 axe states, 0 violations; 94 responsive checks, 0 horizontal overflow; 4/4 dialogs and 2/2 update-dialog at 320 px; 40 requests, 0 external, 0 personal-data URLs; cache 1 cache/23 entries clean; offline record visible=true (details below) |
| `node scripts/verify-docs.mjs` | 0 | `Documentation consistency: ALL CHECKS PASSED` (details below) |
| `node scripts/verify-spec-examples.mjs` | 0 | `ALL CHECKS PASSED (1111 checks)` |

No warning, retry or skipped test occurred in the final E2E run. An intermediate targeted run of the four new tests on desktop Chromium passed (4/4) before the full run.

## 10. Production-build check for test-only code

`src/app/testSaveBarrier.ts` guards every barrier and the completion marker with `import.meta.env.DEV`; outside development the functions return immediately. The new barriers are `__gekkabijinTestRecordReadBarrier` and `__gekkabijinTestDiscardInvalidBarrier`, with the marker `__gekkabijinTestRecordReadComplete`, alongside the existing Save and draft-write barriers. They add no persistence, network activity, user-facing control or production behaviour and are not reachable from the UI.

Verification performed after `npm run build`:

- `grep -rl "__gekkabijinTest" dist` → no matches (`none`).

## 11. Known limitations, untested areas and residual risks

- **No GitHub Actions:** all test results are local agent-run results, not CI.
- **R0 sensitivity run not performed as a separate baseline build** (unchanged from WO-06/WO-06A). The new tests rely on test-only barriers and APIs not present at the WO-06 baseline, so a baseline-worktree execution was not run. This remains a not-run check for owner review.
- **Barrier scope:** the barriers and completion marker exist only in development/test builds and are absent from the production build (`dist/` checked).
- **Fencing and storage transactions:** fencing discards stale results after each await; an already-issued repository transaction for the original date can still complete under its own epoch/revision/owner-token checks (for example, an invalid-row discard commits its tombstone). This is intentional and preserves repository integrity; the stale handler does not apply its result to the newly active date.
- **Durability/privacy/downgrade limits unchanged:** drafts are local and unencrypted with no automatic expiry; edits inside the 500 ms debounce window, a crash before a transaction commits, storage eviction, cleared site data and private windows can still lose drafts; a v2 build cannot open a v3 database (fix forward); `BroadcastChannel` (Stage 5) remains excluded.
- **Previously accepted residual risks unchanged:** manual screen-reader testing (LR-04) and physical-device testing (LR-03) were not performed and remain preview-stage residual risk accepted by the owner; production security-header verification (LR-05) remains a deferred deployment-acceptance gate. Automated axe checks do not establish WCAG 2.2 AA conformity.

## 12. Confirmation that main was not modified

`main` and `origin/main` remained `f798030b98231e469da8209d4882f5f701f78a28` throughout. No commit, merge, push or other change was made to `main`.

## 13. Confirmation of no protected Git or release operation

Work was performed only on `progress` with ordinary commits and a fast-forward push to `origin/progress`. No force push, rebase, reset, history rewrite, merge to `main`, tag, release or deployment was performed. No hosting, domain, production-header or HSTS configuration was changed, and no dependency was added.

## 14. Owner acceptance statement

Implementation completion and agent verification **do not constitute owner acceptance**. WO-06, WO-06A and WO-06A.1 await independent owner review. Nothing here describes the work as owner-accepted, approved for release or deployed.
