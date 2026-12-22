# Gekkabijin — WO-04 Independent Review Archive (D-18 / O-06 / O-07)

## Purpose

This directory is a self-contained, read-only review package for work order
WO-04 (consolidated product decisions: D-18 non-medical identity and medication
removal, O-06 calendar marker acceptance and verification, O-07 approximate
date policy, repository description) together with the independent audit of
the original WO-04 target tree and the implementation-side correction of its
two Low documentation findings (WO04-LOW-01, WO04-LOW-02).

It lets an independent auditor inspect the complete WO-04 change set without
access to the maintainer's working directory and without publishing the
`progress` branch.

**This is a review archive only.** It is not an acceptance, merge, release,
publication or deployment authorization. The product owner remains the sole
acceptance authority. Nothing in this archive merges `progress` into `main`.

## Repository and branch

- Repository: https://github.com/Emne-Eiji/Gekkabijin
- Review archive branch: `review-archive/wo-04-review`
- Branch base: the published `origin/progress` commit
  `7c379aa644a7588570d3a412190d924f67e8720c` (tree
  `527c4de6988e1ff593f38e9d97cecd9bdb8ac092`)
- The package is committed on the review archive branch on top of that base.
  It is retrievable from the review archive branch alone and does not depend
  on `progress`.

## Exact review range and provenance

| Role | Commit | Tree |
|---|---|---|
| Published baseline (`origin/progress`) | `7c379aa644a7588570d3a412190d924f67e8720c` | `527c4de6988e1ff593f38e9d97cecd9bdb8ac092` |
| **Original audit target** (local `progress`, not published) | `30f25b4569dd4b6d94945c5fd4439c2a786dc976` | `f96c5b23403f8332e796319044ad316db356956f` |
| **Corrected final target** (local `progress`, not published) | `0bbca150aa5c7f1bf3b219f302f6420f49da4261` | `14688b3d801e36887c3b02c07a0cdd8afd891a9f` |
| `main` (unchanged, not part of this archive) | `f798030b98231e469da8209d4882f5f701f78a28` | `83a27884a78ce1ab79f043f58d33c79a4cb888cb` |

- The independent audit verdict **PASS WITH LOW FINDINGS** applies to the
  original audit target tree `f96c5b23…` (commit `30f25b4`). The audit report
  `AUDIT-REPORT-WO-04.md` is preserved unchanged (SHA-256
  `c512d368352108d04623f95aa7c99f5f7eba98686898488379c45ba1f12d0b2d`).
- The documentation corrections for WO04-LOW-01 (in
  `docs/STORAGE-AND-OFFLINE.md`) and WO04-LOW-02 (in `docs/VISUAL-STATES.md`),
  plus matching active-document O-06 wording in `docs/ASSETS.md`,
  `docs/ARCHITECTURE.md`, `docs/HANDOFF.md`, `docs/future-plan/PRODUCT-ROADMAP.md`
  and `docs/future-plan/PROGRESS-LOG.md`, were made and verified by the
  implementation side in commit `0bbca15` (documentation only; 8 files,
  including the new `docs/reports/WO-04-AUDIT-CORRECTION-ADDENDUM.md`).
- The corrected final target tree `14688b3d…` is **not independently audited**.
  No re-audit was performed; a re-audit of the corrected tree requires a
  separate commission.
- Both `progress` commits (`1b5594e`, `30f25b4`, `0bbca15`) are local and not
  published. `progress` is 9 commits ahead of `origin/progress` and remains
  unpushed.

## Scope covered by the patch

`WO-04-FULL-DIFF.patch` is the complete local `progress` diff from the
published baseline `7c379aa` to the corrected final target `0bbca15`
(63 files changed, generated with `git diff 7c379aa 0bbca15`, text files only).
`WO-04-SUBSET-DIFF.patch` is the WO-04 subset from `0d2002c` to `0bbca15`
(41 files changed, generated with `git diff 0d2002c 0bbca15`). The patches
cover the WO-04 work and its documentation correction only; earlier commits
between `7c379aa` and `0d2002c` are outside the WO-04 subset.

## Archive contents

| File | Purpose |
|---|---|
| `README.md` | This guide. |
| `AUDIT-REPORT-WO-04.md` | Independent audit report (unchanged; verdict PASS WITH LOW FINDINGS on the original audit target tree `f96c5b23…`). |
| `CORRECTION-ADDENDUM-WO-04.md` | Owner/implementation-side addendum: WO04-LOW-01/02 corrections, other stale O-06 wording, provenance statement. |
| `WO-04-D18-O06-O07-CLOSURE-REPORT.md` | WO-04 implementation closure report (corrected final target tree). |
| `WO-04-FULL-DIFF.patch` | Complete Git patch `7c379aa..0bbca15` (63 files; not truncated). |
| `WO-04-SUBSET-DIFF.patch` | WO-04 subset patch `0d2002c..0bbca15` (41 files; not truncated). |
| `SHA256SUMS` | SHA-256 checksums for every archive file except `SHA256SUMS` itself and `MANIFEST.txt`. |
| `MANIFEST.txt` | File inventory, byte sizes, SHA-256 values and verification notes. |
| `.gitattributes` | `* -text` so archive files stay byte-identical on every platform. |

## Verify the archive

From the archive directory, in Git Bash:

```
sha256sum -c SHA256SUMS
```

Every line must report `OK`. In PowerShell, compare
`Get-FileHash -Algorithm SHA256 <file>` with `MANIFEST.txt`.

## Reconstruct the corrected final target tree (fatal workspace-bound procedure)

This procedure is workspace-bound: it must not modify the Gekkabijin working
tree. Run it in a fresh scratch directory under `.tmp/` (inside the authorized
workspace root), with a clean clone of the public repository. Any mismatch
stops the procedure with a nonzero exit.

Git Bash:

```
set -e
ROOT="/d/Alien_Workspace/Cherry Studio Workspace/GEKKABIJIN"
ARC="$ROOT/.tmp/wo04-archive"
SCRATCH="$ROOT/.tmp/wo04-reconstruct"
rm -rf "$SCRATCH"
mkdir -p "$SCRATCH"
git clone https://github.com/Emne-Eiji/Gekkabijin.git "$SCRATCH/clone"
cd "$SCRATCH/clone"
test "$(git rev-parse HEAD)" = "f798030b98231e469da8209d4882f5f701f78a28"
git fetch origin progress
git worktree add --detach "$SCRATCH/wt" origin/progress
cd "$SCRATCH/wt"
test "$(git rev-parse HEAD)" = "7c379aa644a7588570d3a412190d924f67e8720c"
test "$(git rev-parse HEAD^{tree})" = "527c4de6988e1ff593f38e9d97cecd9bdb8ac092"
git apply "$ARC/docs/review-archives/WO-04/WO-04-FULL-DIFF.patch"
git add -A
TREE="$(git write-tree)"
echo "reconstructed tree: $TREE"
test "$TREE" = "14688b3d801e36887c3b02c07a0cdd8afd891a9f"
echo "RECONSTRUCTION MATCH"
cd "$SCRATCH/clone"
git worktree remove --force "$SCRATCH/wt"
cd "$ROOT"
rm -rf "$SCRATCH"
echo "CLEANED"
```

PowerShell (same checks; run from the repository root):

```
$ErrorActionPreference = "Stop"
$root = "D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN"
$arc = "$root\.tmp\wo04-archive"
$scratch = "$root\.tmp\wo04-reconstruct"
if (Test-Path $scratch) { Remove-Item -Recurse -Force $scratch }
New-Item -ItemType Directory -Path $scratch | Out-Null
git clone https://github.com/Emne-Eiji/Gekkabijin.git "$scratch\clone"
Set-Location "$scratch\clone"
if ((git rev-parse HEAD) -ne "f798030b98231e469da8209d4882f5f701f78a28") { throw "main mismatch" }
git fetch origin progress
git worktree add --detach "$scratch\wt" origin/progress
Set-Location "$scratch\wt"
if ((git rev-parse HEAD) -ne "7c379aa644a7588570d3a412190d924f67e8720c") { throw "baseline commit mismatch" }
if ((git rev-parse "HEAD^{tree}") -ne "527c4de6988e1ff593f38e9d97cecd9bdb8ac092") { throw "baseline tree mismatch" }
git apply "$arc\docs\review-archives\WO-04\WO-04-FULL-DIFF.patch"
git add -A
$tree = (git write-tree).Trim()
Write-Output "reconstructed tree: $tree"
if ($tree -ne "14688b3d801e36887c3b02c07a0cdd8afd891a9f") { throw "tree mismatch" }
Write-Output "RECONSTRUCTION MATCH"
Set-Location "$scratch\clone"
git worktree remove --force "$scratch\wt"
Set-Location $root
Remove-Item -Recurse -Force $scratch
Write-Output "CLEANED"
```

The comparison uses the **tree object ID** because the target commits are
unpublished: a clean public clone does not contain commit `0bbca15`. The
`git write-tree` result must equal the tree object ID recorded by Git for the
corrected final commit, `14688b3d801e36887c3b02c07a0cdd8afd891a9f`. Any
different tracked tree produces a different tree object ID and the procedure
exits nonzero.

## Administrative status

- **WO04-LOW-01 and WO04-LOW-02:** resolved by the implementation side
  (documentation correction commit `0bbca15`).
- **D-18, O-06, O-07:** implementation complete, subject to owner acceptance.
- **WO-04 owner acceptance:** still pending.
- **Independent audit:** verdict PASS WITH LOW FINDINGS on original audit target
  tree `f96c5b23…`; the corrected tree is not independently audited.
- **Launch-readiness items still open:** Firefox, WebKit, real-device testing,
  screen-reader testing and deployment verification.
- **Git branches:** `progress` is local only and was not pushed. This package
  does not merge, release, tag or deploy anything; `main` is unchanged.
