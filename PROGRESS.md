# Gekkabijin — Release Completion Progress

**Work order:** WO-03 (Stages C–G), issued by the product owner on 2026-12-18.
**Goal:** take Gekkabijin from "prototype + accepted specification + tested domain engine"
to a complete, tested, releasable, presentable product.

**Branches:** work happens on `progress` (extends the WO-02 tip `2b3e29c`).
`main` is untouched (`f798030`). Nothing is merged to `main`.

---

## 1. Phase 1 — Current State Assessment (before WO-03)

| Area | Finding | Evidence |
|---|---|---|
| Product | Private, local-first menstrual-cycle journal PWA (月下美人). Five sections: Today, Calendar, Log, Insights, Settings. No backend, no accounts, no telemetry. | `README.md`, `docs/ARCHITECTURE.md` §2 |
| Stack | React 18 + TypeScript 5 + Vite 6, plain CSS design tokens, Vitest unit runner, Playwright + axe-core e2e. Fonts bundled locally under OFL. | `package.json`, `src/styles/tokens.css` |
| Domain engine | Complete and tested. 11 modules in `src/domain/`; 335 unit tests (14 files) covering LC-01…LC-20, BC-01…BC-24, Examples A–P, the eligibility matrix and date/time cases. Not wired to the UI. | `src/domain/`, `tests/unit/`, commit `2b3e29c` |
| UI | Prototype only. In-memory state, fictional demo data, fixed `DEMO_TODAY`, mock selectors, `DemoNotice` banners. | `src/app/AppState.tsx`, `src/data/mockData.ts` |
| Persistence | Absent. No IndexedDB, no service worker. | — |
| Export/import/deletion | Absent (UI showed "next phase" placeholders). | `src/features/settings/DataManagementPanel.tsx` |
| Offline | Absent. Manifest + icons existed, no service worker. | `public/manifest.webmanifest` |

The three reconciliation sources (GitHub `main`, `progress`, the previous
working copies) and the earlier contradiction with an undelivered alternative
domain implementation were assessed as recorded in the WO-02 delivery; the
repository's WO-02 domain model is the authoritative one.

---

## 2. Phase 2 — Completion Plan and Executed Work Packages

See `docs/reports/WO-03-COMPLETION-REPORT.md` for the executed record,
decisions, verification evidence and open items.

| WP | Stage | Content | Commit |
|---|---|---|---|
| WP0 | — | Baseline recovery: keep Stage D types/selectors, fix readonly error, temporary demo shim, ignore `.reconcile/` | `54b28e1` |
| WP1 | C | IndexedDB repository: schema v1, migrations, validation boundary, quarantine, atomic replace, typed errors, full deletion; 19 storage tests | `2649e0a` |
| WP2/WP3 | D | Repository-backed application state, five sections on the domain engine, boundary questions, reminders, provisional markers, demo path removed, transfer module | `436bfc9` |
| WP4 | E | Export file, import parse/validate/preview, merge/replace planning (`planMergeImport`), full deletion with confirmation. **Import apply paused pending O-01** | `436bfc9` |
| WP5 | F | Versioned app-shell service worker, production-only registration, update banner, offline startup/navigation, offline e2e tests | `c192c43` |
| WP6 | G | Full verification, privacy/network audit, living documentation update, completion report, delivery archive + SHA-256 | see report |

---

## 3. Status

| # | Item | Status |
|---|---|---|
| 0 | Phase 1 assessment | Complete |
| 1 | Stage C — persistence layer | Implemented and tested (`progress`) |
| 2 | Stage D — interface connection | Implemented and tested (`progress`); markers provisional pending O-06 |
| 3 | Stage E — export / import / deletion | Export and full deletion implemented; import preview implemented; **apply paused pending O-01** |
| 4 | Stage F — service worker / offline | Implemented and tested (`progress`) |
| 5 | Stage G — audit / release readiness | Verification, privacy/network audit, docs and report done; **independent review not performed**; delivery archive prepared |

## 4. Open items and limitations

- **O-01** (owner): default import mode (merge or replace). Import apply waits for this.
  Recommendation: merge as default, with an explicit confirmation before replace.
- **O-06** (owner): final calendar marker artwork and wording. Provisional treatment is in use and the legend says so.
- **O-07** (owner, non-blocking): approximate-boundary display follows the strict rule (excluded from arithmetic; shown with its qualifier).
- **D-18** (owner / medical-language review): medication-context field label and hint are neutral and non-diagnostic; final wording needs the review before release.
- **Independent review** of the WO-03 diff: not performed (no independent reviewer was available in this run).
- **Not done**: deployment, real-device/screen-reader testing, regenerated reference screenshots, store/offline testing in other browsers.

Living docs updated for WO-03: `README.md`, `docs/README.md`, `docs/ARCHITECTURE.md` (status),
`docs/DECISIONS.md` (status only; no decision changed), `docs/HANDOFF.md`,
`docs/TEST-PLAN.md` (§10), `docs/future-plan/PRODUCT-ROADMAP.md`,
`docs/future-plan/PROGRESS-LOG.md`, new `docs/STORAGE-AND-OFFLINE.md`, new
`docs/reports/WO-03-COMPLETION-REPORT.md`.
