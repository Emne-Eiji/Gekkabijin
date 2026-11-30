# WO-01A — Completion Report: Stage A Audit Corrections

**Project:** Gekkabijin (月下美人) — The Beauty Under the Moon — A private cycle journal
**Work order:** WO-01A — Stage A Audit Corrections
**Prepared by:** the WO-01A development session (technical lead role)
**Date:** 2026-11-30
**Status:** WO-01A work complete on `progress`; awaiting product-owner acceptance

---

## A. Execution summary

| Item | Value |
|---|---|
| Starting commit (`progress`) | `2be66c8` — Stage A: architecture, specifications and delivery documentation |
| Final commit | The tip commit of this work order (this report is part of it; a commit cannot contain its own hash). The SHA is recorded in the delivery summary and is the published `progress` tip |
| Files added | `docs/ASSETS.md`, `docs/README.md` (documentation index), `docs/reports/WO-01A-COMPLETION-REPORT.md` (this file), 3 application icon PNGs, 12 verification screenshots (15 binary assets restored) |
| Files modified | `README.md`; `docs/DOMAIN-MODEL.md`, `docs/CALCULATION-SPEC.md`, `docs/VALIDATION-SPEC.md`, `docs/TEST-PLAN.md`, `docs/DECISIONS.md`, `docs/ARCHITECTURE.md`, `docs/HANDOFF.md`, `docs/VERIFICATION.md`; `docs/future-plan/IDEA-REGISTER.md`, `docs/future-plan/PRODUCT-ROADMAP.md`, `docs/future-plan/PROGRESS-LOG.md`; `docs/reports/WO-01-VERIFICATION-EVIDENCE.md`, `docs/reports/WO-01-STAGE-A-COMPLETION-REPORT.md`; `scripts/verify-spec-examples.mjs`, `scripts/verify-docs.mjs` |
| Files removed | `docs/GLM-5.4-INITIAL-PROMPT.md` (obsolete standalone development-prompt document) |
| Application source touched | **None.** No file under `src/`, `tests/e2e/`, `public/` (text), root configuration, `package.json`, `package-lock.json` or `LICENSE` was modified |
| Branches changed | **`progress` only.** `main` was not modified, not pushed to, and `progress` was not merged into it |

Commits (coherent reviewable units, in order): (1) explicit classification model
and eligibility gating; (2) public README and restored binary assets; (3)
neutral project documentation and documentation index; (4) fresh verification
results, extended documentation checker and this report.

## B. Domain corrections

**New classification representation (D-13).** The schema preview's boolean
`menstrual` field is replaced by an explicit three-state classification on every
bleeding observation: `unclassified` (the default: observed, no menstrual claim
made), `menstrual` (an explicit statement the observation is part of a menstrual
period), and `non-menstrual` (an explicit statement that it is not).
`unclassified` and `non-menstrual` are different facts — the first is an absent
classification, the second an explicit negative one. Invalid values (booleans,
free-text labels such as the audited `sp`) are rejected, never coerced
(`docs/VALIDATION-SPEC.md` §3).

**How start assertions are associated with classified events (D-14).** A start
(or end) assertion is a boundary annotation on a day record. It is a
calculation input **only when the same date carries a bleeding observation
classified `menstrual`**. Three association states are defined: *associated*
(anchors/completes), *pending* (no observation, or unclassified: retained,
inert, never blocking the record), and *conflicted* (explicitly non-menstrual:
retained, flagged, excluded until corrected). Boundary certainty is never a
prerequisite for retaining an observation, and classification is never inferred
from an assertion, bleeding characteristics, dates, gaps or surrounding
observations.

**How calculation eligibility is enforced.** `docs/CALCULATION-SPEC.md` §3–4 now
collect only *eligible starts* and *eligible ends* — assertions associated with
menstrual-classified observations. Intervals, the cycle day, completed periods,
duration statistics and the estimate all derive exclusively from those. A start
assertion alone can never create a menstrual-cycle anchor. The audited Example F
record encoding was corrected to the schema (the spotting day now carries
`classification: 'non-menstrual'`), and a new worked Example K demonstrates
numerically that pending and conflicted assertions anchor nothing, and that
classifying or reclassifying an observation changes the derived values.

**Partial and unclassified observations.** Partial menstrual observations
(classified days without boundary assertions) are retained and displayed as
episodes but are never complete periods for duration statistics. Unclassified
observations remain valid, permanent records that never enter any menstrual
calculation. Missing days never create synthetic observations or bridged
episodes.

**Checker coverage (work package 2.2).** `scripts/verify-spec-examples.mjs` now
validates every example record set against the domain schema and demonstrates
all eight mandatory rules: unclassified observations cannot create cycle
starts; non-menstrual observations cannot create cycle starts; start assertions
without a classified menstrual event cannot create cycle starts; a classified
menstrual start establishes an eligible anchor; partial observations are
retained but not completed periods; missing dates create nothing; invalid
classifications and malformed records are rejected without coercion; and
corrections or deletions of eligible observations recompute derived values.

## C. Documentation corrections

**README rewrite.** `README.md` is now a public-facing product introduction with
all twelve required elements: identity, product overview, principles, honest
current-status boundaries (prototype + specification only; no persistence,
offline, or production calculation claims), application structure, technology
and architecture, verified development commands, project structure, privacy and
limitations (browser storage not automatically encrypted; device security is
the user's responsibility), accessibility and compatibility objectives (targets
distinguished from verified results), roadmap links, and the GPL-3.0-only
licence. The GLM 5.4 handoff-recipient framing is gone.

**Agent-prompt documents removed.** `docs/GLM-5.4-INITIAL-PROMPT.md` was
deleted (it remains in the branch history, which is immutable by policy).

**Agent-centric documentation rewritten.** `docs/HANDOFF.md` is now a
contributor guide (neutral history, workflow, preservation contract, operating
rules for contributors, known defects, next-stage recommendation). The decision
register's D-09 wording was neutralized to "the designated maintainer". The
architecture document, roadmap, idea register and progress log were neutralized
(model names removed; facts retained). A documentation index,
`docs/README.md`, now distinguishes product requirements, architecture and
domain specifications, validation and testing, current status, future
direction, asset inventory and historical verification evidence. The
documentation checker enforces the absence of obsolete model/agent references
in living documents.

**Historical development records retained.** `docs/VERIFICATION.md`,
`docs/reports/WO-01-VERIFICATION-EVIDENCE.md` and
`docs/reports/WO-01-STAGE-A-COMPLETION-REPORT.md` are retained — they carry
meaningful verification evidence (archive identity, checksums, executed
commands) — and are now clearly labelled as historical development records with
banners stating that the living specifications govern where texts differ.

## D. Artwork and assets

- **Original assets recovered:** all 15 binary baseline files were present in
  the working tree from the verified delivery archive. Each was verified before
  commit: SHA-256 against the checksums recorded in the WO-01 verification
  evidence (15/15 matched) and byte-comparison against the verified delivery
  archive (archive SHA-256 `293f7976…`; 15/15 identical).
- **Assets restored to Git:** 3 application icons
  (`public/icons/gekkabijin-192.png`, `-512.png`, `-maskable-512.png`) and 12
  verification screenshots (`docs/screenshots/`). Production icons and
  verification evidence remain in separate directories.
- **Asset documentation:** `docs/ASSETS.md` inventories every asset with name,
  purpose, location, intended use, provenance, licence and class (production
  artwork / application icon / verification screenshot), including the SVG
  source, the two font families (SIL OFL 1.1) and the art direction. Decision
  O-03 is resolved.
- **Unrecoverable assets or licence questions:** none. No third-party artwork
  or fonts were introduced; nothing was invented or substituted.

## E. Verification

All commands were run in the repository after the corrections were applied
(2026-11-30; Node v24.22.3, npm 11.19.1, git 2.47.3, Linux; Playwright
chromium-headless-shell 159.0.8154.6 build v1255):

| # | Command | Result |
|---|---|---|
| 1 | `npm ci` | Exit 0; lockfile SHA-256 unchanged (`d8494559…b625`) |
| 2 | `npm run typecheck` | Exit 0, no diagnostics |
| 3 | `npm run build` | Exit 0 (clean `dist/`); 612 KB; JS 193.84 kB (60.32 gzip); CSS 31.26 kB (6.18 gzip) — identical to the recorded baseline sizes |
| 4 | `npx playwright install chromium` | Exit 0 |
| 5 | `npm run test:e2e` | **12 / 12 passed** in 24.4 s (6 cases × desktop/mobile Chromium; includes axe zero-violation checks and the zero-external-request check) |
| 6 | `node scripts/verify-spec-examples.mjs` | **158 / 158 checks passed** — worked examples A–K, domain-schema validation, the eight mandatory eligibility rules, calendar sanity |
| 7 | `node scripts/verify-docs.mjs` | All checks passed — 20 required documents, 18 asset files, decision IDs D-01…D-14, twelve scenarios, examples A–K, classification terminology, licence declarations, internal link resolution, absence of the removed prompt document, no obsolete model/agent references in living documents, no placeholders |
| 8 | Documentation link check | Included in check 7 (every relative link and backticked repository path in living documents resolves) |
| 9 | Asset inventory and file-presence check | Included in check 7 (`docs/ASSETS.md` plus all 18 asset files) |
| 10 | Git status review | Working tree clean apart from gitignored artefacts (`node_modules/`, `dist/`, `test-results/`, `tsconfig.tsbuildinfo`); all changes committed in coherent units |

Not run / not available, stated honestly: the "date helper checks: 66/66"
recorded in an earlier external review has no corresponding script in this
repository and could not be re-run (the closest in-repository equivalent, the
calendar-sanity section of `verify-spec-examples.mjs`, is part of the 158
checks); no real-device, screen-reader or cross-browser testing was performed;
the e2e suite ran once (retries: 0); mobile projects ran in desktop Chromium
with a mobile viewport.

## F. GitHub publication

| Item | Value |
|---|---|
| Branch | `progress` (fast-forward push of the WO-01A commits) |
| `main` | **Not modified, not pushed to; no merge of `progress` into `main`** |
| History | No force-push, no rewrite, no deletion of existing commits; the four WO-01A commits extend the published Stage A history |
| Push verification | After pushing, the remote `progress` tip was fetched and compared with the local branch (identical commit and tree) |

## G. Archive

The complete project archive — full source and documentation, the Git
repository with both `main` and `progress` branches, and all binary assets,
excluding `node_modules`, build output, caches and temporary files — is
delivered as `Gekkabijin-WO-01A-Delivery.tar.gz` alongside this report. The
archive's SHA-256 checksum and its integrity-test result are supplied with the
delivery (a checksum cannot be embedded in a file the archive itself contains).

## H. Outstanding issues

- Open decisions requiring the owner: **O-01** (import default mode) and
  **O-05** (small tooling changes: unit-test runner, test tsconfig, `engines`
  field, Playwright tightening — recommended as the first items of the next work
  order).
- No unresolved audit concerns from the WO-01A work packages remain; every
  acceptance-gate condition of §13 is met and verified.
- Stage B remains unauthorized: no implementation, persistence, service worker
  or feature work was started, and none may begin until the owner accepts
  Stage A (with these corrections) and issues a new work order.
