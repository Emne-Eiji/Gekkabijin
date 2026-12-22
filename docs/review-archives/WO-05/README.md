# Gekkabijin — WO-05 Stage G Review Archive

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-05 — Stage G Production Audit, Hardening and Release-Readiness Evidence
**Date:** 2026-12-22
**Archive branch:** `review-archive/wo-05-review`
**Archive base (public):** `7c379aa644a7588570d3a412190d924f67e8720c` (`origin/progress`, public baseline)
**WO-05 target commit (local, unpublished):** `3fa628cb5d837c7eb9796f31351a684c43a9cac2` on `progress`
**WO-05 target tree:** `9bd9ca40f52aa3666c116ea1d6630591e85794c6`
**Accepted WO-04 corrected tree (for the subset patch only):** commit `0bbca150aa5c7f1bf3b219f302f6420f49da4261`, tree `14688b3d801e36887c3b02c07a0cdd8afd891a9f`

This archive package is for independent review of WO-05 Stage G. It is published separately from `progress`; `progress` remains unpushed, unmerged and undeployed. The product owner is the sole acceptance authority. This package was prepared by the implementation side; it is **not** an independent audit report, and independent review has not yet been performed.

---

## 1. Package contents

| Path | Purpose |
|---|---|
| `README.md` | This file: provenance, contents, reconstruction and verification steps |
| `MANIFEST.txt` | Every package file (except this manifest) with byte size and SHA-256 |
| `SHA256SUMS` | SHA-256 checksums in `sha256sum -c` format for all files except `MANIFEST.txt` and `SHA256SUMS` |
| `.gitattributes` | `* -text`: keeps package bytes stable across checkouts |
| `WO-05-STAGE-G-REPORT.md` | Standalone Stage G report: starting state, findings, audit results G-01 to G-09, verification matrix, limitations |
| `WO-05-EVIDENCE-INDEX.md` | Evidence index and reproduction guide |
| `WO-05-FULL-DIFF.patch` | Binary-capable `git diff` from public `7c379aa` to the WO-05 target tree; used for reconstruction |
| `WO-05-SUBSET-DIFF.patch` | Binary-capable `git diff` from the WO-04 corrected tree (`0bbca15`) to the WO-05 target tree; supplementary provenance |
| `evidence/` | JSON audit summaries (network inventory, console, axe, responsive, cache inventory, bundle), audit log and verification summary |
| `screenshots/` | 14 curated runtime screenshots of the production build (fictional fixtures) |

## 2. Integrity check

From the archive directory `docs/review-archives/WO-05/`:

```bash
sha256sum -c SHA256SUMS
```

Every listed file must report `OK`. `MANIFEST.txt` lists the same hashes with file sizes.

## 3. Reconstruct the exact target tree

The reconstruction needs only the public repository and this archive; no unpublished `progress` commit is required.

```bash
# From the public repository
git clone https://github.com/Emne-Eiji/Gekkabijin gekkabijin-verify
cd gekkabijin-verify
git checkout -b wo05-verify 7c379aa644a7588570d3a412190d924f67e8720c

# Apply the full patch from this archive directory
git apply --binary /path/to/docs/review-archives/WO-05/WO-05-FULL-DIFF.patch

# Reconstruct and compare the tree object ID
git add -A
git write-tree
# Expected: 9bd9ca40f52aa3666c116ea1d6630591e85794c6
```

The patch includes binary diffs for the 14 verification screenshots. The expected tree ID is recorded above and in `MANIFEST.txt`.

## 4. Re-run the verification

After reconstruction (or in the reconstructed worktree):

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

Recorded results for the WO-05 target tree (Chromium headless only, Windows, Node v26.15.1, Playwright 1.65.1):

- typecheck and test typecheck: exit 0
- unit: 22 files passed, 430 tests passed
- production build: exit 0, no build warnings
- specification checker: ALL CHECKS PASSED (1111 checks)
- documentation checker: ALL CHECKS PASSED (35 required documents, 31 asset files, 21 living documents)
- e2e: 48 passed (desktop and mobile Chromium)
- Stage G audit: 40 same-origin requests, 0 external, 0 personal-data URLs, 0 console errors; axe 31 states, 0 violations; 92 responsive checks, 0 horizontal overflow, dialogs fit 320 px; cache 1 cache and 23 shell entries, 0 personal data; 14 screenshots

## 5. Findings corrected in WO-05

| ID | Severity | Summary | Regression evidence |
|---|---|---|---|
| WO05-F01 | Medium | Missing hosting security-header configuration; added `public/_headers` with restrictive CSP and headers | `tests/e2e/security-headers.spec.ts` |
| WO05-F02 | High | Service-worker update reloaded over an unsaved daily-log draft; added draft tracking and confirmation dialog | `tests/e2e/update.spec.ts` |
| WO05-F03 | High (accessibility) | Dark-theme contrast failures on active nav description and future estimated day numbers; dark-only overrides added | axe 31 states, 0 violations (re-run) |
| WO05-F04 | Low | Unsupported `browsing-topics` token in `Permissions-Policy` caused a console warning; token removed before delivery | console log: 0 warnings |
| WO05-F05 | Low (visual/copy) | CSS title-cased user notes and reminder sentences; note/reminder override added | `tests/e2e/app.spec.ts` |

No Critical or High security/privacy finding remains unresolved. No finding required a product decision or architecture change.

## 6. Scope and provenance

- Only the intended WO-05 files are in this package and on the archive branch. No user records, credentials, environment files, private browser profiles or unrelated workspace data are included. All fixtures are fictional; audit-server URLs are local `127.0.0.1` addresses.
- The security headers are configured in the repository and verified locally against a static server that applies `dist/_headers`. They are **not** active on any deployed origin; deployment verification remains open (LR-05).
- Automated axe checks and keyboard tests do not establish complete WCAG 2.2 AA conformity. Manual screen-reader testing remains open (LR-04).
- Only Chromium was exercised. Firefox, WebKit and real-device testing remain open (LR-01, LR-02, LR-03).
- `progress` commit `3fa628c` is unpublished and was not pushed. The archive branch is based on public `7c379aa`. No merge, release, deployment, tag, force-push or history rewrite occurred.
