# Gekkabijin — Lifecycle Examples (Validated Record Sets)

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/LIFECYCLE-EXAMPLES.md
**Stage:** A (WO-01B, work package 7) — specification examples; no implementation is authorized by this document
**Status:** Stage A specification; awaiting product-owner acceptance
**Governing decisions:** D-15, D-16, D-17, D-18 (approved in WO-01B); D-13, D-14 (WO-01A); D-02, D-05, D-08 (WO-01)

---

## 1. Purpose and method

This document contains the twenty lifecycle examples required by WO-01B §9 —
one for every observation-lifecycle state, correction path and reminder path.
**Every example record set below is mirrored exactly in
`scripts/verify-spec-examples.mjs`**, which validates each set against the
domain schema (`docs/DOMAIN-MODEL.md` §6) and asserts the derived results,
the calculation eligibility (`docs/DOMAIN-MODEL.md` §5.1) and the reminder
eligibility (`docs/REMINDER-SPEC.md`). Nothing here is prose-only: if this
document and the checker disagree, one of them is defective and must be fixed.

For every example, six things are stated, as required:

1. **Stored** — exactly which day records exist (the only authority).
2. **Derived** — episodes, eligible starts/ends, intervals, completed periods,
   cycle day, estimate.
3. **Eligible** — which calculations the example's records support.
4. **Excluded** — which calculations the records are ineligible for, and why.
5. **User sees** — presentation per `docs/VISUAL-STATES.md` and the calm
   insufficient-information states.
6. **Reminder** — whether a follow-up is applicable
   (`docs/REMINDER-SPEC.md`), including the optional medication question
   (`docs/HEALTH-GUIDANCE.md` §2).

## 2. Shared baseline history ("BASE")

Several examples need prior eligible cycle history. BASE is:

| Date | Record |
|---|---|
| 2026-06-01 | bleeding `medium`, classification `menstrual`, **start** |
| 2026-06-02 | bleeding `medium`, classification `menstrual` |
| 2026-06-03 | bleeding `light`, classification `menstrual` |
| 2026-06-04 | bleeding `light`, classification `menstrual`, **end** |
| 2026-06-29 | bleeding `medium`, classification `menstrual`, **start** |
| 2026-06-30 | bleeding `medium`, classification `menstrual` |
| 2026-07-01 | bleeding `light`, classification `menstrual` |
| 2026-07-02 | bleeding `light`, classification `menstrual`, **end** |
| 2026-07-27 | bleeding `medium`, classification `menstrual`, **start** |
| 2026-07-28 | bleeding `medium`, classification `menstrual` |
| 2026-07-29 | bleeding `light`, classification `menstrual`, **end** |
| 2026-08-24 | bleeding `medium`, classification `menstrual`, **start** |
| 2026-08-25 | bleeding `medium`, classification `menstrual` |
| 2026-08-26 | bleeding `light`, classification `menstrual` |
| 2026-08-27 | bleeding `light`, classification `menstrual`, **end** |

BASE derivations (verified by the checker): eligible starts 2026-06-01,
2026-06-29, 2026-07-27, 2026-08-24; intervals [28, 28, 28]; completed periods
2026-06-01→06-04 (4 days), 2026-06-29→07-02 (4), 2026-07-27→07-29 (3),
2026-08-24→08-27 (4) → durations [4, 4, 3, 4]; estimate (three intervals →
mean 28, range 28–28, anchor 2026-08-24): window 2026-09-21 to 2026-09-21,
centre 2026-09-21. All BASE periods are completed (state D); BASE itself
generates no reminders.

Unless an example says otherwise, "today" for cycle-day and reminder
statements is the latest date mentioned in that example.

## 3. The twenty lifecycle examples

### LC-01 — Menstrual observation, no start or end (state A)

- **Stored:** four day records — 2026-09-20 … 2026-09-23, each bleeding
  (`medium`, `medium`, `light`, `light`) with classification `menstrual`; no
  boundary assertions; no other records.
- **Derived:** one observed episode 2026-09-20 → 2026-09-23 (display only);
  no eligible start, no eligible end, no intervals, no completed periods; no
  cycle day; no estimate (insufficient history).
- **Eligible:** none — this is state A of the eligibility matrix.
- **Excluded:** cycle-start anchor, cycle interval, cycle-day display,
  next-period estimate, period-duration statistics — all excluded because no
  start (or end) was ever asserted. The record itself is valid and retained.
- **User sees:** four calendar days carrying the incomplete-observation
  marker and the label "menstrual observation — start and end unknown"; Today
  shows the calm insufficient-information state and *offers* (never requires)
  marking a start or end.
- **Reminder:** yes — one gentle follow-up in the window 2026-09-27 …
  2026-09-30 (four to seven days after the last recorded day), asking whether
  the bleeding continued, ended, or was a single-day occurrence. The optional
  medication question (`docs/HEALTH-GUIDANCE.md` §2) may accompany it
  (incomplete observation).

### LC-02 — Menstrual observation, end known, start unknown (state B)

- **Stored:** 2026-09-20, 09-21, 09-22 — bleeding (`medium`, `medium`,
  `light`) classification `menstrual`; **end assertion on 2026-09-22**; no
  start assertion; no other records.
- **Derived:** one episode 2026-09-20 → 2026-09-22; eligible end 2026-09-22
  (associated); no eligible start → no intervals, no completed periods, no
  cycle day, no estimate. The end completes nothing (no unconsumed start at or
  before it).
- **Eligible:** none — state B of the matrix; the end date is displayed as
  explicitly recorded.
- **Excluded:** every calculation. The end date is never a substitute for a
  start: no anchor, no interval, no cycle day, no estimate, no duration.
- **User sees:** "end recorded, start not marked" with the incomplete
  observation marker (end-tick variant); the end date shown as recorded.
- **Reminder:** yes — one optional follow-up (window 2026-09-26 … 2026-09-29,
  four to seven days after the end) asking whether the user *knows* when
  bleeding began; never pressing for a guess. Medication question: applicable
  (incomplete observation).

### LC-03 — Menstrual observation, start known, end unknown (state C, open period)

- **Stored:** 2026-09-20, 09-21, 09-22 — bleeding classification `menstrual`;
  **start assertion on 2026-09-20**; no end assertion; no other records.
- **Derived:** one episode 2026-09-20 → 2026-09-22; eligible start
  2026-09-20; cycle day 3 on 2026-09-22; no intervals (no
  second start); no completed periods; no estimate (zero intervals).
- **Eligible:** cycle-start anchor **yes**; cycle-day display **yes**; cycle
  interval — not yet (needs a subsequent eligible start); next-period
  estimate — not yet (insufficient history, not a state defect).
- **Excluded:** period-duration statistics — the period is open; no end date
  is inferred from elapsed time or missing journal days.
- **User sees:** the live/open-state marker ("period start recorded · end not
  yet recorded"); Today shows cycle day 3 and an open-period indication.
- **Reminder:** yes — one check-in from 2026-09-27 (approximately seven days
  after the start) asking whether the bleeding has ended; never required.
  Medication question: not applicable (open period, not single-day and not
  incomplete).

### LC-04 — Completed menstrual period, start and end known (state D)

- **Stored:** 2026-09-20, 09-21, 09-22 — bleeding classification `menstrual`;
  **start assertion 2026-09-20**; **end assertion 2026-09-22**; no other
  records.
- **Derived:** episode 2026-09-20 → 2026-09-22; eligible start and end;
  completed period 2026-09-20 → 2026-09-22, duration 3 days (inclusive); no
  intervals (no second start); cycle day 3 on 2026-09-22; no estimate (zero
  intervals).
- **Eligible:** cycle-start anchor yes; cycle-day display yes; duration
  statistics yes (this period, once a second completed period exists);
  interval and estimate — not yet, pending a subsequent eligible start and
  sufficient history.
- **Excluded:** nothing that a completed period could support; the open-period
  marker is not shown.
- **User sees:** period summary "menstrual period · 3 days" with the
  completed-period marker.
- **Reminder:** none — completed periods generate no follow-up. Medication
  question: not applicable (multi-day completed observation).

### LC-05 — Unclassified observation with a start assertion (pending)

- **Stored:** 2026-10-05 — bleeding `spotting`, classification
  `unclassified`, **start assertion** (pending). No other records.
- **Derived:** no menstrual episode; pending boundary assertion 2026-10-05;
  no eligible start; nothing derived.
- **Eligible:** none (D-14: a start assertion alone never anchors).
- **Excluded:** all five columns; the observation and the assertion are both
  retained.
- **User sees:** the day is shown as recorded bleeding with a pending
  boundary notice; the interface may *offer* completing the classification,
  never require it.
- **Reminder:** none — unclassified records generate no follow-up
  (`docs/REMINDER-SPEC.md` §3.4).

### LC-06 — Explicitly non-menstrual observation with a start assertion (conflicted)

- **Stored:** 2026-10-06 — bleeding `spotting`, classification
  `non-menstrual`, **start assertion** (conflict). No other records.
- **Derived:** no menstrual episode; conflicted boundary assertion
  2026-10-06; no eligible start; nothing derived.
- **Eligible:** none (D-14 conflict).
- **Excluded:** all five columns until the user corrects the record.
- **User sees:** a plain-language conflict notice ("this day is marked not
  menstrual but carries a period-start claim"); nothing is deleted.
- **Reminder:** none.

### LC-07 — Observation-less start assertion (pending)

- **Stored:** 2026-10-07 — journal-only day (notes) with a **start
  assertion**; no bleeding observation on the date. No other records.
- **Derived:** pending boundary assertion 2026-10-07; no eligible start;
  nothing derived; no episode.
- **Eligible:** none.
- **Excluded:** all five columns; the record and assertion are retained.
- **User sees:** the day shows its journal content and a pending boundary
  notice; an optional (never required) prompt may offer recording the bleeding
  observation and classification.
- **Reminder:** none.

### LC-08 — Observation-less end assertion (pending)

- **Stored:** 2026-10-08 — journal-only day (notes) with an **end
  assertion**; no bleeding observation on the date. No other records.
- **Derived:** pending boundary assertion 2026-10-08; completes nothing (no
  unconsumed start at or before it, and no associated observation).
- **Eligible:** none.
- **Excluded:** all five columns; retained.
- **User sees:** as LC-07, for an end claim.
- **Reminder:** none.

### LC-09 — A start-only period followed by a later eligible start

- **Stored:** BASE, plus an open period — 2026-09-21, 09-22, 09-23 bleeding
  `menstrual` with **start 2026-09-21** (no end) — plus a second open period —
  2026-10-19, 10-20 bleeding `menstrual` with **start 2026-10-19** (no end).
- **Derived:** eligible starts BASE + 2026-09-21 + 2026-10-19; intervals
  [28, 28, 28, 28, 28]; completed periods = BASE's four (durations
  [4, 4, 3, 4]); estimate (five intervals → median 28, IQR 28–28, anchor
  2026-10-19): window 2026-11-16 to 2026-11-16, centre 2026-11-16.
- **Eligible:** both open periods' starts anchor cycle-start calculations;
  the estimate exists and is anchored at the second open start; cycle day on
  2026-10-21 is 3 (from 2026-10-19).
- **Excluded:** duration statistics — both open periods are excluded; no end
  was ever inferred for either.
- **User sees:** two live/open markers; the estimate "between 16 Nov and
  16 Nov, based on your last 5 recorded intervals (28–28 days)" with its
  disclosure.
- **Reminder:** on 2026-10-21, the 2026-09-21 open period's check-in is due
  (start + 7 = 2026-09-28 has passed); the 2026-10-19 period's check-in is
  not yet due (2026-10-26). Both are optional and create nothing.

### LC-10 — A start-only period followed by a later completed period

- **Stored:** BASE, plus an open period — 2026-09-21, 09-22, 09-23 bleeding
  `menstrual` with **start 2026-09-21** (no end) — plus a completed period —
  2026-10-19 … 2026-10-22 bleeding `menstrual` with **start 2026-10-19** and
  **end 2026-10-22**.
- **Derived:** eligible starts BASE + 2026-09-21 + 2026-10-19; intervals
  [28, 28, 28, 28, 28]; completed periods BASE's four plus 2026-10-19 →
  2026-10-22 (4 days) — **the end assertion pairs with the most recent
  unconsumed start (2026-10-19), leaving 2026-09-21 open**
  (`docs/DOMAIN-MODEL.md` §4.2 pairing rule); durations [4, 4, 3, 4, 4];
  estimate as LC-09.
- **Eligible:** the open 2026-09-21 start contributes the interval
  2026-09-21 → 2026-10-19 and anchors; the completed period contributes its
  duration; the estimate is anchored at 2026-10-19.
- **Excluded:** the open period contributes **no duration** — the completed
  period's 4 days are the only new duration entry; the open period is never
  treated as completed.
- **User sees:** one open marker (September), one completed-period summary
  (October, 4 days); duration statistics updated; estimate as LC-09.
- **Reminder:** the 2026-09-21 open period's check-in applies from
  2026-09-28; the completed period generates none.

### LC-11 — An end-only observation with sufficient prior cycle history

- **Stored:** BASE, plus 2026-10-05, 10-06 — bleeding (`light`, `light`)
  classification `menstrual` with **end assertion 2026-10-06** and no start
  assertion.
- **Derived:** intervals unchanged [28, 28, 28]; estimate unchanged — window
  2026-09-21 to 2026-09-21, centre 2026-09-21, anchored at 2026-08-24;
  completed periods unchanged (the new end completes nothing: every BASE
  start is already closed, and no unconsumed start precedes it); cycle day on
  2026-10-07 is 45 (from 2026-08-24).
- **Eligible:** BASE's records stay eligible exactly as before; the end-only
  observation itself is eligible for nothing.
- **Excluded:** the end date manufactures no interval, no start, no cycle-day
  anchor, no duration; the estimate and cycle day are untouched by it.
- **User sees:** the end date displayed as explicitly recorded ("end
  recorded, start not marked") — context next to unchanged estimate and cycle
  day; nothing suggests a new cycle began.
- **Reminder:** one optional follow-up (window 2026-10-10 … 2026-10-13)
  asking whether the user knows when the bleeding began.

### LC-12 — An end-only observation without sufficient prior history

- **Stored:** 2026-10-05 — a single day, bleeding `light`, classification
  `menstrual`, **end assertion 2026-10-05**, no start assertion. No other
  records.
- **Derived:** singleton episode 2026-10-05; eligible end; no eligible
  start; no intervals, no completed periods, no cycle day; no estimate.
- **Eligible:** none.
- **Excluded:** everything — there is no history to contextualise and no
  start to anchor.
- **User sees:** "menstrual observation · end recorded, start unknown"; Today
  shows the calm insufficient-history state (what would unlock an estimate:
  explicit start assertions).
- **Reminder:** one optional follow-up (window 2026-10-09 … 2026-10-12)
  asking whether the user knows when it began — never pressing a guess.
  Medication question: applicable (single-day *and* incomplete observation).

### LC-13 — An ignored 4–7-day follow-up (state A)

- **Stored (before):** as LC-01 (2026-09-20 … 09-23, `menstrual`, no
  assertions).
- **Event:** the follow-up due window is 2026-09-27 … 2026-09-30; the user
  sees it and ignores it (no answer, no edit, no dismissal action — or a
  dismissal; the record outcome is identical).
- **Stored (after):** **identical to before** — no reminder wrote anything.
- **Derived (after):** identical: episode 2026-09-20 → 2026-09-23; no
  boundaries; no eligibility change.
- **Eligible / Excluded:** unchanged — still nothing; the observation was
  never silently completed and never anchored.
- **User sees:** the observation remains an incomplete menstrual observation
  with its marker; the question is not asked again (one per observation per
  epoch; no repeated nagging).
- **Reminder:** after being ignored, it is not re-presented for the same
  unedited record.

### LC-14 — An ignored seven-day open-period follow-up (state C)

- **Stored (before):** as LC-03 (start 2026-09-20, days 09-20 … 09-22, no
  end).
- **Event:** the check-in becomes due 2026-09-27 (start + 7); the user
  ignores it.
- **Stored (after):** identical — no end assertion was created; the
  application did not assume the bleeding continued for seven days; nothing
  was inferred from the reminder date.
- **Derived (after):** the start remains a valid anchor; cycle day on
  2026-10-01 is 12; still no intervals, no completed periods, no duration; no
  end date inferred.
- **Eligible / Excluded:** unchanged (anchor yes; duration no).
- **User sees:** the open-period marker remains; no check-in repeat for the
  same unedited record.
- **Reminder:** ignored — not re-asked; the record stays open until the user
  supplies an eligible end assertion or corrects the record.

### LC-15 — A user correcting a previously incomplete observation

- **Stored (step 0):** as LC-01 (2026-09-20 … 09-23, `menstrual`, no
  assertions).
- **Event 1 (step 1):** the user edits the 2026-09-20 record and adds a
  **start assertion** (a normal edit; nothing else on the record changes).
- **Derived (step 1):** state A → state C (open period): eligible start
  2026-09-20; cycle day 12 on 2026-10-01; still no intervals (one start), no
  completed periods, no duration, no estimate. The follow-up of LC-01 is
  superseded; the open-period check-in becomes due 2026-09-27.
- **Event 2 (step 2):** the user edits the 2026-09-23 record and adds an
  **end assertion**.
- **Derived (step 2):** state C → state D: completed period 2026-09-20 →
  2026-09-23, duration 4 days; durations [4] (insufficient for a summary on
  its own); estimate still unavailable (zero intervals); everything derived
  recomputed at each step, with no stale values and no fabricated history.
- **Eligible / Excluded:** eligibility follows the corrected records at each
  step (none → anchor + cycle day → + duration).
- **User sees:** the marker changes incomplete → open → completed; each
  recomputation is a normal edit, not a migration.
- **Reminder:** superseded at each correction; after step 2 none applies.

### LC-16 — A user adding a historical start or end assertion

- **Stored:** BASE, plus a late-entered historical open period — 2026-09-14,
  09-15, 09-16 bleeding `menstrual` with **start 2026-09-14** (no end),
  recorded in October.
- **Derived:** eligible starts BASE + 2026-09-14; intervals [28, 28, 28, 21];
  estimate recomputed (four intervals → mean 26.25 → 26; range 21–28; anchor
  2026-09-14): window 2026-10-05 to 2026-10-12, centre 2026-10-10;
  completed periods unchanged (durations [4, 4, 3, 4]); the historical start
  anchors like any other.
- **Eligible:** the historical start contributes an interval and the
  recomputed estimate; cycle day on 2026-10-01 is 18 (from 2026-09-14).
- **Excluded:** duration statistics — the historical period is open, not
  completed; no history was fabricated beyond what the user asserted.
- **User sees:** "estimate updated" with the new basis ("your last 4
  recorded intervals (21–28 days)") and a disclosure listing the new
  interval.
- **Reminder:** the newly added open period's check-in is due under the
  standard rule (its start + 7 has passed); it is optional, offered once, and
  creates nothing.

### LC-17 — Reminder dismissal followed by a later edit

- **Stored (step 0):** as LC-03 (start 2026-09-20, days 09-20 … 09-22).
- **Event 1 (2026-09-27):** the open-period check-in appears; the user
  **dismisses** it. Dismissal writes only its own state in the preference
  store; no record, classification or assertion changes.
- **Stored (after dismissal):** identical to step 0; the dismissal is not an
  answer and not a record edit.
- **Event 2 (2026-10-02):** the user records the remaining day and the end —
  a 2026-09-23 day record (bleeding `light`, classification `menstrual`) and a
  2026-09-24 day record (bleeding `light`, classification `menstrual`, **end
  assertion**) — and the period completes.
- **Derived (after the edit):** completed period 2026-09-20 → 2026-09-24,
  duration 5 days; cycle day 13 on 2026-10-02; no intervals (one start), no
  estimate; the dismissed check-in is superseded by the completion (not
  re-shown).
- **Eligible / Excluded:** duration now eligible; the dismissal never
  altered the underlying record or its classification.
- **User sees:** the completed-period summary "menstrual period · 5 days";
  the open marker is gone.
- **Reminder:** none after completion; dismissal and completion are
  independent events.

### LC-18 — A user who never enables browser notifications

- **Stored:** as LC-03 (start 2026-09-20, days 09-20 … 09-22).
- **Event:** the user never grants (or never requests) browser notification
  permission, from installation onward.
- **Derived:** identical to LC-03 at every date; reminder *derivation* is
  channel-independent by construction — the notification permission is not an
  input to it.
- **Eligible / Excluded:** identical to LC-03.
- **User sees:** the identical in-app experience: the check-in card appears
  in-app on 2026-09-27; no permission prompt is required for any core
  feature; nothing is withheld.
- **Reminder:** the open-period check-in is offered in-app; the browser
  notification channel is simply absent. No functionality depends on it.

### LC-19 — An application reopened after the reminder date

- **Stored:** as LC-03 (start 2026-09-20, days 09-20 … 09-22, recorded by
  2026-09-22). The application is not opened between 2026-09-23 and
  2026-10-04.
- **Event:** the user reopens the application on 2026-10-05.
- **Derived:** the passage of time created nothing: no end assertion, no
  duration, no assumption about the missed days; the start remains the
  anchor; cycle day 16 on 2026-10-05; still no intervals, no estimate.
- **Eligible / Excluded:** identical to LC-03 (anchor yes; duration no).
- **User sees:** Today shows cycle day 16, the open-period marker, and one
  calm follow-up card for the check-in that became due on 2026-09-27 —
  presented once, in-app, at the first open after its due date; never a
  backfilled queue of notifications.
- **Reminder:** the single due check-in is presented; answering is optional.

### LC-20 — A missing journal day between observations

- **Stored:** 2026-09-20, 09-21 bleeding `menstrual`; **2026-09-22 absent**;
  2026-09-23, 09-24 bleeding `menstrual`; no boundary assertions anywhere; no
  other records.
- **Derived:** two episodes — 2026-09-20 → 09-21 and 2026-09-23 → 09-24 (the
  gap breaks the run; no bridging); no synthetic record exists for
  2026-09-22; no eligible starts or ends; no intervals, no completed periods,
  no cycle day, no estimate.
- **Eligible:** none.
- **Excluded:** everything; the missing day is never interpreted as bleeding
  or non-bleeding. (If boundary assertions existed, the assertion-based
  pairing of `docs/DOMAIN-MODEL.md` §4.2 would still hold across the gap —
  the plain case here has none.)
- **User sees:** the calendar shows 2026-09-22 as unrecorded; both episodes
  shown as recorded days with incomplete-observation markers.
- **Reminder:** each incomplete episode may receive its own follow-up (one
  each: windows 2026-09-25 … 09-28 and 2026-09-28 … 10-01); the missing day
  itself generates nothing.

## 4. Completion-gate coverage

| Gate condition (WO-01B §15) | Examples |
|---|---|
| Start-only menstrual records can anchor cycle calculations | LC-03, LC-09, LC-10, LC-16, LC-19; CALCULATION-SPEC Example L |
| End-only menstrual records cannot create cycle starts | LC-02, LC-11, LC-12; CALCULATION-SPEC Example M |
| No-boundary menstrual observations remain useful and retained | LC-01, LC-13, LC-20 |
| Only completed eligible periods enter duration statistics | LC-04, LC-09, LC-10, LC-15, LC-17; CALCULATION-SPEC Examples I, N |
| Reminders never create or change a boundary assertion automatically | LC-13, LC-14, LC-17, LC-18, LC-19 |
| Visual states distinguish record types | LC-01, LC-02, LC-03, LC-04, LC-20 (states A/B/C/D) |
| Medication prompts optional, private, non-diagnostic | LC-01, LC-12 (applicability); HEALTH-GUIDANCE §2 |
| Examples, matrices, specifications and checkers agree | every example is mirrored and asserted in `scripts/verify-spec-examples.mjs` |

## 5. Traceability

- Lifecycle states and eligibility matrix: `docs/DOMAIN-MODEL.md` §3.6, §5.1.
- Calculation rules and worked arithmetic: `docs/CALCULATION-SPEC.md` §7
  (Examples L, M, N share BASE and the same derivations).
- Reminder rules: `docs/REMINDER-SPEC.md`.
- Visual presentation: `docs/VISUAL-STATES.md`.
- Medication question: `docs/HEALTH-GUIDANCE.md`.
- Planned test cases: `docs/TEST-PLAN.md` (LC cases).
