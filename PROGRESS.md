# Gekkabijin — Release Completion Progress

**Work order:** WO-03 (Stages C–G), issued by the product owner on 2026-12-18.
**Goal:** take Gekkabijin from "prototype + accepted specification + tested domain engine"
to a complete, tested, releasable, presentable product.

**Branches:** work happens on `progress` (extends the WO-02 tip `2b3e29c`).
`main` is fast-forwarded only at the end, after full verification.

---

## 1. Phase 1 — Current State Assessment

| Area | Finding | Evidence |
|---|---|---|
| Product | Private, local-first menstrual-cycle journal PWA (月下美人). Five sections: Today, Calendar, Log, Insights, Settings. No backend, no accounts, no telemetry. | `README.md`, `docs/ARCHITECTURE.md` §2 |
| Stack | React 18 + TypeScript 5 + Vite 6, plain CSS design tokens, Vitest 3.2.7 unit runner, Playwright + axe-core e2e. Fonts bundled locally under OFL. | `package.json`, `src/styles/tokens.css` |
| Domain engine | **Complete and tested.** 11 modules in `src/domain/`; 335 unit tests (14 files) covering LC-01…LC-20, BC-01…BC-24, Examples A–P, the eligibility matrix and date/time cases. Not wired to the UI. | `src/domain/`, `tests/unit/`, commit `2b3e29c` |
| UI | **Prototype only.** In-memory state, fictional demo data, fixed `DEMO_TODAY = '2026-11-29'`, mock selectors, `DemoNotice` banners. | `src/app/AppState.tsx`, `src/data/mockData.ts`, `src/data/mockSelectors.ts` |
| Persistence | **Absent.** No IndexedDB, no service worker. | — |
| Export/import/deletion | **Absent** (UI shows "next phase" placeholders). | `src/features/settings/DataManagementPanel.tsx` |
| Offline | **Absent.** Manifest + icons exist, no service worker. | `public/manifest.webmanifest` |
| Tests | 335 unit tests pass; 12 e2e cases; 2 spec checkers (`verify-spec-examples.mjs`, `verify-docs.mjs`). | `docs/evidence/wo02-verification.txt` |

### 1.1 Reconciliation of the three sources

| Source | State | Relationship |
|---|---|---|
| GitHub `main` (`f798030`) | Stage A specs accepted & published | Authoritative documentation. |
| GitHub `progress` (`2b3e29c`) | Stage B pure domain engine (WO-02) | Authoritative implementation. |
| Previous working copy `Gekkabijin-GLM54-Handoff.tar.gz` | Original UI/UX baseline | `src/` is **byte-identical** to the repo baseline except that the repo adds `src/domain/*` (verified by `git diff --no-index`). |
| Previous working copy `Loki/01/Gekkabijin-StageA-WO01.tar.gz` | Repo state at WO-01 Stage A (includes `.git`) | Same as GitHub `main` history. |
| Previous working copy `STAGE-B-REPORT.md` | Report for an **alternative** domain implementation (`entries`/`episodes`/`intervals`/`statistics`, 172 tests) | **Contradiction — not accepted.** The code was never delivered into any archive or branch, and `docs/HANDOFF.md` §1.2 records that "a later reported production phase never delivered a complete project; none of that reported code is accepted as baseline". The repo's WO-02 model (`observations`/`pairing`/`questions`/`reminders`) is the authoritative one. |

### 1.2 Known defects carried into this work order

1. Two sources of truth (`entries` vs. `CycleRecord` table) — resolved by retiring `CycleRecord`.
2. Estimate anchored by array order; duration includes the open period; typical-length preference presented as a model value — resolved by the domain engine.
3. `parseISODate` accepts invalid input (`NaN-NaN-NaN` keys possible).
4. Calendar overflow at 320 px; "View calendar" touch target < 44 px; verbose live region; dialog background not inert; duplicate dialog ids (D-06).
5. `Preferences.typicalCycleLength` / `typicalPeriodLength` are removed by D-03 but still live in the UI.

---

## 2. Phase 2 — Completion Plan

See `docs/reports/WO-03-COMPLETION-REPORT.md` for the executed record.

---

## 3. Phase 3/4 — Execution Status

| # | Item | Status |
|---|---|---|
| 0 | Phase 1 assessment | ✅ complete |
| 1 | Stage C — persistence layer | ⏳ pending |
| 2 | Stage D — interface connection | ⏳ pending |
| 3 | Stage E — export / import / deletion | ⏳ pending |
| 4 | Stage F — service worker / offline | ⏳ pending |
| 5 | Stage G — audit / release readiness | ⏳ pending |
