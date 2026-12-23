# WO-05A — Independent Audit Finding Closure Report

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-05A — Independent Audit Finding Closure
**Parent work order:** WO-05 — Stage G Production Audit, Hardening and Release-Readiness Evidence
**Input:** independent audit of the WO-05 target, verdict PASS WITH FINDINGS, dated 2026-12-23
**Branch:** `progress` (not pushed, not merged, not deployed)
**Date:** 2026-12-23
**Status:** READY FOR INDEPENDENT REVIEW — NOT OWNER-ACCEPTED

Implementation-side verification is not independent audit and is not owner acceptance. The product owner is the sole acceptance authority. This work order completes only AUD-01, AUD-02 and AUD-04 from the independent audit; AUD-03 required no change and AUD-05 remains the LR-05 deployment decision.

---

## 1. Starting state

| Item | Value |
|---|---|
| Branch | `progress` |
| Full HEAD at start | `3fa628cb5d837c7eb9796f31351a684c43a9cac2` |
| Starting tree (independently audited WO-05 target) | `9bd9ca40f52aa3666c116ea1d6630591e85794c6` (matched before any change) |
| Working tree at start | Clean (`git status --porcelain` empty) |
| Public `origin/progress` baseline | `7c379aa644a7588570d3a412190d924f67e8720c` |
| Accepted WO-04 corrected tree | `14688b3d801e36887c3b02c07a0cdd8afd891a9f` |
| `main` / `origin/main` | `f798030b98231e469da8209d4882f5f701f78a28` (unchanged) |
| Tracking state at start | `progress...origin/progress [ahead 10]` |
| Environment | Windows, Git Bash; Node v26.15.1; Playwright 1.65.1 with bundled Chromium (headless) |

The starting tracked tree matched the independently audited WO-05 target exactly. No owner changes, unexpected files or discrepancies were present.

## 2. Corrected target tree and commit

| Item | Value |
|---|---|
| WO-05A implementation commit | `a28da1ebd24b8506e67d21a6f30bea056694f949` |
| Implementation tree | `07793e39ee791dda6e2b22a5992027e2f14bc568` |
| Final WO-05A target commit and corrected target tree | The commit that adds this report is recorded, with its exact tree object ID, in `docs/review-archives/WO-05A/README.md` and `MANIFEST.txt` on branch `review-archive/wo-05a-review`. A report cannot contain the hash of the commit that adds it or the tree hash that its own bytes determine, so the exact final target values are recorded in the archive metadata and in the verification output. |
| Parent of the implementation commit | `3fa628cb5d837c7eb9796f31351a684c43a9cac2` |
| Accepted visual identity, schema, domain rules | Unchanged |

## 3. AUD-01 — preserve user-entered text casing

**Finding addressed:** WO05-F05 was incomplete; user notes and custom symptom names were still title-cased by CSS in Calendar date detail, Today Recent activity (custom symptom detail) and Insights recorded symptom patterns.

**Implementation (presentation only; stored data unchanged):**

- `src/styles/components.css`: `.detail-list dd` no longer applies `text-transform: capitalize`; application-authored detail values use `.detail-list__value`, user text uses `.detail-list__user-text` (`text-transform: none`). `.activity-item__detail--user-text` joins the existing note and reminder exceptions. `.symptom-pattern__label` no longer capitalises everything; built-in labels and day count keep label casing via `.symptom-pattern__name` / `.symptom-pattern__count`, custom names use `.symptom-pattern__name--user` (`text-transform: none`). `.chip--user-text` preserves custom-symptom chip names.
- `src/features/calendar/DateDetailPanel.tsx`: static values carry `detail-list__value`; built-in symptom spans keep label casing; custom symptom spans and Notes use `detail-list__user-text`.
- `src/data/selectors.ts`: built-in symptom names are formatted as application labels in Recent activity; custom symptom names are not transformed.
- `src/features/today/TodayScreen.tsx`: note and symptom detail rows use the user-text modifier.
- `src/features/insights/SymptomPatternList.tsx`: known symptoms use the label class; custom symptoms use the user-text modifier.
- `src/features/log/SymptomSelector.tsx`: custom-symptom chips use `chip--user-text`.

**Regression evidence:** `tests/e2e/app.spec.ts` — "user notes and custom symptoms keep their original letter case across Today, Calendar, Insights and Log (WO-05A AUD-01)". It seeds four period starts (for Insights history) and a record with note `quiet evening walk with lowercase words`, built-in symptom `bloating` and custom symptom `mild dizziness`. It checks visible text, `innerText`, and computed `text-transform: none` on the exact element holding each user string in Today Recent activity, Today journal card, Calendar date detail (notes and symptoms), Insights pattern label and Log custom-symptom chip, then confirms the stored record still has the exact entered values. The existing WO-05 test for reminders and Today notes remains and passes. The new test failed on the WO-05 target (computed `text-transform: capitalize`) and passes after the correction.

## 4. AUD-02 — unsaved Log draft protection on in-app transitions

**Finding addressed:** the WO-05 update confirmation protected only the update reload; section navigation, Close and date changes unmounted/reset the component-local Log draft silently.

**Implementation:**

- `src/app/AppState.tsx`: central `PendingLogTransition` intent and guard in front of `navigate`, `openLog` and `closeLog`; synchronous dirty ref plus pending-intent ref; `resolvePendingTransition(discard)` cancels or discards and executes the originally requested transition exactly once; repeated requests while a transition is pending are ignored; browser history (`popstate`/`hashchange`) leaving a dirty Log restores `#log`, keeps the editor mounted and shows the same confirmation. The existing explicit-save model is unchanged.
- `src/components/layout/AppShell.tsx`: renders the confirmation with the shared `Dialog` (role dialog, accessible name/description, focus into the dialog, focus trap, inert background, Escape/backdrop as cancel, focus restore). Choices: **Keep editing** and **Discard draft and continue**. Wording names the destination and does not imply the draft was saved. The update dialog and navigation dialog never open together; a pending navigation closes a pending update prompt.
- `src/features/log/LogScreen.tsx`: dirty state is reported synchronously on edit and compared by content signature independent of object key/selection order; date reset clears it; successful save clears it only after repository persistence succeeds; failed save keeps draft and dirty state; successful delete clears it; failed delete keeps the draft and dirty state; unmount no longer clears dirty state before the guard because the transition guard runs first.

**Protected transitions (all verified):**

1. Log → Today, Log → Calendar, Log → Insights, Log → Settings (section navigation).
2. Log Close action (header and action row).
3. Previous-day and next-day actions.
4. Opening another day through `openLog`.
5. Browser back/forward (history) to another section.
6. Any other internal `navigate`/`openLog`/`closeLog` caller uses the same central guard.

**Dirty-state behavior verified:** opening an existing record is clean; edits mark dirty; reverting all edits returns clean; successful save followed by navigation does not prompt; failed save keeps dirty and the draft; failed delete keeps dirty and the draft; successful delete clears the draft and following navigation does not prompt; date change does not change the date before the choice; Keep editing keeps the current date and values; Discard performs the requested transition once; repeated navigation requests cannot replace the pending intent.

**Regression evidence:** `tests/e2e/draft-guard.spec.ts` (7 test cases, desktop and mobile) covers section navigation Keep/Discard, Close Keep/Discard, previous/next day Keep/Discard, clean/reverted/saved navigation, Escape and backdrop cancel, focus trap/restore/inert, failed save and failed delete, and successful delete. `tests/e2e/update.spec.ts` adds the update-versus-navigation race test. Both projects pass. The new draft-guard tests failed on the WO-05 target (no confirmation dialog; navigation occurred immediately).

**Browser-level boundary:** the guard covers in-app transitions only. No `beforeunload` handler was added. Browser refresh, tab closure, browser crash, operating-system termination or power loss can discard an unsaved in-memory draft. Saved records in IndexedDB are not affected. No automatic draft persistence or recovery exists. This limitation is documented in `docs/STORAGE-AND-OFFLINE.md`.

## 5. Existing update safeguard remains effective

The WO-05 service-worker update safeguard is preserved: Update now reloads only after the explicit choice when the draft is dirty; Keep editing keeps the draft; Discard draft and update reloads into the new shell; the banner and failed-update behavior are unchanged. `tests/e2e/update.spec.ts` passes the existing two tests plus the new race test on desktop and mobile: with the update banner present, only one dialog opens at a time, the page is inert while a dialog is open, Escape preserves the draft, the navigation confirmation cannot be bypassed by the update prompt, and once no draft remains Update now reloads directly.

## 6. AUD-04 — accessibility and responsive evidence gaps closed

`scripts/audit-wo05.mjs` (`npm run audit:stage-g`) was extended; no axe rules were weakened and no viewport was widened.

- **Calendar date-detail accessibility:** the seeded fixture for 2026-12-19 now includes `customSymptoms: ['mild dizziness']` and note `quiet evening walk with lowercase words`. Four new axe states render the date-detail panel: `desktop-light-calendar-date-detail`, `desktop-dark-calendar-date-detail`, `mobile-light-calendar-date-detail`, `mobile-dark-calendar-date-detail`. Each reported 0 violations.
- **Update dialog responsive behavior:** in the 320 px responsive block, both light and dark themes now render the real dirty-draft update confirmation dialog (service worker waiting update, dirty Log draft, Update now). Each row records: dialog bounding box inside the viewport (288 px wide, left 16, right 304, height 302.4 px), document and body horizontal overflow 0, internal horizontal overflow 0, not clipped, both actions visible/enabled/inside the viewport with their rectangles, heading/description/body inside the viewport, Keep editing operable and closing the dialog, and the draft kept.
- **Updated totals:** axe **35 states**, 0 violation types, 0 serious/critical (previously 31); responsive **94 checks**, 0 horizontal overflow failures, **4/4 dialogs fit at 320 px**, update-dialog check 2/2 passed (previously 92 checks and 2 dialogs). Screenshots remain 14 files in `docs/screenshots/wo05/`, refreshed from the final audit run (two files changed bytes: `desktop-1440-light-calendar.png`, `desktop-1440-light-delete-dialog.png`).

## 7. Verification commands and exact results

All commands were executed in this session in the authorized workspace on the corrected tree (unless noted), with exit code 0. Environment: Windows Git Bash, Node v26.15.1, Playwright 1.65.1, bundled Chromium headless.

| Command | Exit | Actual result |
|---|---:|---|
| `npm run typecheck` | 0 | No diagnostics |
| `npm run typecheck:tests` | 0 | No diagnostics |
| `npm run test:unit` | 0 | 22 files passed, 430 tests passed (unchanged) |
| `npm run build` | 0 | 88 modules; no warnings; built in 962 ms; `dist/_headers` emitted; no source maps; 22 precache entries |
| `node scripts/verify-spec-examples.mjs` | 0 | ALL CHECKS PASSED (1111 checks) |
| `node scripts/verify-docs.mjs` | 0 | ALL CHECKS PASSED (after this report was added) |
| `CI=1 npm run test:e2e` | 0 | **66 passed** (33 per project: 48 existing + 18 new runs = 9 new cases × 2 projects), 1.2 min |
| `npm run audit:stage-g` | 0 | bundle 666,302 bytes total; JS 272,713 (gzip 83,440; includes sw.js 3,818 / 1,503); CSS 38,037 (gzip 7,153); fonts 305,696 in 14 files; network 40 requests, 0 external, 0 personal-data URLs, 0 console warnings/errors, 0 page errors; axe 35 states, 0 violations, 0 serious/critical; responsive 94 checks, 0 overflow, 4/4 dialogs fit; update dialog 2/2; cache 1 cache, 23 entries, 0 personal-data, 0 non-same-origin, offline seeded record visible |

Focused runs executed during development: AUD-01 test failed on WO-05 code and passes now; draft-guard tests failed on WO-05 code and pass now; `app.spec.ts` daily-log save/answer/reload regression found during full-suite run (false dirty from object key order) was corrected in `LogScreen.tsx` and passes on both projects. No test assertion was weakened.

## 8. Newly discovered defects or limitations

- No new product defect remains open from this pass. The false-dirty regression found during verification was fixed before commit.
- Residual limits, stated accurately: the in-app draft guard does not protect browser refresh, tab closure, browser crash, operating-system termination or power loss; no automatic draft recovery exists. Automated axe checks do not establish complete WCAG 2.2 AA conformity. Security headers remain locally verified only. Firefox, WebKit, physical devices and manual screen-reader testing were not run.

## 9. AUD-03

AUD-03 is informational. No implementation change was made for it.

## 10. AUD-05

AUD-05 is a deployment decision. It remains within LR-05 and no deployment, release or tag was performed.

## 11. Launch-readiness items

- **LR-01 Firefox compatibility — OPEN.**
- **LR-02 WebKit compatibility — OPEN.**
- **LR-03 Real-device testing — OPEN.**
- **LR-04 Manual screen-reader testing — OPEN.**
- **LR-05 Deployment and production verification — OPEN.**

None of LR-01 to LR-05 was verified by this work order.

## 12. Git status, publication status, archive branch and reconstruction

- Local `progress`: implementation commit `a28da1ebd24b8506e67d21a6f30bea056694f949` (tree `07793e39ee791dda6e2b22a5992027e2f14bc568`), followed by the commit that adds this report. **`progress` is not pushed.**
- `main` / `origin/main`: `f798030b98231e469da8209d4882f5f701f78a28` (unchanged). No merge, deploy, release, tag, force-push or history rewrite occurred.
- Review archive: branch `review-archive/wo-05a-review`, directory `docs/review-archives/WO-05A/`. It contains README, MANIFEST, SHA256SUMS, `.gitattributes` (`* -text`), this report, the updated evidence index, `WO-05A-SUBSET-DIFF.patch` (from WO-05 target tree `9bd9ca40f52aa3666c116ea1d6630591e85794c6` to the corrected target), `WO-05A-FULL-DIFF.patch` (from public `7c379aa644a7588570d3a412190d924f67e8720c` to the corrected target), refreshed evidence JSON/logs and the 14 screenshots.
- Reconstruction verified in fresh clean clones/worktrees:
  - **Route A:** public baseline `7c379aa` + `WO-05A-FULL-DIFF.patch` via `git apply --binary`, then `git write-tree`.
  - **Route B:** reconstruct WO-05 target tree `9bd9ca40f52aa3666c116ea1d6630591e85794c6` from the public baseline using the existing WO-05 archive full patch, then apply `WO-05A-SUBSET-DIFF.patch` via `git apply --binary`, then `git write-tree`.
  - Both routes must return the same corrected target tree; the exact tree ID, commit IDs, checksum results, positive and negative reconstruction checks are recorded in the archive `README.md` / `MANIFEST.txt`, which are written from the actual verification output.

## 13. Acceptance statement

This report records implementation-side verification only. It is **not** independent audit and **not** owner acceptance. WO-05A must be reviewed by the owner and independently audited before acceptance.

**Final status: READY FOR INDEPENDENT REVIEW — NOT OWNER-ACCEPTED.**
