# WO-01 Stage A — Verification Evidence (historical development record)

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-01, Stage A
**Date:** 2026-11-30
**Prepared by:** the Stage A development session (technical lead role)
**Scope:** Verification performed during Stage A. Inspection and documentation
only; no application source was modified. Every claim below states how it was
verified.

> **Historical development record.** This report is preserved as evidence of
> what was verified during WO-01 Stage A. The WO-01A audit corrections
> (classification model, eligibility gating, examples, checker, assets) post-
> date it; where a value here differs from the current specifications, the
> specifications govern. Fresh WO-01A verification results are recorded in
> `docs/reports/WO-01A-COMPLETION-REPORT.md`.

---

## 1. Baseline archive identity — VERIFIED

| Item | Value |
|---|---|
| File | `Gekkabijin-GLM54-Handoff.tar.gz` (5.2 MB) |
| SHA-256 (computed) | `293f7976d15791a7425fe76a3542409b2241063ab8161532fa2ea743a72a9ba6` |
| SHA-256 (recorded baseline) | `293f7976d15791a7425fe76a3542409b2241063ab8161532fa2ea743a72a9ba6` |
| Result | **MATCH — verified as the recorded baseline** |

Contents: 103 tar entries = **78 files + 25 directories**, single root `gekkabijin/`,
no absolute paths, no `..` components, no symlinks. Note: earlier reports described
this archive as "102 files"; the actual count is 78 files — the verified hash is
the authority, and this count discrepancy is recorded, not silently corrected.

Binary content: 12 documentation screenshots in `docs/screenshots/` (~5.2 MB) and
3 app icon PNGs (~45 KB). All remaining 63 files are text.

## 2. Environment

| Component | Version |
|---|---|
| OS | Linux (sandbox) |
| Node.js | v24.22.3 |
| npm | 11.19.1 |
| git | 2.47.3 |
| Playwright (locked) | 1.65.1 |
| Chromium headless shell | 159.0.8154.6 (build v1255, 125.7 MiB download) |
| Locked: vite / typescript / react | 6.4.6 / 5.9.3 / 18.3.1 |

The lockfile is the reproducibility contract (manifest ranges resolve newer:
`^1.49.1` → 1.65.1 at lock time). A clean machine needs the 125.7 MiB browser
download before the e2e suite runs.

## 3. Commands executed and results

| # | Command | Result |
|---|---|---|
| 1 | `npm ci` | Exit 0. **Lockfile integrity:** SHA-256 `d84945590e2b333d0e2358555836210221029d2ef2d9f4ac43b1a4cc57ecb625` — identical before and after install (compared against the archive's copy via `tar -xzO`). |
| 2 | `npm run typecheck` (`tsc -b`) | Exit 0, no diagnostics. |
| 3 | `npm run build` (`tsc -b && vite build`) | Exit 0, 891 ms. Output: 612 KB `dist/`; JS 193.84 kB (60.32 kB gzip); CSS 31.26 kB (6.18 kB gzip). **Identical to the sizes recorded in the 29 Nov 2026 production inspection** — byte-level reproducibility confirmed. |
| 4 | `npx playwright install chromium` | Exit 0 (chromium-headless-shell v1255). |
| 5 | `npm run test:e2e` | **12 / 12 passed in 23.9 s**, 1 worker. Projects: desktop-chromium (1440×900), mobile-chromium (iPhone 13 profile, 390×844). Includes axe checks (zero violations, all five sections, both projects) and the external-request check (zero external requests during navigation). |
| 6 | `node scripts/verify-spec-examples.mjs` | **44 / 44 assertions passed** — every worked example and arithmetic rule in `docs/CALCULATION-SPEC.md` reproduced. |
| 7 | `node scripts/verify-docs.mjs` | **All checks passed** — 14 documents verified for required content, decision IDs D-01…D-12, the twelve scenarios, worked examples A–J, and absence of placeholder markers. |

Single run of the e2e suite (retries: 0) — a single pass is a single observation.
Mobile projects ran in desktop Chromium with a mobile viewport, not on a real
device. No screen-reader pass was performed. The network check covers
development-navigation only.

## 4. Git repository state (local working repository)

| Item | Value |
|---|---|
| Local `main` | `6035160` — "Baseline import: original Qwen UI/UX skeleton" (63 text files) |
| Local `progress` | 8 commits on top of `main` (architecture, domain model, calculation + verifier, validation, test plan, decisions + handoff, future-plan, docs check) |
| Tracked files on `progress` | 77 (all text) |
| Working tree | Clean; no untracked files |

Binary files are deliberately not tracked locally, mirroring exactly what the
API connection can transfer to GitHub; they are preserved byte-exact in the
delivered archive (§5).

## 5. Binary assets and the transfer limitation

The authorized GitHub connection transfers **text file content only** (the
contents API encodes provided content as UTF-8). The 15 binary baseline files
below cannot be transferred as bytes through that channel. They are included
byte-exact in the delivered Stage A archive, and the owner can restore them to
the repository locally at any time (decision O-03 in `docs/DECISIONS.md`):

| File | SHA-256 |
|---|---|
| `public/icons/gekkabijin-192.png` | `bf33d12b1348c900bf7c5b5d80ffebcec5edeeb60bc433100b2b8cb3f068c20d` |
| `public/icons/gekkabijin-512.png` | `544c335add18febddba3e9dbff531c614e1ea44c8b54b8f5f27dd1d8b1b51da0` |
| `public/icons/gekkabijin-maskable-512.png` | `80959e836f729ed6b186e1d519dff15b93892b04bee8103b8a569e5b0fd398e6` |
| `docs/screenshots/desktop-1440-today.png` | `46909cb1c55896f0dafb655691cf0f215dc111b6280615d6023d2193dfd1fe66` |
| `docs/screenshots/desktop-1440-calendar.png` | `224de4c285796704594db779a8455608e4cba26331c48d07dfa585f6d4fd65a7` |
| `docs/screenshots/desktop-1440-log.png` | `6704eb5621062319e337cd3efec9c084db59b30cacd39995a0a14cb6f894cfae` |
| `docs/screenshots/desktop-1440-insights.png` | `92bf5e2e3a1fd3ade79505def99a0c9e98f0c09f719d2e7da8fa8727f378b4cd` |
| `docs/screenshots/desktop-1440-settings-privacy.png` | `f6cef73a286e000049bc93a52e7f7b7286f1739a6fa4d38ac819d8c6ca2cddc0` |
| `docs/screenshots/mobile-390-today.png` | `dc35c37fdc64629b892eff52e713f460a670ba5d7c7080e9029157dcc53829fc` |
| `docs/screenshots/mobile-390-calendar.png` | `62e8ec4bd76fe9d1ade5036b9631e4c681b1c9b7d2c1a35689c84e53ca6817c8` |
| `docs/screenshots/mobile-390-log.png` | `523ff358774fd33b354c5424c3d70127552a738c486f2224af497f7fa69c2af7` |
| `docs/screenshots/mobile-390-insights.png` | `5c8c8d4904b927fee2d4b5b2db9d0afd238b37c77782e0f2a618ac3d9534a339` |
| `docs/screenshots/mobile-390-settings-privacy.png` | `f38cab65c7e1c9d406f597b21815f7004d107eb574d783f46c1e6ccce65a6d6c` |
| `docs/screenshots/mobile-320-today.png` | `0e66377e15824000c5df746ce276d80b525596c7e241e7e2e2fc0f62b57a1b77` |
| `docs/screenshots/tablet-820-today.png` | `aa3b081834ff914ccafd7b13ea1edd085afc06cb0cfcc82e406e6889204208b5` |

Restoration command (owner, from the extracted archive root):

```bash
git checkout progress
git add public/icons/*.png docs/screenshots/*.png
git commit -m "Restore binary baseline assets (icons and screenshots) from the verified archive"
git push origin progress
```

The three icons are also regenerable from the committed SVG via
`node scripts/generate-icons.mjs`.

## 6. Cross-check against the WO-00 inspection report

The complete WO-00 inspection report (delivered by the prior session as
`Gekkabijin-WO00-Inspection-Report.docx`/`.pdf` with 10 supporting screenshots)
was reviewed for consistency with the Stage A specifications:

- Its independently verified arithmetic matches exactly: Q1 = 28.25, Q3 = 32.5,
  range 28–33 days, window 30 November to 5 December 2026, centre 2 December 2026.
- Its corrected domain model (single stored truth per date; explicit start/end
  marks; episodes split by missing days; only explicit starts anchor; duration
  from the boundary pair) matches `docs/DOMAIN-MODEL.md`.
- The centre-statistic conflict it flagged (mean vs median for 3–4 intervals) is
  resolved by owner decision D-02, which `docs/CALCULATION-SPEC.md` implements.
- Its [Proposed] idea of inferring an end from a positively recorded non-bleeding
  following day was **not** adopted: WO-01's approved text requires explicit end
  assertions for completed periods. This remains a possible future owner
  refinement, not current specification.

## 7. GitHub push status

**See `docs/reports/WO-01-STAGE-A-COMPLETION-REPORT.md` §2 and §14 for the final
push status as recorded at Stage A time.** (Historical note: the publication
authorization of 2026-11-30 completed the publication in a restarted session —
both branches are published and the binary assets were restored in WO-01A.)

## 8. Files changed by Stage A

Created: 6 core specifications + 6 future-plan documents + 2 verification scripts
+ 2 report files (this one and the completion report). Updated:
`docs/HANDOFF.md` (Stage A edition; prior content preserved in the `main`
history). **No application source file (`src/`, `public/`, `tests/e2e/`,
configuration, manifest) was modified.** The verification commands above created
only gitignored artefacts (`node_modules/`, `dist/`, `test-results/`,
`tsconfig.tsbuildinfo`).
