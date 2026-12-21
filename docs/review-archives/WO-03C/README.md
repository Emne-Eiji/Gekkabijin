# Gekkabijin — WO-03C Independent Review Archive

## Purpose

This directory is a self-contained, read-only review archive for work order
WO-03C (remediation of the WO-03 Low findings IR-01…IR-06 and the
deletion-result hardening IR-OBS-07). It exists so an external reviewer can
inspect the complete change set without access to the maintainer's working
directory.

**This is a review archive only.** It is not an acceptance, merge, release,
publication or deployment authorization. The product owner remains the sole
acceptance authority. Nothing in this archive merges `progress` into `main`.

## Repository

- Repository: https://github.com/Emne-Eiji/Gekkabijin
- Original archive branch: `review-archive/wo-03c` (commit
  `f5ee6abac60fcab14c606c197d9460e6c517ad16`; kept unchanged)
- First corrected archive branch: `review-archive/wo-03c-f` (commit
  `1e5281180462796845fe678fe3b39de71d88cdc1`; kept unchanged; carries the
  earlier non-fatal procedure and the correction note)
- Current corrected archive branch: `review-archive/wo-03c-g` (this README;
  based on `1e5281180462796845fe678fe3b39de71d88cdc1`)
- WO-03C-F implementation review package: directory
  `docs/review-archives/WO-03C-F/` on branch `review-archive/wo-03c-f-review`
  (based on the `review-archive/wo-03c-g` commit)
- Branch base: `ca82ead7049c9e29fd3db53466351305af68a2b3` (final WO-03C commit)

**WO-03C-F correction:** the first version of this README told reviewers to
run `git apply` on `docs/review-archives/WO-03C/WO-03C-FULL-DIFF.patch` from
inside the baseline checkout. That path does not exist in the baseline commit:
the archive files live only on the archive branch. The corrected procedure
below retrieves the patch from the archive branch into a separate worktree and
then applies it to the exact baseline. See
[`CORRECTION-NOTE-WO-03C-F.md`](CORRECTION-NOTE-WO-03C-F.md).

**WO-03C-G correction:** the `review-archive/wo-03c-f` procedure did not stop
with a nonzero exit code when the tracked tree did not match the final commit,
and it told reviewers to work from any ordinary folder. The procedure below now
fails hard on a tree mismatch in both shells, checks every Git command, and
keeps the clone, the archive worktree and all temporary files inside the
authorized Gekkabijin workspace under `.tmp/`. Earlier archive branches keep
their original text; use `review-archive/wo-03c-g` (or
`review-archive/wo-03c-f-review`) for the corrected procedure.

## Commit references

| Role | Commit |
|---|---|
| `main` (unchanged, not part of this archive) | `f798030b98231e469da8209d4882f5f701f78a28` |
| Baseline of the reviewed range (parent of the implementation commit; equal to `origin/progress` before WO-03C) | `7c379aa644a7588570d3a412190d924f67e8720c` |
| WO-03C implementation commit | `d87c744dfa10f30efc6ce57c4975dd77af4984df` |
| WO-03C report and documentation commit (final commit of the range) | `ca82ead7049c9e29fd3db53466351305af68a2b3` |

Note on the baseline hash: work order WO-03C-RA quoted the baseline as
`7c379aa6449c9e29fd3db53466351305af68a2b3`. That object does not exist in the
repository. The verified baseline is the parent of the implementation commit,
`7c379aa644a7588570d3a412190d924f67e8720c`, which matches `origin/progress`.
The patch in this archive is generated against that verified baseline.

## Archive contents

| File | Purpose |
|---|---|
| `WO-03C-REMEDIATION-REPORT.md` | Exact, byte-identical copy of `docs/reports/WO-03C-REMEDIATION-REPORT.md` from the final WO-03C commit. |
| `WO-03C-FULL-DIFF.patch` | Complete Git patch (`git diff --binary --full-index`) from the baseline to the final WO-03C commit. It covers 29 files: implementation, tests and documentation. It is unchanged from the original archive. |
| `README.md` | This guide. |
| `CORRECTION-NOTE-WO-03C-F.md` | Correction note for the WO-03C-F follow-up (README procedure and .gitattributes). |
| `SHA256SUMS` | SHA-256 checksums for every archive file except `SHA256SUMS` itself and `MANIFEST.txt`. |
| `MANIFEST.txt` | File inventory, byte sizes, SHA-256 values, commit hashes, generation dates and repository URL. |
| `.gitattributes` | Disables end-of-line conversion for this directory, so checked-out archive files are byte-identical on every platform and `SHA256SUMS` matches. |

## Reproduce the patch check from a clean clone

**Workspace boundary:** the clone, the archive worktree and all temporary
files must be created inside the authorized Gekkabijin workspace,
`D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`, consistent with
[`AGENTS.md`](../../../AGENTS.md) at the repository root. Do not run this
procedure from the parent directory, a sibling directory, Desktop, Downloads,
the home directory or a system temporary directory. The commands below start
at the workspace root and create everything under `.tmp/` inside it:
`gekkabijin-review` (the baseline checkout) and `wo03c-archive` (a separate
worktree of the archive branch that holds the patch). No archive file is read
from, or required in, the baseline worktree. If a tool cannot work inside the
workspace root, stop and ask the owner.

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

# 1. Clone the repository and fetch the corrected archive branch.
git clone https://github.com/Emne-Eiji/Gekkabijin.git gekkabijin-review
if ($LASTEXITCODE -ne 0) { throw "git clone failed (exit $LASTEXITCODE)" }
Set-Location gekkabijin-review
git fetch origin review-archive/wo-03c-g:refs/remotes/origin/review-archive/wo-03c-g
if ($LASTEXITCODE -ne 0) { throw "git fetch failed (exit $LASTEXITCODE)" }

# 2. Retrieve the archive into a separate worktree inside .tmp\,
#    independent of the baseline checkout. The patch and checksum files
#    exist only here.
git worktree add --detach ..\wo03c-archive origin/review-archive/wo-03c-g
if ($LASTEXITCODE -ne 0) { throw "git worktree add failed (exit $LASTEXITCODE)" }
$patch = "..\wo03c-archive\docs\review-archives\WO-03C\WO-03C-FULL-DIFF.patch"

# 3. Check out the exact WO-03C baseline in the main clone.
git checkout --detach 7c379aa644a7588570d3a412190d924f67e8720c
if ($LASTEXITCODE -ne 0) { throw "git checkout baseline failed (exit $LASTEXITCODE)" }

# 4. Verify the patch applies, then apply it. Each failure stops the script.
git apply --check $patch
if ($LASTEXITCODE -ne 0) { throw "git apply --check failed (exit $LASTEXITCODE)" }
git apply $patch
if ($LASTEXITCODE -ne 0) { throw "git apply failed (exit $LASTEXITCODE)" }
Write-Host "Patch applied to baseline 7c379aa644a7588570d3a412190d924f67e8720c."

# 5. Compare the resulting tracked tree with the final WO-03C commit.
#    Patch application alone is NOT success: a mismatch throws and exits
#    nonzero. The success message prints only when the trees match.
git add -A
if ($LASTEXITCODE -ne 0) { throw "git add -A failed (exit $LASTEXITCODE)" }
git diff --cached --quiet ca82ead7049c9e29fd3db53466351305af68a2b3
if ($LASTEXITCODE -ne 0) {
  throw "Tracked tree does NOT match ca82ead7049c9e29fd3db53466351305af68a2b3 (git diff --cached --quiet exit code $LASTEXITCODE)"
}
Write-Host "SUCCESS: tracked tree matches ca82ead7049c9e29fd3db53466351305af68a2b3."

# 6. Verify the archive checksums in the archive worktree (optional but
#    fatal on any mismatch).
Set-Location ..\wo03c-archive\docs\review-archives\WO-03C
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

# 1. Clone the repository and fetch the corrected archive branch.
git clone https://github.com/Emne-Eiji/Gekkabijin.git gekkabijin-review
cd gekkabijin-review
git fetch origin review-archive/wo-03c-g:refs/remotes/origin/review-archive/wo-03c-g

# 2. Retrieve the archive into a separate worktree inside .tmp/,
#    independent of the baseline checkout. The patch and checksum files
#    exist only here.
git worktree add --detach ../wo03c-archive origin/review-archive/wo-03c-g
patch=../wo03c-archive/docs/review-archives/WO-03C/WO-03C-FULL-DIFF.patch

# 3. Check out the exact WO-03C baseline in the main clone.
git checkout --detach 7c379aa644a7588570d3a412190d924f67e8720c

# 4. Verify the patch applies, then apply it. Each failure exits nonzero.
if ! git apply --check "$patch"; then
  echo "FAIL: git apply --check failed" >&2
  exit 1
fi
if ! git apply "$patch"; then
  echo "FAIL: git apply failed" >&2
  exit 1
fi
echo "Patch applied to baseline 7c379aa644a7588570d3a412190d924f67e8720c."

# 5. Compare the resulting tracked tree with the final WO-03C commit.
#    Patch application alone is NOT success: a mismatch exits nonzero. The
#    success message prints only when the trees match.
git add -A
if git diff --cached --quiet ca82ead7049c9e29fd3db53466351305af68a2b3; then
  echo "SUCCESS: tracked tree matches ca82ead7049c9e29fd3db53466351305af68a2b3."
else
  echo "FAIL: tracked tree does NOT match ca82ead7049c9e29fd3db53466351305af68a2b3 (git diff --cached --quiet exit code $?)." >&2
  exit 1
fi

# 6. Verify the archive checksums in the archive worktree (optional).
(cd ../wo03c-archive/docs/review-archives/WO-03C && sha256sum -c SHA256SUMS)
```

The steps are separate on purpose:

1. **Fetch** the archive branch (`git fetch origin review-archive/wo-03c-g:refs/remotes/origin/review-archive/wo-03c-g`).
2. **Retrieve the patch** into the separate `wo03c-archive` worktree of that
   branch.
3. **Check out the baseline** (`7c379aa644a7588570d3a412190d924f67e8720c`).
4. **Verify and apply the patch** with `git apply --check` and `git apply`.
   A failure at either command exits nonzero. Successful patch application
   is reported separately and is not success by itself.
5. **Verify the final tree** against
   `ca82ead7049c9e29fd3db53466351305af68a2b3`. The success message prints and
   the exit code is zero only when the tracked trees match. Any mismatch
   throws (PowerShell) or exits 1 (Bash), including when the comparison
   command itself fails.
6. **Verify the archive checksums** in the archive worktree (optional).

## Inspect the patch before applying it

In the clone created above, after step 2:

```bash
git apply --stat "$patch"
git apply --summary "$patch"
less "$patch"
```

Or inspect the commit range directly in a clone (no archive file needed):

```bash
git diff --binary --full-index 7c379aa644a7588570d3a412190d924f67e8720c ca82ead7049c9e29fd3db53466351305af68a2b3
```

## Validation performed before publication

All checks were run in the authorized workspace on 2026-12-20.

| Check | Command | Outcome |
|---|---|---|
| Report copy byte identity | `cmp docs/reports/WO-03C-REMEDIATION-REPORT.md docs/review-archives/WO-03C/WO-03C-REMEDIATION-REPORT.md` | Identical (exit 0) |
| Patch range and content | `git diff --binary --full-index 7c379aa644a7588570d3a412190d924f67e8720c ca82ead7049c9e29fd3db53466351305af68a2b3` | 29 files; full output written to the patch without truncation |
| Patch applies to baseline | isolated Git worktree at the baseline, then `git apply --check` and `git apply` | Applied with no errors |
| Resulting tree equals final commit | `git add -A && git diff --cached --quiet ca82ead7049c9e29fd3db53466351305af68a2b3` | Identical (exit 0) |
| SHA-256 checksums | `sha256sum -c SHA256SUMS` (in a fresh clone with `.gitattributes`) | All files OK |
| Secret and local-file scan | Manual review of file list and patch content | No credentials, tokens, private keys, personal data or unrelated local files |
| Plain-text readability | UTF-8 text files | All files are ordinary text readable on GitHub |
| WO-03C-F documented procedure | PowerShell and Bash commands above, run in a clean clone inside the authorized workspace | Patch retrieved from the archive branch; baseline checked out; `git apply --check` passed; `git apply` succeeded; tracked tree matched `ca82ead…`; no archive file existed in the baseline worktree |
| WO-03C-G procedure, positive test | PowerShell and Bash blocks above, run in a clean clone from the published archive branch under `.tmp/` inside the authorized workspace | Exit 0 in both shells; patch applied; tracked tree matched `ca82ead…`; all archive checksums OK |
| WO-03C-G procedure, negative test | Same blocks with the final comparison target changed to a different commit (`7c379aa644a7588570d3a412190d924f67e8720c`, the baseline) in a disposable checkout under `.tmp/` | Exit 1 in both shells with an explicit tree-mismatch error; no success message printed |

The WO-03C-F correction is recorded with exact commands and results in
`docs/reports/WO-03C-F-FOLLOWUP-REPORT.md` on the `progress` branch. The
WO-03C-G procedure correction and its positive and negative test results are
recorded in `docs/reports/WO-03C-G-ARCHIVE-AND-REVIEW-PACKAGE-REPORT.md` on the
`progress` branch.

## Known review limitations

As recorded in the remediation report (`WO-03C-REMEDIATION-REPORT.md` §10 and
§12):

- **IR-01:** an acknowledgement cannot be guaranteed if the page closes or
  reloads during the brief asynchronous preference write; the notice then
  shows again on the next launch.
- **IR-05:** quarantine information appears when a normal repository read
  discovers a new corrupt record; there is intentionally no polling or
  background monitor.
- **D-18:** the medical-language review remains outstanding. No wording is
  claimed as professionally or medically reviewed. The unreviewed Insights
  sentence was removed pending that review.
- **O-06 and O-07:** remain open owner items. Calendar markers are
  provisional, and the strict approximate-boundary rule is retained.
- **Deletion error transitions:** remain verifiable only by controlled request
  simulation (audit IR-OBS-02).
- **Environment limits:** verification was Chromium desktop and emulated
  mobile only. Firefox, WebKit, real devices, real screen readers and
  repeated-run flakiness statistics were not tested.
- **Not implemented:** the excluded observations IR-OBS-01, IR-OBS-02,
  IR-OBS-03/O-06, IR-OBS-04, IR-OBS-05, IR-OBS-06, IR-OBS-08, IR-OBS-09 and
  IR-OBS-10 were not changed. No randomized differential test was added.

No independent acceptance or verification is claimed. Passing checks in the
remediation report do not constitute owner acceptance.
