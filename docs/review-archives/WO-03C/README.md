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
- Published on branch: `review-archive/wo-03c`
- Branch base: `ca82ead7049c9e29fd3db53466351305af68a2b3` (final WO-03C commit)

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
| `WO-03C-FULL-DIFF.patch` | Complete Git patch (`git diff --binary --full-index`) from the baseline to the final WO-03C commit. It covers 29 files: implementation, tests and documentation. It is not truncated. |
| `README.md` | This guide. |
| `SHA256SUMS` | SHA-256 checksums for every archive file except `SHA256SUMS` itself. |
| `MANIFEST.txt` | File inventory, byte sizes, SHA-256 values, commit hashes, generation date and repository URL. |

## Inspect the patch

```bash
git apply --stat docs/review-archives/WO-03C/WO-03C-FULL-DIFF.patch
git apply --summary docs/review-archives/WO-03C/WO-03C-FULL-DIFF.patch
less docs/review-archives/WO-03C/WO-03C-FULL-DIFF.patch
```

Or inspect the commit range directly in a clone:

```bash
git diff --binary --full-index 7c379aa644a7588570d3a412190d924f67e8720c ca82ead7049c9e29fd3db53466351305af68a2b3
```

## Verify the patch against the baseline

In a clone or an isolated checkout of the baseline only:

```bash
git checkout --detach 7c379aa644a7588570d3a412190d924f67e8720c
git apply --check docs/review-archives/WO-03C/WO-03C-FULL-DIFF.patch
git apply docs/review-archives/WO-03C/WO-03C-FULL-DIFF.patch
git add -A
git diff --cached --quiet ca82ead7049c9e29fd3db53466351305af68a2b3 && echo "matches final commit"
```

Verify the checksums:

```bash
cd docs/review-archives/WO-03C
sha256sum -c SHA256SUMS
```

## Validation performed before publication

All checks were run in the authorized workspace on 2026-12-20.

| Check | Command | Outcome |
|---|---|---|
| Report copy byte identity | `cmp docs/reports/WO-03C-REMEDIATION-REPORT.md docs/review-archives/WO-03C/WO-03C-REMEDIATION-REPORT.md` | Identical (exit 0) |
| Patch range and content | `git diff --binary --full-index 7c379aa644a7588570d3a412190d924f67e8720c ca82ead7049c9e29fd3db53466351305af68a2b3` | 29 files; full output written to the patch without truncation |
| Patch applies to baseline | `git worktree add --detach .tmp/wo03c-validate/wt 7c379aa644a7588570d3a412190d924f67e8720c`, then `git apply --check` and `git apply` inside the worktree | Applied with no errors |
| Resulting tree equals final commit | `git add -A && git diff --cached --quiet ca82ead7049c9e29fd3db53466351305af68a2b3` | Identical (exit 0) |
| Temporary worktree removed | `git worktree remove --force .tmp/wo03c-validate/wt` | Removed; main working tree untouched |
| SHA-256 checksums | `sha256sum -c SHA256SUMS` | All files OK |
| Secret and local-file scan | Manual review of file list and patch content | No credentials, tokens, private keys, personal data or unrelated local files |
| Plain-text readability | UTF-8 text files | All files are ordinary text readable on GitHub |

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
