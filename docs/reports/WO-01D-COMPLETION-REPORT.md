# WO-01D — Completion Report: Stage A Acceptance, Publication to Main, README Refresh and Product Artwork

**Project:** Gekkabijin (月下美人) — The Beauty Under the Moon — A private cycle journal
**Work order:** WO-01D — record the product owner's formal acceptance of WO-01 Stage A (including WO-01A, WO-01B, WO-01C and WO-01C-A), publish the accepted `progress` work to `main`, refresh the public-facing README, and create original product artwork
**Prepared by:** the WO-01D session (technical lead role)
**Date:** 2026-12-01
**Status:** WO-01D work complete. The accepted Stage A history is published on `main`; the README refresh, the original artwork and this report are on `progress` pending owner review. **No implementation stage was begun**: no Stage B work, no application source or behaviour change, and the README/artwork work was **not** merged into `main`.

---

## A. Execution summary

| Item | Value |
|---|---|
| Work order and scope | WO-01D: (1) verify and publish the accepted Stage A `progress` work to `main`, (2) refresh the public README, (3) create and add original product artwork, (4) publish the README and artwork to `progress`. Documentation, presentation artwork, verification and publication only — no application implementation, no behaviour change, no Stage B, no resolution of remaining open decisions |
| Starting state (verified live, 2026-12-01) | Repository public at `https://github.com/Emne-Eiji/Gekkabijin`; remote `main` = `cf8435d0159c8b0ad77649bfc01f4e48ba9b3602`, remote `progress` = `b40adfa806a9c3d25a609630326d4b3a28726ac5`; `progress` exactly **20 commits ahead of `main`, 0 behind**; working tree clean; `git fsck` clean; no tags; single commit author identity throughout |
| Publication result | `main` fast-forwarded `cf8435d → b40adfa` (the accepted `progress` tip): no merge commit, no squash, no history rewrite, no force-push; verified on the remote by `git ls-remote` and independently through the GitHub API after the push |
| Final state | Remote `main` = `b40adfa` (published Stage A); remote `progress` = the WO-01D tip (this report is part of it; a commit cannot contain its own hash — the published `progress` SHA is recorded in the delivery summary). The two-branch workflow is intact |
| Files added | `docs/assets/gekkabijin-hero.svg`, `docs/assets/gekkabijin-emblem.svg`, `docs/assets/gekkabijin-social-preview.png` (original presentation artwork), `docs/evidence/wo01d-verification.txt` (full verification transcript), `docs/reports/WO-01D-COMPLETION-REPORT.md` (this file) |
| Files modified | `README.md`, `docs/ASSETS.md`, `docs/README.md`, `docs/HANDOFF.md`, `docs/future-plan/PRODUCT-ROADMAP.md`, `docs/future-plan/PROGRESS-LOG.md`, `scripts/verify-docs.mjs` |
| Files removed | None |
| Application source touched | **None.** No file under `src/`, `tests/`, `public/`, `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `playwright.config.ts`, `LICENSE` or `licenses/` was modified — proven by the scope review in §E (`git diff --name-only b40adfa -- src/ tests/ public/ …` is empty; the lockfile SHA-256 is unchanged) |
| Branches changed | `main` advanced by fast-forward publication of already-accepted work (the work order's authorised operation); all new WO-01D commits are on `progress` only. No branch creation or deletion, no force-push, no history rewrite, no tags |

## B. Stage A publication (work order phases 1–2)

### B.1 Phase 1 — inspection of the live repository

| Check | Result |
|---|---|
| Repository identity and visibility | `https://github.com/Emne-Eiji/Gekkabijin`, public, owner `Emne-Eiji`; confirmed by anonymous `git ls-remote`, anonymous clone and the GitHub API |
| Branch refs (live, immediately before publication) | `main` = `cf8435d…`, `progress` = `b40adfa…` — confirmed identically by `git ls-remote` and the GitHub branch API |
| Ahead/behind | `git rev-list --count origin/main..origin/progress` = **20**; `origin/progress..origin/main` = **0** — exactly the reported state |
| Accepted commits present | All 20 `main..progress` commits belong to the accepted work orders: 1 × WO-01 Stage A (`2be66c8`), 4 × WO-01A (`c9afb15`, `4813d42`, `221e5fc`, `8fb5ab8`), 5 × WO-01B (`0c39ab1`, `6a39586`, `cf0e9ba`, `3f84dac`, `5f07e35`), 9 × WO-01C (`4cc3d5f`, `71aeee1`, `094bf6a`, `ee67f26`, `a4694f2`, `8b855d0`, `4576908`, `ac347b4`, `3787052`), 1 × WO-01C-A (`b40adfa`) — no unrelated or unaccepted commits |
| Uncommitted changes | None: fresh clone, `git status --porcelain` empty; `git fsck --no-progress` reports no problems |
| Accepted documentation and evidence present | All five prior completion reports, the verification evidence, the checker evidence file and the full specification set are present under `docs/` (and are asserted by `scripts/verify-docs.mjs`) |
| Source-area delta `main` → `progress` | Only the three WO-01A icon PNG restorations under `public/icons/` — documented, checksum-verified baseline work (`docs/ASSETS.md` §7). No file under `src/` or `tests/` differs between the branches |
| Unexpected state | None. No stop condition was triggered; publication proceeded |

### B.2 Phase 2 — publication

The operation sequence (all steps executed in order):

1. `git fetch origin --prune`; remote refs re-verified immediately before publication (`main` still `cf8435d`, `progress` still `b40adfa`) — the target had not changed.
2. Local `main` advanced with `git merge --ff-only progress`: a pure fast-forward (`Updating cf8435d..b40adfa`, 46 files, +11 598/−449), and `git rev-list --parents -n 1 main` confirms a **single parent** — no merge commit was created.
3. `main` pushed over HTTPS with the owner-supplied credential (the credential was read from a sandbox-local file outside the repository, was not echoed, and is not stored in the repository, its remote URL, any commit, this report, or the delivery archive).
4. Post-push verification: `git ls-remote` shows remote `main` = `b40adfa` = remote `progress`; the GitHub branch API independently confirms both refs; `git merge-base --is-ancestor origin/progress origin/main` confirms every accepted commit is reachable from `main`; `git rev-list --count cf8435d..origin/main` = 20 — the published history is exactly the accepted 20 commits, nothing rewritten, nothing squashed.
5. The two-branch workflow is intact: `main` (accepted, stable) and `progress` (work in progress) both exist and track their remotes.

## C. README refresh (work order phase 3)

The public `README.md` was rewritten around the real product. Structure of the new README:

1. **Hero artwork** (`docs/assets/gekkabijin-hero.svg`) with a descriptive alt text, then the title, tagline and product identity.
2. **Why Gekkabijin exists** — the positioning: bleeding is an observation, menstruation is a classification; incomplete records stay incomplete; the user controls the record; nothing leaves the device.
3. **Core principles** — the six binding principles (privacy by design, local-first, user-controlled records, observation/classification distinction, no diagnostic claims, no fertility guarantees), each stated as the specifications state it.
4. **The journal** — the five sections (Today, Calendar, Log, Insights, Settings) presented in a table with the **real reference screenshots** from `docs/screenshots/` (five desktop 1440×900 captures plus one 390×844 mobile capture), each with an accurate description verified against the actual screens.
5. **Current status** — an honest three-row table: *working today* (the five-section visual prototype with fictional demo data), *specified, accepted, not implemented* (the full Stage A specification set, accepted by the owner and published on `main`), *not started* (persistence, production calculations, export/import, service worker). The README states plainly that Gekkabijin is not yet a usable product and that real personal health information must not be entered into the prototype.
6. **Development** — prerequisites, `npm ci`, the Playwright Chromium install, and every everyday command (`dev`, `typecheck`, `build`, `test:e2e`, `screenshots`, both node checkers) — **each command was checked against `package.json` and the actual scripts before being written, and re-executed in this work order** (§E).
7. **Technology, project structure, documentation index, privacy and limits, accessibility, roadmap and contributing, licence** — including the explicit statement that browser storage is not automatically encrypted, that the prototype is in-memory only, and that the product owner is the sole acceptance authority. The README closes with the identity emblem.

Claim verification performed: all commands exist in `package.json`; every markdown link and every image reference resolves to a repository file (asserted by `scripts/verify-docs.mjs` and by an explicit image-reference scan in §E); the screenshots are the baseline-verified reference captures (`docs/ASSETS.md` §4) of an application whose source is unchanged since the baseline; no external image, font or badge dependency exists anywhere in the README; the licence section retains the GPL-3.0-only declaration.

## D. Original product artwork (work order phase 4)

### D.1 Deliverables

| File | Format and dimensions | Purpose |
|---|---|---|
| `docs/assets/gekkabijin-hero.svg` | Vector, viewBox 1200 × 400 (77 KiB) | README hero banner: the layered cereus bloom beneath a warm moon on a night-aubergine ground, with a faint asanoha texture, an arching sage vine, drifting sakura petals, and the wordmark, kanji, tagline and descriptor set as vector paths |
| `docs/assets/gekkabijin-emblem.svg` | Vector, viewBox 640 × 640 (38 KiB) | Product identity emblem: a circular night seal — gold ring, cereus bloom under the moon, asanoha ground, the kanji wordmark 月下美人 and the spaced project name — reusable in future project materials; used as the README closing mark |
| `docs/assets/gekkabijin-social-preview.png` | Raster PNG, 1280 × 640, 256-colour optimised (34 KiB) | Social/share preview card (centred moon-and-bloom composition with the wordmark) — recommended for upload as the repository social preview image in the repository settings (an owner action; no repository file depends on it) |

### D.2 Design rationale

- **Identity continuity.** The artwork is drawn entirely from the project's preserved visual identity: the night grounds are the dark-theme background tokens (`#221a20`, `#2b2229`), the petals the ivory/sakura/rose accents, the details the gold and sage accents — all values are exact design tokens from `src/styles/tokens.css`. The moon's soft radial glow mirrors the in-app moon header treatment; the arching sage vine echoes `MoonBotanicalHeader`; the asanoha tile is the exact geometry of the in-app `AsanohaPattern` component. The compositions deliberately complement — never contradict — the application's light-theme icon and screens: the light icon and the night artwork are two expressions of one identity ("the beauty under the moon").
- **The bloom.** An original three-whorl layered cereus (ten cream outer blades, twelve sakura mid blades, eight rose inner blades around a gold centre with a stamen ring), each blade a curved, tapering path with a small deterministic organic variation. The bloom was refined over five render-and-review rounds until it read as a layered flower rather than a geometric star.
- **Self-containment.** All text is baked into vector outlines using harfbuzz shaping and glyph outlines from the project's own bundled fonts (Cormorant Garamond 600, Source Sans 3) plus Noto Serif SC SemiBold for the kanji wordmark; consequently the SVGs carry **no font dependency, no external reference and no network dependency of any kind** (the only URL in the files is the XML namespace declaration). Spelling of "Gekkabijin" and the kanji 月下美人 were verified letter-by-letter in the rendered output.
- **Sakura restraint.** The scattered sakura blossoms and drifting petals supply the "motifs used with restraint" note of the art direction; no ume or kiku element was forced into the compositions.

### D.3 Originality and licensing

Every path in all three files was authored for this work order from the project's own design tokens and motif vocabulary; no third-party artwork, stock illustration, licensed-source material or remotely hosted asset was used, traced or referenced. The fonts used for the text paths are the repository's own bundled OFL fonts (Cormorant Garamond, Source Sans 3) and Noto Serif SC (SIL OFL); glyph outlines rendered into static vector paths in an original composition do not impose the fonts' licence on the artwork, and no font file is embedded in the delivered assets. The artwork is original project work under the project licence (GPL-3.0-only); provenance is inventoried in `docs/ASSETS.md` §3.

## E. Verification (work order phase 5)

All commands were executed in the repository after the changes were applied (2026-12-01; Node v24.22.3, npm 11.19.1, git 2.47.3, Linux; Playwright Chromium headless shell build v1255 / Chrome 159.0.8154.6). The full transcript is preserved as `docs/evidence/wo01d-verification.txt`.

| # | Command | Result and exit code |
|---|---|---|
| 1 | `npm ci` | **Exit 0**; lockfile SHA-256 `d8494559…b625` before and after — unchanged |
| 2 | `npx playwright install chromium` | **Exit 0** (headless shell build v1255, already present) |
| 3 | `npm run typecheck` | **Exit 0**, no diagnostics |
| 4 | `npm run build` | **Exit 0**; clean `dist/`; 65 modules; JS 193.84 kB (60.32 gzip); CSS 31.26 kB (6.18 gzip) — identical to the recorded baseline sizes |
| 5 | `npm run test:e2e` | **12 / 12 passed** in 23.3 s (6 cases × desktop/mobile Chromium; includes the axe zero-violation checks and the zero-external-request check) |
| 6 | `node scripts/verify-spec-examples.mjs` | **1119 / 1119 checks passed**, exit 0 — zero FAIL lines |
| 7 | `node scripts/verify-docs.mjs` | **All checks passed, exit 0** — 28 required documents (including this report), 21 asset files (including the three artwork files) and 20 living documents verified (content, links, terminology, decision IDs, example headers, placeholder scan) |
| 8 | Artwork validity | All three files valid: both SVGs parse as XML; the PNG verifies as a well-formed 1280 × 640 PNG; sizes 77 KiB / 38 KiB / 34 KiB |
| 9 | External-dependency scan | The artwork contains no fetched resource of any kind; the only URL strings are the SVG XML namespace declarations |
| 10 | README link and image check | All 8 image references and every markdown link resolve to existing repository paths (also asserted by check 7) |
| 11 | Scope review | `git diff --name-only b40adfa` lists only `README.md`, `docs/ASSETS.md`, `docs/README.md`, `docs/HANDOFF.md`, `docs/future-plan/PRODUCT-ROADMAP.md`, `docs/future-plan/PROGRESS-LOG.md`, `scripts/verify-docs.mjs` (modified) plus the new `docs/assets/`, `docs/evidence/wo01d-verification.txt` and this report — **no application source or package/configuration file changed** |
| 12 | Lockfile | SHA-256 `d8494559…b625` before and after — unchanged |
| 13 | Secrets scan | No token, credential or secret appears anywhere in the working tree, the diff, the commits, this report, the logs or the archive (the push credential remained in a sandbox-local file outside the repository and was never echoed) |

Not performed, stated honestly: real-device, screen-reader, cross-browser and notification-channel testing; the e2e suite ran once (retries: 0); the mobile projects ran in desktop Chromium with a mobile viewport. The e2e suite validates the **prototype** (unchanged application); checks 6–7 validate the **specifications and documentation**. The artwork was additionally reviewed through five rendered-preview design iterations before finalisation.

## F. Git publication (work order phase 6)

| Item | Value |
|---|---|
| Branch | `progress` only, for the WO-01D commits (two coherent commits: the artwork and its inventory; then the README refresh, the acceptance records and the verification evidence including this report) |
| `main` | Advanced once, by the authorised fast-forward publication of the accepted Stage A history (`cf8435d → b40adfa`), **before** the README/artwork work began; re-verified unchanged after the `progress` push. The README/artwork work is **not** merged into `main` and remains pending owner review |
| History | No rewrite, no force-push, no deletion, no branch creation, no tags; the WO-01D commits extend the published history |
| Push verification | After pushing, the remote refs were re-fetched and cross-checked through the GitHub API; the remote `progress` tip matches the intended commit (identical SHA and tree); the local branch tracks it; the working tree is clean |
| Credentials | No token or secret appears in any source file, document, report, commit or archive; the push authenticated over HTTPS with the owner-supplied credential, which is not stored in the repository, its remote URL, or the delivered archive |

## G. Scope confirmation

- **No application change.** No React, TypeScript, CSS or HTML file, no test, no icon and no package/configuration file was modified (§E, row 11); `npm run build` produces byte-identical output sizes to the recorded baseline. No application behaviour, business logic, persistence, service-worker, notification or reminder implementation was started.
- **Stage B remains locked.** No domain implementation, storage or interface-connection work; no unit-test runner wiring; none of the O-05 items. This work order published and presented accepted work only.
- **No open decision was closed.** The owner's acceptance of Stage A **including decisions D-19…D-25** is stated in work order WO-01D §1 and is recorded here and in `docs/future-plan/PROGRESS-LOG.md`. The decision register `docs/DECISIONS.md` itself was **not** modified: its D-19…D-25 rows still read "Proposed (WO-01C…)" because flipping register statuses was not among this work order's enumerated authorisations. **Recommendation for owner review:** record the acceptance in the register (status Approved, reference WO-01D, date 2026-12-01) in a subsequent owner-directed change.
- Open items O-01…O-07 are unchanged and remain open; the known-defect list in `docs/HANDOFF.md` §7 is unchanged.
- Directly affected documentation was updated and nothing else: the documentation index, the handoff guide's current-state and history, the roadmap statuses, the progress log, the asset inventory and the documentation checker's deliverables list. `docs/DECISIONS.md` was deliberately left untouched (see above).
- No new product feature, no roadmap expansion, no licence change (GPL-3.0-only intact; OFL font texts intact), no telemetry, analytics, backend or remote asset was introduced.

## H. Delivery archive

A compressed delivery archive of the complete final repository state (source, updated README, all artwork, documentation, Git metadata with both `main` and `progress`, this report and the verification evidence) is delivered alongside this report. `node_modules`, build output, caches, temporary files and credentials are excluded by construction. The archive file name, byte size and SHA-256 checksum, together with a checksum file and extraction/verification evidence (file listing and confirmation that the archived `main` and `progress` refs equal the published remote refs), are provided in the delivery summary accompanying this work order.

## I. Outstanding items and recommendations

1. **Decision register update** (owner action, recommended): record the WO-01D acceptance of D-19…D-25 in `docs/DECISIONS.md` (see §G).
2. **Social preview upload** (owner action, optional): upload `docs/assets/gekkabijin-social-preview.png` as the repository social preview image in the repository settings.
3. **README/artwork acceptance** (owner action): this work remains on `progress` pending review; acceptance would advance `main` by fast-forward as in phase 2, under a future work order or explicit owner instruction.
4. Carried forward unchanged: open items O-01…O-07, the known prototype defects (`docs/HANDOFF.md` §7), and the unstarted stages C–G of the roadmap. Stage B begins only with a new work order.

The product owner remains the sole acceptance authority for all subsequent work.
