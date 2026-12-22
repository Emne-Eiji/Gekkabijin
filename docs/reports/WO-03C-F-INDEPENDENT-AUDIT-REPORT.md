# Gekkabijin — WO-03C-F Independent Full Implementation Audit Report

**Work order audited:** WO-03C-F — Quarantine Initialization Race Correction (IR-05)
**Audit type:** Independent, adversarial code and test audit
**Project:** Gekkabijin (月下美人) — A private cycle journal
**Repository:** https://github.com/Emne-Eiji/Gekkabijin
**Audit date:** 2026-12-21
**Auditor:** Independent senior software auditor (no prior involvement in the implementation)

---

## 8.1 Executive verdict

**PASS WITH LOW FINDINGS.**

The WO-03C-F correction removes the reported IR-05 initialization race. The published review package reproduces the exact final tracked tree (`401db0fa496b697eb8993b734cd17790f4c155f0`) from the published baseline `ca82ead…` with the published patch; all archive checksums verify; the regression test demonstrably fails against the old stale-snapshot behavior (exit 1, `expected [] to deeply equal [ '2026-12-01' ]`) and passes against the corrected tree; and the complete verification suite passes independently in this audit's environment (unit 423/423, E2E 42/42, build, typecheck, doc verifiers).

The corrected design makes the repository the single source of truth and takes the quarantine snapshot synchronously (`repo.getQuarantined()`) only after all initial reads have completed. Because that snapshot read is synchronous with respect to the assignment, and every repository notification is emitted from within repository reads that must complete before `loadInitialState` returns, the specific reported race window (a newer notification overwritten by an older `open()` snapshot) is closed under all interleavings that can actually occur through the application's own call graph. The full adversarial analysis (Section 8.7) found a bounded, theoretical staleness window only under an adverse interleaving that requires a concurrent repository read racing initialization and resolving after the init promise but committing before it — an ordering that requires microtask-level interleaving that the actual application code does not produce (no such concurrent read exists in the startup path; StrictMode's double-invoked effect re-runs the same sequential `load()`, which re-reads the authoritative list). This is recorded as a residual theoretical risk (WF-L-02), not a blocking defect.

Findings: 0 Critical, 0 High, 0 Medium, 3 Low, 3 Informational. None blocks acceptance. The product owner retains the final decision.

---

## 8.2 Scope and provenance

### Environment

| Item | Value |
|---|---|
| Audit platform | Linux x86_64 sandbox (`linux 5.10.134-013.15.kangaroo.al8.x86_64`) |
| Node | v24.23.0 |
| npm | 11.21.3 |
| git | 2.47.3 |
| Playwright | 1.65.1, Chromium (bundled headless shell) |
| Date of reconstruction | 2026-12-21 |

The audit ran in an isolated authorized sandbox. The owner's Windows workspace (`D:\Alien_Workspace\…`) was not accessed; the repository's `AGENTS.md` workspace boundary applies to the maintainer's machine, and this online audit used only its own isolated clone. No repository branch was modified, no commit was created, no push occurred. Temporary audit experiments were confined to untracked files in the audit workspace and were removed after their results were recorded.

### Source reconstruction (commands and exit codes)

| Step | Command | Result / exit code |
|---|---|---|
| 1 | `git clone https://github.com/Emne-Eiji/Gekkabijin.git audit/gekkabijin` | 0 |
| 2 | `git ls-remote` equivalents via `git branch -a` | branches `main`, `progress`, `review-archive/wo-03c`, `review-archive/wo-03c-f`, `review-archive/wo-03c-f-review`, `review-archive/wo-03c-g` present as expected |
| 3 | `git cat-file -t ca82ead7049c9e29fd3db53466351305af68a2b3` | `commit` (baseline object exists and is reachable from the archive branches) |
| 4 | `git show origin/review-archive/wo-03c-f-review:…` (extraction of the six archive files) | 0 |
| 5 | `sha256sum` on the extracted `README.md`, `WO-03C-F-FULL-DIFF.patch`, `WO-03C-F-FOLLOWUP-REPORT.md`, `.gitattributes` | all four match `SHA256SUMS` exactly |
| 6 | `git apply --stat` / `git apply --summary` on the patch (inside a git repo) | 4 files: 3 created (`initialLoad.ts`, `initialLoad.test.ts`, `WO-03C-F-FOLLOWUP-REPORT.md`), 1 modified (`AppState.tsx`); 562 insertions, 18 deletions |
| 7 | Clean verification clone; `git checkout --detach ca82ead…` | 0 |
| 8 | `git apply --check <patch>` | 0 |
| 9 | `git apply <patch>` | 0 |
| 10 | `git add -A && git write-tree` | **`401db0fa496b697eb8993b734cd17790f4c155f0`** — matches the expected tracked-tree object ID |
| 11 | `git merge-base --is-ancestor 35ce38b… origin/review-archive/wo-03c-f-review` | 0 (the review-package branch is based on the WO-03C-G correction commit as documented) |

### Recorded provenance

| Item | Value |
|---|---|
| Clone URL | https://github.com/Emne-Eiji/Gekkabijin |
| Archive branch | `review-archive/wo-03c-f-review` @ `9729a6f4f2f7480c7246e35dd2c009641335a763` |
| Archive branch base | `35ce38bcfe200e2b9898471d19e2397653907c96` (`review-archive/wo-03c-g`) |
| Baseline commit | `ca82ead7049c9e29fd3db53466351305af68a2b3` |
| Patch SHA-256 | `560a219220c85fc1b1dbecd1f1e30e1637a0d4883486da33def78aeea258a820` |
| Final tracked-tree object ID (reconstructed, independently verified) | **`401db0fa496b697eb8993b734cd17790f4c155f0`** |
| `main` (unchanged) | `f798030b98231e469da8209d4882f5f701f78a28` |
| `origin/progress` (unchanged) | `7c379aa644a7588570d3a412190d924f67e8720c` |

Deviations: none. The patch applied cleanly; the tracked tree matched exactly; no archive checksum mismatched. The final commit objects (`1441253…`, `6b4e2cc…`) are not published, exactly as the package README states; the tree object ID is the reproducibility target and it was reproduced.

---

## 8.3 Change inventory

The WO-03C-F patch changes exactly four files (from `git apply --stat` and direct patch inspection):

| # | File | Status | Type | Purpose |
|---|---|---|---|---|
| 1 | `src/app/AppState.tsx` | Modified (29 lines changed) | Production code | `load()` now calls `loadInitialState(repo)` instead of inlining `open()` → `Promise.all([loadAll(), loadPreferences()])` → stale `setQuarantined(opened.value.quarantined)`; `deleteAllData()` assigns `repo.getQuarantined()` after reopen instead of the `reopened.value.quarantined` snapshot. |
| 2 | `src/app/initialLoad.ts` | Added (47 lines) | Production code | New `loadInitialState(repo)` helper: `open()`, then `Promise.all([loadAll(), loadPreferences()])`, then returns `quarantined: repo.getQuarantined()` — the current authoritative list taken after all initial reads complete. |
| 3 | `tests/unit/initialLoad.test.ts` | Added (105 lines) | Test | Deterministic IR-05 regression test (real repository over `fake-indexeddb`, no sleeps): wraps `open()` so a corrupt record is written by a second raw connection after the open inspection but before the initial `loadAll()`; asserts the initialization result and the mirrored application state keep the newly discovered entry; asserts no duplicate entries/notifications on repeated reads. |
| 4 | `docs/reports/WO-03C-F-FOLLOWUP-REPORT.md` | Added (399 lines) | Documentation | The maintainer's follow-up report (implementation notes, regression-test evidence, archive correction, verification record). Reviewed as claims, not accepted as evidence without independent verification (all substantive claims were re-verified in this audit and are consistent with the code). |

No other file is touched. Archive artifacts reviewed (not part of the applied patch): `README.md` (package guide), `WO-03C-F-FULL-DIFF.patch`, `WO-03C-F-FOLLOWUP-REPORT.md` (byte-identical copy — SHA-256 `10806f9f…` matches both the archive copy and the file inside the reconstructed tree), `SHA256SUMS`, `MANIFEST.txt`, `.gitattributes` (`* -text`). Byte sizes verified: README 17 497 B, patch 29 335 B, report 19 545 B, `.gitattributes` 156 B — all match `MANIFEST.txt`.

---

## 8.4 Original defect analysis

### The original race (baseline `ca82ead…`)

In the baseline `src/app/AppState.tsx` (`load` at baseline lines 147–171):

```
const opened = await repo.open();                    // (A) quarantine snapshot from open inspection
...
const [recordsResult, preferencesResult] =
  await Promise.all([repo.loadAll(), repo.loadPreferences()]);   // (B) loadAll may discover corruption
...
setRecords(sortRecords(recordsResult.value));
setPreferences(preferencesResult.value);
setQuarantined(opened.value.quarantined);            // (C) stale snapshot A assigned LAST
setStatus('ready');
```

The repository (`src/storage/indexedDbRepository.ts`) is the quarantine source of truth:

- `open()` (lines 230–327) calls `resetQuarantine()` (line 244) then `inspect()` (lines 215–228), which validates every stored record through `trustedRecord()`. Corrupt records are added by `recordQuarantine()` (lines 191–196), which pushes `{date, reason}` and calls `notifyQuarantine()` (lines 169–172) — synchronously invoking every listener with a fresh copy of the list.
- Any later read (`loadAll()`, `getRecord()`) validates again through `trustedRecord()` (lines 199–206); a newly discovered corrupt record is quarantined and listeners are notified synchronously inside that read.
- The application registers `repo.subscribeQuarantine((list) => setQuarantined(list))` in a `useEffect` (corrected tree `AppState.tsx:197-201`).

The failing ordering in the baseline:

1. `load()` starts; `repo.open()` runs its inspection and returns snapshot A (empty, or otherwise the state at open time).
2. While the initial reads run, a corrupt record becomes visible and `loadAll()` discovers it → `recordQuarantine()` → `notifyQuarantine()` → the subscription fires → React state is set to snapshot B (the new list).
3. `load()` continues and assigns `setQuarantined(opened.value.quarantined)` — snapshot A — **after** the newer B was published.

Result: the Settings quarantine card (`src/features/settings/SettingsScreen.tsx:22-38`) renders from the stale list; a record the repository has quarantined does not appear until some later read re-notifies or the app restarts. The window between (2) and (3) is real, not hypothetical: a second connection (another tab, devtools, an import in another window) can write a corrupt record between the open inspection and the initial `loadAll()`.

### Reproduction on the baseline — VERIFIED

Two independent reproductions were performed (temporary untracked experiments in a separate baseline clone, removed afterwards):

1. **Old-behavior helper variant.** The corrected `loadInitialState` was modified to return `opened.value.quarantined` (the exact substitution the follow-up report describes as its failure evidence), with the published regression test unchanged. Result: **exit 1**, `AssertionError: expected [] to deeply equal [ '2026-12-01' ]` — the published test detects the defect.
2. **Baseline-equivalent inline variant.** The actual pre-correction `AppState.load()` body was reproduced verbatim (inline `open()` → `Promise.all` → stale assignment) with the same subscription registration point as the real `useEffect` wiring. Result: the defect manifests exactly as reported — the subscription delivered `['2026-12-01']`, the repository held `['2026-12-01']`, and the final application state held the stale `[]`.

The regression test therefore fails on the old behavior and passes on the corrected tree; it is genuine evidence of the fix, not a vacuous test. (See also §8.8.)

---

## 8.5 Corrected implementation analysis

### The correction

`src/app/initialLoad.ts` (lines 31–47):

```ts
export async function loadInitialState(repo: Repository): Promise<InitialLoadResult> {
  const opened = await repo.open();
  if (!opened.ok) return { ok: false, error: opened.error };

  const [recordsResult, preferencesResult] = await Promise.all([repo.loadAll(), repo.loadPreferences()]);
  if (!recordsResult.ok) return { ok: false, error: recordsResult.error };
  if (!preferencesResult.ok) return { ok: false, error: preferencesResult.error };

  return { ok: true, value: { records: ..., preferences: ..., quarantined: repo.getQuarantined() } };
}
```

`AppState.load()` (`src/app/AppState.tsx:148-166`) assigns the three values from this single result. `AppState.deleteAllData()` (line 397) assigns `repo.getQuarantined()` after `repo.open()` on reopen.

### Event timeline (corrected)

```
repo.open() ──▶ inspect() ──▶ snapshot A exists only transiently inside open()
   │
   ▼
Promise.all([repo.loadAll(), repo.loadPreferences()])
   │  loadAll validates every record; any new corrupt record
   │  → recordQuarantine() → notifyQuarantine() → listeners(list B)   [synchronous]
   ▼
getQuarantined()  ── synchronous read of the repository's current list
   │              (>= B; includes everything discovered so far)
   ▼
setRecords / setPreferences / setQuarantined(latest) / setStatus('ready')
```

Why this closes the reported race:

- `repo.getQuarantined()` is **synchronous** (`indexedDbRepository.ts:179-181`, returns `[...quarantine]`). It runs in the same microtask continuation that constructs the init result; no repository read can interleave between the snapshot read and the resolution of `loadInitialState`.
- Every notification emission point (`recordQuarantine` → `notifyQuarantine`) is itself synchronous and is only reached from inside a repository read (`inspect`, `loadAll`, `getRecord`). All such reads started by the initialization itself have settled by the time `getQuarantined()` runs — `Promise.all` guarantees it. Therefore the snapshot the app assigns is, at minimum, as new as any list the subscription delivered during initialization. The stale-overwrites-newer ordering of the original defect is impossible for entries discovered by the initialization's own reads.
- `AppState` never retains a second authoritative copy: the only `quarantined` state is the React state, and both writers (subscription, init result) draw from the same repository list. The repository remains the single source of truth.

### Sequence diagram (corrected startup with a mid-load discovery)

```
AppState          initialLoad            Repository            raw 2nd connection
  │  load()          │                      │                       │
  ├─ call ──────────▶│ open()               │                       │
  │                  ├─────────────────────▶│ resetQuarantine();   │
  │                  │                      │ inspect(): 0 corrupt  │
  │ subscribe ───────┼─────────────────────▶│ subscribe(listener)   │
  │                  │◀── ok{quarantined:A}─┤ (immediate notify: A) │
  │                  │                      │                       │ put corrupt record
  │                  │ loadAll()+loadPrefs()│                       │
  │                  ├─────────────────────▶│ getAll()              │
  │                  │                      │ validate → quarantine │
  │◀─ notify(list B)─┼──────────────────────┤ recordQuarantine      │
  │  setQuarantined(B)                      │                       │
  │                  │◀── records/prefs ─────┤                       │
  │                  │ getQuarantined()     │                       │
  │                  ├─────────────────────▶│ sync: [B] (or newer)  │
  │                  │◀── result{B+} ────────┤                       │
  │◀─ setQuarantined(B+)  (same or newer — never stale A)            │
```

### `deleteAllData()` (reopened path)

`AppState.tsx:366-402`: after `repo.deleteEverything()` (which itself clears and closes, and whose subscription clears the mirrored state) the code reopens with `repo.open()` and then assigns `repo.getQuarantined()` (line 397) — the current list, not the `reopened.value.quarantined` snapshot. Because `open()` resets the in-memory quarantine list and re-inspects synchronously before resolving, and no other read can discover corruption in between on the app's own call graph, the two values coincide here in practice; the change is nevertheless the correct pattern (read the authoritative list at the point of use). Verified consistent.

---

## 8.6 Invariant assessment

| # | Invariant | Verdict | Evidence |
|---|---|---|---|
| I-1 | Newly discovered corrupt records are retained in quarantine | **Pass** | `indexedDbRepository.ts:191-196` `recordQuarantine()` pushes and never removes outside `resetQuarantine()` (open) and store-clearing deletion; `storage.test.ts:405-446` (IR-05 test) verifies retention across repeated reads; initialLoad test asserts `repo.getQuarantined()` equals the initialized list. |
| I-2 | Corrupt records are excluded from trusted reads and calculations | **Pass** | `trustedRecord()` (`indexedDbRepository.ts:199-206`) returns `null` for invalid rows; `loadAll()` (lines 343–347) pushes only validated records; derived state is computed only from `records` (`AppState.tsx:435-461`); tests assert `result.value.records` excludes the corrupt date; E2E asserts export excludes it (`app.spec.ts:697-699`). |
| I-3 | Quarantined records are never silently repaired, discarded or rewritten | **Pass** | The repository performs no writes in any read path; `storage.test.ts:388-401` verifies the raw stored value is byte-identical after quarantine. |
| I-4 | No duplicate quarantine entries | **Pass** | `recordQuarantine()` deduplicates by `(date, reason)` (`indexedDbRepository.ts:192-195`); tests assert no duplicate entries and no repeated notifications on repeated reads (storage.test.ts:434-441; initialLoad.test.ts:96-104). |
| I-5 | Raw corrupt content is not unnecessarily exposed to the UI | **Pass with limitation** | The UI shows only `date` and the validation `reason` (`SettingsScreen.tsx:30-36`). `reason` interpolates the offending field *name* and, for enum failures, the offending *value* (`validation.ts:113,128` etc.). A malicious/garbage record could inject a short string of attacker-chosen text into the Settings card via an invalid enum value. Scope note: this display behavior predates WO-03C-F unchanged (present in the baseline at `d87c744…`); the record is stored on the same device by something the user ran — not a remote attacker in the app's threat model. Recorded as WF-L-01 (Low), pre-existing, not introduced or worsened by this correction. |
| I-6 | The Settings screen receives the current quarantine information | **Pass** | `AppState.tsx:200` subscription mirrors every notification; `AppState.tsx:164` init assignment mirrors the post-read authoritative list; E2E `app.spec.ts:653-699` (IR-05) proves the card appears in-session after a mid-session discovery on desktop and mobile Chromium. |
| I-7 | A subsequent quarantine notification cannot be overwritten by an older asynchronous initialization result | **Pass (within the application's real call graph)** | The init snapshot is taken synchronously after all init reads settle (`initialLoad.ts:44`), so no notification from the init's own reads can be newer. Notifications from reads *outside* initialization cannot fire between the snapshot and the assignment because `getQuarantined()` and the assignment run in the same synchronous continuation. The only theoretical exception — a concurrent repo read resolving after the init promise and notifying before React commits the init state — has no trigger in the actual startup path (the sole `load()` is sequential; StrictMode re-invokes the effect *before* the async work completes, and each invocation re-reads the authoritative list). Residual theoretical window recorded as WF-L-02. |
| I-8 | Initial-load result and subscription events cannot lose an update | **Pass** | Both writers carry the repository's list; the subscription's immediate call on registration (`indexedDbRepository.ts:185`) publishes the current list even if the init later fails; every notification is a fresh array copy (`[...quarantine]`), so no aliasing between states exists. |
| I-9 | The app never relies on an obsolete snapshot after a read has discovered new corruption | **Pass** | The only remaining consumer of `open()`'s quarantine snapshot is `RepositoryInfo.quarantined` itself (informational); all application state assignments use `getQuarantined()` or the subscription. `grep` over the corrected tree confirms no `opened.value.quarantined` / `reopened.value.quarantined` assignment remains in `src/app/`. |
| I-10 | Failures leave the app truthful and recoverable | **Pass** | Error paths unchanged by the patch: `open`/`loadAll`/`loadPreferences` failures map to `setStorageError` + `status: 'error'` + a "Try again" button (`AppState.tsx:157-160`, `App.tsx:19-35`); `loadInitialState` propagates the same typed `StorageError`s; no partial assignment happens before the first failure check because the result is assigned only on `ok` (`initialLoad.ts:36-37`, `AppState.tsx:157-165`). |
| I-11 | Privacy: no network/telemetry introduced; no personal data in logs/URLs; no new persistence mechanism | **Pass** | The patch touches only initialization ordering; no network API, no logging, no URL change, no storage abstraction is added. E2E "does not request external application assets or personal-data endpoints" passes (`app.spec.ts:702-715`). Quarantine metadata remains `{date, reason}` only. |

---

## 8.7 Concurrency and interleaving assessment

Notation: **App** = React `quarantined` state; **Repo** = repository in-memory quarantine list (source of truth); **notify** = synchronous `notifyQuarantine()` call to listeners.

| # | Sequence (work-order dimension D) | Analysis | Final visible state correct? |
|---|---|---|---|
| 1 | Corrupt record found before initialization begins (exists at `open()` inspection) | `inspect()` quarantines it; snapshot A already contains it; `loadAll()` re-validates, dedupe suppresses duplicate; init snapshot contains it; subscription immediate call contains it. | **Yes** |
| 2 | Corrupt record found during `loadAll()` | The published regression test's exact scenario: notification B delivered mid-init; final snapshot `getQuarantined()` ⊇ B; assignment of B+ cannot be stale relative to B. | **Yes** (reproduced: test passes on corrected tree, fails on old behavior) |
| 3 | Corrupt record found after `loadAll()` but before `getQuarantined()` | Any discovering read in that window must have been started inside the init's own `Promise.all` (verified: only `loadAll`/`loadPreferences` run there) or by a concurrent caller (see #7). For the init's own reads, `Promise.all` gates `getQuarantined()`, so every discovery is included. Audit experiment C1: a corrupt record written and discovered inside the `loadPreferences` slot (i.e. after `loadAll` resolved, before the snapshot) **is captured** in the returned snapshot. | **Yes** (experimentally verified) |
| 4 | Corrupt record found while `getQuarantined()` is executing | `getQuarantined()` is a synchronous array copy (`indexedDbRepository.ts:179-181`); JavaScript single-thread semantics forbid an interleaved discovery inside it. Impossible under the actual architecture. | **N/A (impossible)** |
| 5 | Notification arrives immediately before initial state publication | The last notification from the init's own reads is ≤ the snapshot. A notification from a *concurrent external* read that fires between the snapshot and the React commit carries data ≥ snapshot only if the discovering read finished after the snapshot — but that read's `recordQuarantine` push happened before its `notify`, and the snapshot predates it only if the snapshot ran first. If the external read's notify fires after the snapshot but before the commit, the commit assigns the older snapshot. **This is the one adverse order that can transiently show older data.** In the real application no concurrent external read exists during startup (no caller invokes repo reads concurrently with `load()`; StrictMode's second `load()` invocation re-reads `getQuarantined()` and re-assigns the then-current list). Transient staleness self-corrects on the next notification or reload. | **Bounded theoretical staleness — WF-L-02, not triggerable by the app's actual call graph** |
| 6 | Notification arrives immediately after initial state publication | Notification carries the repository's current (≥ snapshot) list; `setQuarantined` overwrites with newer data. | **Yes** |
| 7 | Multiple reads discover different corrupt records in quick succession | `recordQuarantine()` is synchronous and deduplicated; `notifyQuarantine()` copies the list per emission; listeners see a monotonically growing list. Order of two concurrent reads does not matter — both discoveries persist in the Repo list and the *next* notification reflects both. The audit's C2/C4 experiments confirmed the app state converges to the repository's full list. If the init assignment is interleaved adversely (see #5), the older init value can win transiently but the repo list is intact and the following notification re-syncs. | **Yes, with the #5 caveat** |
| 8 | A duplicate notification is emitted | `notifyQuarantine()` fires on every successful `recordQuarantine` push and on `resetQuarantine()`; duplicate pushes are suppressed by `(date, reason)`. A duplicate *emission* can occur on `resetQuarantine()` (open), which is intentional (re-baselining after reopen). Listeners are idempotent assignments of the full list, so duplicates are harmless. | **Yes** |
| 9 | Component/application unmounted while initialization pending | The subscription effect cleanup unsubscribes on unmount; a late notification after unsubscribe is dropped (correct: no state to update). A late init assignment after unmount would be a no-op state update on an unmounted component (React ≥18: no warning, no leak). The repository listener set is cleaned by the unsubscribe function (`AppState.tsx:200` returns the unsubscribe). StrictMode double-mounts: subscribe → unsubscribe → subscribe leaves exactly one listener (verified pattern; the final mount's subscription persists). | **Yes** |
| 10 | Initialization fails and the user retries | Error path: `status: 'error'`, no quarantine assignment, subscription remains registered (its immediate call had already published the current list). Retry calls `reload()` → `load()` → `repo.open()` re-inspects and resets the list → fresh authoritative snapshot. No duplicate subscriptions (effect deps `[]`, cleanup runs on unmount only; retry does not re-register). | **Yes** |
| 11 | Repository reopened or replaced | `open()` resets and re-inspects (`indexedDbRepository.ts:243-244`); `deleteAllData()` assigns `getQuarantined()` post-reopen (`AppState.tsx:397`); the deletion subscription clears the mirrored list when stores clear (`AppState.tsx:180-184`). | **Yes** |
| 12 | Multiple connections/tabs on the same database | Cross-tab discoveries propagate only when *this* tab's repository reads re-validate (`loadAll` etc.). A second tab's quarantine is invisible here until a read happens — this is the documented, intentional "no polling" design (WO-03C follow-up report §12; IR-05 is about the same-session read path). Tab close during a pending acknowledgement write remains the earlier recorded IR-01 limitation; unchanged by this patch. | **Yes (by design); cross-tab realtime sync is out of scope and not claimed** |

**Ordering guarantees relied upon (all verified in source):**

- Repository mutation → quarantine-list update → notification are all synchronous within one JS turn (`recordQuarantine`, `indexedDbRepository.ts:191-196`).
- Snapshot retrieval (`getQuarantined()`) is synchronous (`indexedDbRepository.ts:179-181`).
- `loadInitialState`'s snapshot read happens in the same turn as result construction, after `Promise.all` settles — no read of the repository can interleave.
- React state publication (`setQuarantined`) happens in the continuation after `await loadInitialState(repo)`; between the snapshot and this publication, only already-scheduled microtasks can run, and the only producers of notifications are repository reads — none of which the application schedules during startup besides the init's own.

**Invariant statement from the work order** — *"The UI must eventually display the repository's latest quarantine state, and an older asynchronous result must never overwrite a newer state"*:

- "Older overwrites newer" is now impossible **within the initialization's own asynchronous results** (the old `open()` snapshot no longer exists as a retained value).
- "Eventually displays the latest state" holds for every discovery made by any read the application performs, because the subscription re-publishes on every discovery and the init reads the authoritative list at the end. The single exception is the #5 adverse interleaving requiring an external concurrent discovering read whose notification lands between the init snapshot and the React commit — an ordering the application's code does not produce, and which self-corrects on the next read/notification. Recorded as a Low residual risk (WF-L-02), not a defect with a credible triggering sequence in the shipped call graph.

---

## 8.8 Test audit

### The new regression test (`tests/unit/initialLoad.test.ts`)

**Determinism:** Passes structural review. No sleeps, no timers, no polling, no clock dependence beyond a fixed `clock` injection. The race is forced deterministically by wrapping `open()`: after the real `open()` resolves, a second raw `fake-indexeddb` connection writes a corrupt record **before** the wrapped `open()` returns. This makes the ordering "open snapshot taken → corruption visible → `loadAll()` discovers it" a property of the promise chain itself, not of timing.

**Exercises the real behavior, not a mock of it:** The wrapper delegates to the real repository for everything; `loadAll()`, the real subscription, dedupe and the real `AppState` assignment order are all the production code paths. The only synthetic element is the injected raw write, which models the second-connection scenario also used by the E2E IR-05 test.

**Assertion strength:** Strong. It asserts:

- the open snapshot was actually empty (`openSnapshot` toEqual `[]`) — proving the scenario fired;
- at least two notifications, with the last containing the new date — proving the subscription delivered the discovery;
- the init result's `quarantined` contains the new date — proving the helper returns the authoritative list, not the open snapshot;
- the mirrored app state (assigned the way `AppState.load()` assigns) keeps the entry — the Settings data source;
- `repo.getQuarantined()` equals the init list;
- the corrupt record is excluded from trusted records (`result.value.records` is `[]`);
- repeated `loadAll()` calls add no duplicate entries and emit no additional notifications.

**Fails on the defect:** Verified experimentally (§8.4): swapping in the old stale-snapshot behavior makes the test fail with exit 1. This is the decisive property of a regression test and it holds.

**What it does not prove (and does not claim to):**

- It does not render the React component (no DOM testing library exists in the project; none was added — the project's documented constraint). The React wiring itself (effect order, `setQuarantined` sequence) is covered by the E2E IR-05 test, which passed on both Chromium profiles in this audit's independent run.
- It proves one adversarial ordering (corruption injected between open and loadAll). Interleavings #3–#7 of dimension D were exercised by this audit's own temporary experiments (C1, C2, C4), not by the committed suite. The committed tests cover sequences 1, 2, 8 (duplicates) and the retention/dedup invariants; that is reasonable coverage for the committed scope, and the audit found no lost-update behavior in the additional interleavings.

### Related tests

- `tests/unit/storage.test.ts` "IR-05 — surfaces corrupt records discovered after open through loadAll without duplicate counts" (lines 405–446): broader repository-level coverage — subscription immediate call, discovery after open via second connection, no duplicate entries/notifications on repeated reads, exclusion from `loadAll`. This is invariant coverage, not a reproduction of the initialization race (it never runs the init path) — the two tests are complementary, as intended.
- `tests/e2e/app.spec.ts:653-699` "newly quarantined record appears in Settings during the current session (IR-05)": full-stack Settings presentation coverage (discovery mid-session via import apply, card visible, exclusion from export). Passed on desktop and mobile Chromium in this audit's run.
- No existing test was modified, weakened or removed by the patch (patch touches only the four listed files; `git apply --summary` confirms 3 additions, 1 modification).

**Quality verdict:** The regression test is deterministic, adversarial in the right dimension (it forces the losing ordering rather than hoping for it), asserts the final published state and the repository's authority, and demonstrably detects the original defect. The audit found no timing dependence and no mock-bypassing.

---

## 8.9 Independent verification results

All commands run in this audit's environment (Node v24.23.0, npm 11.21.3, Linux) on the reconstructed final tree (`401db0f…`), from a clean `npm ci`:

| Check | Command | Result | Exit code |
|---|---|---|---|
| Dependency install | `npm ci` | 107 packages added, 108 audited, 0 vulnerabilities | 0 |
| TypeScript (application) | `npm run typecheck` | clean | 0 |
| TypeScript (tests) | `npm run typecheck:tests` | clean | 0 |
| Focused regression tests | `npx vitest run tests/unit/initialLoad.test.ts tests/unit/storage.test.ts` | **36 passed (36)** | 0 |
| Full unit suite | `npm run test:unit` | **423 passed (423), 21 files** | 0 |
| Production build | `npm run build` | success; `dist/sw.js` generated | 0 |
| Full E2E suite | `CI=1 npm run test:e2e` | **42 passed (42)** — desktop-chromium + mobile-chromium, incl. IR-05 test in both | 0 |
| Specification examples | `node scripts/verify-spec-examples.mjs` | ALL CHECKS PASSED (1119 checks) | 0 |
| Documentation consistency | `node scripts/verify-docs.mjs` | ALL CHECKS PASSED (33 required documents, 31 asset files, 21 living documents) | 0 |
| Diff whitespace | `git diff --check` / `git diff --cached --check` (the staged patch state) | clean | 0 |
| Archive checksums | `sha256sum` vs `SHA256SUMS` | all 4 listed files match | 0 (manual comparison) |
| Tree reconstruction | `git apply` on `ca82ead…` + `git write-tree` | **`401db0fa496b697eb8993b734cd17790f4c155f0`** matches | 0 |
| Regression test vs old behavior | `npx vitest run tests/unit/initialLoad.test.ts` with the stale-snapshot helper variant | **1 failed** — `expected [] to deeply equal [ '2026-12-01' ]` | 1 (required failure) |
| Baseline inline defect reproduction | temporary audit test replicating baseline `AppState.load()` wiring | defect reproduced (stale `[]` in app state while repo holds the entry) | 0 (defect asserted) |

Environment differences from the maintainer's record (Windows, Node v26.15.1): none material — the suite is platform-independent (fake-indexeddb, Playwright Chromium headless shell), and results match the maintainer's reported counts exactly (unit 423, E2E 42, spec 1119).

Checks **not** run and why:

- None. Every command in the work order's list exists in the repository (`package.json` scripts; `scripts/verify-*.mjs`) and was executed. (`npm run screenshots` and the a11y summary script are not part of the verification list and were not run.)

---

## 8.10 Findings

Severity summary: **0 Critical · 0 High · 0 Medium · 3 Low · 3 Informational**. No finding blocks acceptance.

---

### WF-L-01 — Quarantine `reason` can echo attacker-controlled enum values into the Settings card

- **Severity:** Low (pre-existing; not introduced or worsened by WO-03C-F)
- **Files:** `src/storage/indexedDbRepository.ts:204` (reason construction), `src/domain/validation.ts:113,128,175,189,223` (value interpolation), `src/features/settings/SettingsScreen.tsx:31-35` (rendering `item.reason` as text)
- **Code path:** repository read → `validateDayRecord` error message → `recordQuarantine(date, "ENUM_INVALID: \"…\"")` → `quarantined` state → `SettingsScreen` renders `{item.reason}` as plain text.
- **Defect/risk:** The validation messages interpolate the offending *value* (e.g. `'"not-a-state" is not a valid classification'`). A record with a garbage enum value therefore displays a fragment of the raw stored content in Settings. React escapes HTML, so this is not script injection; it is limited information echo of data already on the same device, and the displayed date/reason metadata is exactly what the quarantine report needs. The work order asks whether "raw corrupt content is unnecessarily exposed" — field names are necessary; the interpolated value is arguably unnecessary (the field name alone would locate the problem).
- **Triggering sequence:** Any stored record with an invalid enum value (e.g. written by a different tab or a hand-edited database) → open the app → Settings shows the reason containing the invalid value.
- **Expected vs actual:** Expected (by the strictest reading): reason identifies the field and rule without echoing the value. Actual: the value is echoed. This behavior exists in the baseline (`d87c744…` introduced it; verified by `git show ca82ead:…`) and is unchanged by the patch.
- **Why tests don't catch it:** No test asserts the absence of raw values in the reason; the E2E privacy test covers network egress, not in-page echo.
- **Recommended correction (narrow):** In `trustedRecord`, or at the Settings boundary, keep `error.code` plus the field path and drop the interpolated value from the persisted `reason` (or truncate it). One-line change in the reason construction; no schema or UI change.
- **Blocks acceptance:** No.

### WF-L-02 — Theoretical transient staleness if an external discovering read notifies between the init snapshot and the React commit

- **Severity:** Low (theoretical; no credible triggering sequence in the shipped call graph)
- **Files:** `src/app/initialLoad.ts:44` (snapshot), `src/app/AppState.tsx:156-164` (await + assignment), `src/storage/indexedDBRepository.ts:179-196` (synchronous snapshot/notify).
- **Code path:** `loadInitialState` resolves → (microtask gap) → `setQuarantined(snapshot)`. If a repository read **external to initialization** discovers corruption in exactly this gap and its synchronous notification fires there, the init assignment would then overwrite the newer notification with the (now older) snapshot until the next notification/read.
- **Triggering sequence (why it is theoretical):** Requires (a) a second, concurrent repository read running during startup, and (b) that read's discovery landing after the init snapshot but its notification before the init's React assignment. In the actual application there is no concurrent read during `load()` — the effect runs `void load()` once, and `load()` itself is strictly sequential; StrictMode's second effect invocation re-runs the *entire* `load()`, which re-reads `getQuarantined()` and re-assigns the then-current authoritative list (verified: `main.tsx` uses StrictMode; `AppState.tsx:168-170` effect; each invocation ends with its own authoritative snapshot, so the last writer is always the freshest list at its snapshot time). The audit's C4 experiment (concurrent read racing the init) in fact converged to the full list. A genuine trigger would need a hypothetical future feature that starts repository reads concurrently with startup.
- **Expected behavior:** The work order's invariant — "an older asynchronous result must never overwrite a newer state" — is satisfied for all results the application actually produces. Under the exotic interleaving the older init result would win transiently and self-correct on the next notification (the repo list is never wrong; only the mirror is briefly behind).
- **Actual behavior:** Not reproduced; the required concurrent reader does not exist in the shipped code. Labeled **unconfirmed/theoretical**; no user-visible failure is demonstrated.
- **Why tests don't catch it:** No committed test runs a concurrent read against a resolving init; the audit's temporary C1/C2/C4 experiments (since removed) covered the neighboring interleavings and all converged correctly.
- **Recommended correction (narrow, optional):** If the owner wants belt-and-braces, `AppState.load()` could merge instead of overwrite (e.g. assign `repo.getQuarantined()` again at assignment time — but note the assignment is already adjacent to the snapshot within one microtask, so this changes nothing in practice), or the effect could version its results and ignore stale ones. Given the architecture (single sequential startup, no concurrent readers), the current smallest change is sufficient; a versioned-result guard would add complexity for a window the application cannot produce. No change recommended now; revisit if a concurrent startup read is ever added.
- **Blocks acceptance:** No.

### WF-L-03 — `RepositoryInfo.quarantined` remains a second, transiently-stale copy of quarantine state in the public contract

- **Severity:** Low (maintainability / latent-trap)
- **Files:** `src/storage/contract.ts:155-162` (`RepositoryInfo.quarantined`), `src/storage/indexedDbRepository.ts:224`, consumers: none in the app after WO-03C-F (only tests read it).
- **Defect/risk:** The corrected application no longer consumes the `open()` snapshot, but the field still exists and still means "quarantine state at open time". A future contributor could reintroduce the IR-05 pattern by reading it. The field is also the only remaining "snapshot" surface in the contract.
- **Triggering sequence:** N/A (latent trap, not a runtime defect).
- **Recommended correction (narrow):** Either document the field as open-time-only in the contract comment (it already says "Records quarantined during open and any reads so far", which is accurate), or deprecate/remove it in a future work order if no consumer needs it. No action required for WO-03C-F acceptance.
- **Blocks acceptance:** No.

### WF-I-01 — Report/README environment claims are dated and partially unverifiable

- **Severity:** Informational
- **Files:** `docs/reports/WO-03C-F-FOLLOWUP-REPORT.md` §7 (Node v26.15.1 claim vs. the audit's v24.23.0 reproduction), archive `README.md` validation record.
- **Observation:** The maintainer's report cites Node v26.15.1 while its own earlier record cites other environments; all substantive claims (test counts, tree hash, checksums, patch applicability) were independently reproduced in this audit on a different platform with identical results, so the claims are corroborated where they matter. The branch history in §10 of the report describes `review-archive/wo-03c-f` as the current archive branch, while the final package actually lives on `review-archive/wo-03c-f-review` (the follow-up correction commit `9729a6f` documents this supersession; the package README states it explicitly). This is documentation drift between the report (written before the package follow-up) and the final package, already acknowledged in the package README's "Known limitations".
- **Blocks acceptance:** No.

### WF-I-02 — Cross-tab quarantine visibility requires a read; no background notification

- **Severity:** Informational (documented design decision, re-confirmed)
- **Files:** `src/storage/indexedDbRepository.ts` (no `onversionchange`-triggered re-read for records; quarantine discovery only on explicit reads), `docs/reports/WO-03C-F-FOLLOWUP-REPORT.md` §12, archive README "Known limitations".
- **Observation:** A record quarantined by another tab appears in this tab only after this tab performs a read (import, reload, etc.). There is intentionally no polling or storage-event monitor. The IR-05 correction is about the same-session read path and does not claim cross-tab realtime sync. The e2e IR-05 test models exactly the supported flow (second connection write + in-session read). No change requested; recorded so the owner's acceptance is made with this boundary explicit.
- **Blocks acceptance:** No.

### WF-I-03 — `initialLoad`'s records are sorted by the app, not the helper

- **Severity:** Informational
- **Files:** `src/app/AppState.tsx:162` (`sortRecords(loaded.value.records)`), `src/app/initialLoad.ts:42`.
- **Observation:** `loadAll()` already returns date-sorted records (`indexedDbRepository.ts:347`), and `AppState` re-sorts defensively. Harmless (idempotent sort), consistent with the other assignment sites (`replaceAllRecords`, `applyImport`). No action.
- **Blocks acceptance:** No.

---

## 8.11 Residual risks and limitations

What this audit **cannot** establish:

1. **Browsers other than Chromium.** All E2E results (including IR-05) are Playwright Chromium — desktop and emulated mobile only. Firefox, WebKit/Safari, and real Android/iOS devices were not tested. IndexedDB transaction timing differs subtly across engines; the corrected design does not depend on cross-engine timing (the snapshot is synchronous in any engine), but this remains untested.
2. **Real multi-tab interaction.** Cross-tab behavior (two live tabs, `onversionchange` closures, deletion `blocked` transitions) was exercised only at the unit level with `fake-indexeddb` and through the deletion lifecycle tests, not with two real browser windows. WF-I-02's boundary (no cross-tab realtime quarantine sync) is confirmed in code but not demonstrated in a real browser.
3. **Repeated-run flakiness statistics.** The E2E suite was run once to completion (42/42). No multi-run flakiness analysis was performed, matching the maintainer's own recorded limitation.
4. **The final commit objects** `1441253…` and `6b4e2cc…` are not published; this audit verified the **tracked tree** they produce (the package's stated reproducibility target) but cannot attest the commit metadata (messages, authorship) beyond what the archive records.
5. **The maintainer's historical environment** (Windows, Node v26) results are agent-reported history; this audit reproduced all of them independently on Linux/Node v24, but the maintainer's runs themselves were not witnessed.
6. **WF-L-02's exotic interleaving** is refuted for the current call graph by reasoning and by the neighboring experiments, not by an exhaustive proof over all future code changes; it is a forward-looking caution, not a demonstrated defect.
7. **Medical/health content** is out of scope: this is a software engineering audit; no medical, clinical or wellness claim in the app is validated or endorsed. D-18 (medical-language review) remains an open owner decision, unchanged by this audit.
8. **Owner decisions** (D-18, O-06, O-07 and others) were inspected only for consistency (the doc verifiers pass); this audit made and changed no owner decision.

---

## 8.12 Final recommendation

**Accept WO-03C-F.**

The correction is the smallest change consistent with the existing architecture: it deletes the stale-snapshot pattern instead of adding a synchronization layer, and the repository remains the single source of truth. The original defect is real (reproduced independently on the baseline wiring), the regression test detects it (fails on the old behavior, passes on the corrected tree), the reconstructed tracked tree matches the published target exactly, and the complete verification suite passes independently. The three Low findings are pre-existing or theoretical and none blocks acceptance; the informational items document boundaries the owner should carry forward (cross-tab visibility, Chromium-only E2E).

The product owner retains the final decision.

---

## Handoff summary

| Item | Value |
|---|---|
| **Final verdict** | **PASS WITH LOW FINDINGS** — 0 Critical, 0 High, 0 Medium, 3 Low, 3 Informational |
| **Original defect reproduced on baseline** | **Yes** — two ways: (a) the published regression test fails against the stale-snapshot helper variant (exit 1, `expected [] to deeply equal [ '2026-12-01' ]`); (b) an inline reproduction of the baseline `AppState.load()` wiring shows the stale assignment overwriting the subscription's newer list. |
| **Regression test fails on baseline behavior, passes on corrected tree** | **Yes** — verified experimentally in both directions. |
| **Full verification suite independently run** | **Yes** — `npm ci`, `npm run typecheck`, `npm run typecheck:tests`, focused tests (36/36), `npm run test:unit` (423/423), `npm run build`, `CI=1 npm run test:e2e` (42/42, desktop + mobile Chromium, incl. IR-05), `verify-spec-examples.mjs` (1119 checks), `verify-docs.mjs`, `git diff --check` — all exit 0. |
| **Reconstructed final tracked-tree hash** | **`401db0fa496b697eb8993b734cd17790f4c155f0`** (matches the expected tree of `6b4e2cc…`; patch SHA-256 `560a2192…` verified; all archive checksums verified) |
| **Acceptance blockers** | **None.** |
| **Report location** | This file, `WO-03C-F-INDEPENDENT-AUDIT-REPORT.md`, delivered in the audit download directory. |
