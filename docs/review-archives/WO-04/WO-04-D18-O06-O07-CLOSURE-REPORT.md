# WO-04 — Consolidated Product Decisions Closure Report (D-18 / O-06 / O-07 / Repository Description)

**Project:** Gekkabijin (月下美人)
**Work order:** WO-04 — consolidated product decisions and implementation closure, issued by the product owner on 2026-12-22
**Branch:** `progress` (local commit only; nothing pushed, merged or deployed)
**Date:** 2026-12-22

---

## 1. D-18 — explicit non-medical product identity

- **Final general disclosure** (`src/content/disclosures.ts`): "Gekkabijin is a private personal journal, not a medical app or medical-advisory service. It records information you enter and provides mathematical estimates based on your recorded history. It does not provide medical advice, diagnosis, treatment, or clinical interpretation."
- **Forecast disclosure:** updated to "Cycle estimates are mathematical estimates based on your recorded history. They are not medical advice, diagnosis, treatment, clinical predictions, guarantees, or medically validated results. Your actual cycle patterns may differ."
- **Removed:** Log medication-context field, label, placeholder and hint; date-detail medication display; `RecordDraft.medicationContext`; journal model field and content-limit constant; selector and calendar journal-content checks; the `medicationQuestionEligibility` derivation; and the old medication-question expectation checks in the specification checker.
- **Compatibility decision:** a legacy `medicationContext` value in an already stored record or an older export file is still accepted by `validateDayRecord` (string, ≤ 300 characters, same as before), preserved unchanged in storage and export, never displayed, never editable and never used by any selector, calculation or reminder. No migration removes or rewrites stored data. Documented in `docs/HEALTH-GUIDANCE.md`, `docs/MEDICAL-BOUNDARY.md`, `docs/DOMAIN-MODEL.md` §3.5/§6 and `docs/VALIDATION-SPEC.md` §3.
- **Locations checked:** WelcomePanel, Today, Calendar grid and date detail, Log, Insights, Settings/About, Privacy, Data management, CycleRing, BoundaryQuestionCard, storage contract, export/import. No medication UI, healthcare-professional signposting, medical advice or clinical terminology remains in active UI copy.
- **Tests:** `contentBoundary.test.ts` (new wording, no active medication UI/prompt/model, legacy compatibility, prohibited affirmative copy absent), `validation.test.ts` (legacy limit/type), `reminders.test.ts` (no medication prompt), e2e assertion that the Log and Calendar show no medication/contraception text.
- **Status:** **Accepted and implemented** (owner decision recorded as revised D-18 in `docs/DECISIONS.md`).

## 2. O-06 — calendar marker artwork and wording

- **Reused:** existing owner-accepted markers in `src/data/calendarStates.ts`, `CalendarGrid.tsx`, `CalendarScreen.tsx`, `DateDetailPanel.tsx` and `src/styles/components.css`. No redesign or competing artwork was created.
- **Mechanical verification:** domain-state mapping (completed, open, incomplete, unclassified, non-menstrual) verified by unit tests and screenshots; observed markers take precedence over forecast days; forecast days use a dashed outline; approximate start/end carry the `~` qualifier marker, legend entry and accessible label; accessible labels and legend match the actual states; completed/open/incomplete/unclassified/non-menstrual shapes differ without colour; light and dark themes inspected; desktop 1440, mobile 390 and 320 layouts inspected. Axe smoke checks on all five sections passed in e2e.
- **Correction:** removed the "provisional treatment pending owner approval (O-06)" note from `CalendarScreen.tsx` and the provisional comments in `calendarStates.ts`; the status doc text was updated.
- **Screenshots:** captured from the running production build into `.tmp/screenshots/` (desktop 1440, mobile 390, 320, dark theme 1440).
- **Status:** **Accepted and closed** (owner decision 2026-12-22).

## 3. O-07 — approximate and uncertain dates

- **Domain review:** eligible starts and ends are read only from the exact flags (`menstrualStart === true`, `menstrualEnd === true`). Approximate assertions are recorded by `approximateStarts` / `approximateEnds`, displayed and never collected by pairing, intervals, cycle day, estimates or duration statistics. Unknown boundaries stay unknown. A user correction clears the approximate flag and sets the exact flag through the existing editor (`toggleBoundary`).
- **Secondary paths reviewed:** selectors, calendar states, questions/reminders, transfer/import/export and Insights use only the derived `CycleView`; approximate flags are used only for the qualifier display/label, never as numeric input.
- **UI explanation:** Log hint, date-detail text and BoundaryQuestionCard hint now state that an approximate observation is recorded and shown with a qualifier, and is not used in calculations, estimates or durations until corrected to an exact date.
- **Persistence/import/export:** validation accepts the approximate flags, export includes them and import preserves them unchanged; no midpoint, guessed or inferred date is produced.
- **Tests:** new `tests/unit/approximate-dates.test.ts` (exact eligibility unchanged; approximate start excluded from intervals, cycle day and forecast; approximate end excluded from durations; unknown stays unknown; explicit correction restores eligibility; export/import round-trip preserves precision) plus existing eligibility, pairing, calendar-state, question and lifecycle tests.
- **Status:** **Approved decision implemented and verified** (owner decision 2026-12-22).

## 4. Repository description and verification results

- **GitHub description (set and verified with `gh repo view`):** "Gekkabijin — A private, local-first cycle journal for recording, organizing, and understanding your own cycle history through transparent mathematical estimates. No accounts, cloud sync, tracking, or medical advice."
- **Local description:** README introduction and `package.json` description aligned. Repository visibility, licence and settings were not changed.
- **Verification (all run on 2026-12-22 against the working tree):**
  - `npm run typecheck` — passed (exit 0).
  - `npm run typecheck:tests` — passed (exit 0).
  - `npm run test:unit` — 22 files, 430 tests passed.
  - `npm run build` — passed.
  - `CI=1 npm run test:e2e` — 42 tests passed (desktop and mobile Chromium, including axe smoke checks, 320 px overflow, disclosures and new absence-of-medication assertions).
  - `node scripts/verify-spec-examples.mjs` — 1111 / 1111 checks passed.
  - `node scripts/verify-docs.mjs` — all documentation checks passed.
- **Git:** changes are committed locally on `progress`; nothing is pushed to any remote; `main` and all remote branches are unchanged; no history rewrite, merge, deploy or release was performed.
- **Known limitations:** legacy `medicationContext` values remain in old data as read-only content; Firefox/WebKit, real-device and screen-reader testing, an independent review of the full `progress` diff and deployment remain outstanding.
