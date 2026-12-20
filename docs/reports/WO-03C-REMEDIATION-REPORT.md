# Gekkabijin — WO-03C Remediation Report

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-03C — Remediation of WO-03-IR findings
**Repository:** `Emne-Eiji/Gekkabijin`
**Authorized branch:** `progress`
**Date:** 2026-12-20
**Status:** Implementation and local verification complete. **Awaiting owner review and acceptance.** No merge, release, deployment or publication was performed, and no push was performed under this work order.

---

## 1. Baseline

| Item | Value |
|---|---|
| Working directory | `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN` (authorized workspace) |
| Branch | `progress` |
| Baseline `progress` / `origin/progress` | `7c379aa644a7588570d3a412190d924f67e8720c` |
| `main` / `origin/main` | `f798030b98231e469da8209d4882f5f701f78a28` (unchanged) |
| Worktree at start | Clean |
| Audit source | `WO-03-INDEPENDENT-REVIEW-REPORT.md` and `wo03-independent-review-index.md` (independent WO-03 audit, 2026-12-20) |

Baseline verification was run before changes: `npm run typecheck`, `npm run typecheck:tests` and the existing unit suite passed on the baseline worktree. No unexpected Git state was found. `src/styles/tokens.css` was not changed. No dependency, lockfile, configuration or `main` change was made.

## 2–8. Findings, changes, implementation and regression tests

### IR-01 — First-use acknowledgement persistence race

- **Original problem:** The acknowledgement triggered a fire-and-forget IndexedDB preference write, so an immediate reload or close could abort it and show the notice again. The notice was not presented with a saving lifecycle or a failure/retry path.
- **Files changed:** `src/components/layout/WelcomePanel.tsx`; new `src/app/onboardingAcknowledgement.ts`; `docs/STORAGE-AND-OFFLINE.md`.
- **Implementation:** The acknowledgement now awaits the authoritative `updatePreferences({ onboardingAcknowledged: true })` write through an explicit gate (`createAcknowledgementGate`). While saving, the button is disabled, shows `Saving acknowledgement…` and sets `aria-busy`. The preference state updates only after `savePreferences` succeeds, so the notice dismisses only then. A duplicate activation while the write is pending returns the same pending result and starts no second write. On failure the notice stays visible with a calm `role="alert"` error and a `Try saving again` action. No `beforeunload`, localStorage, sessionStorage or second source of truth was added. The unavoidable limitation (a page closed during the brief pending write can lose the acknowledgement, and the notice then reappears on next launch) is documented honestly.
- **Regression tests:** `tests/unit/onboarding.test.ts` covers success only after the write succeeds, failure, retry after failure, a rejected write, and duplicate activation sharing one write. The existing E2E first-use notice test still verifies persistence across reload.

### IR-02 — Missing 10 MB import file-size limit

- **Original problem:** The documented 10 MB limit was not enforced; oversized files were read and parsed regardless of size.
- **Files changed:** `src/data/transfer.ts`; `src/features/settings/DataManagementPanel.tsx`; `docs/VALIDATION-SPEC.md`; `docs/STORAGE-AND-OFFLINE.md`.
- **Implementation:** `IMPORT_MAX_FILE_BYTES = 10 * 1024 * 1024` (10,485,760 bytes) is enforced in two places. The interface checks `file.size` before calling `file.text()`; `parseImportFile` checks the text's UTF-8 byte length before `JSON.parse`. Both return the same typed size result with the message `This file is larger than the 10 MB import limit. Choose a smaller Gekkabijin export file. Nothing was changed.` No truncation, partial import or default-mode change was introduced. Existing preview, merge/replace, validation, atomicity and conflict behaviour is unchanged.
- **Regression tests:** `tests/unit/transfer.test.ts` covers a file below the limit, a valid file exactly at the limit, one byte above the limit, and an oversized malformed file rejected for its size before JSON parsing. `tests/e2e/app.spec.ts` covers the UI size error, absence of a preview, and that the journal is unchanged after rejection.

### IR-03 — Unreviewed Insights signposting copy and documentation mismatch

- **Original problem:** Insights displayed "For questions about your health, speak with a qualified healthcare professional." while `docs/HEALTH-GUIDANCE.md` §5 and the WO-03A report said the signposting copy was not added. D-18 remains open.
- **Files changed:** `src/features/insights/InsightsScreen.tsx`; `docs/HEALTH-GUIDANCE.md`; `docs/reports/WO-03A-COMPLETION-REPORT.md` (dated correction note only); `tests/unit/contentBoundary.test.ts`.
- **Implementation:** The unreviewed sentence was removed from the Insights "How to read this" card. No replacement health-related copy was added. The approved general and forecast disclosures remain on Insights and elsewhere. `HEALTH-GUIDANCE.md` §5 now records the correction and that the sentence is excluded pending the D-18 medical-language review; D-18 is not claimed as resolved. The historical WO-03A report text was not rewritten; a dated WO-03C correction note (§15) was appended.
- **Regression tests:** `tests/unit/contentBoundary.test.ts` asserts the unreviewed sentence is absent from `InsightsScreen.tsx` and that `GENERAL_DISCLOSURE` and `FORECAST_DISCLOSURE` remain present. Existing disclosure and prohibited-copy tests still pass.

### IR-04 — Missing local-midnight refresh

- **Original problem:** "Today" refreshed only on focus and `visibilitychange`; no timer refreshed it at the next local midnight.
- **Files changed:** new `src/app/localDayRefresh.ts`; `src/app/AppState.tsx`; `docs/CALCULATION-SPEC.md`.
- **Implementation:** `nextLocalMidnight(now)` builds the next boundary from local calendar fields (`new Date(y, m, d + 1, 0, 0, 0, 0)`), never by adding 24 hours, so 23-hour and 25-hour DST days work. `createLocalDayRefresh` schedules the boundary, recomputes the local date when it fires, recalculates and reschedules the next midnight, replays the date and reschedules on `focus`/`visibilitychange` (covering clock/timezone changes), cancels old timers before rescheduling (no duplicates or stale callbacks), and cleans up on unmount. The clock and scheduler are injectable. Derived cycle-day state is never persisted and the domain engine is unchanged.
- **Regression tests:** `tests/unit/localDayRefresh.test.ts` covers a normal local midnight, month/year boundary, leap-day and non-leap February, 23-hour spring-forward and 25-hour fall-back days in `America/New_York`, a visible tab updating when the date changes at midnight with rescheduling, focus/visibility refresh and rescheduling without duplicate timers, timer cleanup and late-callback ignoring, and a year boundary. Tests use deterministic fake timers and never sleep until real midnight. `tests/unit/timezone.test.ts` remains passing.

### IR-05 — Newly quarantined records not surfaced until next launch

- **Original problem:** Corrupt records discovered during `loadAll()` after `open()` were safely excluded but not reported to the application, so Settings showed them only after the next launch.
- **Files changed:** `src/storage/contract.ts`; `src/storage/indexedDbRepository.ts`; `src/app/AppState.tsx`; `src/features/settings/SettingsScreen.tsx` (copy now says "when the journal was read"); `docs/STORAGE-AND-OFFLINE.md`.
- **Implementation:** The repository contract adds typed `getQuarantined()` and `subscribeQuarantine(listener)`. When any read records a new quarantine entry (date and reason pair), listeners receive the updated list; duplicates are ignored. `AppState` subscribes and updates the quarantine state, so the Settings card updates in the current session when new information arrives. No polling or background monitor was added, raw corrupt records are never exposed, and corrupt records remain excluded from trusted reads and all calculations. Records are still kept in place, never repaired, deleted or rewritten. `open()` and full deletion reset the list and notify listeners.
- **Regression tests:** `tests/unit/storage.test.ts` covers corrupt records discovered during initial `open()` and during `loadAll()` after open, multiple newly corrupt records, repeated reads with no duplicate counts or repeat notifications, and exclusion from trusted reads. `tests/e2e/app.spec.ts` injects a corrupt record after launch, triggers a normal repository read through an import apply, and asserts the Settings quarantine card appears in the current session without reload, while the corrupt record stays excluded from exported trusted data.

### IR-06 — Missing explicit confirmation for same-date recovery

- **Original problem:** Entering the recording date in the recovery form wrote the start assertion immediately, without the explicit confirmation required by D-20 and BC-17.
- **Files changed:** `src/features/log/BoundaryQuestionCard.tsx`; `docs/LIFECYCLE-EXAMPLES.md` (BC-17 implementation note).
- **Implementation:** `startedEarlier` validates the date, then compares the parsed local date with the event date. When equal, it enters a confirmation state and writes nothing (no assertion, no interaction answer). The confirmation clearly states that the entered date is the journal event's day and will be treated as the "started today" path with an exact period start. `Yes, confirm it started today` persists through `applyStartConfirmation` and only then saves the answered-terminal interaction answer; `Cancel` returns to the form without writing or advancing the workflow. Dates earlier than the recording date continue through the existing recovered-start path. An in-flight guard disables actions and prevents duplicate activation from writing a second assertion. Existing question pacing, suppression, association and boundary semantics are unchanged, and the domain engine was not modified.
- **Regression tests:** `tests/e2e/app.spec.ts` covers the same-date confirmation state, no write and no answer before confirmation, Cancel returning without writing, confirmed persistence of the exact start assertion and one recorded answer, duplicate activation via double click, and the earlier-date path saving without confirmation. Existing BC-17 and related domain tests remain unchanged and passing.

### IR-OBS-07 — Ambiguous deletion result API

- **Original problem:** `deleteEverything()` could resolve with `ok: true` while `databaseDeletion` reported a terminal failure, so a future caller checking only `ok` could misread failure as success.
- **Files changed:** `src/storage/contract.ts`; `src/storage/indexedDbRepository.ts`; `src/app/AppState.tsx`; `tests/unit/storage.test.ts`; `docs/STORAGE-AND-OFFLINE.md`.
- **Implementation:** `deleteEverything()` now resolves to a discriminated union `DeleteOutcome` whose primary discriminator is `status`: `deleted` (stores cleared and database removed) or `failed` (with `error` and `recordsCleared`/`preferencesCleared`, and `databaseDeletion: 'failed'`, or `'not-attempted'` when the store-clearing transaction failed and nothing was cleared). There is no `ok` flag on the result, so checking the primary discriminator cannot read a terminal failure as success. `AppState.deleteAllData` and all callers were updated. The established lifecycle `idle → deleting → blocked → deleted | failed` is preserved: blocked remains non-terminal and updates `DeletionStatus` while the same promise stays pending, duplicate calls share the pending request, and retry after failure remains safe without the closed original connection.
- **Regression tests:** All existing A–G deletion lifecycle tests were updated to the new discriminated result and still pass. A new test asserts that the success result has `status: 'deleted'`, that a terminal failure has `status: 'failed'` with no `ok` property, and that checking only the primary discriminator cannot treat failure as success.

## 9. Focused and full verification results

Environment: Windows (Git Bash), Node v26.15.1, npm 11.21.3, Playwright Chromium (desktop and emulated mobile).

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm ci` | Exit 0; 0 vulnerabilities |
| TypeScript (application) | `npm run typecheck` | Exit 0 |
| TypeScript (tests) | `npm run typecheck:tests` | Exit 0 |
| Focused WO-03C unit tests | `npx vitest run tests/unit/transfer.test.ts tests/unit/onboarding.test.ts tests/unit/localDayRefresh.test.ts tests/unit/storage.test.ts tests/unit/contentBoundary.test.ts` | **74 passed (74)**, exit 0 |
| Full unit suite | `npm run test:unit` | **422 passed (422)**, 20 files (up from 402), exit 0 |
| Production build | `npm run build` | Exit 0; `dist/sw.js` generated |
| Full E2E suite | `CI=1 npm run test:e2e` | **42 passed (42)** (up from 34), desktop + mobile Chromium, exit 0 |
| Specification examples | `node scripts/verify-spec-examples.mjs` | ALL CHECKS PASSED (1119 checks), exit 0 |
| Documentation consistency | `node scripts/verify-docs.mjs` | ALL CHECKS PASSED (33 required documents, 31 asset files, 21 living documents), exit 0 |
| Diff whitespace/style | `git diff --check` | Exit 0, no errors |
| Privacy/network | E2E external-request and offline-cache assertions | Passed; no external application requests; Cache Storage holds app-shell files only; no personal data in URLs or caches |

Focused test notes:

- IR-02 boundary tests cover below-limit, exactly-at-limit and one-byte-over, plus oversized malformed input proving size validation precedes parsing.
- IR-04 deterministic tests cover local-midnight scheduling and DST transitions without real-time waits.
- IR-05 tests verify Settings receives newly discovered quarantine information in the current session and that corrupt records remain excluded.
- IR-06 tests verify no write occurs before explicit confirmation, Cancel writes nothing, and duplicate activation does not create duplicate assertions.
- IR-OBS-07 tests verify terminal deletion failure cannot be mistaken for success through the primary result discriminator.

No existing test was weakened, skipped or removed; expectations were updated only where the intentionally hardened deletion result contract changed shape, and all new regression tests would have failed on the baseline for their finding.

## 10. Findings not fully resolved and exclusions

All six confirmed Low findings (IR-01 through IR-06) were corrected with regression tests. IR-OBS-07 was corrected narrowly and safely; the verified deletion lifecycle was not redesigned.

The following were not changed, as required by the work order:

- **IR-OBS-01 / BC-21:** no record-detail end-supply UI or ambiguity-handling change.
- **IR-OBS-02:** deletion error simulation and deletion architecture unchanged.
- **IR-OBS-03 / O-06:** calendar marker artwork, labels and start-day emphasis unchanged; O-06 remains open.
- **IR-OBS-04:** start-question/recovery-question composition unchanged.
- **IR-OBS-05:** question-presentation timestamps unchanged.
- **IR-OBS-06:** import concurrency and preview/apply conflict handling unchanged.
- **IR-OBS-08:** About card version label unchanged.
- **IR-OBS-09:** browser support matrix unchanged.
- **IR-OBS-10:** question wording and medical-language decisions unchanged.
- **O-06** remains open. **O-07** remains open with the strict approximate-boundary rule retained. **D-18** medical-language review was not performed and remains outstanding; no medical review is claimed. The removed Insights sentence is excluded pending that review.
- No randomized differential test was added to the permanent suite; the independent audit's differential evidence is preserved as independent evidence.
- No domain calculation algorithm or eligibility rule was changed; no owner decision was made or closed.

## 11. Git status and commit hashes

- Baseline `progress`: `7c379aa644a7588570d3a412190d924f67e8720c`.
- `main` remains `f798030b98231e469da8209d4882f5f701f78a28` (local and remote), untouched.
- Implementation commit on `progress`: `d87c744dfa10f30efc6ce57c4975dd77af4984df` (`fix: remediate WO-03-IR findings and harden deletion result`).
- Verification record and this report are committed on `progress` in the following documentation commit; the final `progress` HEAD is reported in the handoff message. **Nothing was pushed**, because this work order did not explicitly authorize a push.
- Final worktree after commits: clean on `progress`. All files remain inside the authorized workspace; `.tmp/` and `deliveries/` were not changed.

## 12. Known limitations

- **IR-01 limitation:** the acknowledgement cannot be guaranteed if the page is closed or reloaded during the brief asynchronous write; it then shows the notice again on the next launch. Persistence is never claimed before the write completes, and no synchronous or alternate storage source was added.
- **IR-05:** quarantine information appears when a normal repository read discovers a new corrupt record; there is intentionally no polling or background monitor.
- **D-18:** the medical-language review remains outstanding; no wording is claimed as professionally or medically reviewed.
- **O-06, O-07:** remain open owner items; provisional markers and the strict approximate-boundary rule are retained.
- **Deletion error transitions:** remain verifiable only by controlled request simulation (audit IR-OBS-02); blocked-to-success was verified in Chromium.
- **Environment limits:** verification is Chromium desktop + emulated mobile only; Firefox/WebKit, real devices, real screen readers and repeated-run flakiness statistics were not tested. No deployment, release or merge was performed.

## Acceptance

**This work is awaiting product-owner review and acceptance.** Passing tests do not constitute owner acceptance. The product owner remains the sole acceptance authority, and merge to `main`, release, deployment or publication requires a separate owner decision.
