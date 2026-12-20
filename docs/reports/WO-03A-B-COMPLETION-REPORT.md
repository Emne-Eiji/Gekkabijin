# WO-03A-B — Completion Report

**Project:** Gekkabijin (月下美人) — A private cycle journal  
**Work order:** WO-03A-B, IndexedDB deletion lifecycle correction and verification  
**Branch:** `progress` (extends WO-03A tip `64a778c`)  
**Report date:** 2026-12-20  
**Status:** Correction delivered on `progress` for owner review. **Not merged to `main`.** Ready for independent review; not yet owner-accepted.

---

## 1. Confirmed root cause

Inspection of `src/storage/indexedDbRepository.ts`, `src/storage/contract.ts`,
`src/app/AppState.tsx`, `src/features/settings/DataManagementPanel.tsx` and the
existing storage and E2E tests confirmed the defect:

1. `deleteEverything()` cleared the stores, closed the repository connection,
   then called `deleteDatabase()`.
2. `request.onblocked` resolved the operation immediately as `'blocked'`. The
   pending `IDBOpenDBRequest` was discarded, so a later `success` or `error`
   could not reach the application.
3. After the blocked result, the repository was closed. A retry through
   `deleteEverything()` failed at `requireOpen()` because the original
   connection had been closed by the first attempt.
4. `AppState` showed a full-page storage error for `blocked`, could not reflect
   later success, and reopened the database after `failed`, which could make
   the failed deletion look like an empty fresh journal.
5. The separate asynchronous case — `blocked`, then `error` — also lost the
   terminal error once `blocked` had resolved the promise.

The defect was verified against the code before editing. The earlier WO-03A
implementation and Git history were preserved.

## 2. Chosen correction and rationale

The smallest robust correction was to make deletion a tracked repository
lifecycle and expose it to the application:

- **One tracked request.** The repository keeps one `IDBOpenDBRequest` until
  its terminal `success` or `error`. `blocked` only changes the lifecycle state
  to `blocked`; it does not resolve the promise or drop handlers.
- **Deduplicated calls.** Calling `deleteEverything()` while the state is
  `deleting` or `blocked` returns the same pending promise. A second competing
  deletion request cannot start. After a terminal result the tracking is
  cleared, so a retry starts one new request.
- **No `requireOpen()` dependency.** `deleteEverything()` works without an open
  connection. If a connection exists it clears both stores in one transaction
  and closes it; if no connection exists, it proceeds directly to the database
  deletion request or to the retry. `open()` refuses while deletion is
  `deleting` or `blocked`, so the repository cannot block itself.
- **Observable state.** The contract exposes `DeletionStatus`
  (`idle | deleting | blocked | deleted | failed`), `getDeletionStatus()` and
  `subscribeDeletion()`. `AppState` subscribes, mirrors the state, and clears
  in-memory records and preferences only after the repository reports that the
  stores were actually cleared.
- **Safe terminal handling.** On `deleted`, `AppState` opens a fresh empty
  database connection. On `failed`, it reports failure, preserves the typed
  error (`STORAGE_DELETE_FAILED` with the original cause when available), and
  offers a functional retry. Reopening the cleared database after a failed
  removal does not reset the `failed` status, so the UI does not present an
  empty database as proof of success.
- **Truthful Settings status.** The panel shows the real state: deleting,
  waiting for another open connection, deleted (with the backup/export
  limitation), or failed with a Try again action. While a request is pending or
  blocked, the ordinary delete control is disabled and no retry is required:
  closing the other connection lets the original request finish and update to
  success automatically.

No general storage framework was introduced. Cycle calculations, domain
classification, boundary pairing, approximate observations, import policy,
forecast methodology, medical disclosures, calendar markers, other UI sections,
PWA caching/update behavior, deployment configuration and dependencies were not
changed.

## 3. State-machine behavior

| Current state | Event | Next state | Behavior |
|---|---|---|---|
| `idle` | User confirms deletion | `deleting` | One tracked request starts; stores clear when a connection is open |
| `deleting` | `blocked` event | `blocked` | Same request stays pending; UI reports waiting; no success or failure claim |
| `deleting` | `success` event | `deleted` | Same request finishes; fresh initialization is possible |
| `deleting` | `error` event (or clear failure) | `failed` | Failure reported; retry available; no success claim |
| `blocked` | `success` event | `deleted` | UI changes from waiting to deleted automatically, with no user retry |
| `blocked` | `error` event | `failed` | UI changes from waiting to failed; no success is reported; retry available |
| `blocked` | Another connection closes, request still waiting | `blocked` | Continues waiting; no success claim until the actual `success` event |
| `blocked` / `deleting` | Another call to `deleteEverything()` | unchanged | Returns the same pending promise; no duplicate request |
| `failed` | User retries | `deleting` | New request starts without needing the closed original connection |
| `deleted` | Application initialization | fresh repository/database | New connection opens an empty database; old closed connection is not reused |

`blocked` is explicitly non-terminal. The deletion promise resolves only on a
terminal `success` or `error` result. Error information is kept in the typed
storage error and its `cause`, without logging or exposing journal records.

## 4. Tests added or changed

### Repository unit/integration tests (`tests/unit/storage.test.ts`)

The deletion tests now cover the complete lifecycle using realistic
`fake-indexeddb` behavior where possible and a controlled deletion request only
for the asynchronous error path:

| Test | Coverage |
|---|---|
| **A — immediate success** | Open, create records and preferences, delete, report `deleted`, then open a fresh empty database |
| **B/D — blocked, then automatic success** | Open a second independent connection; trigger `blocked`; verify the promise stays pending and stores are cleared; close the second connection; verify the original request succeeds and the state sequence is `idle → deleting → blocked → deleted` with no stale error or user retry |
| **C — blocked, then asynchronous error** | Trigger `blocked`, then the actual request `error`; verify final state is `failed`, no `deleted` state occurs, `STORAGE_DELETE_FAILED` and the original cause are retained |
| **E — retry after terminal failure** | First deletion request errors after the original connection is closed; verify ordinary writes fail while closed; retry succeeds and removes the database |
| **F — no duplicate requests** | Calls during `deleting` and `blocked` return the same promise and cause exactly one `deleteDatabase()` call |
| **G — repository lifecycle** | Deleted repository is closed and cannot read stale data; a new repository opens empty and can write; a failed deletion stays `failed` even when a separate repository opens the cleared stores; retry then succeeds |
| Existing failure tests | Synchronous deletion failure and store-clear failure retain honest failure results; store-clear failure leaves records unchanged and reports `STORAGE_WRITE_FAILED` |

### Browser E2E tests (`tests/e2e/app.spec.ts`)

Updated and added deletion flows for both desktop and mobile Chromium:

- Existing successful deletion test now asserts the new database-deleted status.
- **Blocked → automatic success:** with a second connection held in the page,
  confirm deletion; assert the dialog closes, Settings remains visible, the
  waiting message is shown, success is absent, the delete button is disabled
  and no retry button is shown; close the connection; assert success appears
  automatically without clicking retry; verify Today is empty and stays empty
  after reload.
- **Failure → retry:** simulate an asynchronous deletion request error;
  assert the failure message is shown, success is absent and the delete control
  is disabled; restore the real deletion method; click Try again; assert
  success, empty Today and persistence after reload.

Existing tests were not weakened or deleted. No tests were skipped.

## 5. Focused deletion test results

Run before the full suite on the corrected tree:

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | Exit 0 |
| Test TypeScript | `npm run typecheck:tests` | Exit 0 |
| Focused storage unit suite | `npx vitest run tests/unit/storage.test.ts` | **33 passed (33)**, exit 0 |
| Focused deletion E2E | `CI=1 npx playwright test tests/e2e/app.spec.ts -g "delete\|deletion"` | **6 passed (6)**, desktop + mobile Chromium, exit 0 |

The blocked-then-successful lifecycle test and the retry-after-failure test both
passed.

## 6. Full verification results

Environment: Windows (Git Bash), Node v26.15.1, npm 11.21.3, Playwright
Chromium. Commands were run on the corrected worktree; documentation checks
were rerun after this report and the living-document updates were added.

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0; 0 vulnerabilities |
| Application typecheck | `npm run typecheck` | Exit 0 |
| Test typecheck | `npm run typecheck:tests` | Exit 0 |
| Unit suite | `npm run test:unit` | **402 passed (402)**, 18 files, exit 0 |
| Production build | `npm run build` | Exit 0; `dist/sw.js` generated with content-derived version |
| Full E2E suite | `CI=1 npm run test:e2e` | **34 passed (34)**, desktop + mobile Chromium, exit 0 |
| Specification checker | `node scripts/verify-spec-examples.mjs` | ALL CHECKS PASSED (1119 checks), exit 0 |
| Documentation checker | `node scripts/verify-docs.mjs` | ALL CHECKS PASSED after this report was added (32 required documents, 31 asset files, 21 living documents), exit 0 |
| README links/images | README local link and image check | Passed; 0 missing targets |
| Secret scan | Tracked-file scan for credentials/keys | No matches |
| Git diff check | `git diff --check` | Clean |
| Branch and scope | `git status`, `git diff --stat`, history check | Only intended source, test and documentation files changed; WO-03A commits preserved |

Notes:

- The full suite ran once with Playwright `retries: 0`.
- Only Chromium desktop and mobile profiles were tested.
- Browser storage, domain calculations, import behavior, disclosures, service
  worker behavior and deployment configuration were not changed.

## 7. Changed files

**Source:**

- `src/storage/contract.ts` — deletion lifecycle types, `STORAGE_DELETE_FAILED`, status/subscription methods.
- `src/storage/indexedDbRepository.ts` — tracked one-request deletion lifecycle, retry without open connection, guarded `open()`.
- `src/app/AppState.tsx` — mirrors deletion status, clears in-memory data at the right time, opens a fresh connection after terminal results without hiding failure.
- `src/features/settings/DataManagementPanel.tsx` — truthful deleting/waiting/deleted/failed status and Try again action.

**Tests:**

- `tests/unit/storage.test.ts` — lifecycle tests A–G and updated failure assertions.
- `tests/e2e/app.spec.ts` — blocked-to-success and failure-to-retry browser coverage.

**Documentation and verification:**

- `docs/reports/WO-03A-B-COMPLETION-REPORT.md` (new)
- `docs/STORAGE-AND-OFFLINE.md`
- `docs/TEST-PLAN.md` (§11)
- `docs/DECISIONS.md`
- `docs/README.md`
- `docs/HANDOFF.md`
- `docs/future-plan/PROGRESS-LOG.md`
- `docs/future-plan/PRODUCT-ROADMAP.md`
- `PROGRESS.md`
- `README.md`
- `scripts/verify-docs.mjs` (requires this report)

## 8. Commit hashes

- Baseline WO-03A tip: `64a778cb1b798a03e752cd9a937374379077ac53`
- Correction source and tests: `4bcf401` — `fix(storage): track IndexedDB deletion lifecycle`
- The documentation and report commit is the commit that adds this report on
  `progress`; it follows `4bcf401` without amending or replacing earlier commits.
- Preserved WO-03A history: `a9b7b67`, `7cc0769`, `9d2b3b4`, `64a778c`.

## 9. Remote progress tip

The correction and this report are pushed to `origin/progress` only. The remote
`progress` tip after the push is the report/documentation commit that follows
`4bcf401`. No force-push was used.

## 10. `main` state

`main` and `origin/main` remain
`f798030b98231e469da8209d4882f5f701f78a28`. `main` was not modified, merged,
reset, force-pushed or otherwise touched. No branch, tag, release or deployment
was created.

## 11. Remaining limitations

1. **Independent review was not performed under this work order.** This report
   is the implementation agent's own evidence, not independent approval.
2. **D-18 medical-language review** was not performed and remains an acceptance
   item; no medical-review or clinical-validation claim is made.
3. **O-06** calendar marker artwork and wording remain provisional pending the
   owner's review of the fresh WO-03A screenshots.
4. **O-07** remains open; the strict approximate-boundary rule is retained.
5. **Deletion copies outside the app:** browser-level, operating-system backups
   and independently exported files cannot be deleted by the app; the UI says
   so.
6. **Failure recovery:** after a failed database removal the cleared stores
   remain, the database itself may still exist, and the UI keeps the failed
   status visible. Retry or clearing site data in the browser removes it.
7. **Browser coverage:** only Chromium desktop and mobile profiles were tested.
   Firefox, WebKit, real-device and screen-reader testing were not performed.
8. **Pending/blocked retry design:** while a request is `blocked`, no retry
   button is offered because the original pending request completes
   automatically when the other connection closes. Retry is offered after a
   terminal failure.
9. **No new delivery archive** was created for WO-03A-B; the existing WO-03A
   archive and commits remain intact.

## 12. Review readiness

The IndexedDB deletion lifecycle correction is complete and verified on
`progress`. The implementation is ready for the separately authorized
independent review of the complete WO-03 implementation, including WO-03A and
WO-03A-B. It is **not yet owner-accepted**, and it is not merged into `main`.
