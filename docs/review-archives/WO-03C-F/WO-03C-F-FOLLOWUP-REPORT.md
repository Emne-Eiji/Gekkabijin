# Gekkabijin — WO-03C-F Follow-up Report

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-03C-F — IR-05 initialization race and review archive instructions
**Repository:** `Emne-Eiji/Gekkabijin`
**Authorized branch:** `progress` (implementation and this report)
**Follow-up archive branch:** `review-archive/wo-03c-f` (authorized publication)
**Date:** 2026-12-20
**Status:** Implementation, regression test, archive correction and verification complete. **Awaiting owner review and acceptance.** No merge, release, tag or deployment was performed. `progress` was not pushed.

---

## 1. Baseline checked before work

The repository state matched the work order:

| Item | Verified value |
|---|---|
| Working directory | `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN` (authorized workspace) |
| `main` / `origin/main` | `f798030b98231e469da8209d4882f5f701f78a28` (unchanged) |
| Local `progress` at start | `ca82ead7049c9e29fd3db53466351305af68a2b3` |
| `origin/progress` | `7c379aa644a7588570d3a412190d924f67e8720c` (unchanged) |
| `review-archive/wo-03c` (local and remote) | `f5ee6abac60fcab14c606c197d9460e6c517ad16` (unchanged) |
| Baseline of WO-03C range | `7c379aa644a7588570d3a412190d924f67e8720c` |
| Final WO-03C commit | `ca82ead7049c9e29fd3db53466351305af68a2b3` |

The main worktree was clean. Work started by checking out the local `progress` branch.

## 2. Original IR-05 finding

WO-03C added repository quarantine reporting (`getQuarantined()`,
`subscribeQuarantine()`) so a corrupt record discovered during a normal read
appears in Settings in the same session. A follow-up review found an
initialization race: `AppState.tsx` took the quarantine list returned by
`repo.open()` and assigned it again after the initial `repo.loadAll()`. If
`loadAll()` discovered a new corrupt record, the repository published the
updated list through the subscription, and the later assignment replaced that
newer list with the stale `open()` snapshot. Settings then showed an outdated
quarantine list until another refresh or restart.

## 3. Root cause and corrected implementation

**Root cause:** in `src/app/AppState.tsx` the startup function kept the
`RepositoryInfo` returned by `repo.open()` (quarantine snapshot A) across the
initial reads and then called `setQuarantined(opened.value.quarantined)`. During
`Promise.all([repo.loadAll(), repo.loadPreferences()])`, `loadAll()` could call
`recordQuarantine()`, which notified listeners (snapshot B). The subscription
set the application state to B, and the pending startup function then
overwrote it with A.

**Correction (smallest safe change):**

- Added `src/app/initialLoad.ts` with `loadInitialState(repo)`. It runs
  `repo.open()`, then `repo.loadAll()` and `repo.loadPreferences()`, and only
  after all initial reads complete it returns
  `quarantined: repo.getQuarantined()` — the repository's current authoritative
  list.
- `AppState.load()` now calls `loadInitialState(repo)` and assigns the returned
  records, preferences and quarantine list. The error paths and status
  transitions are unchanged.
- `AppState.deleteAllData()` assigns `repo.getQuarantined()` after reopening the
  repository instead of the earlier `reopened.value.quarantined` snapshot.

Preserved without change: the quarantine subscription and its immediate
current-list call, duplicate suppression by date and reason, exclusion of
corrupt records from trusted reads and all calculations, keeping corrupt
records in place without repair or deletion, no polling or background monitor,
no raw corrupt record exposure to the UI, and existing Settings presentation
and wording. The repository remains the single source of truth; no second
source of truth was introduced.

## 4. Regression test design and results

**File:** `tests/unit/initialLoad.test.ts` (new). The test is deterministic and
uses a real IndexedDB repository over `fake-indexeddb`, with no sleeps and no
timing assumptions.

**Test design:** a thin repository wrapper overrides only `open()`. After the
real `open()` resolves, the wrapper records the `open()` quarantine snapshot and
writes a corrupt record through a separate raw IndexedDB connection before
returning the snapshot. This reproduces the exact ordering:

1. Initialization begins (`loadInitialState` calls the wrapped `open()`).
2. The open inspection produces the earlier empty quarantine snapshot.
3. A corrupt record is written after that inspection and before the initial
   `loadAll()` runs.
4. The initial `loadAll()` discovers the corrupt record and emits the updated
   quarantine list through `subscribeQuarantine`.
5. The quarantine subscription is registered after initialization starts (the
   same ordering as the `AppState` effects).
6. Initialization finishes.
7. The test assigns the application quarantine state from the initialization
   result, as `AppState.load()` does, and asserts the newly discovered entry is
   still present in the application state (the Settings data source).
8. Repeated `loadAll()` calls add no duplicate quarantine entries and emit no
   additional notifications. The result also asserts the repository
   `getQuarantined()` equals the initialized list and that the corrupt record
   remains excluded from trusted records.

**Old-behavior failure evidence:** the helper was temporarily changed to return
`opened.value.quarantined` (the old stale-snapshot behavior) and the test was
run. Result:

- Old behavior: exit 1 — `FAIL tests/unit/initialLoad.test.ts ... AssertionError:
  expected [] to deeply equal [ '2026-12-01' ]`.
- Corrected helper restored: exit 0 — 1 test passed.

**Limitation:** the unit suite runs in plain Node without a DOM renderer and
the project has no React DOM testing library, so this test does not render the
React component. It exercises the actual initialization function used by
`AppState` together with the real repository subscription and the same state
assignment order. The Settings presentation of the quarantine card is covered
by the existing browser test `newly quarantined record appears in Settings
during the current session (IR-05)`, which passed in the full E2E run.

## 5. README issue and correction

**Issue:** `docs/review-archives/WO-03C/README.md` on the original archive
branch told a reviewer to check out baseline
`7c379aa644a7588570d3a412190d924f67e8720c` and then apply
`docs/review-archives/WO-03C/WO-03C-FULL-DIFF.patch`. That path does not exist
in the baseline commit: the archive directory exists only on the archive
branch. The archive content was valid, but the documented check was not
reproducible from a clean clone.

**Correction on `review-archive/wo-03c-f` (based on `f5ee6ab…`):**

- `README.md` now gives a complete clean-clone procedure for Windows
  PowerShell and a concise Bash (including Git Bash) equivalent. It separates:
  fetching the archive branch, retrieving the patch into a separate archive
  worktree (`git worktree add --detach`), checking out the exact baseline,
  verifying and applying the patch, and comparing the resulting tracked tree
  with the final WO-03C commit.
- Added `CORRECTION-NOTE-WO-03C-F.md` documenting the original issue, the
  corrected procedure, the validation result and the line-ending guard.
- Added `.gitattributes` with `* -text` for the archive directory so
  checked-out archive files are byte-identical on Windows and other platforms
  and `SHA256SUMS` verifies the checked-out files.
- Regenerated `SHA256SUMS` and `MANIFEST.txt` for the changed and new files.
  `WO-03C-FULL-DIFF.patch` and `WO-03C-REMEDIATION-REPORT.md` are unchanged
  (`git diff f5ee6ab 1e52811` over both paths is empty). Baseline and final
  commit references are unchanged.

The original `review-archive/wo-03c` branch and commit `f5ee6ab…` remain
unchanged. Only the new `review-archive/wo-03c-f` branch was pushed.

## 6. Exact commands used to reproduce the patch procedure

The commands below are the README procedure. For validation before pushing,
the clone URL was replaced with the local repository path
`D:/Alien_Workspace/Cherry Studio Workspace/GEKKABIJIN` (PowerShell) or
`/d/Alien_Workspace/Cherry Studio Workspace/GEKKABIJIN` (Bash). After pushing,
the Bash procedure was repeated with the real GitHub URL shown here.

### Windows PowerShell (executed from a clean `.tmp` folder)

```powershell
git clone https://github.com/Emne-Eiji/Gekkabijin.git gekkabijin-review
Set-Location gekkabijin-review
git fetch origin review-archive/wo-03c-f:refs/remotes/origin/review-archive/wo-03c-f

git worktree add --detach ..\wo03c-archive origin/review-archive/wo-03c-f
$patch = "..\wo03c-archive\docs\review-archives\WO-03C\WO-03C-FULL-DIFF.patch"

git checkout --detach 7c379aa644a7588570d3a412190d924f67e8720c

git apply --check $patch
if ($LASTEXITCODE -ne 0) { throw "git apply --check failed" }
git apply $patch
if ($LASTEXITCODE -ne 0) { throw "git apply failed" }

git add -A
git diff --cached --quiet ca82ead7049c9e29fd3db53466351305af68a2b3
if ($LASTEXITCODE -eq 0) {
  "Tracked tree matches ca82ead7049c9e29fd3db53466351305af68a2b3"
} else {
  "Tracked tree does NOT match ca82ead7049c9e29fd3db53466351305af68a2b3"
}

Set-Location ..\wo03c-archive\docs\review-archives\WO-03C
Get-Content SHA256SUMS | ForEach-Object {
  if ($_ -match '^([0-9a-f]{64})\s+\*?(.+)$') {
    $expected = $Matches[1]
    $file = $Matches[2]
    $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash.ToLowerInvariant()
    if ($actual -ne $expected) { throw "Checksum mismatch: $file" }
    "OK $file"
  }
}
```

PowerShell result (exit 0):

```
HEAD is now at 1e52811 docs: correct WO-03C archive README procedure
baseline-has-archive-dir=False
git-apply-check=OK
git-apply=OK
Tracked tree matches ca82ead7049c9e29fd3db53466351305af68a2b3
OK README.md
OK WO-03C-FULL-DIFF.patch
OK WO-03C-REMEDIATION-REPORT.md
OK CORRECTION-NOTE-WO-03C-F.md
OK .gitattributes
```

### Bash / Git Bash (executed from a clean `.tmp` folder)

```bash
git clone https://github.com/Emne-Eiji/Gekkabijin.git gekkabijin-review
cd gekkabijin-review
git fetch origin review-archive/wo-03c-f:refs/remotes/origin/review-archive/wo-03c-f

git worktree add --detach ../wo03c-archive origin/review-archive/wo-03c-f
patch=../wo03c-archive/docs/review-archives/WO-03C/WO-03C-FULL-DIFF.patch

git checkout --detach 7c379aa644a7588570d3a412190d924f67e8720c

git apply --check "$patch"
git apply "$patch"

git add -A
git diff --cached --quiet ca82ead7049c9e29fd3db53466351305af68a2b3 \
  && echo "Tracked tree matches ca82ead7049c9e29fd3db53466351305af68a2b3"

(cd ../wo03c-archive/docs/review-archives/WO-03C && sha256sum -c SHA256SUMS)
```

Bash result from the clean GitHub clone (exit 0):

```
HEAD is now at 1e52811 docs: correct WO-03C archive README procedure
baseline-has-archive-dir=no
git-apply-check=OK
git-apply=OK
Tracked tree matches ca82ead7049c9e29fd3db53466351305af68a2b3
README.md: OK
WO-03C-FULL-DIFF.patch: OK
WO-03C-REMEDIATION-REPORT.md: OK
CORRECTION-NOTE-WO-03C-F.md: OK
.gitattributes: OK
```

No file from `docs/review-archives/` existed in the baseline worktree before
applying the patch.

### Published file byte check

`curl` on
`https://raw.githubusercontent.com/Emne-Eiji/Gekkabijin/review-archive/wo-03c-f/docs/review-archives/WO-03C/<file>`
returned the same SHA-256 as the local Git blobs:

| File | SHA-256 |
|---|---|
| `README.md` | `4eba3a8f04b8fb5efb6fc7fb6b0cc4323c667bb730f573bf0992d0252291a5ce` |
| `CORRECTION-NOTE-WO-03C-F.md` | `9da200fcc2c6ae9f4d7fd00f92b4c9997a9bad92822ae72c1e7bea480366eb86` |
| `SHA256SUMS` | `6b0953ecf57e28e00d502e66cbe4c7aac45a6e1e38fcefc16757f70423013d85` |
| `MANIFEST.txt` | `eea8bc1b3d779b111014aaf9c3d6e6c7811ffd9629b2abe0c0171d461e990831` |
| `.gitattributes` | `68479ccf1b824c42de7261e1f4bb1fa33bceb51f70631cbcdf43efd65fd3788a` |
| `WO-03C-FULL-DIFF.patch` | `a7fca0f397ee89145eb848f34b9111ec46cd0ec9fd3b381550d30090b87571af` (unchanged) |
| `WO-03C-REMEDIATION-REPORT.md` | `a08b8cdd0602f8358c97eebef3886b8c111e4ad01940d0038a3511aa97287106` (unchanged) |

## 7. Verification results

Environment: Windows (Git Bash + Windows PowerShell), Node v26.15.1,
npm 11.21.3 (from earlier WO-03C record; current `npm ci` output in this run:
107 packages added, 108 audited, 0 vulnerabilities), Playwright Chromium
(desktop and emulated mobile).

The full suite was run on `progress` at implementation commit `1441253…`,
before this report was added. The report commit contains documentation only;
`verify-docs` and `git diff --check` were run again after it.

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0; 107 packages added; 0 vulnerabilities |
| TypeScript (application) | `npm run typecheck` | Exit 0 |
| TypeScript (tests) | `npm run typecheck:tests` | Exit 0 |
| Focused regression tests | `npx vitest run tests/unit/initialLoad.test.ts tests/unit/storage.test.ts` | 36 passed (36), exit 0 |
| Full unit suite | `npm run test:unit` | **423 passed (423)**, 21 files (up from 422 in 20 files), exit 0 |
| Production build | `npm run build` | Exit 0; `dist/sw.js` generated |
| Full E2E suite | `CI=1 npm run test:e2e` | **42 passed (42)**, desktop + mobile Chromium, exit 0 |
| Specification examples | `node scripts/verify-spec-examples.mjs` | ALL CHECKS PASSED (1119 checks), exit 0 |
| Documentation consistency | `node scripts/verify-docs.mjs` | ALL CHECKS PASSED (33 required documents, 31 asset files, 21 living documents), exit 0 |
| Diff whitespace/style | `git diff --check` | Exit 0, no errors |

Regression coverage from existing tests:

- **Deletion lifecycle:** `tests/unit/storage.test.ts` (35 tests) passed,
  including the A–G deletion lifecycle tests and IR-OBS-07 status
  discriminator test; deletion E2E tests passed.
- **Import, onboarding, boundary confirmation, midnight refresh:** existing
  unit tests (`transfer.test.ts` 21, `onboarding.test.ts` 4,
  `localDayRefresh.test.ts` 9, `contentBoundary.test.ts` 5,
  `localDate.test.ts` 67, `timezone.test.ts` 7, domain suites) and E2E tests
  passed in the full runs. No existing test was modified, weakened or removed.
- **No unrelated source or documentation changes:** the implementation commit
  changed only `src/app/AppState.tsx`, added `src/app/initialLoad.ts` and
  added `tests/unit/initialLoad.test.ts`; the archive follow-up changed only
  archive-directory files.

## 8. Files changed

**On `progress` (WO-03C-F implementation commit):**

- `src/app/AppState.tsx` — call `loadInitialState(repo)`; assign
  `repo.getQuarantined()` after reopen in `deleteAllData`.
- `src/app/initialLoad.ts` — new deterministic startup load helper.
- `tests/unit/initialLoad.test.ts` — new IR-05 initialization ordering
  regression test.

**On `progress` (report commit):**

- `docs/reports/WO-03C-F-FOLLOWUP-REPORT.md` — this report.

**On `review-archive/wo-03c-f` (archive publication commit):**

- `docs/review-archives/WO-03C/README.md` — corrected procedure and references.
- `docs/review-archives/WO-03C/CORRECTION-NOTE-WO-03C-F.md` — new correction note.
- `docs/review-archives/WO-03C/.gitattributes` — new `* -text` line-ending guard.
- `docs/review-archives/WO-03C/SHA256SUMS` — refreshed checksums.
- `docs/review-archives/WO-03C/MANIFEST.txt` — refreshed inventory and
  validation record.

Unchanged on `review-archive/wo-03c-f`:
`WO-03C-FULL-DIFF.patch`, `WO-03C-REMEDIATION-REPORT.md`.

## 9. Commit hashes

| Role | Commit |
|---|---|
| `main` (unchanged) | `f798030b98231e469da8209d4882f5f701f78a28` |
| `origin/progress` (unchanged) | `7c379aa644a7588570d3a412190d924f67e8720c` |
| WO-03C final commit / base of `progress` work | `ca82ead7049c9e29fd3db53466351305af68a2b3` |
| WO-03C-F implementation commit on `progress` | `1441253b9ed7de0c9e4f6ddb39a3ab88f62303d5` (`fix: initialize quarantine state from repository after initial reads (IR-05)`) |
| WO-03C-F report and documentation commit on `progress` | The commit that adds this report (the final `progress` commit; reported in the handoff message) |
| Original archive commit on `review-archive/wo-03c` (unchanged) | `f5ee6abac60fcab14c606c197d9460e6c517ad16` |
| WO-03C-F archive correction commit on `review-archive/wo-03c-f` | `1e5281180462796845fe678fe3b39de71d88cdc1` (`docs: correct WO-03C archive README procedure`) |

## 10. Branch status

| Branch | Local | Remote | Status |
|---|---|---|---|
| `main` | `f798030…` | `f798030…` | Unchanged; not modified, not merged |
| `progress` | WO-03C-F implementation + report commits | `7c379aa…` | Local only; **not pushed** (not authorized) |
| `review-archive/wo-03c` | `f5ee6ab…` | `f5ee6ab…` | Unchanged (original archive preserved) |
| `review-archive/wo-03c-f` | `1e52811…` | `1e52811…` | New follow-up archive branch pushed; based on `f5ee6ab…` |

No merge, force-push, history rewrite, branch deletion or rename, release, tag
or deployment occurred. Owner decisions were not modified and open owner
items were not closed.

## 11. GitHub links

- Corrected archive README:
  https://github.com/Emne-Eiji/Gekkabijin/blob/review-archive/wo-03c-f/docs/review-archives/WO-03C/README.md
- Correction note:
  https://github.com/Emne-Eiji/Gekkabijin/blob/review-archive/wo-03c-f/docs/review-archives/WO-03C/CORRECTION-NOTE-WO-03C-F.md
- Archive directory on the follow-up branch:
  https://github.com/Emne-Eiji/Gekkabijin/tree/review-archive/wo-03c-f/docs/review-archives/WO-03C
- Archive correction commit:
  https://github.com/Emne-Eiji/Gekkabijin/commit/1e5281180462796845fe678fe3b39de71d88cdc1
- Original archive branch:
  https://github.com/Emne-Eiji/Gekkabijin/tree/review-archive/wo-03c/docs/review-archives/WO-03C

`progress` is local only and has no GitHub link until separately authorized for
push.

## 12. Outstanding limitations

- **IR-05 regression test scope:** the deterministic unit test covers the
  actual initialization function, repository subscription and state-assignment
  ordering. It does not render the React component because the project has no
  DOM testing library and no new dependency was added. Settings presentation is
  covered by the existing E2E IR-05 test that passed in the full E2E run.
- **IR-05 behavior:** quarantine information still appears only when a normal
  repository read discovers a new corrupt record; there is intentionally no
  polling or background monitor.
- **Archive correction scope:** the original `review-archive/wo-03c` branch is
  preserved unchanged (as required) and still carries the original README
  text. Reviewers must use `review-archive/wo-03c-f` for the corrected
  procedure.
- **Earlier WO-03C limitations remain as recorded:** IR-01 acknowledgement can
  be lost if the page closes during the brief pending write; D-18
  medical-language review is outstanding; O-06 and O-07 remain open owner
  items; deletion error transitions are verifiable only by controlled request
  simulation; verification is Chromium desktop and emulated mobile only
  (Firefox, WebKit, real devices, real screen readers and flakiness statistics
  were not tested).
- **Not implemented:** excluded observations IR-OBS-01, -02, -03/O-06, -04,
  -05, -06, -08, -09, -10 remain unchanged; no randomized differential test was
  added.

## Acceptance

**This work is awaiting product-owner review and acceptance.** Passing checks
do not constitute owner acceptance. The product owner remains the sole
acceptance authority; merge to `main`, release, deployment or further
publication requires a separate owner decision.
