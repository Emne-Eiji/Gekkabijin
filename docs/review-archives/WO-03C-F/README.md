# Gekkabijin — WO-03C-F Independent Review Archive

## Purpose

This directory is a self-contained, read-only review package for work order
WO-03C-F (correction of the IR-05 quarantine initialization race and of the
WO-03C archive README instructions). It lets an independent auditor inspect
the complete WO-03C-F change set without access to the maintainer's working
directory and without publishing the `progress` branch.

**This is a review archive only.** It is not an acceptance, merge, release,
publication or deployment authorization. The product owner remains the sole
acceptance authority. Nothing in this archive merges `progress` into `main`.

## Repository and branch

- Repository: https://github.com/Emne-Eiji/Gekkabijin
- Review archive branch: `review-archive/wo-03c-f-review`
- Branch base: the WO-03C-G archive correction commit
  `35ce38bcfe200e2b9898471d19e2397653907c96` on `review-archive/wo-03c-g`
  (which corrects the WO-03C archive README; see
  `docs/review-archives/WO-03C/README.md` on the same branch)
- The package is committed on the review archive branch on top of that base
  (initial package commit `65598c25d54a79bc23de88ff308ec49881d5d437`, plus a
  follow-up correction commit for the tree comparison described below). It
  is retrievable from the review archive branch alone and does not depend on
  `progress`.

Earlier archive branches are kept unchanged and still carry their original
text: `review-archive/wo-03c` (original archive) and
`review-archive/wo-03c-f` (first README correction). Use
`review-archive/wo-03c-f-review` for this package.

## Exact review range

| Role | Commit |
|---|---|
| Base of the WO-03C-F range (final WO-03C commit) | `ca82ead7049c9e29fd3db53466351305af68a2b3` |
| WO-03C-F implementation commit | `1441253b9ed7de0c9e4f6ddb39a3ab88f62303d5` — `fix: initialize quarantine state from repository after initial reads (IR-05)` |
| WO-03C-F report commit (final commit of the range) | `6b4e2ccfd29c469157f0ecb9218706e5dfb50518` — `docs: record WO-03C-F IR-05 follow-up and archive correction` |
| `main` (unchanged, not part of this archive) | `f798030b98231e469da8209d4882f5f701f78a28` |
| `origin/progress` (unchanged; does not contain WO-03C-F) | `7c379aa644a7588570d3a412190d924f67e8720c` |

Ancestry was verified in the source repository:

- `1441253b9ed7de0c9e4f6ddb39a3ab88f62303d5` has parent
  `ca82ead7049c9e29fd3db53466351305af68a2b3`.
- `6b4e2ccfd29c469157f0ecb9218706e5dfb50518` has parent
  `1441253b9ed7de0c9e4f6ddb39a3ab88f62303d5`.
- Both commits are ancestors of the local `progress` branch head.

**Final tree object ID:** the WO-03C-F commits are on the local `progress`
branch and are not published. A clean clone from GitHub therefore does not
contain the commit object `6b4e2ccfd29c469157f0ecb9218706e5dfb50518`. To verify
the resulting tracked tree without publishing `progress`, the procedure below
compares the tree object ID produced by `git write-tree` from the staged files
with the tree object ID of the exact final commit
`6b4e2ccfd29c469157f0ecb9218706e5dfb50518`:
`401db0fa496b697eb8993b734cd17790f4c155f0`. That tree object ID is the exact
tracked-tree hash recorded by Git for the final commit. Any different tracked
tree produces a different tree object ID and the procedure exits nonzero.

## Scope covered by the patch

The patch contains the complete WO-03C-F implementation and report changes
from `ca82ead7049c9e29fd3db53466351305af68a2b3` to
`6b4e2ccfd29c469157f0ecb9218706e5dfb50518`. It does not include the earlier
WO-03C implementation. It changes four files:

| Status | Path | Purpose |
|---|---|---|
| Modified | `src/app/AppState.tsx` | Uses the initial load helper; assigns `repo.getQuarantined()` after reopen in `deleteAllData()`. |
| Added | `src/app/initialLoad.ts` | `loadInitialState(repo)`: opens the repository, runs the initial reads, and returns `quarantined: repo.getQuarantined()` (the repository's current list) instead of the stale `open()` snapshot. |
| Added | `tests/unit/initialLoad.test.ts` | Deterministic IR-05 initialization-race regression test (no sleeps; real repository over `fake-indexeddb`). |
| Added | `docs/reports/WO-03C-F-FOLLOWUP-REPORT.md` | The WO-03C-F follow-up report (implementation, regression test, archive correction, verification results, limitations). |

No other file is in the patch. No product feature, product decision, test
fixture or application behaviour outside IR-05 initialization was changed.

Patch generation command:
`git diff --binary --full-index ca82ead7049c9e29fd3db53466351305af68a2b3 6b4e2ccfd29c469157f0ecb9218706e5dfb50518`

## Archive contents

| File | Purpose |
|---|---|
| `README.md` | This guide. |
| `WO-03C-F-FULL-DIFF.patch` | Complete Git patch (`git diff --binary --full-index`) for the range; 4 files; not truncated. |
| `WO-03C-F-FOLLOWUP-REPORT.md` | Exact, byte-identical copy of `docs/reports/WO-03C-F-FOLLOWUP-REPORT.md` at `6b4e2ccfd29c469157f0ecb9218706e5dfb50518`. |
| `SHA256SUMS` | SHA-256 checksums for every archive file except `SHA256SUMS` itself and `MANIFEST.txt`. |
| `MANIFEST.txt` | File inventory, byte sizes, SHA-256 values, commit hashes, generation date and validation record. |
| `.gitattributes` | `* -text`: disables end-of-line conversion for this directory so checked-out archive files are byte-identical on every platform and `SHA256SUMS` matches. |

## Reproduce the patch check from a clean clone

**Workspace boundary:** the clone, the archive worktree and all temporary
files must be created inside the authorized Gekkabijin workspace,
`D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`, consistent with
`AGENTS.md` at the repository root. Do not run this procedure from the parent
directory, a sibling directory, Desktop, Downloads, the home directory or a
system temporary directory. The commands below start at the workspace root and
create everything under `.tmp/` inside it: `gekkabijin-f-review` (the baseline
checkout) and `wo03c-f-archive` (a separate worktree of the review archive
branch that holds the patch). No archive file is read from, or required in,
the baseline worktree. If a tool cannot work inside the workspace root, stop
and ask the owner.

Run each shell block as one script (for PowerShell, save it as a `.ps1` file
inside `.tmp\` and run
`powershell.exe -NoProfile -ExecutionPolicy Bypass -File script.ps1`).
A patch that applies is not enough: the tracked-tree comparison is fatal and
exits nonzero on any mismatch.

### Windows PowerShell

```powershell
# Run from the authorized Gekkabijin workspace root. The clone, the archive
# worktree and all temporary files stay inside .tmp\ in that workspace.
Set-Location "D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN"
New-Item -ItemType Directory -Force .tmp | Out-Null
Set-Location .tmp

# 1. Clone the repository and fetch the review archive branch.
git clone https://github.com/Emne-Eiji/Gekkabijin.git gekkabijin-f-review
if ($LASTEXITCODE -ne 0) { throw "git clone failed (exit $LASTEXITCODE)" }
Set-Location gekkabijin-f-review
git fetch origin review-archive/wo-03c-f-review:refs/remotes/origin/review-archive/wo-03c-f-review
if ($LASTEXITCODE -ne 0) { throw "git fetch failed (exit $LASTEXITCODE)" }

# 2. Retrieve the archive into a separate worktree inside .tmp\,
#    independent of the baseline checkout. The patch and checksum files
#    exist only here.
git worktree add --detach ..\wo03c-f-archive origin/review-archive/wo-03c-f-review
if ($LASTEXITCODE -ne 0) { throw "git worktree add failed (exit $LASTEXITCODE)" }
$patch = "..\wo03c-f-archive\docs\review-archives\WO-03C-F\WO-03C-F-FULL-DIFF.patch"

# 3. Check out the exact WO-03C base commit in the main clone.
git checkout --detach ca82ead7049c9e29fd3db53466351305af68a2b3
if ($LASTEXITCODE -ne 0) { throw "git checkout base failed (exit $LASTEXITCODE)" }

# 4. Verify the patch applies, then apply it. Each failure stops the script.
git apply --check $patch
if ($LASTEXITCODE -ne 0) { throw "git apply --check failed (exit $LASTEXITCODE)" }
git apply $patch
if ($LASTEXITCODE -ne 0) { throw "git apply failed (exit $LASTEXITCODE)" }
Write-Host "Patch applied to base ca82ead7049c9e29fd3db53466351305af68a2b3."

# 5. Compare the resulting tracked tree with the tree of the final WO-03C-F
#    commit (the commit object itself is not published; its tree object ID
#    is 401db0fa496b697eb8993b734cd17790f4c155f0). Patch application alone
#    is NOT success: a mismatch throws and exits nonzero. The success
#    message prints only when the tree object IDs match.
git add -A
if ($LASTEXITCODE -ne 0) { throw "git add -A failed (exit $LASTEXITCODE)" }
$tree = (git write-tree).Trim()
if ($LASTEXITCODE -ne 0) { throw "git write-tree failed (exit $LASTEXITCODE)" }
$expectedTree = "401db0fa496b697eb8993b734cd17790f4c155f0"
if ($tree -ne $expectedTree) {
  throw "Tracked tree $tree does NOT match the tree of 6b4e2ccfd29c469157f0ecb9218706e5dfb50518 ($expectedTree)"
}
Write-Host "SUCCESS: tracked tree $tree matches the tree of 6b4e2ccfd29c469157f0ecb9218706e5dfb50518."

# 6. Verify the archive checksums in the archive worktree (optional but
#    fatal on any mismatch).
Set-Location ..\wo03c-f-archive\docs\review-archives\WO-03C-F
$checksumFailed = $false
Get-Content SHA256SUMS | ForEach-Object {
  if ($_ -match '^([0-9a-f]{64})\s+\*?(.+)$') {
    $expected = $Matches[1]
    $file = $Matches[2]
    $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash.ToLowerInvariant()
    if ($actual -ne $expected) {
      Write-Error "Checksum mismatch: $file"
      $checksumFailed = $true
    } else {
      Write-Host "OK $file"
    }
  } else {
    Write-Error "Unrecognized line in SHA256SUMS: $_"
    $checksumFailed = $true
  }
}
if ($checksumFailed) { throw "Archive checksum verification failed" }
Write-Host "SUCCESS: all archive checksums match."
```

### Bash (including Git Bash on Windows)

```bash
# Run from the authorized Gekkabijin workspace root. The clone, the archive
# worktree and all temporary files stay inside .tmp/ in that workspace.
set -euo pipefail
cd "/d/Alien_Workspace/Cherry Studio Workspace/GEKKABIJIN"
mkdir -p .tmp
cd .tmp

# 1. Clone the repository and fetch the review archive branch.
git clone https://github.com/Emne-Eiji/Gekkabijin.git gekkabijin-f-review
cd gekkabijin-f-review
git fetch origin review-archive/wo-03c-f-review:refs/remotes/origin/review-archive/wo-03c-f-review

# 2. Retrieve the archive into a separate worktree inside .tmp/,
#    independent of the baseline checkout. The patch and checksum files
#    exist only here.
git worktree add --detach ../wo03c-f-archive origin/review-archive/wo-03c-f-review
patch=../wo03c-f-archive/docs/review-archives/WO-03C-F/WO-03C-F-FULL-DIFF.patch

# 3. Check out the exact WO-03C base commit in the main clone.
git checkout --detach ca82ead7049c9e29fd3db53466351305af68a2b3

# 4. Verify the patch applies, then apply it. Each failure exits nonzero.
if ! git apply --check "$patch"; then
  echo "FAIL: git apply --check failed" >&2
  exit 1
fi
if ! git apply "$patch"; then
  echo "FAIL: git apply failed" >&2
  exit 1
fi
echo "Patch applied to base ca82ead7049c9e29fd3db53466351305af68a2b3."

# 5. Compare the resulting tracked tree with the tree of the final WO-03C-F
#    commit (the commit object itself is not published; its tree object ID
#    is 401db0fa496b697eb8993b734cd17790f4c155f0). Patch application alone
#    is NOT success: a mismatch exits nonzero. The success message prints
#    only when the tree object IDs match.
git add -A
tree="$(git write-tree)"
expected_tree="401db0fa496b697eb8993b734cd17790f4c155f0"
if [ "$tree" != "$expected_tree" ]; then
  echo "FAIL: tracked tree $tree does NOT match the tree of 6b4e2ccfd29c469157f0ecb9218706e5dfb50518 ($expected_tree)." >&2
  exit 1
fi
echo "SUCCESS: tracked tree $tree matches the tree of 6b4e2ccfd29c469157f0ecb9218706e5dfb50518."

# 6. Verify the archive checksums in the archive worktree (optional).
(cd ../wo03c-f-archive/docs/review-archives/WO-03C-F && sha256sum -c SHA256SUMS)
```

The steps are separate on purpose:

1. **Fetch** the review archive branch
   (`git fetch origin review-archive/wo-03c-f-review:refs/remotes/origin/review-archive/wo-03c-f-review`).
2. **Retrieve the archive** into the separate `wo03c-f-archive` worktree of
   that branch.
3. **Check out the base** (`ca82ead7049c9e29fd3db53466351305af68a2b3`).
4. **Verify and apply the patch** with `git apply --check` and `git apply`.
   A failure at either command exits nonzero. Successful patch application is
   reported separately and is not success by itself.
5. **Verify the final tree** against the tree object ID of
   `6b4e2ccfd29c469157f0ecb9218706e5dfb50518`,
   `401db0fa496b697eb8993b734cd17790f4c155f0`, by using `git write-tree` on
   the staged files (the final commit object itself is not published on
   `progress`). The success message prints and the exit code is zero only
   when the tree object IDs match. Any mismatch throws (PowerShell) or exits
   1 (Bash), including when `git write-tree` itself fails.
6. **Verify the archive checksums** in the archive worktree (optional).

## Inspect the patch before applying it

In the clone created above, after step 2:

```bash
git apply --stat "$patch"
git apply --summary "$patch"
less "$patch"
```

Or inspect the patch content directly (no archive file needed); this shows
the complete change set as a diff, not the commit objects:

```bash
git diff --binary --full-index ca82ead7049c9e29fd3db53466351305af68a2b3 6b4e2ccfd29c469157f0ecb9218706e5dfb50518
```

## Validation performed before publication

All checks were run in the authorized workspace on 2026-12-21. The
checksums, patch identity and clean-clone procedure were validated against
the published branch; exact commands, shell exit codes and file hashes are
recorded in `MANIFEST.txt` in this directory and in
`docs/reports/WO-03C-G-ARCHIVE-AND-REVIEW-PACKAGE-REPORT.md` on the `progress`
branch. The first clean-clone run found that comparing directly with commit
`6b4e2cc…` fails with exit 128 because that commit object is not published;
the procedure now compares the tree object ID, which works in a clean public
clone.

| Check | Outcome |
|---|---|
| Report copy byte identity with `6b4e2cc…` | Identical |
| Patch range and content (`git diff --binary --full-index ca82ead… 6b4e2cc…`) | 4 changed files (3 added, 1 modified); full output in `WO-03C-F-FULL-DIFF.patch` |
| Patch applies to base in a clean clone | `git apply --check` passed; `git apply` succeeded |
| Resulting tracked tree equals the tree of `6b4e2cc…` | `git write-tree` returns `401db0fa496b697eb8993b734cd17790f4c155f0`, the tree object ID of `6b4e2cc…` |
| Negative test (comparison against a different tree object ID) | Both shells exited nonzero with an explicit tree-mismatch error |
| SHA-256 checksums on the checked-out archive files | All files OK |
| Archive independent of `progress` | Clone has no `progress` commits; patch retrieved from `review-archive/wo-03c-f-review` and applied to `ca82ead…` |
| Scope | Only the four intended source, test and report changes; no unrelated files |

This work order is packaging and reproducibility only. No new application
test run was performed for this archive; the test results in
`WO-03C-F-FOLLOWUP-REPORT.md` are the maintainer's recorded results from the
implementation commit, not an independent audit.

## Known limitations and outstanding owner decisions

As recorded in `WO-03C-F-FOLLOWUP-REPORT.md` §12 and the WO-03C remediation
report:

- **IR-05 regression test scope:** the deterministic unit test covers the
  actual initialization function, repository subscription and state-assignment
  ordering. It does not render the React component because the project has no
  DOM testing library and no new dependency was added. Settings presentation
  is covered by the existing E2E IR-05 test recorded as passing in the
  follow-up report.
- **IR-05 behaviour:** quarantine information appears only when a normal
  repository read discovers a new corrupt record; there is intentionally no
  polling or background monitor.
- **Archive correction scope:** `review-archive/wo-03c` and
  `review-archive/wo-03c-f` are preserved unchanged and still carry their
  original README text. Use `review-archive/wo-03c-g` or
  `review-archive/wo-03c-f-review` for the corrected WO-03C procedure.
- **Owner decisions:** the product owner has not accepted WO-03C or WO-03C-F.
  **D-18** medical-language review was not performed; **O-06** (calendar
  marker artwork and wording) and **O-07** (strict approximate-boundary rule)
  remain open owner items. No owner decision was changed by this archive.
- **Earlier WO-03C limitations:** IR-01 acknowledgement can be lost if the
  page closes during the brief pending write; deletion error transitions are
  verifiable only by controlled request simulation; verification was Chromium
  desktop and emulated mobile only (Firefox, WebKit, real devices, real screen
  readers and repeated-run flakiness statistics were not tested).
- **Not implemented:** excluded observations IR-OBS-01, -02, -03/O-06, -04,
  -05, -06, -08, -09 and -10 remain unchanged; no randomized differential test
  was added.
- **Git branches:** `progress` is local only and was not pushed. This package
  does not merge, release, tag or deploy anything.

No independent acceptance or verification is claimed. Passing checks do not
constitute owner acceptance.
