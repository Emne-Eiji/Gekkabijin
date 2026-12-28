# WO-06A — Draft Race Verification and Recovery Freshness: Implementation Completion Report

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-06A — Draft Race Verification and Recovery Freshness (2026-12-28)
**Implementation branch:** `progress`
**Stable branch:** `main`, unchanged at `f798030b98231e469da8209d4882f5f701f78a28`
**Design authority:** `docs/reports/WO-06D-LOG-DRAFT-DURABILITY-DESIGN.md`, Revision R1 (commit `e5ee41eb1fb7093d85548228166b6a8884868846`)
**Parent work:** `docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md`, `docs/reports/WO-06-OWNER-DECISIONS.md`
**Status:** Follow-up implementation complete and agent-verified; **awaits owner review**. Neither WO-06 nor WO-06A is owner-accepted. Owner acceptance is not claimed.

> **Follow-up (WO-06A.1, 2026-12-28):** a narrow corrective follow-up closes the
> two WO-06A review defects: the stale saved-record fallback in Review saved
> record and inconsistent asynchronous recovery fencing. It is recorded in
> `docs/reports/WO-06A.1-IMPLEMENTATION-COMPLETION-REPORT.md`. This original
> WO-06A report is preserved as historical record; the R1 protocol, schema and
> debounce are unchanged by the follow-up.

---

## 1. Authorization and verified starting refs

Verified live before any work (working tree clean):

- `progress` (local and `origin/progress`): `bc29203208640ab498fa45e4497e608594601522`
- `main` (local and `origin/main`): `f798030b98231e469da8209d4882f5f701f78a28`

Both refs matched the authorization exactly. No reset, rebase, force push, history rewrite, merge into `main`, tag, release, deployment, hosting, DNS or security-header change occurred. No dependency was added. The approved R1 storage model, schema version 3, migrations, epoch/revision/owner-token rules, 500 ms autosave debounce and all existing recovery/Save/Discard/overwrite/deletion/import semantics are unchanged. `BroadcastChannel` (Stage 5) remains excluded. The owner has not accepted WO-06 or WO-06A.

## 2. Implementation commit(s)

- Implementation, tests and living-documentation commit: `46fa3bc6fc6c5ffb10ef81d719f2715ffdbf3e31`
- Report commit: the commit that adds this report; it is the final `progress` head and its exact SHA is verified against `origin/progress` and reported in the final response.

## 3. Exact files changed

- `src/app/testSaveBarrier.ts` (new): development/test-build-only deterministic barriers.
- `src/app/AppState.tsx`: awaits the Save barrier before `repo.saveRecordAndClearDraft` and the draft-write barrier before `repo.putDraft` (both immediate no-ops outside `import.meta.env.DEV`).
- `src/features/log/LogScreen.tsx`: authoritative saved-record read before recovery classification, honest read/error states, fresh baseline on restore/discard, token-guarded async results, deferred `Review draft` reclassification.
- `tests/e2e/draft-durability.spec.ts`: two pending-debounce D-20 race tests, one D-21 deferred-Save UI test, one long-lived-tab regression test, one record-read-failure test; existing tests unchanged.
- `README.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/STORAGE-AND-OFFLINE.md`, `docs/TEST-PLAN.md`, `docs/README.md`, `docs/HANDOFF.md`, `docs/future-plan/PROGRESS-LOG.md`: living documentation updated for the verified recovery-freshness behaviour and test coverage.
- `docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md`: follow-up link added; original WO-06 report preserved as historical record.
- `docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md` (new): this report.

No change to `src/storage/*`, schema, migrations, domain, export/import format, CSP, service worker, `public/_headers`, `package.json`/lockfile, existing `draft-guard.spec.ts` or `update.spec.ts`.

## 4. Scope A and B — D-20 pending-debounce Save and Discard races

Both tests are browser-level, two-page Playwright scenarios in `tests/e2e/draft-durability.spec.ts`. Both pages open the same date and establish sessions from the same initial draft fence (no slot for the date). Page B edits so its 500 ms debounce schedules an autosave; a deterministic per-page barrier holds that autosave before its IndexedDB transaction. Only after Page A's explicit Save or Discard has committed in IndexedDB is Page B's pending write released, so its stale-fence transaction is attempted against the new tombstone. No arbitrary sleeps coordinate the race; storage is observed by polling IndexedDB state and the barrier is released only after the stored record/tombstone assertions pass.

**Barrier choice:** Playwright's fake clock (`page.clock`) is installed for the whole `BrowserContext`, so pausing or advancing it would freeze Page A as well and could not hold only Page B's pending debounce. The work order allows "another deterministic barrier"; the per-page development-build window barrier (`__gekkabijinTestDraftWriteBarrier`, read only when `import.meta.env.DEV` is true) holds Page B's pending write before its storage transaction and is absent from production builds (verified: no `__gekkabijinTest` string in `dist/` after `npm run build`).

### D-20 Save race test

Name: `D-20 pending-debounce Save race: page B autosave after page A saved conflicts and does not recreate the draft`

Proves:

- Page B's edit has a pending autosave held before its transaction; no draft is stored from it.
- Page A commits a draft, then explicitly **Save record**; the record is written and the slot advances from active to a cleared tombstone at a higher revision in the same transaction.
- After release, Page B's write receives `DRAFT_CONFLICT`: Page B shows the conflict status ("changed in another window", text "in this window only and are not yet stored") and does not recreate an active draft.
- The cleared tombstone keeps the exact revision Page A produced and the saved record (verified directly through IndexedDB) is byte-for-byte unchanged by Page B's delayed write.
- Page B requires explicit resolution: **Review latest draft** opens the "Draft changed in another window" dialog and reports the draft is no longer stored; no text from Page B is stored.

### D-20 Discard race test

Name: `D-20 pending-debounce Discard race: page B autosave after page A discarded conflicts and does not recreate the draft`

Proves:

- Page B's edit has a pending autosave held before its transaction; the date has no record and no draft slot.
- Page A commits a draft, then explicitly discards it (Close → "Discard unsaved draft?" → "Discard draft and continue"), producing a cleared tombstone at a higher revision.
- After release, Page B's delayed write receives `DRAFT_CONFLICT` with the accurate conflict status and recreates no active draft.
- The cleared tombstone revision is unchanged; IndexedDB holds no DayRecord for the date and the other date's record is unchanged (no DayRecord was created or modified).
- Page B requires explicit resolution and the review dialog reports the draft is no longer stored.

The existing D-20 import-replace and full-deletion coverage in the same file is retained unchanged.

## 5. Scope C — D-21 deferred Save at the UI level

Name: `D-21 deferred Save holds busy state until the storage transaction is released`

**Seam design:** `src/app/testSaveBarrier.ts` provides a narrow development/test-only barrier (`window.__gekkabijinTestSaveBarrier`). `AppState.saveRecordAndClearDraft` awaits it immediately before `repo.saveRecordAndClearDraft`. The barrier is guarded by `import.meta.env.DEV`: in the production build Vite replaces the flag with `false`, the function returns immediately and the build minifier removes the hook code. `npm run build` followed by searching `dist/` for `__gekkabijinTest` found no match, so the hook is absent from production builds. The barrier adds no network behaviour, telemetry, persistence or user-visible control and is not reachable from the application UI.

**Deterministic synchronization:** the test installs the barrier, clicks **Save record**, and polls until the barrier reports it is held (the Save has reached the gate before its storage transaction). It then releases the barrier explicitly; there are no sleeps.

**Assertions while held:**

- editor `.log-editor` has `aria-busy="true"`;
- the status text is visibly "Saving…";
- **Save record** and **Delete record** are disabled;
- the editor fieldset and the notes field are disabled;
- the pending active draft remains intact in IndexedDB with its text, and the saved record is still the old baseline.

**Assertions after deterministic release:**

- status becomes "Saved on this device.";
- `aria-busy` is removed, Save and the fieldset/notes are enabled again;
- the record is written with the draft text and the draft slot becomes a cleared tombstone.

The existing failure-path D-21 test is retained unchanged: an injected `QuotaExceededError` on the `records` store leaves the draft stored and in memory, shows the error and re-enables editing. Existing unit-level deferred-promise tests are unchanged.

## 6. Scope D — Fresh authoritative record before recovery classification

`src/features/log/LogScreen.tsx` no longer classifies a stored active draft against the possibly stale `records` array from `AppState`:

- **Initial per-date inspection:** after `getDraft` returns an active slot, `refreshRecord(logDate)` reads the current saved record through the repository boundary; on success `AppState` updates its records state and the prompt kind is chosen by comparing the stored draft's original base snapshot with that fresh record ("Recover draft?" versus "Saved record changed"). The editor's saved baseline display also uses the fresh record.
- **Prompt refresh/reclassification paths:** `refreshPromptState` (adoption/discard conflicts), `handleReloadDate`, and the invalid-row discard re-read path all fetch the fresh saved record before classifying. The deferred-state **Review draft** button now calls `refreshPromptState` so reopening the prompt re-reads slot and record instead of reusing an old classification.
- **Restore / load-latest / show-saved / discard-to-editor paths:** `handleRestore` uses the fresh record captured when the prompt was classified as the editor baseline; `handleLoadLatestDraft`, `handleDiscardStoredDraft`, `handleDiscardInvalid` and `handleShowSavedRecord` read the fresh record through `refreshRecord` instead of silently falling back to the stale in-memory record.
- **Failed authoritative read:** an honest error card is shown, the prompt is closed, the editor stays disabled, the stored draft is left untouched and no recovery decision is possible. There is no silent fallback to stale in-memory data.
- **Async protection:** results are checked against the existing `loadTokenRef` request/generation token after each await, so a date change or unmount discards stale completions.
- **Base snapshot preserved:** the stored draft's `row.base` is never replaced by the fresh record. `draftBaseRef` is set from `promptRow.base` on Restore, so saving a restored draft against a changed record still yields the explicit saved-record conflict/overwrite flow.
- No DayRecord is written during inspection or recovery; no cycle, medical boundary or record semantics changed.

## 7. Scope E — Long-lived-tab regression

Name: `WO-06A long-lived tab classifies a stored draft against the fresh saved record`

Proves:

- Page A loads the saved record ("saved base") and stays on the same document through the whole test (a document marker is set and verified intact after Page B's change and at the end — Page A is not reloaded after the change).
- Page A creates a draft and lets its autosave commit before Page B's change.
- Page B changes the saved record through the normal Settings import merge path (explicit override for the date; draft slot and epoch preserved).
- Without reloading Page A, Page A reviews the stored draft from its startup recovery list and gets the **"Saved record changed"** prompt, not the ordinary "Recover unsaved draft?" prompt — proving the classification used the fresh repository read, not Page A's stale in-memory record.
- The stored DayRecord is not modified by inspection or by restoring the draft; the restored draft remains explicitly unsaved ("Recovered unsaved draft — not saved").
- Saving the restored draft shows the normal "This day was changed in another window" conflict dialog; **Overwrite with my draft** then writes the draft explicitly and clears the slot.

Additional Scope D verification test:

Name: `WO-06A recovery classification shows an honest error and leaves the stored draft untouched if the record cannot be read`

Injects a failure only on `records` reads, reviews the stored draft, and proves the honest error card is shown, no recovery or conflict prompt appears, the editor is disabled, and the stored draft and saved record are untouched.

## 8. Validation results

All results below are **agent-run locally** on Windows Git Bash (Node v26.15.1) in `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`. No GitHub Actions workflow exists in this repository, so there is no GitHub CI result.

| Command | Exact result | Exit |
|---|---|---|
| `npm run typecheck` | Passed | 0 |
| `npm run typecheck:tests` | Passed | 0 |
| `npm run test:unit` | Passed: 25 test files, 488 tests | 0 |
| `npm run build` | Passed; `dist/` built; no `__gekkabijinTest` string in `dist/` | 0 |
| `CI=1 npm run test:e2e` | 378 passed, 0 failed (63 tests × 6 projects; 12.8 m) | 0 |
| `npm run audit:stage-g` | Passed: 46 axe states, 0 violations (0 serious/critical); 94 responsive checks, 0 horizontal overflow; 4/4 dialogs fit and 2/2 update-dialog checks at 320 px; 40 requests, 0 external, 0 personal-data URLs; cache 1 cache/23 entries/0 personal data/0 non-same-origin; offline record visible=true | 0 |
| `node scripts/verify-docs.mjs` | Passed: `Documentation consistency: ALL CHECKS PASSED` | 0 |
| `node scripts/verify-spec-examples.mjs` | Passed: `ALL CHECKS PASSED (1111 checks)` | 0 |

E2E suite detail: the final full run includes all six configured projects (desktop and mobile Chromium, Firefox and WebKit). The suite is 63 tests × 6 projects = 378 tests. An intermediate targeted run of only the five new tests across six projects had 29 passed and 1 desktop-WebKit failure where the browser context closed at `newPage` before any test step (the known WebKit parallel-load browser-process exit recorded in WO-05B); that single test passed on an immediate rerun, and the final full-suite run above is the authoritative result. No test is skipped or retried by configuration (`retries: 0`).

## 9. Not-run checks and known limitations

- **No GitHub Actions:** no workflow exists; all test results are local agent-run results, not CI.
- **R0 sensitivity run still not performed as a separate baseline build** (unchanged from WO-06): the new tests target APIs, UI and development-build barriers absent at the WO-06 baseline, so a separate baseline worktree execution was not run. This remains a not-run check for owner review.
- **Barrier scope:** the two test barriers exist only when `import.meta.env.DEV` is true (development/test builds). They are not present in the production build (`dist/` checked) and add no network, telemetry, persistence or user control.
- **Clock choice:** Playwright's fake clock is per `BrowserContext`, which is shared by both windows holding the same IndexedDB database; pausing it would freeze both windows. The per-page development barrier was used as the deterministic barrier for the pending-autosave races.
- **Durability/privacy/downgrade limits unchanged from WO-06:** edits in the 500 ms debounce window, a crash before a transaction commits, storage eviction, cleared site data and private windows can still lose drafts; drafts are local and unencrypted with no automatic expiry; cleared tombstones and the epoch remain until full deletion; a v2 build cannot open a v3 database (fix forward); Stage 5 `BroadcastChannel` remains excluded.
- **Previously accepted residual risks unchanged:** manual screen-reader testing (LR-04) and physical-device testing (LR-03) were not performed and remain preview-stage residual risk accepted by the owner; production security-header verification (LR-05) remains a deferred deployment-acceptance gate. Automated axe checks do not establish WCAG 2.2 AA conformity.
- **No deployment, tag, release or merge** occurred; nothing was pushed to `main`.

## 10. Publication

- Implementation, tests and documentation are committed on `progress` and published by ordinary fast-forward push to `origin/progress`.
- Report URL after publication: `https://github.com/Emne-Eiji/Gekkabijin/blob/progress/docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md`
- Final `progress` head, ancestry, file scope, clean-tree state and remote report availability are verified after pushing and recorded in the final response.
- `main` remains `f798030b98231e469da8209d4882f5f701f78a28`.
