# WO-03C Review Archive — Correction Note (WO-03C-F)

**Date:** 2026-12-20
**Branch:** `review-archive/wo-03c-f` (based on the original archive commit
`f5ee6abac60fcab14c606c197d9460e6c517ad16` on `review-archive/wo-03c`)
**Work order:** WO-03C-F — IR-05 initialization race and review archive
instructions

## Original issue

The first version of `README.md` in this directory told reviewers to check out
the WO-03C baseline commit `7c379aa644a7588570d3a412190d924f67e8720c` and then
run `git apply` on the relative path
`docs/review-archives/WO-03C/WO-03C-FULL-DIFF.patch`.

That path does not exist in the baseline commit. The archive directory is
introduced only on the separate archive branch. The archive files themselves
were valid, but the documented verification procedure could not be reproduced
from a clean clone.

## Correction

`README.md` now gives a complete procedure for a clean clone in Windows
PowerShell, with a concise Bash (and Git Bash) equivalent:

1. Clone `https://github.com/Emne-Eiji/Gekkabijin.git`.
2. Fetch the corrected archive branch `review-archive/wo-03c-f`.
3. Retrieve the archive into a separate worktree
   (`git worktree add --detach ../wo03c-archive origin/review-archive/wo-03c-f`),
   independent of the baseline checkout.
4. Check out the exact baseline
   `7c379aa644a7588570d3a412190d924f67e8720c`.
5. Run `git apply --check` and then `git apply` with the patch path from the
   archive worktree.
6. Run `git add -A` and compare the tracked tree with the final WO-03C commit
   `ca82ead7049c9e29fd3db53466351305af68a2b3` by using
   `git diff --cached --quiet`.

The corrected procedure was executed in a clean clone inside the authorized
workspace. The patch was retrieved from the archive branch, the exact baseline
was checked out, `git apply --check` passed, `git apply` succeeded, and the
resulting tracked tree matched `ca82ead7049c9e29fd3db53466351305af68a2b3`. No
file from the archive directory existed in the baseline worktree.

## Line-ending guard

`.gitattributes` in this directory sets `* -text` for the archive files. This
disables Git end-of-line conversion on Windows and other platforms, so the
checked-out archive files are byte-identical everywhere and `SHA256SUMS`
verifies against them on both LF and CRLF systems.

## Unchanged content

- `WO-03C-FULL-DIFF.patch`: unchanged from the original archive branch.
- `WO-03C-REMEDIATION-REPORT.md`: unchanged from the original archive branch.
- Baseline commit `7c379aa644a7588570d3a412190d924f67e8720c` and final commit
  `ca82ead7049c9e29fd3db53466351305af68a2b3` are unchanged references.
- `SHA256SUMS` and `MANIFEST.txt` were regenerated to list the corrected
  `README.md`, this correction note, and `.gitattributes`.

The original branch `review-archive/wo-03c` and its commit
`f5ee6abac60fcab14c606c197d9460e6c517ad16` remain unchanged. No merge, release,
tag or deployment was performed.
