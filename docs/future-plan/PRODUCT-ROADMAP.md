# Gekkabijin — Product Roadmap

**Document:** `docs/future-plan/PRODUCT-ROADMAP.md`
**Status:** Roadmap record — no delivery dates are invented, and no future feature
is claimed to be approved

Statuses: `Documented`, `Research needed`, `Proposed`, `Awaiting owner approval`,
`Approved`, `In progress`, `Completed`, `Deferred`, `Rejected`.

## 1. Current foundation (Completed)

| Item | Status |
|---|---|
| Verified UI/UX baseline in Git (`main`): five sections, design system, demo data, e2e suite | Completed |
| Baseline checks reproduced (typecheck, build, 12/12 e2e, lockfile integrity) | Completed |
| Stage A specifications: architecture, domain model, calculation, validation, test plan, decisions, handoff | Completed — accepted by the owner (WO-01D, 2026-12-01) and published on `main` |
| WO-01A audit corrections: three-state classification, assertion eligibility gating, public README, restored assets, documentation index | Completed — accepted by the owner (WO-01D) and published on `main` |
| WO-01B observation lifecycle: lifecycle states and eligibility matrix, reminder lifecycle, visual states, health-context guidance, twenty validated lifecycle examples | Completed — accepted by the owner (WO-01D) and published on `main` |
| WO-01C boundary confirmation: boundary precision (exact / approximate / unknown / not-yet-confirmed), confirmation and recovery question lifecycles, interaction-state model, relationship-conflict rules, end-only historical estimate, twenty-four validated boundary-confirmation examples | Completed — accepted with decisions D-19…D-25 (WO-01D, 2026-12-01) and published on `main` |
| WO-01C-A BC-19 conflict-state correction | Completed — accepted by the owner (WO-01D) and published on `main` |
| WO-01D acceptance and publication: Stage A fast-forward to `main`, README refresh with screenshots, original repository artwork | Completed — accepted and published on `main` (WO-01D-A, 2026-12-01) |
| WO-01D-A decision-register correction: D-19…D-25 recorded as Approved, living documentation aligned, final fast-forward publication of the accepted work | Completed — accepted and published on `main` (2026-12-01) |
| Future-plan folder (this folder) | Completed |
| WO-02 Stage B domain engine | Completed under WO-02 on `progress`; awaits owner review |
| WO-03 Stages C–G implementation | Completed under WO-03 on `progress`; awaits owner review |
| WO-03A O-01 import apply, honest deletion, permanent medical boundary (D-26), disclosures, accessibility/update verification and fresh screenshots | Completed on `progress` (2026-12-19); awaits owner review and independent review |
| WO-03A-B IndexedDB deletion lifecycle correction and verification | Completed on `progress` (2026-12-20); awaits independent review and owner acceptance |
| WO-03C-F quarantine initialization race correction (IR-05) and independent audit | Accepted / Closed — accepted by the product owner on 2026-12-22, based on the corrected independent audit report (`docs/reports/WO-03C-F-INDEPENDENT-AUDIT-REPORT.md`: PASS WITH LOW FINDINGS) and the subsequent implementation verification; on `progress`, not merged to `main` |
| WO-04 consolidated product decisions: D-18 non-medical identity and medication removal, O-06 acceptance and mechanical verification, O-07 approximate-date policy, repository description | Completed on `progress` (2026-12-22); D-18 Accepted and implemented, O-06 Accepted and closed, O-07 Approved decision implemented and verified, GitHub repository description updated and verified; independent audit verdict PASS WITH LOW FINDINGS on original target tree; WO04-LOW-01 and WO04-LOW-02 resolved by documentation correction (corrected tree not independently audited); accepted by the owner; not merged to `main` |
| WO-05 Stage G production audit, hardening and release-readiness evidence | Completed on `progress` (2026-12-22); privacy/network audit, CSP and security headers (`public/_headers`), accessibility audit (31 states, zero violations), responsive audit (nine widths, light/dark), lifecycle/offline verification, bundle review and evidence package; five findings corrected with regression tests; independent audit returned PASS WITH FINDINGS; actionable findings AUD-01, AUD-02 and AUD-04 closed under WO-05A; launch-readiness items LR-01 to LR-05 evaluated and disposed under WO-05B; not merged to `main` |
| WO-05A independent audit finding closure | Completed on `progress` (2026-12-23): AUD-01 remaining user-text letter-case paths corrected; AUD-02 in-app unsaved Log draft guard added for section navigation, Close, date changes and browser history, alongside the existing update confirmation; AUD-04 added four calendar date-detail axe states (35 total) and 320 px update-dialog checks in light and dark (94 responsive checks total); AUD-03 required no change; AUD-05 was handled as LR-05 under WO-05B; **accepted by the product owner on 2026-12-25** (`docs/reports/WO-05A-OWNER-ACCEPTANCE.md`), which closed IA-01 through the WO-05A.1 regression coverage and left IA-02 to IA-04 informational; not merged to `main` |
| WO-05A.1 browser-history draft-guard regression coverage | Completed on `progress` (2026-12-24): four committed Playwright tests for browser Back/Forward with a dirty Log draft (Keep editing and Discard paths); 22 passed in Chromium (7 existing + 4 new tests × 2 projects); baseline check confirmed the four new tests failed without the guard; IA-01 closed by the owner under WO-05A acceptance on 2026-12-25; not merged to `main` |
| WO-05B cross-browser verification and launch-readiness disposition | Completed on `progress` (2026-12-25): E2E suite in six projects (Chromium, Firefox, WebKit; desktop and mobile projects), full suite 228 passed (38 tests × 6); 76 passed in Firefox and 76 in WebKit; WebKit first-install update-banner defect corrected in `src/app/useServiceWorkerUpdate.ts` with a regression test in `tests/e2e/update.spec.ts`; unit 430 passed; **accepted by the product owner on 2026-12-25** (`docs/reports/WO-05B-OWNER-ACCEPTANCE.md`): LR-01 and LR-02 CLOSED — VERIFIED (browser-engine coverage, not physical iOS Safari), LR-03 and LR-04 PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY OWNER (not tested), LR-05 DEFERRED — DEPLOYMENT-ACCEPTANCE GATE; not merged to `main` |
| WO-05C living-documentation reconciliation after WO-05B | Completed on `progress` (2026-12-25): documentation-only reconciliation of current-status statements and a verification-history section; no source, test, dependency, configuration or migration change (`docs/reports/WO-05C-DOCUMENTATION-RECONCILIATION-REPORT.md`); awaits owner review; not merged to `main` |

## 2. Current approved implementation stages (each begins only via a work order)

| Stage | Content | Status |
|---|---|---|
| Stage B — Domain implementation | Pure calculation engine, validating `LocalDate`, table-driven unit tests | Completed under WO-02 on `progress`; awaits owner review |
| Stage C — Persistence | IndexedDB repository, versioned schema, migrations, failure states | Implemented under WO-03 on `progress` (see `docs/STORAGE-AND-OFFLINE.md`) |
| Stage D — Interface connection | Screens read domain selectors; demo constants removed; history integration (D-07) | Implemented under WO-03 on `progress`; calendar marker artwork and wording accepted by the owner and closed under O-06 (2026-12-22) |
| Stage E — Export, import, deletion | Local, validated, atomic, recoverable (see `docs/VALIDATION-SPEC.md` §5) | Implemented under WO-03/WO-03A on `progress`: export; import preview; merge by default with explicit conflict choices and idempotent merge; rejected records block apply; atomic apply; replace only after explicit destructive confirmation; tracked deletion lifecycle (deleting / blocked waiting for another open connection / deleted / failed with retry) |
| Stage F — Service worker and offline | App-shell precache, updates, offline matrix | Implemented under WO-03 on `progress` |
| Stage G — Audit and release readiness | Privacy/network audit, a11y/responsive evidence, docs | Delivered under WO-05 on `progress` (2026-12-22) and closed for actionable findings under WO-05A (2026-12-23): privacy/network audit, CSP and security headers, automated accessibility audit, responsive and visual audit, data-lifecycle and offline verification, bundle review, documentation and evidence package (`docs/reports/WO-05-STAGE-G-REPORT.md`, `docs/reports/WO-05-EVIDENCE-INDEX.md`, `docs/reports/WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md`); independent audit of WO-05 returned PASS WITH FINDINGS; WO-05A was accepted by the owner on 2026-12-25 and the launch-readiness items LR-01 to LR-05 were evaluated under WO-05B with owner-accepted dispositions recorded in `docs/LAUNCH-READINESS.md` and `docs/reports/WO-05B-OWNER-ACCEPTANCE.md` |

The 22–32 engineer-day planning estimate (D-12) covers these stages and is a
planning estimate only, to be reassessed as stages are specified.

## 3. Future product directions (not approved)

| Item | Status |
|---|---|
| Broader bleeding-event journal (categories, unclassified observations, contextual records) | **Documented / Future direction — not approved for implementation** |
| Contextual records: illness events and other future context categories | Documented, not approved (medication functionality is explicitly not wanted under the D-18 revision of 2026-12-22; see `docs/future-plan/PRODUCT-VISION.md`) |
| Appointment-preparation summary (a reviewable, printable record of the user's own observations for a medical visit) | Documented |
| Safety-oriented guidance content (carefully reviewed, clinically sourced) | Research needed (the WO-01B generic signposting wording is specified with a medical-review precondition; clinically sourced content remains future work) |
| Unsaved Log draft durability across refresh, tab closure and crash (local draft persistence, recovery flow, unload guard) | Implemented on `progress` under WO-06 (R1 design, 2026-12-27): schema v3 drafts/draftMeta, transactional fencing, autosave, explicit recovery and conflict handling; awaits owner review. `BroadcastChannel` notification is excluded |

## 4. Research required

| Topic | Why |
|---|---|
| Clinical sourcing standards for any safety-oriented guidance | Any guidance must be reviewed and supported by appropriate clinical sources before a proposal |
| Category vocabulary for bleeding events | Should be plain, non-alarming, non-diagnostic; needs review before a proposal |
| Long-term record growth (years of daily records) | Storage, performance and calendar review ergonomics need evaluation |

## 5. Ideas not yet evaluated

- Data visualizations beyond the current descriptive summaries (for example,
  per-year overviews) — not yet evaluated.
- Additional journal fields (sleep, exercise, other user-defined tracking) — not
  yet evaluated; data-minimization review required first.
- Import/export format options beyond the single versioned local format — not yet
  evaluated.

Any idea above is recorded in `IDEA-REGISTER.md` only when it carries enough
detail to preserve its intent; vague wishes are not registered.
