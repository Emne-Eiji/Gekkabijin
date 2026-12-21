# Gekkabijin — WO-03C-G Archive Verification Correction and WO-03C-F Review Package Report

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-03C-G — archive verification correction and WO-03C-F independent review package
**Repository:** `Emne-Eiji/Gekkabijin`
**Authorized workspace:** `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`
**Date:** 2026-12-21
**Status:** Both archive branches published and validated. **Awaiting owner review.** No merge, force-push, history rewrite, release, tag or deployment was performed. `progress` was not pushed.

---

## 1. Initial branch and worktree state

Verified before any change:

| Item | Verified value |
|---|---|
| Working directory | `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN` (authorized workspace) |
| Main worktree | Clean, on local `progress` at `6b4e2ccfd29c469157f0ecb9218706e5dfb50518`; no other worktrees |
| `main` / `origin/main` | `f798030b98231e469da8209d4882f5f701f78a28` (unchanged) |
| Local `progress` | `6b4e2ccfd29c469157f0ecb9218706e5dfb50518` (ahead of `origin/progress` by 4) |
| `origin/progress` | `7c379aa644a7588570d3a412190d924f67e8720c` (unchanged) |
| `review-archive/wo-03c` (local and remote) | `f5ee6abac60fcab14c606c197d9460e6c517ad16` (unchanged) |
| `review-archive/wo-03c-f` (local and remote) | `1e5281180462796845fe678fe3b39de71d88cdc1` (unchanged) |
| New branches before work | `review-archive/wo-03c-g` and `review-archive/wo-03c-f-review` did not exist locally or remotely |

`AGENTS.md` and `docs/HANDOFF.md` were read before work started.

## 2. Verified ancestry and commit hashes

| Role | Commit | Parent |
|---|---|---|
| WO-03C final commit / base of the WO-03C-F range | `ca82ead7049c9e29fd3db53466351305af68a2b3` | `d87c744dfa10f30efc6ce57c4975dd77af4984df` |
| WO-03C-F implementation commit | `1441253b9ed7de0c9e4f6ddb39a3ab88f62303d5` | `ca82ead7049c9e29fd3db53466351305af68a2b3` |
| WO-03C-F report commit (final of the range) | `6b4e2ccfd29c469157f0ecb9218706e5dfb50518` | `1441253b9ed7de0c9e4f6ddb39a3ab88f62303d5` |
| Original archive commit | `f5ee6abac60fcab14c606c197d9460e6c517ad16` | `ca82ead7049c9e29fd3db53466351305af68a2b3` |
| First archive correction commit | `1e5281180462796845fe678fe3b39de71d88cdc1` | `f5ee6abac60fcab14c606c197d9460e6c517ad16` |

`git rev-list --left-right --count ca82ead… ...progress` returned `0 2`; the two commits after `ca82ead…` are exactly the WO-03C-F implementation commit and the WO-03C-F report commit. `git merge-base --is-ancestor` confirmed `ca82ead…` is an ancestor of `1441253…`, `1441253…` is an ancestor of `progress`, and `6b4e2cc…` is an ancestor of `progress`. `origin/progress` does not contain the WO-03C-F commits.

Tree object IDs verified:

- Base `ca82ead7049c9e29fd3db53466351305af68a2b3` tree: `247e7d044b7a82c32e0675cd5f059111254bb84d`
- Final `6b4e2ccfd29c469157f0ecb9218706e5dfb50518` tree: `401db0fa496b697eb8993b734cd17790f4c155f0`

## 3. Task A — WO-03C archive README correction (`review-archive/wo-03c-g`)

Branch `review-archive/wo-03c-g` was created from
`1e5281180462796845fe678fe3b39de71d88cdc1`. Commit:
`35ce38bcfe200e2b9898471d19e2397653907c96` —
`docs: make WO-03C archive check fatal and workspace-bound`.

Exact README changes in `docs/review-archives/WO-03C/README.md`:

- **Workspace boundary:** removed "These commands work from any ordinary
  folder." Added a workspace-boundary section that requires the clone, the
  archive worktree and all temporary files to stay inside
  `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN` under `.tmp/`,
  consistent with `AGENTS.md`, and tells reviewers to stop and ask the owner if
  a tool cannot work inside the root.
- **PowerShell procedure:** starts at the workspace root, creates and enters
  `.tmp\`, clones into `.tmp\gekkabijin-review`, adds the archive worktree at
  `.tmp\wo03c-archive`, and checks `$LASTEXITCODE` after every Git command
  (`clone`, `fetch`, `worktree add`, `checkout`, `apply --check`, `apply`,
  `add -A`), throwing on any failure. The tracked-tree comparison now throws
  on a mismatch. A success line prints only when the tree matches. The
  checksum loop is also fatal on mismatch or an unrecognized line.
- **Bash procedure:** uses `set -euo pipefail`, the same workspace path and
  `.tmp/` layout, explicit `if ! git apply --check` and `if ! git apply`
  guards that exit 1 with an error, and an `if git diff --cached --quiet`
  comparison that prints the success line only on exit 0 and otherwise exits
  1 with a failure message. Patch application is reported separately from
  tree verification and is not treated as success.
- **Branch references:** the procedure now fetches
  `review-archive/wo-03c-g:refs/remotes/origin/review-archive/wo-03c-g`;
  the repository section lists the original, first corrected, current
  corrected and WO-03C-F review branches.
- **Correction notes:** added a WO-03C-G correction paragraph and two
  validation table rows (positive and negative procedure tests). The WO-03C-F
  correction paragraph and link to `CORRECTION-NOTE-WO-03C-F.md` remain.
- `SHA256SUMS` and `MANIFEST.txt` were regenerated for the changed README and
  the WO-03C-G validation record. The patch, report copy and correction note
  are unchanged.

Commit file summary: `README.md` (15568 bytes, SHA-256
`bc3ce2b9cddefc007de676fb24729e7f49f93043a47c063d1fb76a2f975255c2`),
`SHA256SUMS` (435 bytes, SHA-256
`0e48592bdd1f5d1a45a97e69ec7fb77bc3ad56c956cb0a8e9a8354b456853871`),
`MANIFEST.txt` (6710 bytes). The published raw README hash matches the local
blob.

## 4. Task A — procedure test commands and results

Tests were run inside the authorized workspace under `.tmp/`. The pre-push
tests cloned the local workspace repository (branch not yet pushed); the
post-push tests extracted the exact shell blocks from the published README at
`https://raw.githubusercontent.com/Emne-Eiji/Gekkabijin/review-archive/wo-03c-g/docs/review-archives/WO-03C/README.md`
and ran them with the real GitHub clone URL.

Method:

- Clones and archive worktrees were created under `.tmp/` inside the
  workspace; temporary clone directories were removed before each run and
  after the tests.
- PowerShell blocks were saved as `.ps1` files and run with
  `powershell.exe -NoProfile -ExecutionPolicy Bypass -File <file>`.
- Bash blocks were run with `bash <file>`.
- **Positive test:** the procedure as published, with no changes. It must
  apply the patch and confirm the resulting tracked tree matches
  `ca82ead7049c9e29fd3db53466351305af68a2b3`.
- **Negative test:** an identical copy of the block in a disposable `.tmp/`
  checkout, with only the expected comparison commit changed from
  `ca82ead7049c9e29fd3db53466351305af68a2b3` to the different baseline commit
  `7c379aa644a7588570d3a412190d924f67e8720c`. It must terminate nonzero.
  No real branch or archive file was modified.

Results (post-push GitHub clean clone):

| Test | Shell | Exit code | Evidence |
|---|---|---|---|
| Positive | PowerShell | 0 | Patch applied; `SUCCESS: tracked tree matches ca82ead7049c9e29fd3db53466351305af68a2b3.`; all five archive checksums OK |
| Negative | PowerShell | 1 | `Tracked tree does NOT match ca82ead7049c9e29fd3db53466351305af68a2b3 (git diff --cached --quiet exit code 1)` thrown; no success line |
| Positive | Bash | 0 | Patch applied; `SUCCESS: tracked tree matches ca82ead7049c9e29fd3db53466351305af68a2b3.` |
| Negative | Bash | 1 | `FAIL: tracked tree does NOT match ca82ead7049c9e29fd3db53466351305af68a2b3 (git diff --cached --quiet exit code 1).`; no success line |

Pre-push local-clone runs gave the same four exit codes (0, 1, 0, 1). The
baseline checkout contained no `docs/review-archives` before the patch was
applied.

## 5. Task B — WO-03C-F independent review archive

Branch `review-archive/wo-03c-f-review` was created from the Task A commit
`35ce38bcfe200e2b9898471d19e2397653907c96`. It has two package commits:

1. `65598c25d54a79bc23de88ff308ec49881d5d437` —
   `docs: publish WO-03C-F independent review archive` (initial package).
2. `9729a6f4f2f7480c7246e35dd2c009641335a763` —
   `docs: compare WO-03C-F tree by tree object ID in clean clone` (correction
   after the clean-clone finding in §6).

Package directory on the branch: `docs/review-archives/WO-03C-F/`.

| File | Size (bytes) | SHA-256 |
|---|---|---|
| `README.md` | 17497 | `7e1f668b283afa88882dffa37ba05849ef36be0fe345f83f69eac8b56c22ea66` |
| `WO-03C-F-FULL-DIFF.patch` | 29335 | `560a219220c85fc1b1dbecd1f1e30e1637a0d4883486da33def78aeea258a820` |
| `WO-03C-F-FOLLOWUP-REPORT.md` | 19545 | `10806f9f6672f917d4bc3bdbca18d6349135273bed4d32d1197585dc7805b172` |
| `SHA256SUMS` | 342 | `17c47608fa5fc5f22c8613728bd510df2b7655fa5c2bc6fee809c71d6b9ee8f1` |
| `MANIFEST.txt` | 5817 | `f526f9acaacf82099d7c13ae8927e555b7dc7c39a7c4c04b3e40d44b8a7cc007` |
| `.gitattributes` | 156 | `68479ccf1b824c42de7261e1f4bb1fa33bceb51f70631cbcdf43efd65fd3788a` |

The published raw files on `review-archive/wo-03c-f-review` match these
SHA-256 values. `SHA256SUMS` lists the README, patch, report copy and
`.gitattributes`; `sha256sum -c SHA256SUMS` passed in the clean clone.

**Patch range:**

- Command: `git diff --binary --full-index ca82ead7049c9e29fd3db53466351305af68a2b3 6b4e2ccfd29c469157f0ecb9218706e5dfb50518`
- Base: `ca82ead7049c9e29fd3db53466351305af68a2b3`
- Final: `6b4e2ccfd29c469157f0ecb9218706e5dfb50518`
- Changed files: **4** (3 added, 1 modified):
  - `A docs/reports/WO-03C-F-FOLLOWUP-REPORT.md`
  - `M src/app/AppState.tsx`
  - `A src/app/initialLoad.ts`
  - `A tests/unit/initialLoad.test.ts`
- The patch does not include the earlier WO-03C implementation and no
  unrelated file.

**Report copy identity:** `git show 6b4e2cc…:docs/reports/WO-03C-F-FOLLOWUP-REPORT.md | cmp - WO-03C-F-FOLLOWUP-REPORT.md` returned identical (exit 0); both have SHA-256
`10806f9f6672f917d4bc3bdbca18d6349135273bed4d32d1197585dc7805b172`.

**README contents:** repository and branch; base, implementation, report and
`main`/`origin/progress` commits; verified ancestry; final tree object ID;
four-file scope; archive inventory; workspace-bound clean-clone procedure for
Windows PowerShell and Bash/Git Bash with fatal patch and tree checks; patch
inspection; validation table; known limitations and outstanding owner
decisions (D-18, O-06, O-07, owner acceptance pending). The README states
explicitly that no new application test run was performed for the archive and
that the test results in the report are the maintainer's recorded results.

**Patch application and final-tree comparison (GitHub clean clone):**

- Archive worktree HEAD: `9729a6f4f2f7480c7246e35dd2c009641335a763`.
- Base checkout HEAD after applying: `ca82ead7049c9e29fd3db53466351305af68a2b3`.
- `git apply --check` passed; `git apply` succeeded.
- Changed files after apply were exactly the four files above.
- `git write-tree` returned `401db0fa496b697eb8993b734cd17790f4c155f0`, equal to
  the tree object ID of `6b4e2ccfd29c469157f0ecb9218706e5dfb50518`.

## 6. Finding and deviation during Task B validation

The first clean-clone run (Task B package commit `65598c2…`) compared the
staged tree directly with commit `6b4e2ccfd29c469157f0ecb9218706e5dfb50518`
using `git diff --cached --quiet`. In a clean clone from GitHub this failed
with Git exit 128, "no such commit", because `6b4e2cc…` is on the local
`progress` branch and is not published on any remote branch. The PowerShell
procedure exited 1 (throw on non-zero `$LASTEXITCODE`), and the Bash procedure
exited 1 (comparison non-zero). Patch application had succeeded; only the
final comparison could not find the commit object.

Correction: the WO-03C-F README now compares the tracked tree by object ID.
After `git add -A`, it runs `git write-tree` and compares the returned tree
object ID (the exact staged tracked-tree hash) with the tree object ID of the
final commit, `401db0fa496b697eb8993b734cd17790f4c155f0`. The comparison is
still fatal on any mismatch or command failure, and it works in a clean
public clone without publishing `progress`. The README and MANIFEST state
this limitation and the tree object ID; `SHA256SUMS` and `MANIFEST.txt` were
refreshed. The correction was committed as a fast-forward commit
`9729a6f4f2f7480c7246e35dd2c009641335a763` on the new review branch; the
initial package commit `65598c2…` remains in its history. No force-push was
used.

## 7. Task B — package validation commands and results

Post-push GitHub clean-clone runs (exact shell blocks extracted from the
published README at
`https://raw.githubusercontent.com/Emne-Eiji/Gekkabijin/review-archive/wo-03c-f-review/docs/review-archives/WO-03C-F/README.md`)
inside `.tmp/` in the authorized workspace:

| Test | Shell | Exit code | Evidence |
|---|---|---|---|
| Positive | PowerShell | 0 | `SUCCESS: tracked tree 401db0fa496b697eb8993b734cd17790f4c155f0 matches the tree of 6b4e2ccfd29c469157f0ecb9218706e5dfb50518.`; all four checksums OK |
| Positive | Bash | 0 | Same success line; checksums OK; four expected files changed |
| Negative | PowerShell | 1 | `Tracked tree 401db0fa… does NOT match the tree of 6b4e2cc… (247e7d04…).` thrown; no success line |
| Negative | Bash | 1 | `FAIL: tracked tree 401db0fa… does NOT match the tree of 6b4e2cc… (247e7d04…).`; no success line |

Negative-test method: identical copies of the published blocks in disposable
`.tmp/` clones, with only the expected tree object ID replaced by the tree
object ID of the different commit `7c379aa644a7588570d3a412190d924f67e8720c`
(`247e7d044b7a82c32e0675cd5f059111254bb84d`). The real archive and branches
were not changed.

Independence checks in the clean GitHub clone:

- Local `progress` branch does not exist in the clone.
- `git branch -r --contains 6b4e2cc…` is empty; `origin/progress` does not
  contain `6b4e2cc…`.
- The base checkout contained no `docs/review-archives/WO-03C-F` before the
  patch was applied.
- Archive files were retrieved only from `review-archive/wo-03c-f-review`.

Environment note: a few GitHub clone attempts during validation hit a
transient network error ("fatal: early EOF" or a hung `git-remote-https`).
Those runs were stopped and retried; all results in this report are from the
successful clean runs.

## 8. GitHub branch and commit URLs

- WO-03C-G branch `review-archive/wo-03c-g`:
  https://github.com/Emne-Eiji/Gekkabijin/tree/review-archive/wo-03c-g
- Corrected WO-03C README:
  https://github.com/Emne-Eiji/Gekkabijin/blob/review-archive/wo-03c-g/docs/review-archives/WO-03C/README.md
- WO-03C-G commit `35ce38b…`:
  https://github.com/Emne-Eiji/Gekkabijin/commit/35ce38bcfe200e2b9898471d19e2397653907c96
- WO-03C-F review branch `review-archive/wo-03c-f-review`:
  https://github.com/Emne-Eiji/Gekkabijin/tree/review-archive/wo-03c-f-review
- WO-03C-F package directory:
  https://github.com/Emne-Eiji/Gekkabijin/tree/review-archive/wo-03c-f-review/docs/review-archives/WO-03C-F
- WO-03C-F package README:
  https://github.com/Emne-Eiji/Gekkabijin/blob/review-archive/wo-03c-f-review/docs/review-archives/WO-03C-F/README.md
- Initial package commit `65598c2…`:
  https://github.com/Emne-Eiji/Gekkabijin/commit/65598c25d54a79bc23de88ff308ec49881d5d437
- Package correction commit `9729a6f…`:
  https://github.com/Emne-Eiji/Gekkabijin/commit/9729a6f4f2f7480c7246e35dd2c009641335a763

## 9. Confirmations

- `progress` was **not pushed**. `origin/progress` remains
  `7c379aa644a7588570d3a412190d924f67e8720c`. Local `progress` keeps the two
  WO-03C-F commits and adds only this report commit (documentation).
- `main` was not modified (`f798030b98231e469da8209d4882f5f701f78a28` local
  and remote).
- `review-archive/wo-03c` (`f5ee6ab…`) and `review-archive/wo-03c-f`
  (`1e52811…`) were not modified locally or remotely.
- Only `review-archive/wo-03c-g` and `review-archive/wo-03c-f-review` were
  pushed.
- No merge, force-push, history rewrite, amend, cherry-pick, branch deletion
  or rename, release, tag or deployment occurred. No application source code,
  application tests, decision register or open owner item was changed.
- The temporary worktrees, clones and test files created under `.tmp/` were
  removed after validation; the pre-existing `.tmp/independent-review`
  directory was left untouched.

## 10. Limitations and deviations

- **Task B deviation:** the published package uses two commits instead of one
  (initial package `65598c2…` plus the tree-object-ID correction `9729a6f…`),
  and the clean-clone final-tree comparison uses the final commit's tree
  object ID instead of the commit object, because the final commit object is
  on local `progress` and not published. The tree object ID
  `401db0fa496b697eb8993b734cd17790f4c155f0` is the exact tracked-tree hash of
  `6b4e2cc…`; tree equality is verified cryptographically, but the clone
  cannot verify commit metadata or ancestry of `6b4e2cc…` directly. The
  commit hashes and verified ancestry are recorded in the README, MANIFEST
  and this report.
- **No new application audit:** this work order is packaging and
  reproducibility only. No application test suite was run; the test results
  in `WO-03C-F-FOLLOWUP-REPORT.md` remain the maintainer's recorded results.
- **Owner decisions:** WO-03C and WO-03C-F await owner acceptance. D-18
  medical-language review was not performed. O-06 and O-07 remain open.
- **Environment:** validation used Windows PowerShell (Windows PowerShell 5.1)
  and Git Bash. A few transient GitHub network errors occurred during clone
  attempts and were retried successfully.
- **Earlier archive branches:** `review-archive/wo-03c` and
  `review-archive/wo-03c-f` are preserved unchanged and still carry the older
  README text; use `review-archive/wo-03c-g` or
  `review-archive/wo-03c-f-review` for the corrected procedures.

## Acceptance

**This work is awaiting product-owner review and acceptance.** Passing checks
do not constitute owner acceptance. The product owner remains the sole
acceptance authority; any merge to `main`, release, deployment or further
publication requires a separate owner decision.
