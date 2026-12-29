# WO-06A.2 — Recovery Dismissal and Cancellation Fencing: Implementation Completion Report

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-06A.2 — Recovery Dismissal and Cancellation Fencing (2026-12-29)
**Implementation branch:** `progress`
**Stable branch:** `main`, unchanged at `f798030b98231e469da8209d4882f5f701f78a28`
**Parent work:** `docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md`, `docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md`, `docs/reports/WO-06A.1-IMPLEMENTATION-COMPLETION-REPORT.md`
**Status:** Corrective implementation complete and agent-verified; **awaits owner review**. WO-06, WO-06A, WO-06A.1 and WO-06A.2 are not owner-accepted. Owner acceptance is not claimed.

---

## 1. Work-order objective and disposition

The work order asked for three narrow correctness corrections on `progress`:

1. **Defect A:** make `Not now` cancel a pending recovery review so a late completion cannot reopen the prompt.
2. **Defect B:** make `Keep editing here without autosave` cancel a pending `Load latest draft` operation so a late completion cannot adopt the stored draft, replace the editor or install a session.
3. **Defect C:** make `Cancel` cancel a pending `Review saved record` operation so a late completion cannot update the saved baseline, dirty state or status.

The work order also required all generic dialog close routes (header close, Escape, backdrop) to use the same cancellation behaviour, protected mutation phases to show consistent non-dismissible behaviour, and deterministic browser regression coverage.

**Disposition: implemented and verified locally.** All three defects are corrected, documented and covered by eight new deterministic browser tests. No R1 protocol, schema, migration, epoch/revision/owner-token rule, export/import contract, CSP, service-worker, domain, dependency or product-feature change was made. No new technology or service was added.

## 2. Verified starting progress and main commits

Verified live before work (`git fetch origin`, clean tree, branch `progress`):

- `progress` (local and `origin/progress`): `9d9cb5d86817edb6549e97d86903cde4ec179a63`
- `main` (local and `origin/main`): `f798030b98231e469da8209d4882f5f701f78a28`
- WO-06 implementation baseline `bc29203208640ab498fa45e4497e608594601522` is an ancestor of `progress`.
- `progress` contained the published WO-06, WO-06A and WO-06A.1 commits with no divergence.

Both branch refs matched the work order exactly. No reset, rebase, force push, history rewrite, merge into `main`, tag, release, deployment, hosting, DNS or security-header change occurred.

## 3. Final progress commit SHAs

- Implementation, tests and living-documentation commit: `39008615788539480a09499c9440a79b9cdb0906`
- Report commit: the commit that adds this report; it is the final `progress` head. Its exact SHA is verified against `origin/progress` and reported in the final response, because a commit cannot contain its own hash. The parent of the report commit is the implementation commit above.

After publication, `origin/progress` was verified at the report commit, `origin/main` remained `f798030b98231e469da8209d4882f5f701f78a28`, the WO-06 baseline and earlier work-order heads are ancestors, and the push was a fast-forward without divergence.

## 4. Exact files changed

- `src/features/log/LogScreen.tsx`: added the synchronous `invalidatePendingAction()` cancellation helper; `handleNotNow` now invalidates before changing prompt state; added `dismissRecordConflict` for the saved-record conflict dialog's `Cancel` and `onClose`; added `dismissReviewDialog` for `Keep editing here without autosave` and the draft-review dialog's `onClose`; connected the prompt dialog's `closeDisabled` to `promptBusy`.
- `src/components/ui/Dialog.tsx`: added the optional `closeDisabled` prop. When true, the header close control is disabled and Escape and backdrop dismissal are ignored. Default behaviour for all other dialogs is unchanged.
- `src/app/AppState.tsx`: awaits the development/test-only adoption barrier before `repo.adoptDraft`.
- `src/app/testSaveBarrier.ts`: added the development/test-only `__gekkabijinTestAdoptBarrier` alongside the existing Save, draft-write, record-read and invalid-discard barriers.
- `tests/e2e/draft-durability.spec.ts`: added eight deterministic WO-06A.2 tests and their helpers; existing tests unchanged apart from the local `BarrierName` type extension.
- `README.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/STORAGE-AND-OFFLINE.md`, `docs/TEST-PLAN.md`, `docs/README.md`, `docs/HANDOFF.md`, `docs/future-plan/PROGRESS-LOG.md`: living documentation updated to the corrected cancellation behaviour, test counts and report link.
- `docs/reports/WO-06A.2-IMPLEMENTATION-COMPLETION-REPORT.md` (new): this report.

No change to `src/storage/*`, schema version 3, migrations, `src/domain/*`, export/import format, CSP, `public/_headers`, service worker, `package.json`/`package-lock.json`, or any historical report.

## 5. Defect A — Not now root cause, correction and test evidence

**Root cause:** `handleReviewDeferred()` starts an operation generation and calls `refreshPromptState()`, but `handleNotNow()` only closed the prompt and changed `slotMode`. It did not advance the operation generation. A pending recovery classification refresh could therefore still pass `isActionCurrent()` after the user chose `Not now` and reopen the prompt, update the prompt error/classification state and replace editor/baseline state. The same gap existed wherever the prompt stayed open during a pending refresh (for example, the conflict-refresh path after a failed Restore or Discard adopted the draft with a conflict: `refreshPromptState(message, action)` runs while the prompt is open and `promptBusy` is already false).

**Correction:** `handleNotNow()` now calls `invalidatePendingAction()` **before** `setPromptOpen(false)`, `setPromptError(null)` or any `setSlotMode(...)`. The prompt dialog's `onClose` is the same `handleNotNow` handler, so the explicit `Not now` button, header close, Escape and backdrop all take the same cancellation path. When the pending `refreshPromptState` continuation resumes after its `getDraft` or `refreshRecord` await, `isActionCurrent()` is false and it returns before changing the UI, prompt, conflict, error, status, busy state, editor or storage. The date remains in the intended `deferred` read-only state with its stored draft, base snapshot, saved record and revision/fence untouched. A later deliberate `Review draft` starts a new generation and works normally.

**Busy phase:** `Restore draft` and `Discard draft` are protected mutation phases (`promptBusy`). During them, `Not now` is disabled, the Dialog header close control is disabled, and Escape and backdrop are ignored, so all routes are consistent and no apparently functional control silently does nothing.

**Test evidence:**

- `WO-06A.2 Not now cancels a pending recovery review and keeps the date deferred` — starts a pending recovery classification refresh while the prompt is open (by holding `adoptDraft` and forcing an adoption conflict with an externally advanced draft revision, then holding the follow-up authoritative read), clicks `Not now` while the read is held, releases it, waits for the read-complete marker, and asserts: no dialog reopens, `data-slot-mode="deferred"`, editor disabled, `Review draft` visible, no alert, default deferred status, and both `drafts` and `records` byte-identical to before cancellation. A later `Review draft` reopens the prompt normally.
- `WO-06A.2 recovery prompt header close, Escape and backdrop cancel a pending recovery review` — runs the same pending-review cancellation through all three generic close routes and asserts the same deferred state and unchanged storage each time.
- `WO-06A.2 protected Restore keeps every dismissal route closed until the mutation finishes` — holds Restore at the adoption barrier; asserts `Not now` and header close are disabled, Escape and a backdrop click leave the dialog open; releasing the barrier completes Restore and shows the recovered draft.

**Reachability note:** in the current UI, `Review draft` from the deferred state opens the prompt only after its classification read completes, so `Not now` cannot be clicked while that specific deferred-state read is pending (no dialog is open). The reachable form of the same defect is the pending recovery classification refresh while the prompt is open, which the tests above exercise; the shared `handleNotNow` cancellation applies to the deferred review action as well.

## 6. Defect B — Keep editing root cause, correction and test evidence

**Root cause:** `handleLoadLatestDraft()` captured an operation generation and checked it after `refreshRecord` and after `adoptDraft`, but the draft-review dialog's `Keep editing here without autosave`, header close, Escape and backdrop handlers only called `setReviewOpen(false)`. They did not advance the operation generation or clear the pending busy state. After release, the pending handler could pass `isActionCurrent()`, call `adoptDraft`, install the returned fence, create a new session, replace the editor text and baseline, close dialogs and set status/busy state after the user had explicitly chosen Keep editing.

**Correction:** added `dismissReviewDialog()`. It calls `invalidatePendingAction()` first, then closes the dialog and clears review loading, `promptBusy` and `promptError`. It is used by both `Keep editing here without autosave` and the review dialog's `onClose` (header close, Escape, backdrop). The pending `handleLoadLatestDraft` checks `isActionCurrent()` after the authoritative read and again after `adoptDraft`; a cancelled operation returns before `adoptDraft` when cancellation happens during the read, and returns without installing the result when cancellation happens after the adoption call has started. Affirmative handlers (`Load latest draft`, `Show saved record`, successful `Review saved record`) close their dialogs programmatically via state setters and do **not** call the dismissal helper, so their own closure does not invalidate their result. A later deliberate `Review latest draft` / `Load latest draft` starts a new generation and works normally.

**Test evidence:**

- `WO-06A.2 Keep editing cancels a pending Load latest draft and a newer review is not invalidated` — creates a cross-window draft conflict, holds the Load latest draft authoritative read at `__gekkabijinTestRecordReadBarrier`, clicks `Keep editing here without autosave`, starts a newer `Review latest draft` while the old read is still held, releases the old read and waits for the marker, then asserts the newer dialog stays open, no `Loaded the latest stored draft.` status appears, the editor still holds the local text, the local draft-conflict status remains, and `drafts`/`records` are unchanged. It then completes the newer `Load latest draft` and verifies the stored draft loads normally.
- `WO-06A.2 draft-review header close, Escape and backdrop cancel a pending Load latest draft` — repeats the held-read cancellation through all three generic close routes and asserts the dialog closed, editor text unchanged, no load status and unchanged `drafts`/`records` each time.
- `WO-06A.2 Keep editing during an adoption in progress does not install the result and keeps the stored draft recoverable` — holds `adoptDraft` at `__gekkabijinTestAdoptBarrier`, clicks Keep editing, releases the barrier, waits for the committed revision, and asserts the editor still holds the local text, no default-status or load-status change, no session replacement, the record is unchanged, and the stored draft keeps its content and base while only revision and owner token advanced. It then recovers the draft through the normal `Review latest draft` → `Load latest draft` path.

## 7. Defect C — Cancel saved-record review root cause, correction and test evidence

**Root cause:** `handleReviewSavedRecord()` captured an action and awaited `refreshRecord(date)`, but the saved-record conflict dialog's `Cancel`, header close, Escape and backdrop handlers only cleared `recordConflict` and `recordConflictError`. They did not invalidate the action. A later successful read could still update `savedDraft`, `draftDirty`, status and conflict state after the user cancelled.

**Correction:** added `dismissRecordConflict()`. It calls `invalidatePendingAction()` first, then clears `recordConflict` and `recordConflictError`. Both the explicit `Cancel` button and the dialog's `onClose` use it, covering header close, Escape and backdrop. A cancelled `handleReviewSavedRecord` returns at `isActionCurrent(action)` after its read without updating the saved baseline, dirty state, editor text, status, error or conflict UI, and without mutating the draft or its base snapshot. WO-06A.1 read-failure behaviour is preserved when the action is not cancelled: the dialog stays open with the explicit error, conflict state and draft intact. A later deliberate `Review saved record` starts a new generation and works normally.

**Test evidence:**

- `WO-06A.2 Cancel cancels a pending saved-record review and keeps the draft intact` — opens the saved-record conflict dialog, holds `Review saved record`'s authoritative read, clicks `Cancel`, releases the read, waits for the marker, and asserts the dialog stays closed, editor text and enabled state unchanged, no alert, no `Showing the saved record as it now is.` status, the normal status hint, and `drafts`/`records` unchanged. It then repeats Save → conflict → `Review saved record` without a hold and verifies the normal review status and intact draft.
- `WO-06A.2 saved-record conflict header close, Escape and backdrop cancel a pending Review saved record` — repeats the held-read cancellation through all three generic close routes with the same assertions, then verifies a later deliberate review still works.

## 8. Complete dismissal-path matrix

| Dialog | Explicit dismissal action | Header close (X) | Escape | Backdrop | Behaviour when cancelled | Affirmative close |
|---|---|---|---|---|---|---|
| Recovery prompt (`Recover unsaved draft?` / `Saved record changed` per-date prompt) | `Not now` → `handleNotNow` | `onClose={handleNotNow}`; X disabled while `promptBusy` | `Dialog` Escape → `onClose` → `handleNotNow`; ignored while `promptBusy` | `Dialog` backdrop → `onClose` → `handleNotNow`; ignored while `promptBusy` | Invalidates pending review/refresh; stays deferred/read-only; later completion returns | `Restore draft` / `Discard draft` close programmatically via `enterFreeSlot`; busy phase disables all dismissal routes |
| Draft-review dialog (`Draft changed in another window`) | `Keep editing here without autosave` → `dismissReviewDialog` | `onClose={dismissReviewDialog}` | `Dialog` Escape → `onClose` → `dismissReviewDialog` | `Dialog` backdrop → `onClose` → `dismissReviewDialog` | Invalidates pending `openReviewLatest` / `handleLoadLatestDraft`; clears review loading and prompt busy; closes; later completion returns | `Load latest draft` and `Show saved record` close with `setReviewOpen(false)` without cancelling their own result |
| Saved-record conflict dialog (`This day was changed in another window`) | `Cancel` → `dismissRecordConflict` | `onClose={dismissRecordConflict}` | `Dialog` Escape → `onClose` → `dismissRecordConflict` | `Dialog` backdrop → `onClose` → `dismissRecordConflict` | Invalidates pending `handleReviewSavedRecord`; clears conflict/error; later completion returns | `Overwrite with my draft` closes via handler and keeps its own action; successful review closes via handler |
| Startup recovery list (`Unsaved drafts found`, separate component) | `Not now` / `Review draft` / `Discard` | Existing `onClose` closes list | Existing `onClose` | Existing `onClose` | No pending Log review exists in this component; unchanged | Review opens Log; Discard keeps its existing flow |

`Dialog.tsx` Escape, backdrop and header close all invoke the same `onClose` callback (with `closeDisabled` guarding Escape/backdrop and disabling the header button). The tests for each generic route verify the real event path, not only the shared callback.

## 9. Action-generation and cancellation architecture

- `AsyncAction` already captures `{ date, token, seq }` at the start of each asynchronous action (`beginAction()`): active date, load generation and `actionSeqRef` operation generation.
- `isActionCurrent(action)` requires all three values to still match. `isLoadCurrent(token, date)` remains the date+load check for the load effect and reload path.
- New in WO-06A.2: `invalidatePendingAction()` synchronously advances `actionSeqRef.current`. Each dismissal handler calls it **before** closing the dialog or changing prompt/dialog state. The pending operation's next post-await check fails and it returns without performing any subsequent UI, session or storage-side effect.
- `refreshPromptState(message, inheritedAction)` still inherits the caller's action generation, so a nested refresh remains one user action. A dismissal advances the generation once and invalidates the whole chained operation.
- **Independent actions:** the Log recovery/review UI has a single active async operation generation; `beginAction()` already supersedes any older operation on the same screen, and the existing WO-06A.1 design treats newer user actions as invalidating older ones. Dismissing one dialog therefore targets the only pending Log recovery action; there are no concurrent independent Log recovery operations that must stay alive together. Separate dates/loads and the separate startup `LogRecoveryDialog` do not share this generation.
- **Stale completion rejection:** every asynchronous continuation checks `isActionCurrent(action)` after each await and returns before UI updates, session creation/replacement, adoption, discard, reload, error display, busy clearing or storage calls. Date-change and unmount fencing from WO-06A.1 is unchanged (`loadTokenRef`, `logDateRef`, cleanup increments).
- **Affirmative action distinction:** only user dismissal handlers call `invalidatePendingAction()`. Handlers that close a dialog to carry out a user's affirmative choice use state setters directly (or run after the result they own) and keep their result.

## 10. Adoption transaction already in progress when cancellation occurs

The storage protocol is unchanged. `repo.adoptDraft()` performs its epoch, revision and owner-token checks and writes the new active row inside one IndexedDB readwrite transaction. An IndexedDB transaction already issued cannot be reliably cancelled from the UI; this work does not claim that cancelling the UI action rolls back a committed adoption.

Exact behaviour:

1. **Cancellation before the adoption call starts** (for example during the authoritative record read, or at the development-only adoption barrier before `repo.adoptDraft` is called): the handler sees `isActionCurrent(action) === false` after its await and returns. In production the adoption is not started at all in the read-pending case.
2. **Cancellation while the adoption call/transaction is already in progress:** the transaction may commit. Its revision advances by one, a new owner token and `ownerSessionId` are stored, and `ownerToken`/`updatedAt` change; the stored draft content and base snapshot are unchanged. When the promise returns, `handleLoadLatestDraft` checks `isActionCurrent(action)`, sees cancellation and returns **before** `createSession`, `setDraft`, `setSavedDraft`, `draftBaseRef` assignment, `setRecovered`, `setReviewOpen`, status or busy updates. The editor stays on the user's local text, the local draft remains unsaved, and the local session keeps its old fence.
3. **Recoverability:** the committed stored draft is still an active row with its original content and base. The normal recovery mechanisms remain available: reloading/opening the date shows the recovery prompt, or `Review latest draft` → `Load latest draft` adopts the current revision and loads it. A later local autosave from the old session may report a draft conflict, which is the existing explicit conflict path, not silent data loss.

**Test boundary:** the deterministic adoption test holds `adoptDraft` at `__gekkabijinTestAdoptBarrier` before `repo.adoptDraft`, cancels with Keep editing, releases the barrier so the adoption commits, observes the revision increase, then checks the rejected result and recovery. This exercises the returned-result rejection and committed-storage behaviour without pretending an issued transaction can be rolled back. A barrier after transaction issuance was not added because it would not change the semantics and would not make the transaction cancellable.

## 11. Deterministic test design and assertions

All tests are in `tests/e2e/draft-durability.spec.ts`. They use the existing development/test-only barrier architecture and state polling; no arbitrary sleeps, timing guesses or retries are used (`retries: 0`, `fullyParallel: false`, two workers).

Helpers added: `bumpStoredDraftRevision` (simulates another window advancing the draft revision for an adoption conflict), `startPendingRecoveryReview` (holds adoption, forces conflict, holds the follow-up read), `dismissViaRoute` (header close button, Escape key, or backdrop corner click) and the `__gekkabijinTestAdoptBarrier` barrier name in the test `BarrierName` type.

New tests (8):

1. `WO-06A.2 Not now cancels a pending recovery review and keeps the date deferred`
2. `WO-06A.2 Keep editing cancels a pending Load latest draft and a newer review is not invalidated` (also covers Test 5: old completion released after a newer deliberate review starts does not close or alter the newer dialog/state; newer Load latest then succeeds)
3. `WO-06A.2 Cancel cancels a pending saved-record review and keeps the draft intact`
4. `WO-06A.2 recovery prompt header close, Escape and backdrop cancel a pending recovery review`
5. `WO-06A.2 draft-review header close, Escape and backdrop cancel a pending Load latest draft`
6. `WO-06A.2 saved-record conflict header close, Escape and backdrop cancel a pending Review saved record`
7. `WO-06A.2 Keep editing during an adoption in progress does not install the result and keeps the stored draft recoverable`
8. `WO-06A.2 protected Restore keeps every dismissal route closed until the mutation finishes`

Assertions include: no dialog reopens; new dialogs stay open after stale completions; editor text unchanged; no late error/status/busy/load message; deferred/read-only state preserved; local draft conflict state preserved; no replacement session; `drafts` and `records` byte-identical where no storage transaction should start; committed adoption only advances fence metadata while keeping content/base; later deliberate actions work; and all three generic close routes are exercised for each affected dialog.

## 12. Full validation commands and results

All results are **agent-run locally** on Windows Git Bash (Node v26.15.1) in `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`. No GitHub Actions workflow exists in this repository, so there is no GitHub CI result. `playwright.config.ts` has `retries: 0`; no test is skipped or retried.

| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` | 0 | Passed |
| `npm run typecheck:tests` | 0 | Passed |
| `npm run test:unit` | 0 | 25 test files, 488 tests passed |
| `npm run build` | 0 | Passed; `dist/` built |
| `CI=1 npm run test:e2e` | 0 | **450 passed, 0 failed** (75 tests × 6 projects; 14.7 m) |
| `npm run audit:stage-g` | 0 | 46 axe states, 0 violations (0 serious/critical); 94 responsive checks, 0 horizontal overflow; 4/4 dialogs and 2/2 update-dialog checks at 320 px; network 40 requests, 0 external, 0 personal-data URLs, 0 console warnings/errors, 0 page errors; cache 1 cache/23 entries clean; offline record visible=true |
| `node scripts/verify-docs.mjs` | 0 | `Documentation consistency: ALL CHECKS PASSED` (36 required documents, 31 asset files, 21 living documents) |
| `node scripts/verify-spec-examples.mjs` | 0 | `ALL CHECKS PASSED (1111 checks)` |

An intermediate focused run of the first seven new tests on desktop Chromium passed 7/7 before the eighth test was added; the final full run includes all eight.

No warning, retry, skipped test or flaky result occurred in the final E2E run. The audit run had zero console warnings/errors and zero page errors.

## 13. Production-build check for test-only code

`src/app/testSaveBarrier.ts` guards every barrier and the completion marker with `import.meta.env.DEV`; outside development the functions return immediately. WO-06A.2 adds `__gekkabijinTestAdoptBarrier` alongside the existing Save, draft-write, record-read and invalid-discard barriers and the record-read completion marker. The barriers add no persistence, network activity, user-facing control or production behaviour and are not reachable from the UI or schema.

Verification performed after `npm run build`:

- `grep -rl "__gekkabijinTest" dist` → no matches (`none`).

## 14. Known limitations, untested paths and residual risks

- **No GitHub Actions:** all test results are local agent-run results, not CI.
- **Work-order Test 1 literal sequence:** as noted in §5, the current UI does not show a clickable `Not now` while the deferred-state `Review draft` read is pending, because the prompt opens only after that read completes. The reachable pending-prompt review path is tested; the shared `Not now` handler also invalidates any pending deferred review if a prompt is open. This is a UI-reachability limitation of the literal test sequence, not an uncancelled handler.
- **Adoption transaction already issued:** an IndexedDB transaction cannot be rolled back by UI cancellation. The test covers cancellation at the adoption call boundary and documents that a committed adoption keeps the stored draft recoverable while its result is rejected. No attempt is made to simulate transaction rollback.
- **R0 sensitivity run not performed as a separate baseline build** (unchanged from earlier work orders): the new tests rely on test-only barriers and APIs not present at the WO-06 baseline.
- **Barrier scope:** barriers and the completion marker exist only in development/test builds and are absent from the production build (`dist/` checked).
- **Busy phase:** during Restore/Discard protected mutation phases all prompt dismissal routes are intentionally unavailable until the mutation finishes or fails; the UI now shows this consistently (disabled controls; ignored Escape/backdrop).
- **Durability/privacy/downgrade limits unchanged:** drafts are local and unencrypted with no automatic expiry; edits inside the 500 ms debounce window, a crash before a transaction commits, storage eviction, cleared site data and private windows can still lose drafts; a v2 build cannot open a v3 database (fix forward); `BroadcastChannel` (Stage 5) remains excluded.
- **Previously accepted residual risks unchanged:** manual screen-reader testing (LR-04) and physical-device testing (LR-03) were not performed and remain preview-stage residual risk accepted by the owner; production security-header verification (LR-05) remains a deferred deployment-acceptance gate. Automated axe checks do not establish WCAG 2.2 AA conformity.

## 15. Confirmation that main was not modified

`main` and `origin/main` remained `f798030b98231e469da8209d4882f5f701f78a28` before, during and after this work. No commit, merge, push or other change was made to `main`.

## 16. Confirmation of no protected Git or release operation

Work was performed only on `progress` with ordinary commits and a fast-forward push to `origin/progress`. No force push, rebase, reset, history rewrite, merge to `main`, tag, release or deployment was performed. No hosting, domain, production-header or HSTS configuration was changed, and no dependency was added.

## 17. Owner acceptance statement

Implementation completion and agent verification **do not constitute owner acceptance**. WO-06, WO-06A, WO-06A.1 and WO-06A.2 await independent owner review. Nothing here describes the work as owner-accepted, approved for release or deployed.
