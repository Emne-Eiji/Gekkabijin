# Gekkabijin — WO-05A Independent Audit Finding Closure Review Archive

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-05A — Independent Audit Finding Closure
**Date:** 2026-12-23
**Archive branch:** `review-archive/wo-05a-review`
**Archive directory:** `docs/review-archives/WO-05A/`
**Public baseline:** `7c379aa644a7588570d3a412190d924f67e8720c` (`origin/progress`)
**Independently audited WO-05 target tree:** `9bd9ca40f52aa3666c116ea1d6630591e85794c6`
**WO-05A implementation commit:** `a28da1ebd24b8506e67d21a6f30bea056694f949` (tree `07793e39ee791dda6e2b22a5992027e2f14bc568`)
**WO-05A target commit:** `ded8d24ae5eae255625a51b83dcbb8c29fba3eb5` on `progress` (unpublished)
**WO-05A corrected target tree:** `767262213addfa91629162b59599b2fbe44ef03c`
**`main`:** `f798030b98231e469da8209d4882f5f701f78a28` (unchanged)

This package is for independent review of the WO-05A closure. It is published separately from `progress`; `progress` remains unpushed, unmerged and undeployed. The product owner is the sole acceptance authority. This package was prepared by the implementation side; it is **not** an independent audit report, and independent review and owner acceptance have not been performed.

## 1. Package contents

| Path | Purpose |
|---|---|
| `README.md` | This file: provenance, contents, reconstruction, verification results and boundaries |
| `MANIFEST.txt` | Every package file (except this manifest) with byte size and SHA-256 |
| `SHA256SUMS` | SHA-256 checksums in `sha256sum -c` format for all files except `MANIFEST.txt` and `SHA256SUMS` |
| `.gitattributes` | `* -text`: keeps package bytes stable across checkouts |
| `WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md` | WO-05A closure report: starting state, corrections, tests, verification matrix, limitations |
| `WO-05-EVIDENCE-INDEX.md` | Updated Stage G evidence index (WO-05A refresh: 35 axe states, 94 responsive checks) |
| `WO-05A-FULL-DIFF.patch` | Binary-capable `git diff` from public `7c379aa644a7588570d3a412190d924f67e8720c` to the corrected WO-05A target tree |
| `WO-05A-SUBSET-DIFF.patch` | Binary-capable `git diff` from WO-05 target tree `9bd9ca40f52aa3666c116ea1d6630591e85794c6` to the corrected WO-05A target tree |
| `evidence/` | Final audit JSON evidence, `audit-run.log` and `verification-summary.txt` |
| `screenshots/` | 14 curated runtime screenshots of the production build (fictional fixtures) |

## 2. Integrity check

From the archive directory `docs/review-archives/WO-05A/`:

```bash
sha256sum -c SHA256SUMS
```

Every listed file must report `OK`. A changed or missing file makes the command exit nonzero with `FAILED`.

## 3. Reconstruct the exact corrected target tree

The reconstruction needs only public GitHub material and this archive; no unpublished `progress` commit is required.

### Route A — public baseline + full WO-05A patch

```bash
git clone https://github.com/Emne-Eiji/Gekkabijin gekkabijin-verify-a
cd gekkabijin-verify-a
git checkout -b wo05a-verify-a 7c379aa644a7588570d3a412190d924f67e8720c
git apply --binary /path/to/docs/review-archives/WO-05A/WO-05A-FULL-DIFF.patch
git add -A
tree=$(git write-tree)
test "$tree" = "767262213addfa91629162b59599b2fbe44ef03c" || { echo "Route A MISMATCH: $tree"; exit 1; }
echo "Route A matched: $tree"
```

### Route B — WO-05 target via existing WO-05 archive + WO-05A subset patch

```bash
# Copy the two patch files from this archive and the WO-05 full patch from
# the existing WO-05 archive to a path outside the clone first.
git clone --branch review-archive/wo-05-review https://github.com/Emne-Eiji/Gekkabijin gekkabijin-verify-b
cd gekkabijin-verify-b
git checkout -b wo05a-verify-b 7c379aa644a7588570d3a412190d924f67e8720c
git apply --binary /path/to/WO-05-FULL-DIFF.patch
git add -A
wo05tree=$(git write-tree)
test "$wo05tree" = "9bd9ca40f52aa3666c116ea1d6630591e85794c6" || { echo "WO-05 MISMATCH: $wo05tree"; exit 1; }
git apply --binary /path/to/WO-05A-SUBSET-DIFF.patch
git add -A
tree=$(git write-tree)
test "$tree" = "767262213addfa91629162b59599b2fbe44ef03c" || { echo "Route B MISMATCH: $tree"; exit 1; }
echo "Route B matched: $tree"
```

Both routes must print the expected tree `767262213addfa91629162b59599b2fbe44ef03c`. The checks fail with a nonzero exit and no success message when the computed tree differs.

## 4. Re-run the verification

```bash
npm ci
npx playwright install chromium
npm run typecheck
npm run typecheck:tests
npm run test:unit
npm run build
node scripts/verify-spec-examples.mjs
node scripts/verify-docs.mjs
CI=1 npm run test:e2e
npm run audit:stage-g
```

Expected results on the corrected target tree: typecheck and test typecheck exit 0; 430 unit tests pass; build exits 0; 1111 specification checks pass; documentation check exits 0; 66 E2E tests pass; audit reports 35 axe states with 0 violations, 94 responsive checks with 0 horizontal overflow and 4/4 dialogs fitting at 320 px, update-dialog check 2/2, 40 same-origin requests with 0 external and 0 personal-data URLs, 0 console errors, cache 1/23 entries with 0 personal data. Implementation-side evidence is in `evidence/`.

## 5. Reconstruction verification (implementation-side)

- Fresh clone of this archive branch: HEAD `ded8d24ae5eae255625a51b83dcbb8c29fba3eb5`, parent of the report commit `a28da1ebd24b8506e67d21a6f30bea056694f949`, package files present only under `docs/review-archives/WO-05A/`; `sha256sum -c SHA256SUMS` reported every file OK with exit 0.
- Route A fresh clone at `7c379aa644a7588570d3a412190d924f67e8720c` + `git apply --binary WO-05A-FULL-DIFF.patch`: `git write-tree` = `767262213addfa91629162b59599b2fbe44ef03c` (exit 0, matched).
- Route B fresh clone at `7c379aa644a7588570d3a412190d924f67e8720c` + existing WO-05 full patch then `git apply --binary WO-05A-SUBSET-DIFF.patch`: WO-05 intermediate tree `9bd9ca40f52aa3666c116ea1d6630591e85794c6` matched, final `git write-tree` = `767262213addfa91629162b59599b2fbe44ef03c` (exit 0, matched).
- Negative checks: applying the subset patch to the public baseline fails with a nonzero exit; a tampered reconstructed tree gives a nonzero exit and mismatch message without the success message; a modified package file makes `sha256sum -c SHA256SUMS` exit nonzero with `FAILED`.
- The temporary verification clones/worktrees were inside `.tmp/` under the authorized workspace and were removed after verification.

## 6. Scope and boundaries

- Corrected: AUD-01 (all remaining user-entered text casing paths), AUD-02 (unsaved Log draft guard on in-app transitions), AUD-04 (calendar date-detail axe states and 320 px update-dialog checks). AUD-03 is informational; AUD-05 remains the LR-05 deployment decision.
- Existing update safeguard remains effective and cannot race or bypass the navigation guard.
- The in-app draft guard does **not** protect browser refresh, tab closure, browser crash, operating-system termination or power loss; there is no `beforeunload` prompt and no automatic draft recovery.
- Automated accessibility evidence does not claim complete WCAG 2.2 AA conformity. Firefox, WebKit, physical devices, manual screen readers and deployed security headers were not verified. LR-01 to LR-05 remain OPEN.

## 7. Cleanliness

The package contains only fictional test fixtures, generated audit output, local `127.0.0.1` audit-server URLs, source patches and application screenshots. It contains no credentials, tokens, environment files, private browser profiles, real personal records or unrelated workspace material.
