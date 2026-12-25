# Post-WO-05B Roadmap and Next-Work-Order Assessment

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** `docs/reports/POST-WO-05B-NEXT-WORK-ORDER-ASSESSMENT.md`
**Date:** 2026-12-25
**Branch:** `progress`
**Baseline:** `92ea6ea3c4dd076358aab74a0684a49121603c06`
**Task type:** Planning and assessment only. No implementation was authorized or performed.

This report distinguishes three kinds of statement:

- **Verified by inspection:** observed directly in the repository at the baseline
  commit, or observed directly by running a check in this task.
- **Reported by project documentation:** stated in an existing committed report
  or specification; not reproduced in this task.
- **Inferred:** a recommendation, risk judgement or projection based on the
  evidence above.

---

## 1. Executive assessment

Gekkabijin has no missing core capability. All five journal sections, the pure
domain engine, IndexedDB persistence (schema v2), export, merge-by-default
import, deletion with honest outcomes, the medical boundary and disclosures, the
service worker and update flow, security headers, and the accessibility and
responsive work are implemented and documented as verified by existing project
reports.

The project is at a stable **preview-stage** point. WO-05B and its owner
acceptance closed LR-01 and LR-02 as verified, accepted preview-stage residual
risk for LR-03 and LR-04, and deferred LR-05 to the deployment-acceptance gate.
Those decisions are settled and are not reopened here.

The most important open product issue is not a new feature. It is the known
**unsaved Log draft data-loss path**: an in-memory Log draft is lost on browser
refresh, tab closure, browser crash or process termination. It has no
`beforeunload` guard and no local draft recovery. Existing documentation states
this limitation plainly, and the WO-05A draft guard deliberately covers in-app
transitions only.

The second issue is **living-documentation drift**: several living documents
still describe pre-WO-05B status (Chromium-only coverage, 31 axe states,
"LR-01 to LR-05 remain open", "service worker is future work", "latest work
order WO-04"). These statements do not change the product, but they contradict
the accepted state and reduce the accuracy of the release posture that a reader
gets from the repository.

**Recommendation:** make **WO-06 — Log draft durability across reload, tab
close and crash** the next substantive work order, after (or alongside) a small
documentation-only reconciliation work order that corrects the stale living
documents. Details are in §9 and §10.

---

## 2. Repository and branch baseline

**Verified by inspection** on 2026-12-25:

| Item | Value |
|---|---|
| Repository | `https://github.com/Emne-Eiji/Gekkabijin` |
| Working branch | `progress` |
| Baseline commit (`progress` local and `origin/progress`) | `92ea6ea3c4dd076358aab74a0684a49121603c06` |
| `main` (local and `origin/main`) | `f798030b98231e469da8209d4882f5f701f78a28` |
| Working tree | Clean after `git fetch origin` |
| Status | `## progress...origin/progress` (no ahead/behind markers) |

The `progress` branch was not advanced beyond the previously verified WO-05B
owner-acceptance publication commit. The baseline for this assessment is
therefore `92ea6ea3c4dd076358aab74a0684a49121603c06`.

Recent history (verified by `git log --oneline`):

```text
92ea6ea docs: add WO-05B owner acceptance publication report
c2d0b13 docs: record WO-05B owner acceptance and launch-readiness dispositions (WO-05B owner acceptance)
62b22c5 docs: add launch-readiness register and WO-05B reports (WO-05B)
8a98708 test: add Firefox and WebKit E2E coverage and fix WebKit update banner (WO-05B)
8422ae0 docs: add WO-05A.1 completion report
e015dc4 test: add browser-history draft-guard regression coverage (WO-05A.1)
```

---

## 3. Current product and technical status

### 3.1 Product position (reported by documentation, confirmed by code layout)

- A private, local-first, non-medical cycle journal.
- Five sections: Today, Calendar, Log, Insights, Settings
  (`src/features/`).
- No account, backend, sync, telemetry or external requests; records are stored
  only in local IndexedDB (`src/storage/`).
- Product boundary: not a medical app; no diagnosis, treatment, clinical
  decision support, fertility guarantee or medication functionality
  (`docs/MEDICAL-BOUNDARY.md`, D-26, D-18 revised 2026-12-22).

### 3.2 Implementation status (verified by file layout and targeted reading)

| Area | Location | Observed state |
|---|---|---|
| Domain engine | `src/domain/` (`answers.ts`, `cycle.ts`, `estimate.ts`, `localDate.ts`, `observations.ts`, `pairing.ts`, `questions.ts`, `reminders.ts`, `validation.ts`) | Present; pure modules; covered by unit tests |
| Data bridge and selectors | `src/data/` (`recordDraft.ts`, `selectors.ts`, `calendarStates.ts`, `transfer.ts`) | Present; draft bridge documented as "nothing inferred, nothing repaired" |
| Persistence | `src/storage/schema.ts`, `indexedDbRepository.ts`, `contract.ts` | Schema version 2 with `records` and `preferences` stores and ordered migrations |
| Application state | `src/app/AppState.tsx` (632 lines) | Repository-backed state; centralized draft guard; section-level history |
| Service worker | `public/sw.js` | Present (92 lines) |
| Hosting headers | `public/_headers` | Present; checked by `scripts/verify-docs.mjs` |
| UI sections | `src/features/log/`, `today/`, `calendar/`, `insights/`, `settings/` | Present |
| Test suites | `tests/unit/` (22 files), `tests/e2e/` (5 files, 38 tests) | Present |
| Verification scripts | `scripts/verify-docs.mjs`, `scripts/verify-spec-examples.mjs`, `scripts/audit-wo05.mjs` | Present |

No placeholder markers (`TODO`, `FIXME`, "not implemented") were found in
`src/`, `tests/`, `scripts/` or `public/` by a repository-wide text search.

### 3.3 Settled launch-readiness dispositions (reported by documentation)

From `docs/LAUNCH-READINESS.md` and
`docs/reports/WO-05B-OWNER-ACCEPTANCE.md`:

- LR-01 Firefox: **CLOSED — VERIFIED**.
- LR-02 WebKit: **CLOSED — VERIFIED** (Playwright engine coverage only; not
  physical iOS Safari).
- LR-03 Real-device testing: **PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY OWNER**
  (not tested; still required before broader public release).
- LR-04 Manual screen-reader testing: **PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY
  OWNER** (not tested; still required before broader public release or any
  WCAG 2.2 AA conformity claim).
- LR-05 Deployment and production headers/HSTS: **DEFERRED —
  DEPLOYMENT-ACCEPTANCE GATE**.

---

## 4. Implemented capabilities and supporting evidence

### 4.1 Verified directly in this assessment

| Check | Command | Result |
|---|---|---|
| Unit suite | `npm run test:unit` | 22 files, **430 passed (430)**, exit 0 |
| Documentation consistency | `node scripts/verify-docs.mjs` | ALL CHECKS PASSED — 36 required documents, 31 asset files, 21 living documents, exit 0 |
| Specification examples | `node scripts/verify-spec-examples.mjs` | ALL CHECKS PASSED — **1111 checks**, exit 0 |

The unit run directly confirms that the committed unit suite is green at the
baseline. The two checker runs directly confirm documentation and specification
checker health at the baseline.

### 4.2 Reported by existing project documentation (not reproduced here)

- **Typecheck, tests typecheck, production build, full E2E suite, Stage G
  audit** are reported as passing at or before the WO-05B baseline:
  - `docs/reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md`: full E2E
    suite across six projects (desktop/mobile Chromium, Firefox, WebKit),
    228 passed, 0 failed at the final regression.
  - `docs/reports/WO-05-STAGE-G-REPORT.md` / `docs/LAUNCH-READINESS.md`: axe
    35 states with zero violations, 94 responsive checks with zero horizontal
    overflow, zero external requests, no personal data in URLs or Cache
    Storage (reported from WO-05/WO-05A evidence).
  - `README.md` status table: typecheck, 430 unit tests, build, E2E, spec
    checkers and Stage G audit reported as verified.
- **Feature coverage reported by documentation** (WO-03, WO-03A, WO-03A-B,
  WO-03C, WO-04, WO-05, WO-05A, WO-05B reports):
  - merge-by-default import with conflict choices, idempotence, rejected
    records blocking apply, atomic apply, explicit replace confirmation;
  - tracked deletion lifecycle (blocked waits and completes automatically;
    failure stays failed with working retry);
  - service-worker update flow with explicit user choice and failed-update
    fallback; first-install banner defect corrected for WebKit in WO-05B;
  - in-app dirty Log draft guard for section navigation, Close, date change,
    and browser Back/Forward (WO-05A / WO-05A.1);
  - calendar markers accepted under O-06; approximate dates retained and
    calculation-inert under O-07;
  - medical boundary disclosures, removal of medication functionality, legacy
    `medicationContext` kept read-only;
  - CSP and security headers verified locally against a static server serving
    `dist/_headers`; not verified on any deployed origin (LR-05).

### 4.3 Test source inventory (verified by reading the test tree)

- **Unit test files (22):** `approximate-dates`, `boundary-examples`,
  `calendarStates`, `contentBoundary`, `cycle`, `eligibility-matrix`,
  `estimate`, `immutability`, `infrastructure`, `initialLoad`,
  `lifecycle-examples`, `localDate`, `localDayRefresh`, `observations`,
  `onboarding`, `pairing`, `questions`, `reminders`, `storage`, `timezone`,
  `transfer`, `validation`.
- **E2E test files (5):** `app.spec.ts` (20 tests), `draft-guard.spec.ts`
  (11 tests), `offline.spec.ts` (2 tests), `security-headers.spec.ts`
  (1 test), `update.spec.ts` (4 tests) — 38 tests in total; the suite is
  declared to run across six browser projects in `playwright.config.ts`
  (reported by WO-05B).
- **Audit script:** `scripts/audit-wo05.mjs` (`npm run audit:stage-g`).

*(The 38 E2E tests counted from source match the WO-05B report figure of
38 tests × 6 projects = 228.)*

---

## 5. Incomplete, deferred or inconsistent areas

### 5.1 Known functional limitation — unsaved Log draft loss

- `docs/STORAGE-AND-OFFLINE.md` §7 "What is not present" (lines 259–265)
  states: no automatic draft persistence or draft recovery; the draft guard
  protects in-app transitions only; an unsaved in-memory Log draft can be lost
  on browser refresh, tab closure, browser crash, operating-system termination
  or power loss; no `beforeunload` prompt is added.
- `README.md` line 130 ("Not done") states the same limitation.
- Confirmed by source inspection:
  - `src/features/log/LogScreen.tsx` lines 82–84 keep the draft in React
    component state (`useState`) only.
  - `src/app/AppState.tsx` lines 152–163 track only a dirty boolean and a ref;
    the draft itself is not stored outside the mounted component.
  - A repository-wide search found no `beforeunload`, `pagehide` or
    `visibilitychange` handler used for unload protection, and no
    localStorage/sessionStorage use; `visibilitychange` is used only for the
    local-day refresh (`src/app/AppState.tsx` lines 225–237).
- This is a limitation recorded in documentation, not a settled owner decision.
  It is not listed in the launch-readiness register as an accepted residual
  risk, and it is not one of the LR-01 to LR-05 items.

### 5.2 Living-documentation inconsistencies (verified by inspection)

These living documents still describe pre-WO-05B or pre-implementation state:

| Document | Line(s) | Stale or inconsistent statement | Current accepted state |
|---|---|---|---|
| `README.md` | 130 | "Not done" lists "owner acceptance, ... Firefox/WebKit verification" | WO-05A and WO-05B owner acceptances are recorded; LR-01 and LR-02 are closed as verified |
| `README.md` | 328–338 (Accessibility) | "31 states", "verified results so far cover Chromium (desktop and emulated mobile) only" | WO-05A reported 35 axe states; WO-05B verified Firefox and WebKit |
| `README.md` | 351–353 (Roadmap) | "Launch-readiness items LR-01 to LR-05 ... remain open." | LR-01/LR-02 closed; LR-03/LR-04 accepted residual risk for preview; LR-05 deferred gate |
| `docs/ARCHITECTURE.md` | 118 | "service worker is future work" (module disposition table) | Service worker implemented under WO-03/WO-03A and tested in WO-05B |
| `docs/ARCHITECTURE.md` | 225–226 (§8 PWA and offline "planned, later stage") | Describes service worker and update flow as "future authorized work" | Implemented and verified |
| `docs/STORAGE-AND-OFFLINE.md` | 256–257 | "(LR-05 remains open)" | LR-05 is DEFERRED — DEPLOYMENT-ACCEPTANCE GATE under WO-05B owner acceptance |
| `docs/future-plan/PRODUCT-ROADMAP.md` | 30–31 | WO-05 "awaits owner review; LR-01 to LR-05 remain open"; WO-05A "awaits owner review and independent review" | Owner accepted WO-05A and WO-05B on 2026-12-25; LR dispositions recorded |
| `docs/future-plan/PRODUCT-ROADMAP.md` | §1 table | No rows for WO-05A owner acceptance, WO-05B, WO-05B owner acceptance, or WO-05A.1 | These are completed/accepted items on `progress` |
| `PROGRESS.md` | 3–6, 29 | "Latest work order: WO-04"; "Not done: ... Firefox/WebKit verification" | Project has progressed through WO-05, WO-05A, WO-05A.1 and WO-05B |
| `docs/TEST-PLAN.md` | §6 header (340), §7 header (366) | "Partially implemented under WO-03/WO-03A; remaining cases planned" | No WO-04/WO-05/WO-05A/WO-05B verification records were added after §12 (WO-03C) |
| `docs/TEST-PLAN.md` | End of file (§12) | Last verification record is WO-03C (2026-12-20) | Later work orders and their test evidence are only in their reports |
| `docs/DECISIONS.md` | 6 (status header) | Status narrative stops at WO-04 and does not mention WO-05/WO-05A/WO-05B owner acceptance or the LR dispositions | Acceptance and LR decisions are in `docs/LAUNCH-READINESS.md` and the acceptance records |

Note: dated verification records inside `docs/TEST-PLAN.md` (§10–§12) and
earlier historical reports are accurate as historical records; the finding is
limited to current-status statements in living documents.

### 5.3 Other observations

- **`package.json` lines 12 and 14** define `dev` and `preview` with
  `--host 0.0.0.0`. That binds the local development/preview server to all
  network interfaces. For a privacy-first local application the scripts could
  bind `127.0.0.1` by default, with LAN exposure only by explicit choice. This
  does not affect the built application or its deployed headers. Severity: low.
- **No `beforeunload` protection for unsaved drafts** is a deliberate part of
  the documented limitation (§5.1), not an oversight.
- **No further open owner decisions.** `docs/DECISIONS.md` records O-01, O-06
  and O-07 as resolved; the launch-readiness register records all five LR
  dispositions; no open item or unnamed decision was found in the living
  decision register.
- **Scope boundary:** the future ideas F-001 to F-004
  (`docs/future-plan/IDEA-REGISTER.md`) are not approved and are not
  recommendations.

---

## 6. Verification coverage and gaps

### 6.1 Behaviors with automated regression coverage (from test sources and reports)

- Domain rules, lifecycle, boundary precision, pairing, conflicts, estimate
  arithmetic, date/time and timezone behaviour: unit tests
  (`tests/unit/`), 430 passing in this task.
- Storage schema, migrations, validation, quarantine, deletion lifecycle,
  blocked and failed outcomes: unit tests (`storage.test.ts`,
  `transfer.test.ts`, and related files), plus E2E blocked/failed deletion
  tests.
- Import/export preview, merge/conflict/idempotence/override, replace
  confirmation, rejected-record blocking, 10 MB limit: unit + E2E
  (`app.spec.ts`).
- Draft guard for in-app transitions (navigation, Close, date change, browser
  Back/Forward, update dialog): E2E (`draft-guard.spec.ts`,
  `update.spec.ts`) and a unit test for the guard logic.
- Offline startup, reload and return online; service-worker update flow and
  first-install behaviour: E2E (`offline.spec.ts`, `update.spec.ts`).
- CSP and security headers applied locally: E2E
  (`security-headers.spec.ts`) and `scripts/audit-wo05.mjs`.
- Accessibility (axe states), responsive widths, external requests, personal
  data in URLs and Cache Storage: reported from WO-05/WO-05A audits
  (`scripts/audit-wo05.mjs`, 35 states and 94 responsive checks).
- Letter-case preservation for user-entered text: E2E (`app.spec.ts` lines
  756–769) and unit `contentBoundary` / related tests.
- Medical-boundary disclosure wording and prohibited claims: unit test
  (`contentBoundary.test.ts`) and checker assertions.

### 6.2 Behaviors dependent on manual verification or a different environment

- Physical Android phone and physical iPhone/iPad testing (LR-03): **not
  performed**; preview-stage residual risk accepted; still required before
  broader public release.
- Manual screen-reader testing with NVDA/Firefox or VoiceOver/Safari (LR-04):
  **not performed**; preview-stage residual risk accepted; still required
  before broader public release or any WCAG 2.2 AA claim.
- Production headers, HTTPS redirects and HSTS `includeSubDomains` on the real
  deployed origin (LR-05): **not performed**; deployment-acceptance gate.
- Real Safari/iOS behaviour beyond Playwright WebKit engine coverage: covered
  only by LR-01/LR-02 engine verification; physical iOS remains under LR-03.
- Independent review of the complete `progress` diff and of the WO-05A/WO-05B
  packages: reported as not performed in the WO-05A/WO-05B reports.

### 6.3 Test blind spots relevant before new features

1. **Reload/tab-close/crash draft loss is untested by design**, because no
   protection exists. Any WO-06 solution needs new regression coverage:
   - dirty draft → `beforeunload` handler present / clean draft → absent;
   - persisted draft recovery after reload and after tab close/reopen;
   - no recovery offer after successful save, delete, or explicit discard;
   - recovery is per-date and never writes a record without explicit Save;
   - no personal data in URLs or Cache Storage; local storage remains on-device
     and is removed with full deletion.
2. **Flakiness and repeat stability** of the six-project E2E suite is reported
   only for the WO-05B final runs; no routine repeat/soak measurement exists
   (recorded in `docs/TEST-PLAN.md` §8: "flakiness unmeasured").
3. **No visual-regression comparison** (`docs/TEST-PLAN.md` §8).
4. **Deletion failure transitions remain simulation-only** in part
   (`docs/TEST-PLAN.md` §12 note on IR-OBS-02), though storage unit tests cover
   the contract.
5. **`verify-spec-examples.mjs` reports 1111 checks**, while older dated
   records in `docs/TEST-PLAN.md` §10–§12 report 1119. This is consistent with
   later removal of medication-related checks in the WO-04 D-18 revision
   (**inferred**; not investigated further). It is not treated as a defect
   here, but the current count should be the one cited in new evidence.

### 6.4 Adequacy for the current preview scope

For the accepted preview scope, the automated suites plus local header/CSP
verification are adequate evidence of the tested behaviours, subject to the
manual and environment limits above. They do not support any claim of complete
WCAG 2.2 AA conformity, physical-device reliability, or production header
behaviour.

---

## 7. Release-scope assessment

### 7.1 Current defensible release scope (inferred)

- **Private preview from `progress`** (local or privately shared preview),
  on the accepted basis that LR-03 and LR-04 are unresolved residual risks and
  LR-05 is deferred.
- **Not defensible:** a broader public release, general availability, or any
  accessibility-conformity claim. Those require physical-device testing,
  manual screen-reader testing, and deployment header verification.

### 7.2 What must be completed before a broader public release

1. LR-03 physical Android and iOS testing using the checklist in
   `docs/LAUNCH-READINESS.md`.
2. LR-04 manual NVDA/Firefox and VoiceOver/Safari testing using the checklist
   in `docs/LAUNCH-READINESS.md`.
3. LR-05 deployment-preparation authorization: select hostname, verify all
   headers and HTTPS redirect on the real origin, and confirm the HSTS
   `includeSubDomains` scope (`docs/LAUNCH-READINESS.md` LR-05 procedure).
4. Recommended (inferred, not an LR item): close or explicitly accept the Log
   draft-loss limitation (§5.1), because it is an unsaved-data-loss path in the
   primary journaling workflow.
5. Recommended (inferred): independent review of the complete `progress` diff
   before any merge to `main`.

### 7.3 Deployment-triggered items, not current development blockers

- LR-05 (headers, HTTPS, HSTS scope, origin choice).
- Any hosting/DNS/domain configuration.
- A merge to `main` is an owner acceptance action, not a development blocker.

Accepted LR-03/LR-04 residual risk is **not** evidence that those tests were
performed. This report does not claim they passed.

---

## 8. Prioritized findings

| ID | Severity | Finding | Evidence | Rationale |
|---|---|---|---|---|
| P-01 | Medium | Unsaved in-memory Log draft is lost on refresh, tab close, crash or process termination; no `beforeunload` guard or local recovery | `docs/STORAGE-AND-OFFLINE.md` §7 (lines 259–265); `README.md` line 130; `src/features/log/LogScreen.tsx` lines 82–84; `src/app/AppState.tsx` lines 152–163; no unload handler in `src/` (verified by search) | Primary journaling workflow can lose user-entered data without warning. Local to the preview stage; no privacy or security breach |
| P-02 | Low | Living documents still show pre-WO-05B status (Chromium-only, 31 axe states, LR items open, service worker future work, latest WO-04, test-plan records stop at WO-03C) | Table in §5.2 | Contradicts settled owner decisions and could mislead release decisions; documentation-only correction |
| P-03 | Low | `dev` and `preview` scripts bind `0.0.0.0` | `package.json` lines 12, 14 | Local server exposed on all interfaces; inconsistent with local-first posture; not part of the shipped build |
| P-04 | Low | E2E flakiness and visual regression are unmeasured; deletion error transitions partly simulation-only | `docs/TEST-PLAN.md` §8 and §12 note; WO-05B register notes WebKit harness sensitivity under parallel load (`docs/LAUNCH-READINESS.md` LR-02) | Known gaps already recorded; monitor rather than block preview |
| P-05 | Informational | Independent review of the complete `progress` diff remains unperformed | WO-05A/WO-05B reports; `PROGRESS.md` | Recommended before merge to `main` or broader release; no defect implied |
| P-06 | Informational | Live testing gaps LR-03/LR-04/LR-05 remain under owner decisions | `docs/LAUNCH-READINESS.md` | Settled; do not reopen without a documented trigger |

No new architecture, persistence-contract, privacy or security defect was
found in the inspected code beyond the documented limitations above.

---

## 9. Recommended next work order

### WO-06 — Log draft durability across reload, tab close and crash

**Type:** Implementation and testing work order (small, focused). Requires
separate owner authorization.

**Objective:** Remove the known unsaved-Log-draft loss path by protecting the
draft during page unload and by persisting an unsaved Log draft locally so it
can be recovered after refresh, tab closure, crash or process termination —
without changing the domain model, without writing a record without explicit
user action, and without adding any network activity or new dependency.

**Rationale:** It is the only known unfinished user-facing workflow that can
silently lose user-entered data. It is already documented as a limitation in
`README.md` (line 130) and `docs/STORAGE-AND-OFFLINE.md` §7, and was left
outside the WO-05A draft-guard scope by design. It is not a new product
feature and does not touch any medical, calculation or privacy boundary.

**In scope:**

1. **Unload guard:** add a `beforeunload` handler that prompts only while the
   Log draft is dirty (and is removed/ignored when clean or after save,
   delete or discard). Use the browser's native prompt; no custom dialog, no
   data in the prompt text.
2. **Local draft persistence:** store the unsaved Log draft locally on the
   device in a privacy-equivalent store (for example a dedicated IndexedDB
   draft record with an additive schema migration, or an equivalent local
   mechanism chosen in the work order design) keyed by date and clearly
   separate from committed `DayRecord` entries.
3. **Recovery flow:** on returning to the Log for a date with a persisted
   unsaved draft, offer explicit recovery (for example Restore draft / Discard
   saved draft) using the existing dialog/accessibility patterns. Never apply
   a recovered draft to a record without an explicit Save. Never overwrite a
   newer saved record silently; if the saved record changed since the draft
   was stored, surface the choice to the user.
4. **Cleanup:** clear the persisted draft on successful save, successful
   delete, explicit discard, and full data deletion. Confirm full deletion
   clears it.
5. **Documentation:** update `docs/STORAGE-AND-OFFLINE.md` §7 and related
   sections, `README.md` status (line 130 limitation), and living docs that
   describe draft behaviour; add a verification record.
6. **Tests:** unit tests for draft-persistence logic (store, recovery,
   cleanup, conflict with a newer saved record) and Playwright E2E tests for:
   - unload guard present when dirty and absent when clean/after save/delete;
   - reload with dirty draft → recovery offered → Restore restores all fields
     and allows an explicit Save;
   - Discard removes the persisted draft and leaves the stored record
     unchanged;
   - successful save and delete clear the persisted draft;
   - no persisted draft after explicit discard;
   - full deletion removes the persisted draft;
   - no personal data in URLs or Cache Storage;
   - existing draft-guard and update-conflict behaviours unchanged;
   run in all six configured projects (desktop/mobile Chromium, Firefox,
   WebKit).

**Explicit out of scope:**

- No new product features (F-001 to F-004 remain not approved).
- No domain, calculation, estimate, pairing, reminder or validation rule
  change.
- No change to the stored `DayRecord` shape or to export/import format unless
  a draft is stored separately (preferred); no migration of existing records.
- No change to `public/_headers`, CSP, deployment, hosting, DNS or HSTS.
- No merge to `main`, no deployment, no release or tag.
- No closure or reclassification of LR-03, LR-04 or LR-05.
- No UI redesign, no new runtime dependency, no dev/preview host change (P-03
  stays a separate small item).
- Not a substitute for physical-device or screen-reader testing.

**Dependencies and prerequisites:**

- Owner authorization of WO-06 with the proposed storage mechanism and
  recovery UX confirmed (recommended default: additive schema version 3 with a
  separate draft store, or owner-approved equivalent).
- Baseline `progress` at or after `92ea6ea` with a clean tree.
- Existing draft-guard, update-flow and storage tests must pass unchanged
  before and after.

**Files/subsystems likely affected:**

- `src/features/log/LogScreen.tsx` — draft ownership and recovery UI wiring.
- `src/app/AppState.tsx` — unload guard, draft persistence lifecycle,
  full-deletion cleanup.
- `src/storage/schema.ts`, `src/storage/contract.ts`,
  `src/storage/indexedDbRepository.ts` — additive draft storage and migration
  (if IndexedDB is chosen).
- `src/data/recordDraft.ts` / `src/data/types.ts` — draft (de)serialisation
  helpers if needed.
- `tests/unit/` — new draft-persistence tests; `tests/e2e/draft-guard.spec.ts`
  and/or a new `tests/e2e/draft-recovery.spec.ts`.
- `docs/STORAGE-AND-OFFLINE.md`, `README.md`, `docs/TEST-PLAN.md` verification
  record, new completion report.

**Acceptance criteria (objectively verifiable):**

1. Typecheck, tests typecheck, unit suite, production build and full E2E suite
   pass; all existing assertions unchanged and no test skipped or weakened.
2. A dirty Log draft triggers the browser unload prompt; a clean draft, a
   saved record and a discarded draft do not.
3. After reload or new-tab reopening of the app with an unsaved draft, the
   recovery offer appears for the correct date; Restore restores the full draft
   into the editor without writing a record; Save then persists it normally.
4. Discard removes the persisted draft; save and delete clear it; full data
   deletion removes it; a newer saved record is never silently overwritten.
5. No personal data appears in URLs, Cache Storage or the unload prompt; no
   external request is made; the no-network assertion remains green.
6. New tests fail on the baseline implementation where applicable (recovery
   and persisted-draft tests cannot pass before implementation; the unload
   guard test must fail before the fix).
7. `node scripts/verify-docs.mjs` and `node scripts/verify-spec-examples.mjs`
   pass; documentation updated to match the implemented behaviour.
8. `git diff --stat` shows only in-scope files; `main` unchanged; no deployment
   or header changes.

**Required documentation and evidence:**

- Completion report under `docs/reports/` with exact commands, versions,
  results, commit SHA and limitations.
- Updated `docs/STORAGE-AND-OFFLINE.md` (§ storage format, §7 what is not
  present), `README.md` status table, `docs/HANDOFF.md` state paragraph,
  `docs/TEST-PLAN.md` verification record and the living-doc index as
  required.

**Risks and rollback:**

- *Privacy:* the persisted draft is personal data in local browser storage.
  Same threat model as records (not encrypted at rest; device access can
  expose it). Must be cleared by full deletion; must not enter Cache Storage
  or URLs.
- *Stale draft:* draft for an old date could reappear later; mitigate with
  explicit recovery prompt and per-date keying; never auto-apply.
- *Migration:* an additive schema migration must keep all existing data,
  abort atomically on failure, and preserve the existing "newer schema
  refused" rule.
- *Browser differences:* `beforeunload` prompts differ across Chromium,
  Firefox and WebKit; E2E should assert the handler/event contract rather than
  visual prompt appearance.
- *Rollback:* single revert commit restores the previous behaviour; because
  the migration is additive, an older build can still open the database
  (schema version guard should be checked in the design; if a version bump
  would block downgrade, prefer a separate local store or document the
  downgrade limit).

### Alternative sequencing

1. **Documentation-only reconciliation first (recommended companion, small
   work order).** A separate, small documentation work order (for example
   `WO-05C — Living-documentation reconciliation after WO-05B`) should correct
   the stale statements in §5.2 in `README.md`, `docs/ARCHITECTURE.md`,
   `docs/STORAGE-AND-OFFLINE.md`, `docs/future-plan/PRODUCT-ROADMAP.md`,
   `docs/future-plan/PROGRESS-LOG.md`, `PROGRESS.md`, `docs/TEST-PLAN.md` and
   `docs/DECISIONS.md`, and record the WO-05A/WO-05B acceptances in the
   roadmap. It is low risk, does not touch code, and makes the repository
   state accurate before new work begins. It is independent of WO-06.
2. **WO-06 after that** as the next implementation work order.
3. **Do not** start deployment preparation (LR-05) before the owner selects a
   hostname, authorizes deployment preparation, and confirms the
   `includeSubDomains` scope. That is an owner decision and a separate work
   order.
4. **Do not** start LR-03/LR-04 testing until devices and NVDA/VoiceOver are
   available; until then those remain accepted preview-stage residual risks
   and stay documented as not tested.
5. **Independent review** of the full `progress` diff should precede any merge
   to `main`; it can run after WO-06 or before merge, at owner discretion.

**Why not WO-06 first, without the docs fix?** The docs fix is small and
optional to sequence; WO-06 can start immediately if the owner prefers, but the
stale statements would then remain misleading for longer. Either order is
coherent; the recommendation is docs reconciliation first, then WO-06.

---

## 10. Explicit statement of what was not tested or independently verified

- **Not run in this task:** `npm run typecheck`, `npm run typecheck:tests`,
  `npm run build`, `npm run test:e2e` (any browser project),
  `npm run audit:stage-g`. This was a planning/inspection task, and the task
  brief forbids source or test changes. E2E and audit results cited above are
  from project documentation, not reproduced here.
- **Run in this task (direct results):** `npm run test:unit` — 430 passed;
  `node scripts/verify-docs.mjs` — pass (36/31/21);
  `node scripts/verify-spec-examples.mjs` — pass (1111 checks). These were run
  on the clean baseline tree.
- **Not independently verified:** the WO-05B E2E results across six projects,
  the WO-05/WO-05A axe and responsive evidence, the WO-03A/03A-B/03C storage
  and deletion evidence, and the local header/CSP verification. They are
  reported by the cited project documents.
- **Not performed at all:** physical Android or iOS device testing; manual
  NVDA/Firefox or VoiceOver/Safari screen-reader testing; production-origin
  header, HTTPS redirect and HSTS verification; deployment; independent review
  of the complete `progress` diff.
- **Not tested:** any draft-recovery behaviour, because no such behaviour
  exists at the baseline. No claim is made that LR-03 or LR-04 testing passed.
- **No code, test, dependency, configuration, workflow or deployment file was
  modified by this task.** Only this report was added.

---

## 11. References examined

**Governance and index**

- `AGENTS.md`
- `README.md` (including status table line 130, development commands,
  accessibility lines 328–338, roadmap lines 345–355)
- `docs/README.md`
- `docs/HANDOFF.md`
- `PROGRESS.md`
- `package.json`

**Specifications and registers**

- `docs/ARCHITECTURE.md` (including lines 105–125 and §8 lines 215–235)
- `docs/DECISIONS.md` (status header and decision tables; scanned for open
  items)
- `docs/STORAGE-AND-OFFLINE.md` (§6 headers and §7 lines 245–265)
- `docs/LAUNCH-READINESS.md` (full)
- `docs/TEST-PLAN.md` (including lines 340–380 and 380–531)
- `docs/MEDICAL-BOUNDARY.md` (referenced; required disclosure wording checked
  via checker)

**Future plan**

- `docs/future-plan/PRODUCT-ROADMAP.md`
- `docs/future-plan/IDEA-REGISTER.md`
- `docs/future-plan/PROGRESS-LOG.md`

**Reports and owner records**

- `docs/reports/WO-05-STAGE-G-REPORT.md`
- `docs/reports/WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md`
- `docs/reports/WO-05A-OWNER-ACCEPTANCE.md`
- `docs/reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md`
- `docs/reports/WO-05B-OWNER-ACCEPTANCE.md`
- `docs/reports/WO-05B-OWNER-ACCEPTANCE-PUBLICATION-REPORT.md`
- Historical reports listed in `docs/README.md` (not re-read in full; cited
  only where summarized by living documents)

**Source, tests and scripts inspected**

- `src/app/AppState.tsx` (lines 140–175, 225–265, 290–330, 530–570)
- `src/data/recordDraft.ts`
- `src/features/log/LogScreen.tsx` (draft handling lines 56–138 and related)
- `src/storage/schema.ts`
- `src/app/useServiceWorkerUpdate.ts` (referenced via WO-05B register)
- `public/_headers`, `public/sw.js` (presence and checker assertions)
- `tests/e2e/app.spec.ts`, `tests/e2e/draft-guard.spec.ts`,
  `tests/e2e/offline.spec.ts`, `tests/e2e/security-headers.spec.ts`,
  `tests/e2e/update.spec.ts` (test names and structure)
- `tests/unit/*.test.ts` (file inventory and count)
- `scripts/verify-docs.mjs` (full)
- `scripts/verify-spec-examples.mjs` (executed)
- `playwright.config.ts` (referenced via WO-05B register; not re-read in this
  task)

**Git observations**

- `git fetch origin`, `git rev-parse HEAD main origin/main origin/progress`,
  `git status --short --branch`, `git log --oneline -12`,
  `git ls-files` (tree inventory)
