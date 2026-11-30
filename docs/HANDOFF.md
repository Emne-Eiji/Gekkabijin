# Gekkabijin — Handoff and Operating Guide

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/HANDOFF.md (Stage A edition)
**Current state:** Stage A specification complete on branch `progress`, awaiting
product-owner acceptance. No implementation stage has begun.

This document supersedes the GLM 5.4 handoff that shipped with the baseline; the
prior version is preserved in the `main` branch history (commit: baseline import).
Its binding product principles, medical boundaries and UX preservation contract are
carried forward into the Stage A specifications and remain in force.

---

## 1. Project history in one page

1. **Qwen 4 Max** built the UI/UX skeleton (five sections, design system, demo
   data, Playwright suite). This verified archive is the baseline; its
   SHA-256 is recorded in the baseline commit and the verification evidence.
2. **GLM 5.4** reported Stage A/B production work, but no complete project
   deliverable ever arrived; none of its code is accepted as baseline.
3. An independent **production inspection** (29 Nov 2026) verified the skeleton,
   measured its defects (two sources of truth, biased estimates, preference
   presented as a model, calendar overflow at 320 px, and others) and proposed the
   staged plan.
4. **WO-00** (LOKI): clean-restart baseline verification — the archive hash was
   verified, the domain lesson (observations vs. complete periods) and the
   estimate rules were settled.
5. **WO-01 / Stage A (this work)**: GitHub repository established from the
   verified baseline; approved decisions recorded; domain, calculation,
   validation, architecture and test specifications written; future-direction
   register created. Specification only — no implementation.

## 2. Repository and workflow (D-09)

- Repository: https://github.com/Emne-Eiji/Gekkabijin
- Two branches only: **`main`** — accepted, stable work; **`progress`** — current
  approved work in progress. No other long-lived branches without owner approval.
- Stage A work lives on `progress` and is merged to `main` **only** after the owner
  accepts Stage A. Never merge unapproved work.
- LOKI (via the owner's authorized API connection) may initialize, commit and
  push. Never: force-push, rewrite published history, delete the repository,
  change visibility/settings/default branch, publish releases, or create tags
  implying acceptance.
- Transfer limitation: the API connection carries **text** content; the 15 binary
  baseline files (3 icon PNGs, 12 screenshots) are not on GitHub and are delivered
  in the Stage A archive with checksums (see O-03 in `docs/DECISIONS.md`).

## 3. How to run the baseline

```bash
npm ci                      # lockfile is the contract (Node LTS; verified on v24)
npx playwright install chromium   # once, ~126 MiB
npm run typecheck           # tsc -b
npm run build               # tsc -b && vite build
npm run test:e2e            # 12 cases, desktop + mobile chromium
node scripts/verify-spec-examples.mjs   # 44 spec-arithmetic assertions
```

The app is a demonstration skeleton: in-memory state, fictional data, fixed
`DEMO_TODAY`. Do not enter real personal health information until the persistence
stage ships.

## 4. Document map

| Path | Content |
|---|---|
| `README.md` | Project overview and run instructions (baseline edition) |
| `docs/ARCHITECTURE.md` | Verified baseline state, target layering, module disposition, policies |
| `docs/DOMAIN-MODEL.md` | Observations vs. classifications vs. boundary assertions; the twelve scenarios |
| `docs/CALCULATION-SPEC.md` | Date semantics, eligibility, statistics, estimate rules, worked examples A–J |
| `docs/VALIDATION-SPEC.md` | Input boundaries, duplicate rejection, import pipeline, error taxonomy |
| `docs/TEST-PLAN.md` | Status convention, verified baseline results, full planned case matrix |
| `docs/DECISIONS.md` | D-01…D-12, carried-forward approvals, open decisions O-01…O-05 |
| `docs/HANDOFF.md` | This guide |
| `docs/future-plan/` | Vision, roadmap, bleeding-event journal, idea register, progress log |
| `docs/reports/` | Stage A verification evidence and completion report |
| `docs/VERIFICATION.md`, `docs/GLM-5.4-INITIAL-PROMPT.md` | Historical baseline documents (unchanged) |

## 5. Preservation contract (binding)

Preserve the Qwen implementation as the design baseline: warm moonlit ivory/cream
surfaces; plum/aubergine hierarchy; muted sakura, dusty rose, sage, lavender and
restrained gold; Cormorant Garamond display + Source Sans 3 UI; night-blooming
cereus motif with subtle sakura/ume/kiku/asanoha patterning; five primary sections
with mobile bottom navigation and adaptive desktop navigation; light theme
primary. No redesign, no component library, no reorganization of the information
architecture as a side effect of implementing storage or calculations. Material
visible changes require prior owner approval; the only sanctioned corrections are
the accessibility fixes under D-06 (see `docs/ARCHITECTURE.md` §7).

## 6. Operating rules for future agents

1. The product owner is the only acceptance authority. Recommendations are not
   approvals.
2. Report and pause between stages. Never begin the next stage without an issued
   work order.
3. Never claim a test passed unless it was run and its result is available; report
   environment limits honestly.
4. Never present an estimate as a recorded fact; never let an estimate become a
   record.
5. Never put personal records in URLs, logs, caches, crash reports or test
   artifacts.
6. Never add a backend, account, analytics or remote asset to solve a local
   problem.
7. Never interpret a missing day, a missing boundary, or an unknown cause on the
   user's behalf.
8. Keep the domain layer pure, the repository boundary intact, and the UI
   unchanged.
9. Update `docs/future-plan/PROGRESS-LOG.md` when a future-direction item changes
   status; update `docs/DECISIONS.md` when a decision is made or changed.
10. When you discover a small code change is needed to make a specification
    testable, document the reason and request approval before making it.

## 7. Current known defects to carry (all scheduled for later stages)

- Two sources of truth (entries vs. cycle table) — resolved by the domain model at
  implementation time.
- Estimate anchoring by array order; duration including the open period;
  typical-length preference presented as a model value.
- `parseISODate` accepts invalid input (`NaN-NaN-NaN` keys possible).
- Calendar overflow at 320 px; "View calendar" touch target under 44 px; verbose
  live region; dialog background not inert / duplicate dialog ids.
- tsconfig excludes tests/config; Playwright `reuseExistingServer: true`.
- No unit-test runner wired; no engines field.

## 8. Recommended next stage (requires a new work order)

**Stage B — domain implementation:** the pure calculation engine of
`docs/CALCULATION-SPEC.md` with table-driven unit tests for every case in
`docs/TEST-PLAN.md` §3–§5; the validating `LocalDate` module; no React, no
storage, no UI changes. First items requiring owner approval (O-05): wire a
unit-test runner, a test tsconfig, an `engines` field, and tighten the Playwright
configuration. After the engine lands, the staged plan continues: persistence,
interface connection, export/import/deletion, service worker, audit — each a
separate work order with report-and-pause.
