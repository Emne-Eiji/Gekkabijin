# Gekkabijin — Independent Read-Only Audit of WO-04 (D-18 / O-06 / O-07)

**Project:** Gekkabijin (月下美인) — A private cycle journal  
**Reviewer:** Independent auditor (not the implementation agent, not the product owner)  
**Mode:** Read-only audit. No application source, test, documentation, Git history, branch or remote was modified. Nothing was pushed, merged, deployed or released.  
**Date:** 2026-12-22  
**Public repository:** https://github.com/Emne-Eiji/Gekkabijin  
**Review package:** `.tmp/review-package-wo-04/` (inside the authorized workspace root; `.tmp/` and `deliveries/` are git-ignored per `.gitignore`)

---

## A. Executive verdict

**PASS WITH LOW FINDINGS**

The WO-04 implementation (local `progress` commits `1b5594e` + `30f25b4`) conforms to the accepted product decisions D-18, O-06 and O-07, and the repository description is verified present and accurate on GitHub. All verification commands were re-run independently and match the implementation agent's reported results:

- `tsc -b` (typecheck): passed
- `tsc -p tsconfig.test.json --noEmit` (typecheck:tests): passed
- `vitest run` (unit): **430 passed / 430** (22 files)
- `vite build` (production build): passed
- `CI=1 playwright test` (e2e): **42 passed / 42** (desktop + mobile Chromium)
- `node scripts/verify-spec-examples.mjs`: **1111 / 1111 checks passed**
- `node scripts/verify-docs.mjs`: documentation checker passed

The complete local `progress` diff was reviewed (60 files across 8 unpushed commits). The WO-04 product-decision work is contained in commits `1b5594e` (37 files) and `30f25b4` (2 files). The remaining 6 unpushed commits are WO-03 follow-up work stacked on the same branch (see section B and finding WO04-INF-03).

No Critical or High findings. Two Low-severity documentation staleness findings (STORAGE-AND-OFFLINE.md and VISUAL-STATES.md still reference O-06 as pending/open after it was resolved 2026-12-22) and several Informational observations. None undermine the product-decision compliance of the delivered code.

The implementation is **not** yet merged to `main`, not pushed, and not deployed — consistent with the owner's stated intent and with WO-01 workflow decision D-09.

---

## B. Review provenance

### B.1 Public repository
- URL: `https://github.com/Emne-Eiji/Gekkabijin`
- Independently cloned to `.tmp/gekkabijin-public/` (clean clone of the published repository).
- `origin/main` = `f798030b98231e469da8209d4882f5f701f78a28`, tree `83a27884a78ce1ab79f043f58d33c79a4cb888cb`. Matches local `origin/main`.
- The GitHub API confirms the repository **description** is set exactly to:

  > "Gekkabijin — A private, local-first cycle journal for recording, organizing, and understanding your own cycle history through transparent mathematical estimates. No accounts, cloud sync, tracking, or medical advice."

  and that the repository is public, last pushed `2026-12-21T05:54:13Z`. The 8 local `progress` commits (dated 2026-12-20…2026-12-22) are therefore **not pushed**.

### B.2 Baseline and target (local `progress` branch)

| | Commit | Tree |
|---|---|---|
| Baseline (`origin/progress`) | `7c379aa644a7588570d3a412190d924f67e8720c` | `527c4de6988e1ff593f38e9d97cecd9bdb8ac092` |
| Target (`progress` HEAD) | `30f25b4569dd4b6d94945c5fd4439c2a786dc976` | `f96c5b23403f8332e796319044ad316db356956f` |

### B.3 Commits included
`git rev-list --count origin/progress..progress` = **8 commits**. The implementation agent reported 2 commits (`1b5594e`, `30f25b4`); those are the WO-04 commits. The branch also contains 6 earlier unpushed WO-03 follow-up commits (`d87c744`, `ca82ead`, `1441253`, `6b4e2cc`, `8c7c2cc`, `0d2002c`), including one code fix (`1441253` "initialize quarantine state from repository after initial reads (IR-05)").

- WO-04 subset (`0d2002c..30f25b4`, i.e. `1b5594e` + `30f25b4`): **37 files, +1028 / −955** — the D-18 / O-06 / O-07 product-decision work.
- Full local `progress` diff (`7c379aa..30f25b4`): **60 files, +3648 / −1083** — includes the 6 WO-03 commits.

The review package patch `patch/progress-complete.diff` covers the **full local progress diff** (all 8 commits). `patch/progress-wo04-subset.diff` covers the WO-04 subset only.

### B.4 Patch and checksums
- `patch/progress-complete.diff` — complete local `progress` diff (`7c379aa..30f25b4`).
- `patch/progress-wo04-subset.diff` — WO-04 subset (`0d2002c..30f25b4`).
- `manifest.txt` — every package file with SHA-256.
- `checksums.sha256` — SHA-256 checksum file; verify with `cd .tmp/review-package-wo-04 && sha256sum -c checksums.sha256` (or PowerShell `Get-FileHash`).

### B.5 Reconstruction (verified by the auditor)
The reconstruction procedure in `RECONSTRUCTION.md` was executed from a clean clone of the published repository:

1. `git clone https://github.com/Emne-Eiji/Gekkabijin.git` → clean clone of `main` (f798030).
2. `git worktree add --detach <wt> origin/progress` → working tree at baseline `7c379aa` (published on the remote; no unpublished commit required).
3. `git apply patch/progress-complete.diff` → applies cleanly.
4. `git add -A && git write-tree` → `f96c5b23403f8332e796319044ad316db356956f`, which **exactly equals the declared target tree** (`30f25b4`'s tree).

This proves the reconstructed source tree represents the local `progress` target tree and is **not** a claim that `progress` was pushed. The scratch worktree was removed; no branches or history were created or modified.

### B.6 Provenance limitations
- No review package was supplied by the owner/local agent prior to this audit, so this auditor reconstructed the package independently from the local `progress` branch and a clean public clone. The package is prepared locally but **not** published to a review-archive branch (the read-only audit mandate prohibits creating/modifying branches or pushing).
- The local `progress` branch (and thus commit objects `1b5594e`/`30f25b4`) is unpublished; the package's reproducibility rests on the public repository plus the supplied patch, verified by the reconstruction test above.
- Screenshot evidence for WO-04 is minimal (one `wo04-*` file); see finding WO04-INF-01.

---

## C. Decision-by-decision results

### C.1 D-18 — Explicitly non-medical product identity; medication functionality removed

**Verified: CONFORMS (with Low documentation findings noted in C.4).**

**Evidence (source inspection, target tree):**

1. **No active medication field in the data model.** `src/data/types.ts` `RecordDraft` has no medication field; `src/domain/types.ts` `DayRecord` has no `medicationContext` field (the identifier appears only in a documentation comment, line ~121). `contentBoundary.test.ts` asserts `data/types.ts`, `data/recordDraft.ts`, `data/selectors.ts`, `data/calendarStates.ts` contain no `/medicat/i`, and `domain/types.ts` contains no `readonly medicationContext`.

2. **No medication UI, prompts or screens.** `contentBoundary.test.ts` asserts `features/log/LogScreen.tsx`, `features/calendar/DateDetailPanel.tsx`, `features/log/BoundaryQuestionCard.tsx` contain no `/medicat/i`. A source-wide grep for `medication|Medication` in `src/` found matches only in `domain/types.ts` (comment), `domain/validation.ts` (legacy handling), and `domain/reminders.ts` (comment). No component renders medication copy.

3. **Medication never influences calculations.** `domain/validation.ts`, `domain/selectors.ts`, `domain/observations.ts`, `domain/pairing.ts`, `domain/cycle.ts`, `domain/estimate.ts` never read `medicationContext`. The spec checker's legacy section asserts "the legacy value never changes eligibility or reminders: [[],[]]".

4. **Legacy `medicationContext` is inert read-only compatibility (the permitted exception).** `domain/validation.ts` `LEGACY_JOURNAL_FIELDS = new Set(['medicationContext'])`: accepts a legacy value only as a string ≤ 300 chars (`LEGACY_MEDICATION_CONTEXT_MAX_CHARACTERS`), rejects non-string and over-limit values (never truncates, never coerces), and preserves it unchanged on the record (validation does not strip it), so it survives storage and export round-trip. It is never displayed, never editable, and never used by any selector, calculation or reminder. `buildExportFile` exports records as-is; `parseImportFile` validates each record with `validateDayRecord`, so an old export carrying `medicationContext` is accepted read-only. No data loss or destructive migration.

5. **Required disclosures present and accurate.** `src/content/disclosures.ts`:
   - `GENERAL_DISCLOSURE` = "Gekkabijin is a private personal journal, not a medical app or medical-advisory service. It records information you enter and provides mathematical estimates based on your recorded history. It does not provide medical advice, diagnosis, treatment, or clinical interpretation."
   - `FORECAST_DISCLOSURE` = "Cycle estimates are mathematical estimates based on your recorded history. They are not medical advice, diagnosis, treatment, clinical predictions, guarantees, or medically validated results. Your actual cycle patterns may differ."
   These match README.md line 10, `package.json` description, and the GitHub repository description exactly. `contentBoundary.test.ts` verifies the disclosure wording and that they are shown in onboarding (`WelcomePanel`), Today, Calendar, Insights and Settings.

6. **No affirmative medical-advice/copy.** `contentBoundary.test.ts` scans all source for prohibited affirmative patterns (`we diagnose`, `recommends treatment`, `medically validated`, `pregnancy test`, `fertility guarantee`, `you are healthy/unhealthy`, `your cycle is normal/abnormal`, `medication caused`, …) and passed (part of the 430 unit tests). A source grep for `fertility|pregnancy|contraception|ovulation|diagnos|clinically` found only disclaimer/negative-statement occurrences (e.g. `CycleRing.tsx` "not a medical or fertility indicator", `InsightsScreen.tsx` "Never a diagnosis", `DateDetailPanel.tsx` "not … medical advice or a clinical prediction").

7. **E2E enforcement.** `tests/e2e/app.spec.ts` asserts the Calendar page contains no `/medication|contraception/i` text and no `/provisional/i` text.

**Decision result: D-18 is implemented.** Medication functionality is removed from the active product; the legacy `medicationContext` value is retained solely as inert read-only compatibility, satisfying every condition of the D-18 exception.

### C.2 O-06 — Calendar markers and visual integration

**Verified: CONFORMS.**

**Evidence:**

1. **Existing artwork reused, no redesign.** `src/data/calendarStates.ts` defines the five accepted markers (`completed-period`, `open-period`, `incomplete-menstrual`, `unclassified-bleeding`, `non-menstrual-bleeding`) each with a `label`, `className` and `legend`. The module header states "owner-accepted O-06 work (accepted 2026-12-22); colour is never the only distinction." `DECISIONS.md` O-06 entry: "the owner accepts the existing O-06 visual direction and artwork … no redesign or competing artwork was created."

2. **State-to-marker mapping (calendarStates.ts `buildDayStates`):**
   - completed → `completed-period` ("Completed period day")
   - start-only / open → `open-period` ("Open period day")
   - incomplete (menstrual, no both boundaries, incl. end-only) → `incomplete-menstrual` ("Menstrual observation without both boundaries")
   - unclassified bleeding → `unclassified-bleeding` ("Unclassified bleeding")
   - non-menstrual bleeding → `non-menstrual-bleeding` ("Non-menstrual bleeding")
   Observed markers take precedence; forecast days use a dashed outline and only render when `marker === null` (`CalendarGrid.tsx` line 36), so forecasts cannot be mistaken for recorded observations.

3. **Approximate observations visibly qualified.** `approximateStart`/`approximateEnd` carried in `DayState`; `CalendarGrid.tsx` appends `marker--approx` and accessible-label fragments "approximate period start"/"approximate period end"; `DateDetailPanel.tsx` renders `StatusBadge tone="warning">Approximate start/end` with the explanatory text "Approximate date — recorded, not used in calculations until corrected to an exact date."

4. **Not colour alone.** Markers differ by `className` (shape/family) plus accessible text labels and legend entries. `MARKERS` records each have `label` + `legend`; `CalendarGrid.tsx` `aria-label` joins the marker label with the approximate/estimate/journal/conflict qualifiers.

5. **Forecast vs. recorded distinction.** `isEstimate = ... && marker === null` — an estimate marker is suppressed on any day that already has a recorded marker. Estimate label: "estimated period day, not recorded."

6. **Accessible labels agree with legend.** `MARKERS[marker].label` is pushed into the cell `aria-label`; legend entries are the state names. e2e axe smoke checks on all five sections passed; 320 px overflow check passed.

7. **Provisional O-06 language removed from active UI.** `CalendarScreen.tsx` provisional note and `calendarStates.ts` provisional comments removed (per closure report). e2e asserts `/provisional/i` count is 0 on the Calendar page.

**Decision result: O-06 is implemented and verified.** Each state maps to the correct marker and wording; forecasts and approximate observations are visibly qualified; distinctions do not rely on colour alone; accessible labels and legend agree; light/dark and desktop/mobile layouts inspected (per closure report and e2e).

### C.3 O-07 — Approximate and uncertain dates

**Verified: CONFORMS (strong test coverage).**

**Evidence — calculation engine excludes approximate dates (target tree):**

- `domain/pairing.ts` `eligibleStarts`: `record.menstrualStart === true && isMenstrual(record)` — exact only; comment "Approximate ends are never eligible ends (D-19)." `eligibleEnds`: `record.menstrualEnd === true && isMenstrual(record)` — exact only.
- `domain/observations.ts` `deriveLifecycleObservations`: reads only `record.menstrualStart === true` / `record.menstrualEnd === true` (exact). Approximate fields do not determine `completed`/`start-only`/`end-only`/`no-boundaries`.
- `domain/cycle.ts` `deriveCycleView`: `eligibleStarts`, `intervals`, estimate `anchor`, `durationStatistics` all derived from exact starts/ends only. `approximateStarts`/`approximateEnds` appear in `CycleView` solely for display (lines 178-179).
- `domain/estimate.ts` and `src/data/selectors.ts` (`getEstimateDates`, `getIntervalSummary`) consume only the exact-derived `CycleView`.

**Evidence — uncertainty preserved:**
- Exact start without end (`start-only`) anchors intervals/cycle-day/estimate but not duration (spec Example L). Exact end without start (`end-only`) never anchors; estimate bit-identical (Example O/D-23). Approximate start/end retained with qualifier, excluded from calculations until explicitly corrected (Example P / BC-15 / BC-16). `BOUNDARY_PRECISION_CONFLICT` rejects exact+approximate of the same boundary on one record. Unknown dates stay unknown (no boundary invented; spec Example G / EC-6).

**Evidence — import/export round-trip preserves precision:** `data/transfer.ts` `buildExportFile` exports records as-is (all keys except `updatedAt` included in `contentKey`, so `menstrualStartApprox`/`menstrualEndApprox` and `medicationContext` are preserved); `parseImportFile` validates each record via `validateDayRecord` (accepts approximate flags and legacy medicationContext). `approximate-dates.test.ts` round-trip test asserts `menstrualStartApprox`/`menstrualEndApprox` survive export→import unchanged and `menstrualStart`/`menstrualEnd` stay undefined.

**Evidence — explicit correction restores eligibility:** `approximate-dates.test.ts` "restores eligibility only after an explicit correction to an exact date" — correcting `menstrualStartApprox: true` to `menstrualStart: true` makes the date eligible, restores intervals/estimate.

**Evidence — user-facing explanation:** `LogScreen.tsx` hint: "An approximate date is recorded as an approximate observation and shown with a qualifier. It is not used in calculations, estimates or durations until you correct it to an exact date." `BoundaryQuestionCard.tsx` hint: "An approximate date is recorded and shown with a qualifier. It is not used in calculations until you correct it to an exact date." `DateDetailPanel.tsx`: "Approximate date — recorded, not used in calculations until corrected to an exact date." `InsightsScreen.tsx`: "Approximate dates are never used in these…"

**Tests:** `tests/unit/approximate-dates.test.ts` (6 tests): exact behaviour unchanged; approximate start excluded from intervals/cycle-day/forecast; approximate end excluded from completed-period duration; unknown dates unknown; explicit correction restores eligibility; export/import preserves precision. Reinforced by spec checker Example P, BC-15, BC-16.

**Decision result: O-07 is implemented and verified.** Approximate observations are retained, visibly identified, and calculation-inert until explicit correction; import/export preserves original precision.

### C.4 Repository description and documentation

**Verified: description accurate; documentation consistent with two Low staleness findings.**

| Item | Result |
|---|---|
| GitHub repository description | Verified present and exact match via `api.github.com/repos/Emne-Eiji/Gekkabijin`. Matches README line 10 and `package.json` description. |
| README introduction | Accurate; explicitly non-medical, no medication functionality, mathematical-estimates framing, no accounts/cloud/tracking. |
| `package.json` description | Matches the GitHub description exactly. |
| `docs/DECISIONS.md` | D-18 marked Approved/Implemented (2026-12-22); O-06 and O-07 marked Resolved (2026-12-22); D-26 permanent medical boundary. Consistent. |
| `docs/MEDICAL-BOUNDARY.md` | §6 documents medication removal and legacy read-only handling. Consistent. |
| `docs/HEALTH-GUIDANCE.md` | D-18 revised: medication removed, legacy read-only. Consistent. |
| `docs/DOMAIN-MODEL.md`, `CALCULATION-SPEC.md`, `VALIDATION-SPEC.md`, `REMINDER-SPEC.md` | Document D-19 precision, D-18 legacy, no-medication rules. Consistent with code. |
| `docs/future-plan/PRODUCT-ROADMAP.md` | WO-04 marked Completed on `progress` (not merged to `main`). Consistent. |
| `docs/TEST-PLAN.md` | HG-01/HG-02 medication rows consistent; WO-03A/B records are historical (accurate to their date). |

**Low-severity documentation staleness findings (WO04-LOW-01, WO04-LOW-02):**
- `docs/STORAGE-AND-OFFLINE.md:8` still states "Calendar marker artwork and wording are provisional pending O-06." O-06 was resolved 2026-12-22 (owner accepted existing markers), so this line is now inaccurate.
- `docs/VISUAL-STATES.md:165` ("## 5. Proposed marker direction (for owner review — decision O-06)") still frames O-06 as an open owner-review item and the markers as proposed; O-06 is resolved. §185-187 repeats "open decision O-06 ... requires owner review."

The automated `verify-docs.mjs` passed (it checks content/links/terminology/placeholders, not semantic staleness of resolved decisions), so these are not caught by tooling. The TEST-PLAN.md references to O-06/O-07 being "open" are in dated historical verification records (WO-03A/WO-03A-B sections) and are accurate to their time — not findings.

**Decision result: Repository description verified present and accurate; documentation consistent except two Low staleness items.**

---

## D. Source and regression review

### D.1 Files inspected (target tree, WO-04-relevant)
- **Domain model/validation:** `src/domain/types.ts`, `src/domain/validation.ts` (D-18 legacy field, D-19 precision exclusivity `BOUNDARY_PRECISION_CONFLICT`), `src/domain/observations.ts` (exact-only lifecycle derivation; approximate display-only), `src/domain/pairing.ts` (`eligibleStarts/eligibleEnds` exact-only; D-15 pairing), `src/domain/cycle.ts` (exact-only calculation view), `src/domain/estimate.ts` (D-02 estimate, exact starts), `src/domain/answers.ts` (approximate recovery preserves `menstrualStartApprox`), `src/domain/questions.ts` (approximate used only for reminder pacing, see WO04-INF-02), `src/domain/reminders.ts` (no medication question).
- **Data layer:** `src/data/types.ts` (`RecordDraft`, no medication; `startApproximate/endApproximate`), `src/data/recordDraft.ts` (toggleBoundary clears opposite precision), `src/data/selectors.ts` (calendar/recent-activity detail labels mark "Approximate date"), `src/data/calendarStates.ts` (O-06 markers), `src/data/transfer.ts` (import/export preserves precision + legacy medicationContext), `src/storage/contract.ts`, `src/storage/indexedDbRepository.ts`.
- **UI:** `src/features/log/LogScreen.tsx`, `src/features/log/BoundaryQuestionCard.tsx`, `src/features/calendar/CalendarGrid.tsx`, `src/features/calendar/DateDetailPanel.tsx`, `src/features/calendar/CalendarScreen.tsx`, `src/features/insights/InsightsScreen.tsx`, `src/content/disclosures.ts`, `src/features/settings/*`.
- **Tests:** `tests/unit/approximate-dates.test.ts` (new), `tests/unit/contentBoundary.test.ts` (D-18), `tests/e2e/app.spec.ts` (disclosures, no medication text, no provisional text).
- **Docs/reports:** `docs/reports/WO-04-D18-O06-O07-CLOSURE-REPORT.md`, `docs/DECISIONS.md`, `docs/MEDICAL-BOUNDARY.md`, `README.md`, `package.json`.

### D.2 Unrelated / concealed changes
None found in the WO-04 subset (`1b5594e` + `30f25b4`). All 37 files in `1b5594e` relate to D-18/O-06/O-07 (code, docs, tests, scripts, package metadata). `30f25b4` touches only `docs/HANDOFF.md` and `src/domain/reminders.ts` (whitespace). The 6 earlier unpushed WO-03 commits are stacked on the branch but are prior work, not concealed WO-04 changes.

### D.3 Regression / test-quality observations
- No test removal or weakened assertions: `contentBoundary.test.ts` grew (64 lines) with D-18 coverage; `approximate-dates.test.ts` added (125 lines).
- Tests are behavioral (eligibility, pairing, lifecycle, import/export round-trip, disclosure presence, prohibited-copy absence), not mere restatements of implementation.
- Build/typecheck/unit/e2e/spec/docs all pass independently (section F). No build/type/lint/test regressions introduced by this diff.
- `git status` clean; working tree unchanged by this audit.

### D.4 Verification-approach weakness
- E2E was run only on Chromium (desktop + emulated mobile). Firefox/WebKit, real-device and screen-reader testing were not performed (these are explicitly out of scope per the audit charter; listed in section G).
- Screenshot evidence for WO-04 is minimal (one `wo04-calendar-dark-desktop-1440.png`); the closure report claims desktop 1440/mobile 390/mobile 320/dark were captured, but only one `wo04-*` file exists in `.tmp/screenshots/` (see WO04-INF-01). Screenshots were treated as supplementary evidence, not a substitute for source review.

---

## E. Findings register

### WO04-LOW-01 — Low — Documentation: STORAGE-AND-OFFLINE.md still calls O-06 markers provisional
- **File/line:** `docs/STORAGE-AND-OFFLINE.md:8` — "Calendar marker artwork and wording are provisional pending O-06."
- **Observed:** Document states markers are provisional pending O-06.
- **Expected:** O-06 was resolved 2026-12-22 (owner accepted existing markers); the document should reflect the resolved state (consistent with DECISIONS.md and the closure report).
- **Impact:** Developer-facing inaccuracy only; no user-facing or code impact. Bounded.
- **Introduced by this diff?** No — pre-existing line, not touched by WO-04 (STORAGE-AND-OFFLINE.md is not in the `1b5594e` file list).
- **Remediation:** Update line 8 to state O-06 is resolved and markers are the accepted existing artwork.

### WO04-LOW-02 — Low — Documentation: VISUAL-STATES.md still frames O-06 as open/for owner review
- **File/line:** `docs/VISUAL-STATES.md:165` ("## 5. Proposed marker direction (for owner review — decision O-06)") and :185-187 ("open decision O-06 … requires owner review before implementation").
- **Observed:** Section presents O-06 as an open owner-review item and markers as a proposed direction.
- **Expected:** O-06 resolved 2026-12-22; section should reflect acceptance of the existing artwork or be retitled as the accepted direction.
- **Impact:** Developer-facing inaccuracy only; no code impact.
- **Introduced by this diff?** No — pre-existing, not touched by WO-04.
- **Remediation:** Retitle/update §5 to reflect that O-06 is resolved and the existing marker direction is accepted; remove "open decision" language.

### WO04-INF-01 — Informational — Incomplete WO-04 screenshot evidence
- **Observed:** Closure report claims WO-04 screenshots captured (desktop 1440, mobile 390, mobile 320, dark theme 1440). `.tmp/screenshots/` contains only one `wo04-*` file (`wo04-calendar-dark-desktop-1440.png`); all others are `wo03a-*` (WO-03A). README continues to display `wo03a-*` screenshots.
- **Impact:** Verification gap in visual evidence for WO-04 responsive/dark-theme states; not a code defect.
- **Remediation:** Capture the full WO-04 screenshot set (1440/390/320/dark) and update README if WO-04-specific imagery is intended.

### WO04-INF-02 — Informational — Approximate dates used for reminder pacing (documented, within rules)
- **Observed:** `src/domain/questions.ts` (~lines 222-235) uses `approximateStarts(records)` to pace the open-period check-in reminder from the approximate start (referenced to BC-03).
- **Assessment:** This is reminder *scheduling pacing*, not a cycle-mathematics calculation. It does not anchor intervals, cycle day, forecasts/estimates, duration statistics or pairings — so it is within O-07/D-19 as written. It is clearly separated from the calculation engine and documented.
- **Remediation:** None required. Document the boundary explicitly if future reviewers question it.

### WO04-INF-03 — Informational — Commit-split provenance: 8 unpushed commits, only 2 are WO-04
- **Observed:** `progress` is 8 commits ahead of `origin/progress`; only `1b5594e` + `30f25b4` are WO-04 (37 files). The other 6 (`d87c744`…`0d2002c`) are WO-03 follow-up, including code fix `1441253` (IR-05 quarantine initialization). The implementation agent reported only the 2 WO-04 commits.
- **Impact:** Scope clarity; the WO-04 product decisions are in the 2 WO-04 commits, but the branch state includes WO-03 work.
- **Remediation:** The review package patch covers the full diff (`7c379aa..30f25b4`) plus a WO-04 subset, so provenance is explicit.

### WO04-INF-04 — Informational — Trailing whitespace in diff (436 warnings, mostly PROGRESS-LOG.md)
- **Observed:** `git apply` of the complete patch squelched 436 trailing-whitespace errors (441 lines add whitespace), concentrated in `docs/future-plan/PROGRESS-LOG.md`. Commit `30f25b4` ("remove stray whitespace in closure files") touched only 2 files.
- **Impact:** Cosmetic; no functional effect; `git apply` succeeds.
- **Remediation:** None required for WO-04 scope.

**Categories with no findings:** Critical, High, Medium.

---

## F. Verification matrix

All commands below were run by **this auditor** in the workspace `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN` (Node v26.15.1, `npm.cmd` used because PowerShell execution policy blocks `npm`). "Agent-reported" results are quoted from the implementation agent's logs (`.tmp/build.log`, `.tmp/unit.log`, `.tmp/e2e.log`, `.tmp/tc.log`, `.tmp/docs2.log`) for cross-reference only.

| # | Command | Exit code | Result | Ran by |
|---|---|---|---|---|
| F1 | `npm.cmd run typecheck` (`tsc -b`) | 0 | Passed (no output) | Auditor |
| F2 | `npm.cmd run typecheck:tests` (`tsc -p tsconfig.test.json --noEmit`) | 0 | Passed | Auditor |
| F3 | `npm.cmd run test:unit` (`vitest run`) | 0 | **22 files, 430 passed / 430** (vitest v4.1.12) | Auditor |
| F4 | `npm.cmd run build` (`tsc -b && vite build`) | 0 | Passed, vite v6.4.6, built ~2.5s | Auditor |
| F5 | `CI=1 npm.cmd run test:e2e` (`playwright test`) | 0 | **42 passed / 42** (desktop + mobile Chromium; incl. disclosures, no-medication-text, no-provisional-text, 320px overflow, axe smoke) | Auditor |
| F6 | `node scripts/verify-spec-examples.mjs` | 0 | **1111 / 1111 checks passed** (incl. Example P/D-19, BC-15/16, D-18 legacy medicationContext inert) | Auditor |
| F7 | `node scripts/verify-docs.mjs` | 0 | Documentation checker passed (33 documents, 31 assets, 21 living docs) | Auditor |
| F8 | Reconstruction: clean public clone → checkout `origin/progress` (7c379aa) → `git apply patch/progress-complete.diff` → `git write-tree` | 0 | **Tree = `f96c5b23…` = target tree (`30f25b4`)** | Auditor |

**Agent-reported (quoted, not independently re-run beyond F1–F8 above):** `npm ci` 107 packages/0 vulnerabilities; typecheck exit 0; typecheck:tests exit 0; unit 430/430; build passed; e2e 42/42 (53.9s); verify-spec-examples 1111/1111; verify-docs all passed. These match the auditor's independent results (F1–F7).

**Not run (and not claimed):** Firefox, WebKit, real-device, screen-reader, deployment/production verification (see section G).

---

## G. Separate launch-readiness status

The following items are **explicitly out of scope for this audit and remain outstanding**. They are NOT marked complete based on the Chromium e2e results:

1. **Firefox compatibility testing** — not performed.
2. **WebKit (Safari) compatibility testing** — not performed.
3. **Real-device testing** — not performed.
4. **Screen-reader / assistive-technology testing** — not performed (only automated axe smoke checks + practical keyboard/landmark smoke in e2e, on Chromium).
5. **Deployment and production verification** — not performed; nothing pushed, merged, tagged, released or deployed. `main` and all remote branches unchanged.

Per the audit charter, these do not block the scoped source audit and are listed here as outstanding launch-readiness work.

---

## Package contents

| File | Purpose |
|---|---|
| `README-package.md` | Review scope, baseline, target, contents, reconstruction procedure, limitations |
| `AUDIT-REPORT-WO-04.md` | This report (sections A–G) |
| `RECONSTRUCTION.md` | Step-by-step reconstruction from a clean public clone |
| `patch/progress-complete.diff` | Complete local `progress` diff (`7c379aa..30f25b4`, all 8 commits) |
| `patch/progress-wo04-subset.diff` | WO-04 subset diff (`0d2002c..30f25b4`, the D-18/O-06/O-07 work) |
| `manifest.txt` | Every package file with SHA-256 checksum |
| `checksums.sha256` | Checksum file (`sha256sum -c checksums.sha256` to verify) |

**Checksum verification:** from `.tmp/review-package-wo-04`, run `sha256sum -c checksums.sha256` (Git Bash) or compare each file's `Get-FileHash` (PowerShell) against `manifest.txt`/`checksums.sha256`.
