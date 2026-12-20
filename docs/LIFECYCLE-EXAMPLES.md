# Gekkabijin — Lifecycle Examples (Validated Record Sets)

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/LIFECYCLE-EXAMPLES.md
**Stage:** A (WO-01B work package 7, extended by WO-01C) — specification examples; no implementation is authorized by this document
**Status:** Stage A specification with the WO-01C boundary-confirmation examples applied; accepted by the product owner with Stage A (WO-01D, 2026-12-01); not yet implemented
**Governing decisions:** D-15, D-16, D-17, D-18 (approved in WO-01B); D-13, D-14 (WO-01A); D-02, D-05, D-08 (WO-01); D-19…D-25 (approved in WO-01C; owner acceptance WO-01D, 2026-12-01)

---

## 1. Purpose and method

This document contains the twenty lifecycle examples required by WO-01B §9 —
one for every observation-lifecycle state, correction path and reminder path —
and the twenty-four boundary-confirmation examples required by WO-01C §12
(BC-01…BC-24, §4 below) — one for every confirmation-question lifecycle,
precision handling, conflict handling and notification-independence scenario of
that work order. **Every example record set below is mirrored exactly in
`scripts/verify-spec-examples.mjs`**, which validates each set against the
domain schema (`docs/DOMAIN-MODEL.md` §6, including the boundary-precision
fields of D-19) and asserts the derived results, the calculation eligibility
(`docs/DOMAIN-MODEL.md` §5.1), the reminder and question eligibility
(`docs/REMINDER-SPEC.md`) and the relationship-conflict rules
(`docs/VALIDATION-SPEC.md` §6). Nothing here is prose-only: if this
document and the checker disagree, one of them is defective and must be fixed.

For every example, six things are stated, as required:

1. **Stored** — exactly which day records exist (the only authority), and, for
   the WO-01C examples, which interaction answers exist in the separate
   preference/interaction store (never in a `DayRecord`).
2. **Derived** — episodes, eligible starts/ends, intervals, completed periods,
   cycle day, estimate, and (WO-01C) the derived question and conflict states.
3. **Eligible** — which calculations the example's records support.
4. **Excluded** — which calculations the records are ineligible for, and why.
5. **User sees** — presentation per `docs/VISUAL-STATES.md` and the calm
   insufficient-information states.
6. **Reminder** — whether a follow-up or boundary question is applicable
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

## 2b. Shared baseline history ("BASE6", WO-01C)

BC-22 and CALCULATION-SPEC Example O need six completed cycles of prior
history (five intervals). BASE6 is:

| Date | Record |
|---|---|
| 2026-04-06 | bleeding `medium`, classification `menstrual`, **start** |
| 2026-04-07 | bleeding `medium`, classification `menstrual` |
| 2026-04-08 | bleeding `light`, classification `menstrual` |
| 2026-04-09 | bleeding `light`, classification `menstrual`, **end** |
| 2026-05-04 | bleeding `medium`, classification `menstrual`, **start** |
| 2026-05-05 | bleeding `medium`, classification `menstrual` |
| 2026-05-06 | bleeding `light`, classification `menstrual` |
| 2026-05-07 | bleeding `light`, classification `menstrual`, **end** |
| 2026-06-01 → 2026-06-04 | the first BASE period, unchanged |
| 2026-06-29 → 2026-07-02 | the second BASE period, unchanged |
| 2026-07-27 → 2026-07-29 | the third BASE period, unchanged |
| 2026-08-24 → 2026-08-27 | the fourth BASE period, unchanged |

BASE6 derivations (verified by the checker): eligible starts 2026-04-06,
2026-05-04, 2026-06-01, 2026-06-29, 2026-07-27, 2026-08-24; intervals
[28, 28, 28, 28, 28] (five); completed periods with durations [4, 4, 4, 4, 3,
4] (six); estimate (five intervals → median 28, IQR 28–28, anchor 2026-08-24):
window 2026-09-21 to 2026-09-21, centre 2026-09-21. BASE6's last four periods
are BASE; BASE6 generates no reminders.

## 3. The twenty lifecycle examples (WO-01B §9)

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

## 4. The twenty-four boundary-confirmation examples (WO-01C §12)

These examples exercise the boundary-confirmation questions
(`docs/REMINDER-SPEC.md` §3), boundary precision (`docs/DOMAIN-MODEL.md`
§3.7), the relationship-conflict rules (`docs/VALIDATION-SPEC.md` §6) and
the end-only historical-estimate rule (`docs/CALCULATION-SPEC.md` §5.8).
Interaction answers live in the separate preference/interaction store, keyed
by (period, question, epoch); a period identifier is its eligible start date
(open periods) or its episode's first recorded day (unresolved records). The
question-derivation function mirrored in the checker is a pure function of
(records, interaction state, today) — it takes no notification-permission
input and never mutates records. Timing values (the three-day initial
threshold, the two-day spacing, the three-presentation cap) are engineering
defaults per `docs/REMINDER-SPEC.md` §3.3.

### BC-01 — the start question answered "Yes, it started today" (D-20)

- **Stored:** 2026-09-21, 09-22, 09-23 — bleeding (`medium`, `medium`,
  `light`) classification `menstrual`. At the journal event recording
  2026-09-21 the start question is presented with the save flow (never
  blocking it) and the user answers **"Yes, it started today."** The answer
  creates an exact start assertion: `menstrualStart: true` on the 2026-09-21
  record. The two later days carry no assertions.
- **Interaction store:** start question for period `2026-09-21`:
  `answered-terminal` (permanently suppressed; never re-asked, including at
  the 09-22 and 09-23 entries, which continue a known-open period).
- **Derived:** episode 2026-09-21 → 2026-09-23; eligible start 2026-09-21;
  open period (lifecycle state C); cycle day 3 on 2026-09-23; no intervals, no
  completed periods, no estimate (no prior history in this example's record
  set).
- **Eligible:** cycle-start anchor and cycle-day display, exactly as LC-03.
- **Excluded:** period-duration statistics (open); everything needing prior
  history.
- **User sees:** the open-period live marker; the inline question card
  disappeared after the answer; saving was never blocked.
- **Reminder:** the end question is **not yet eligible** on 2026-09-22 or
  09-23 (P1: first enquiry no earlier than start + 3 = 2026-09-24); the
  calendar backstop check-in for the open period would open 2026-09-28.

### BC-02 — "No, it started earlier" with an exact recovered date (D-20)

- **Stored:** BASE, plus 2026-09-21, 09-22, 09-23 — bleeding (`medium`,
  `medium`, `light`) classification `menstrual`. At the journal event
  recording 2026-09-21 the user answers **"No, it started earlier"** and,
  presented the recovery question immediately in the same interaction,
  enters the exact date **2026-09-14**. The answer creates an exact start
  assertion on 2026-09-14; that date initially carries no bleeding
  observation, so the assertion is *pending* (D-14) until the user records
  2026-09-14, 09-15, 09-16 as menstrual bleeding — which this example's user
  does. The final record set is exactly LC-16's.
- **Interaction store:** start question `answered-terminal` for the period
  starting 2026-09-14; recovery question closed by the exact answer.
- **Derived:** exactly LC-16's derivations — eligible starts BASE +
  2026-09-14; intervals [28, 28, 28, 21]; estimate (four intervals → mean
  26.25 → 26; range 21–28; anchor 2026-09-14) window 2026-10-05 to
  2026-10-12, centre 2026-10-10; durations [4, 4, 3, 4].
- **Eligible:** the recovered start anchors exactly like a directly marked
  one; cycle day 18 on 2026-10-01.
- **Excluded:** duration statistics for the historical period (open).
- **User sees:** "estimate updated" with the new basis and disclosure; the
  pending window between answer and record completion is a plain-language
  notice, never a blocking error.
- **Reminder:** the end question's pacing is measured from the **recovered**
  start: first eligible end enquiry at events on or after 2026-09-17 (start
  + 3); the backstop check-in from 2026-09-21 (recovered start + 7).

### BC-03 — "No, it started earlier" with an approximate date (D-19, D-20)

- **Stored:** BASE, plus 2026-09-14, 09-15, 09-16 — bleeding (`medium`,
  `medium`, `light`) classification `menstrual`, with
  `menstrualStartApprox: true` on 2026-09-14 and **no** exact start
  assertion anywhere in the episode. The recovery answer was "around
  2026-09-14".
- **Interaction store:** start question `answered-terminal` (approximate) for
  that episode — the boundary question is closed; the period is
  open-but-approximately-started.
- **Derived:** the approximate start is retained and displayed but **never
  collected** (CALCULATION-SPEC §4 step 1): eligible starts remain BASE's
  four; intervals remain [28, 28, 28]; the estimate remains anchored at
  2026-08-24 — window 2026-09-21 to 2026-09-21, centre 2026-09-21; durations
  remain [4, 4, 3, 4]. No numeric value anywhere uses 2026-09-14.
- **Eligible:** BASE's records, exactly as before the answer.
- **Excluded:** the approximate start anchors nothing — no interval, no
  cycle day, no estimate shift, no duration.
- **User sees:** the September days carry the incomplete-observation
  presentation plus the explicit qualifier "start recorded as approximate —
  around 2026-09-14" (`docs/VISUAL-STATES.md` §2); the date detail panel
  states the precision; the estimate is unchanged and its basis is unchanged.
- **Reminder:** the end question follows its standard lifecycle with pacing
  from the approximate start date as the user's stated boundary (2026-09-14 +
  3 = 2026-09-17; interaction timing only — an approximate date is never a
  *cycle-calculation* input, D-19); the state-A catch-up, if it fires in the
  4–7-day window (2026-09-20 … 09-23), concerns the end only — the start
  sub-content is suppressed because the boundary question is closed.

### BC-04 — "No, it started earlier" then "I don't remember" (D-20)

- **Stored:** 2026-09-21, 09-22, 09-23 — bleeding (`medium`, `medium`,
  `light`) classification `menstrual`; **no** boundary assertions, ever.
- **Interaction store:** recovery question for the episode `2026-09-21`:
  `answered-unknown` — **permanently suppressed**, never asked again.
- **Derived:** as LC-01 — episode 2026-09-21 → 09-23; no eligible start or
  end; nothing derived; no cycle day; no estimate.
- **Eligible:** none (state A).
- **Excluded:** everything; no boundary was manufactured to move the record
  out of the unknown state.
- **User sees:** the incomplete-observation marker and label; the catch-up,
  when it appears, asks only about the end and **must not re-invite a start
  date** for that period.
- **Reminder:** the state-A catch-up window is 2026-09-27 … 09-30 with
  end-only content; the medication question may accompany it. "Unknown" and
  "not yet confirmed" stay different facts: no further start question is
  presented for this episode.

### BC-05 — "I'm not sure" at the event; exactly one later retry (D-20)

- **Stored:** 2026-09-21, 09-22, 09-23 — bleeding classification `menstrual`;
  no boundary assertions at any step.
- **Interaction store, step by step:**
  - Event 1 (2026-09-21): the start question is presented; the user answers
    **"I'm not sure."** State `asked-pending`; the question is not repeated
    at this event; one retry is retained for the period.
  - Event 2 (2026-09-22, the next eligible journal event): the retry is
    presented; the user ignores it.
  - Event 3 (2026-09-23): the question is **suppressed** — the retry budget
    is exhausted; the record may still be completed by a direct user edit
    (which would begin a new epoch).
- **Derived:** unchanged at every step — state A; nothing eligible; the
  observation was never silently completed.
- **Eligible / Excluded:** as LC-01 at every step.
- **User sees:** a calm inline card at events 1 and 2 only; never a modal,
  never a badge, never pressure.
- **Reminder:** the medication question remains independently applicable
  (incomplete observation); the state-A catch-up window 2026-09-27 … 09-30 is
  unaffected by the start question's retirement.

### BC-06 — a continuation day of a known-open period is not asked the start question

- **Stored:** 2026-09-20 (bleeding `medium`, `menstrual`, **start**), 09-21,
  09-22 (bleeding `menstrual`) — an open period; then the user records
  **2026-09-23** (bleeding `menstrual`), exactly one day after the episode's
  last recorded day.
- **Event:** the 2026-09-23 journal event presents **no start question** —
  the day continues a known-open period (start ≤ date; the date is one day
  after the episode's last recorded day). For contrast, if 2026-09-23 is
  unrecorded and the user records **2026-09-24** instead (two days after the
  last recorded day), the day does **not** continue the episode and the start
  question is eligible at that event.
- **Derived:** episode 2026-09-20 → 09-23 (or → 09-22 plus a separate
  09-24 day); one eligible start 2026-09-20; open period; cycle day 4 on
  09-23.
- **Eligible / Excluded:** as LC-03.
- **User sees:** consecutive-day entry is quiet — no repeated question; the
  open-period marker simply extends.
- **Reminder:** the end question follows P1–P4 pacing for the open period;
  the start question never appears.

### BC-07 — a date already carrying a start assertion never re-asks; a same-date duplicate is an edit (D-04)

- **Stored:** 2026-09-20 (bleeding `medium`, `menstrual`, **start**), 09-21
  (bleeding `menstrual`). The user opens the log for 2026-09-20 again to add
  a symptom: that is an **edit** of the same day record — no start question,
  no second record.
- **Rejected input:** a *create* targeting 2026-09-20 (a second record for
  the date) is rejected `DUPLICATE_DATE` — a validation error at the store
  boundary, not a question.
- **Derived:** one eligible start 2026-09-20; the edit (adding a symptom)
  changes no derivation.
- **Eligible / Excluded:** as LC-03; the start assertion is never
  double-counted and never duplicated.
- **User sees:** the edit succeeds quietly; the duplicate-create error is
  actionable and explains that the day is already recorded.
- **Reminder:** no question is presented for an edit that adds no boundary
  information.

### BC-08 — the three-day initial threshold (P1) — mechanically verifiable

- **Stored:** 2026-09-20 (bleeding `medium`, `menstrual`, **start**), 09-21,
  09-22, 09-23, 09-24 (bleeding `menstrual`) — an open period with a journal
  event on each date.
- **Derived:** eligible start 2026-09-20; the end question's first eligible
  date is start + 3 = **2026-09-23**.
- **Event matrix (asserted in the checker by a single date comparison):**
  - event 2026-09-21 (day 2): end question **not eligible** — premature;
  - event 2026-09-22 (day 3): **not eligible** (event date < start + 3);
  - event 2026-09-23 (day 4): **eligible**;
  - event 2026-09-24: **eligible**.
- **Eligible / Excluded:** the threshold is interaction pacing only — never
  a statement about period length; no calculation is affected.
- **User sees:** no "is it over?" question during the earliest consecutive
  daily entries; it first may appear alongside the 09-23 entry.
- **Reminder:** the calendar backstop (start + 7 = 2026-09-27) still applies
  if no event answers the question first.

### BC-09 — the end question answered "Yes, today is the last day" (D-21)

- **Stored:** 2026-09-20 (bleeding `medium`, `menstrual`, **start**), 09-21,
  09-22, 09-23 (bleeding `menstrual`); then at the journal event on 2026-09-24
  the end question is presented and answered **"Yes, today is the last day."**
  The answer creates an exact end assertion on the recorded date: a
  2026-09-24 day record (bleeding `light`, `menstrual`, `menstrualEnd: true`).
- **Interaction store:** end question for period `2026-09-20`:
  `answered-terminal`, permanently suppressed for that completed period.
- **Derived:** completed period 2026-09-20 → 2026-09-24, duration 5 days
  (inclusive); no open periods; cycle day 5 on 2026-09-24; durations [5].
- **Eligible:** the completed period enters duration statistics (with
  others, once they exist).
- **Excluded:** nothing a completed period could support; the end assertion
  never becomes a cycle-start input (D-15).
- **User sees:** the completed-period summary "menstrual period · 5 days";
  the open marker disappears.
- **Reminder:** none after completion — the question is never asked again
  for that period; re-opening it requires an explicit correction.

### BC-10 — "No, my period is continuing": no assertion; spacing (P2)

- **Stored:** 2026-09-20 (**start**), 09-21, 09-22, 09-23, 09-24, 09-25 —
  all bleeding `menstrual`; no end assertion at any step. At the event on
  2026-09-24 the end question is answered **"No, my period is continuing."**
- **Interaction store:** end question for period `2026-09-20`:
  `answered-continuing` with date 2026-09-24.
- **Derived:** the answer creates **no assertion** — the record set is
  unchanged; the open period remains open; cycle day 6 on 2026-09-25.
- **Eligible / Excluded:** as LC-03 throughout; no duration is inferred from
  the answer or from the count of logged days.
- **User sees:** the next bleeding entry (2026-09-25) is **not** interrupted
  by the question; a later entry on or after 2026-09-26 (answer + 2) may
  present it again.
- **Reminder:** next end enquiry eligible from 2026-09-26 and only at a new
  journal event; the three-presentation cap (P3) still applies; the backstop
  check-in is suppressed for this epoch once the event presentation occurred.

### BC-11 — "I'm not sure" on the end question is a distinct state with the same pacing

- **Stored:** as BC-10 (open period 2026-09-20, entries through 09-25; no
  end assertion), with the 2026-09-24 answer **"I'm not sure."**
- **Interaction store:** end question: `answered-unsure` with date
  2026-09-24 — **stored distinctly** from `answered-continuing` (an unsure
  user did not affirm continuation).
- **Derived:** no assertion; records unchanged; the open period and the
  cycle day (6 on 2026-09-25) are exactly as BC-10.
- **Eligible / Excluded:** as BC-10.
- **User sees:** identical pacing behaviour to BC-10; the distinction lives
  only in the interaction store, never in a `DayRecord`.
- **Reminder:** next enquiry from 2026-09-26 at a new event; caps unchanged.

### BC-12 — the three-presentation cap (P3)

- **Stored:** 2026-09-20 (**start**) and bleeding `menstrual` days 09-20 …
  09-30 — an open period with journal events on 09-23, 09-25, 09-27 and
  09-29. The end question is presented at the first three events and ignored
  each time.
- **Interaction store:** end question for period `2026-09-20`: three
  presentations (2026-09-23, 09-25, 09-27 — each satisfying P1 and P2).
- **Derived:** the period remains open and its start remains a valid anchor
  throughout; no end assertion exists; cycle day 10 on 2026-09-29.
- **Eligible / Excluded:** as LC-03; the cap retires the *question*, never
  the record.
- **User sees:** at the 2026-09-29 event no end question appears (cap
  exhausted for the period's lifetime); the open-period marker remains; the
  user can still mark an end directly at any time (an explicit edit, not an
  answer).
- **Reminder:** the backstop check-in is likewise suppressed once the
  presentation count is reached; the record stays open until the user acts.

### BC-13 — unknown-start pacing: two recorded days, measured from the first recorded day (P1, second limb)

- **Stored (case 1):** 2026-09-20, 09-21, 09-22 — bleeding `menstrual`, no
  boundary assertions (a boundary-less episode, lifecycle state A).
- **Event matrix:** events on 09-20 (day 1 — only one recorded menstrual day:
  **not eligible**), 09-21 (day 2 = first + 1: **not eligible**), 09-22 (day
  3 = first + 2: **not eligible**), 09-23 (first + 3 and ≥ 2 recorded days:
  **eligible**).
- **Stored (case 2):** a single-day menstrual observation 2026-10-05, no
  assertions — never eligible for the end question (fewer than two recorded
  menstrual days); its follow-up is the state-A catch-up and the medication
  question.
- **Derived:** in both cases nothing is anchored and no boundaries exist;
  the pacing is a measure of *recording history*, never a claim about period
  length.
- **Eligible / Excluded:** state A throughout.
- **User sees:** the earliest the end question may appear for a multi-day
  boundary-less episode is its fourth recorded-day event; a single-day
  observation gets the calmer 4–7-day catch-up instead.
- **Reminder:** state-A catch-up window 2026-09-26 … 09-29 (case 1) and
  2026-10-09 … 10-12 (case 2), unaffected by end-question pacing.

### BC-14 — an end-only record receives the recovery question, never the end question

- **Stored:** 2026-10-05, 10-06 — bleeding (`light`, `light`)
  classification `menstrual`, **end assertion 2026-10-06**, no start
  assertion (as LC-02).
- **Derived:** eligible end 2026-10-06; no eligible start; completes
  nothing; nothing anchors.
- **Eligible / Excluded:** state B everywhere — the end is already known, so
  the end question is never presented for this episode.
- **User sees:** "end recorded, start not marked"; the offered question is
  the recovery question ("Do you remember when your period started?").
- **Reminder:** the recovery question accompanies the 4–7-day window after
  the recorded end (2026-10-10 … 10-13); the end question is ineligible by
  construction in the checker.

### BC-15 — an approximate boundary is retained, displayed and never numeric; confirming it promotes (D-19; CALCULATION-SPEC Example P)

- **Stored (step 1):** BASE, plus 2026-09-14, 09-15, 09-16 — bleeding
  (`medium`, `medium`, `light`) `menstrual`, with `menstrualStartApprox:
  true` on 2026-09-14 (as BC-03).
- **Derived (step 1):** exactly Example P's first half — eligible starts
  BASE's four; intervals [28, 28, 28]; estimate window 2026-09-21 to
  2026-09-21, centre 2026-09-21, anchor 2026-08-24; durations [4, 4, 3, 4];
  the approximate date is displayed with its qualifier and used nowhere.
- **Stored (step 2):** the user confirms the exact date ("I now know it
  started on 2026-09-14") — an explicit correction replacing the approximate
  assertion with `menstrualStart: true`.
- **Derived (step 2):** exactly LC-16 — intervals [28, 28, 28, 21]; estimate
  mean 26.25 → 26; range 21–28; anchor 2026-09-14; window 2026-10-05 to
  2026-10-12; centre 2026-10-10; durations [4, 4, 3, 4].
- **Rejected input:** an approximate assertion on a record that already
  carries an exact one for the same boundary is refused unless the user
  explicitly confirms the downgrade — never a silent conversion.
- **Eligible / Excluded:** approximate — excluded from every calculation;
  exact (after promotion) — fully eligible.
- **User sees:** the qualifier disappears and the start becomes a normal
  marked start; the estimate visibly updates with its new basis.
- **Reminder:** with the boundary question closed by the approximate answer
  in step 1, no start question is presented; after promotion the period is
  start-confirmed and open, and the end question follows standard pacing from
  2026-09-14.

### BC-16 — exact and approximate assertions of the same boundary are mutually exclusive (`BOUNDARY_PRECISION_CONFLICT`)

- **Rejected input 1:** a record carrying both `menstrualStart: true` and
  `menstrualStartApprox: true` — rejected `BOUNDARY_PRECISION_CONFLICT`; the
  user must state one knowledge state, not both.
- **Rejected input 2:** a record carrying both `menstrualEnd: true` and
  `menstrualEndApprox: true` — same code.
- **Accepted input:** a record with `menstrualStartApprox: true` and
  `menstrualEnd: true` (an approximate start and an exact end) — different
  boundaries, coexisting legitimately. Also accepted:
  `menstrualStartApprox: 'yes'` is rejected `FIELD_TYPE` (the field must be
  `true` when present, like the exact fields).
- **Derived:** nothing — the rejected records are refused at the input
  boundary, nothing is written, no coercion, no truncation.
- **Eligible / Excluded:** not applicable (no valid record exists for the
  rejected inputs).
- **User sees:** an actionable error naming the conflict; the accepted
  combination stores both facts exactly as stated.
- **Reminder:** none — validation happens before any question.

### BC-17 — a recovery date after the recording date is rejected (`START_AFTER_OBSERVATION`); the same date resolves to "started today"

- **Context:** the recovery question is asked at a journal event recording
  2026-09-21 (bleeding `menstrual`).
- **Rejected input:** the user enters **2026-09-23** (after the observation)
  — rejected `START_AFTER_OBSERVATION`; nothing is written; the message
  explains the rule ("The start can't be after the day you recorded the
  observation").
- **Ambiguous input:** the user enters **2026-09-21** (the same date) — after
  an explicit confirmation this resolves to the "started today" path: an
  exact start assertion on 2026-09-21 (`menstrualStart: true`), the period
  becomes start-confirmed and open, and the start question is suppressed.
- **Accepted input:** **2026-09-14** (a real earlier calendar date) — the
  recovered-start path of BC-02.
- **Derived:** only the accepted and confirmed inputs create assertions;
  the period then derives as BC-01 (same-date case) or BC-02 (earlier date).
- **Eligible / Excluded:** per the resulting records.
- **User sees:** a clear validation message for the impossible date; a
  confirmation step for the same-date case; no silent interpretation.
- **Reminder:** the start question is suppressed once the assertion exists.
- **Interface (WO-03C, 2026-12-20, IR-06):** entering the recording date in
  the recovery form opens an explicit confirmation that the answer is treated
  as the "started today" path; nothing is written before confirmation, Cancel
  returns to the form without writing or advancing the workflow, and only the
  confirmed action writes the exact start assertion. Duplicate activation does
  not write a second assertion.

### BC-18 — a recovered end that overlaps a later period: both periods flagged, both excluded (D-24)

- **Stored (step 1):** BASE, plus an open period — 2026-09-21, 09-22, 09-23
  bleeding `menstrual` with **start 2026-09-21** (no end) — plus a completed
  period — 2026-10-19 … 10-22 bleeding `menstrual` with **start 2026-10-19**
  and **end 2026-10-22** (as LC-10, with the September period left open).
- **Event (step 2):** at a journal event the earlier period's resolution
  prompt is answered with the end date **2026-10-20** (E ≥ the later start
  2026-10-19) — the answer creates an end assertion on 2026-10-20.
- **Derived (step 2):** deterministic pairing: the end 2026-10-20 closes the
  most recent unconsumed start on or before it — **2026-10-19** — forming the
  completed period 2026-10-19 → 2026-10-20 (2 days); the later end
  2026-10-22 then pairs with the remaining unconsumed start 2026-09-21,
  forming 2026-09-21 → 2026-10-22 (32 days). The two completed periods
  **overlap** → both are flagged `conflicted` and **excluded from duration
  statistics**; the intervals anchored at the flagged starts (2026-09-21 and
  2026-10-19) are **excluded from the estimate window**; the estimate is
  computed from the unflagged starts — BASE's four, intervals [28, 28, 28],
  mean 28, range 28–28, anchor 2026-08-24: window 2026-09-21 to 2026-09-21,
  centre 2026-09-21; durations [4, 4, 3, 4].
- **Eligible:** BASE's records only, until the user resolves the conflict.
- **Excluded:** both overlapping periods' durations and both flagged
  intervals; nothing was silently re-paired, moved or discarded.
- **User sees:** a calm conflict-resolution prompt stating that both records
  are kept and nothing has changed; the affected statistics are visibly
  excluded with a plain-language notice.
- **Reminder:** while the conflict is unresolved, no generic end question is
  presented for the affected periods (P4 — suppressed while flagged; in this
  example no unflagged open period remains either); the conflict-resolution
  prompt takes precedence (§3.4 priority 1).

### BC-19 — a recovered historical start strictly inside a completed period: the pairing is preserved until the user resolves (D-24)

- **Stored (step 1):** BASE, plus a completed period — 2026-09-21 … 09-24
  bleeding `menstrual` with **start 2026-09-21** and **end 2026-09-24**.
- **Event (step 2):** the user answers a recovery question with the exact
  start date **2026-09-23** — strictly inside the existing completed period
  [2026-09-21, 2026-09-24]. The assertion is added to the 2026-09-23 record
  (`menstrualStart: true`).
- **Derived (step 2, conflict detected and unresolved):** the new assertion
  is **retained** with its provenance and flagged `conflicted`, together with
  the affected completed-period association. **The original pairing is
  preserved** (`docs/DOMAIN-MODEL.md` §4.2): the end 2026-09-24 still closes
  the original start 2026-09-21 — detection never re-pairs the end with the
  recovered start, never leaves 2026-09-21 open, and never forms
  2026-09-23 → 2026-09-24. The recovered start pairs with nothing and anchors
  nothing while flagged (no interval, no cycle-day change — on 2026-09-25 the
  cycle day is 5, anchored at 2026-09-21 exactly as before the recovery, not
  day 3 from the recovered date — and no estimate influence). The affected
  pairing is **excluded from duration statistics** (durations remain
  [4, 4, 3, 4]); the intervals anchored at the flagged starts (2026-09-21,
  2026-09-23) are excluded from the estimate window — the estimate is
  computed from BASE's four starts: intervals [28, 28, 28], window
  2026-09-21 to 2026-09-21, centre 2026-09-21, anchor 2026-08-24. Detection,
  flagging, user resolution and recalculation remain distinct operations: no
  validation or calculation routine resolves the conflict as a side effect,
  and the derivation changes no stored record.
- **Event (step 3, explicit resolution):** the user resolves the conflict in
  the resolution prompt — one of the three existing options
  (`docs/VALIDATION-SPEC.md` §6): correct the recovered date, **remove the
  recovered assertion** (chosen here; the 2026-09-23 observation and its
  journal content are kept), or reclassify the observation. The removal is an
  explicit correction (`docs/DOMAIN-MODEL.md` §8); no option is selected for
  the user, and nothing is re-associated until the user acts.
- **Derived (after step 3):** the conflict clears and every derived value
  recomputes from the resolved records: the completed period is
  2026-09-21 → 2026-09-24 (4 days) and **re-enters duration statistics** —
  durations [4, 4, 3, 4, 4]; eligible starts are BASE's four plus
  2026-09-21: intervals [28, 28, 28, 28], mean 28, range 28–28, anchor
  2026-09-21 — window 2026-10-19 to 2026-10-19, centre 2026-10-19. The other
  resolution options recalculate likewise from whichever records they leave
  in force (`docs/CALCULATION-SPEC.md` §4 step 1).
- **Eligible:** BASE's records only, until the user resolves (correct the
  recovered date, remove it, or reclassify); after resolution, the resolved
  records per the derivation above.
- **Excluded:** while unresolved, the recovered start anchors nothing (no
  interval, no cycle-day change, no estimate influence) and the affected
  pairing contributes no duration; the existing end is never re-paired to
  the recovered start; no record is silently re-paired, moved, discarded or
  completed.
- **User sees:** a conflict notice explaining that both facts are kept, that
  nothing has been re-paired or changed yet, and which statistics are paused;
  then the resolution prompt with the three existing options; the original
  start is never silently moved or deleted.
- **Reminder:** while unresolved, the conflict-resolution prompt takes
  precedence at every relevant event (§3.4 priority 1) and no generic
  boundary question is presented for the affected periods (P4); after
  resolution, questions and pacing resume from the resolved records.

### BC-20 — a new confirmed start while a previous period remains open: never auto-closed (D-24; LC-09)

- **Stored:** BASE, plus an open period — 2026-09-21, 09-22, 09-23 bleeding
  `menstrual` with **start 2026-09-21** — plus a new start — 2026-10-19,
  10-20 bleeding `menstrual` with **start 2026-10-19** (as LC-09).
- **Event:** at the journal event recording 2026-10-19 the priority order of
  §3.4 presents, first, the earlier period's **resolution opportunity**:
  "Your previous period that started 2026-09-21 has no recorded end. Do you
  remember when it ended?" — with the options: supply the end date (validated
  against `END_BEFORE_START` and the overlap rules), correct the new start
  (it was a continuation day), or leave it unresolved. The user leaves it
  unresolved.
- **Derived:** exactly LC-09 — eligible starts BASE + 2026-09-21 +
  2026-10-19; intervals [28, 28, 28, 28, 28]; estimate (five intervals →
  median 28, IQR 28–28, anchor 2026-10-19) window 2026-11-16 to 2026-11-16,
  centre 2026-11-16; durations [4, 4, 3, 4]; **two open periods coexist, a
  valid state**; the earlier period is never auto-closed; the interval
  2026-09-21 → 2026-10-19 forms normally.
- **Eligible / Excluded:** as LC-09 (both starts anchor; neither period
  contributes a duration).
- **User sees:** the resolution prompt exactly once; no alarm, no forced
  choice; both open markers remain.
- **Reminder:** the start question for the 2026-10-19 event is **not**
  presented (the date carries the confirmed start assertion, and the
  conflict-resolution prompt takes priority at that event); each open period's
  end question follows its own P1–P4 pacing.

### BC-21 — an ambiguous end association is retained, flagged and held (`ASSOCIATION_AMBIGUOUS`)

- **Stored:** BASE, plus an open period — 2026-09-21, 09-22, 09-23 bleeding
  `menstrual` with **start 2026-09-21** — plus an open period — 2026-10-19 …
  10-22 bleeding `menstrual` with **start 2026-10-19**.
- **Event:** reviewing the September period's record detail, the user
  supplies an end date **2026-10-22**, intending it for *that* period. The
  deterministic pairing would close the **most recent unconsumed start** on
  or before 2026-10-22 — 2026-10-19 — a different period than the user's
  context. The end assertion is retained and flagged `ASSOCIATION_AMBIGUOUS`;
  it stays calculation-inert until the user clarifies which period it
  belongs to.
- **Derived:** the ambiguous end completes **nothing**: completed periods
  are BASE's four (durations [4, 4, 3, 4]); both 2026-09-21 and 2026-10-19
  remain open; intervals [28, 28, 28, 28, 28]; estimate as LC-09 (window
  2026-11-16 to 2026-11-16, centre 2026-11-16, anchor 2026-10-19).
- **Eligible / Excluded:** as LC-09; the held assertion is excluded from
  pairing, durations and every other calculation until clarified.
- **User sees:** a clarification prompt asking which period the end belongs
  to; both records are kept; nothing was auto-paired away from the user's
  context.
- **Reminder:** the generic end question is suppressed for both candidate
  periods while the ambiguity is unresolved (P4); the clarification prompt
  takes precedence.

### BC-22 — an end-only observation over six historical full cycles leaves the estimate unchanged (D-23; CALCULATION-SPEC Example O)

- **Stored:** BASE6, plus 2026-09-18, 09-19, 09-20 — bleeding (`light`,
  `light`, `light`) classification `menstrual`, with **end assertion
  2026-09-20** and **no start assertion**.
- **Derived:** exactly Example O — eligible starts are the six BASE6 starts;
  intervals [28, 28, 28, 28, 28]; estimate (five intervals → median 28, IQR
  28–28, anchor 2026-08-24) window 2026-09-21 to 2026-09-21, centre
  2026-09-21 — **bit-identical to the estimate before the end-only
  observation was recorded**; durations [4, 4, 4, 4, 3, 4] (the end completes
  nothing — every BASE6 start is already closed); cycle day 28 on
  2026-09-20 (from 2026-08-24).
- **Eligible:** BASE6's records, exactly as before; the end-only observation
  itself is eligible for nothing.
- **Excluded:** the end manufactures no anchor, no interval, no duration, no
  numeric adjustment; the estimate never re-anchors to the end date.
- **User sees:** "end recorded, start unknown" next to the unchanged
  estimate, whose basis statement names the five contributing intervals and
  the six baseline start dates — never 2026-09-18/09-20; the recovery
  question is never framed as needed to "restore" the estimate.
- **Reminder:** the recovery question is eligible in the 4–7-day window
  after the recorded end (2026-09-24 … 09-27) — optional, never pressing.

### BC-23 — notification independence: identical questions without any notification channel (D-22, D-25)

- **Stored:** as BC-09 (open period 2026-09-20 → end answer on 2026-09-24).
- **Event:** the user never grants (or is never asked for) browser
  notification permission, from installation onward.
- **Derived:** identical to BC-09 at every date. The question derivation is
  channel-independent **by construction**: the mirrored function takes
  exactly (records, interaction state, today) and no permission parameter,
  so no notification state can enter the derivation.
- **Eligible / Excluded:** as BC-09.
- **User sees:** the identical in-app experience; no permission prompt is
  ever required for any journaling flow, question or save action; a browser
  notification, where available and permitted, only mirrors the in-app card,
  never acts, and its default content is the application name alone — never
  dates, cycle days, bleeding words or question text; no badges, no sounds,
  no urgency.
- **Reminder:** the end question and its answer are presented and recorded
  identically in-app; declining (or never being offered) the notification
  channel changes nothing.

### BC-24 — reopening after missed events: once, in chronological order; an edit re-arms pacing and preserves the cap

- **Stored (step 1):** 2026-09-20 (**start**), 09-21, 09-22 — bleeding
  `menstrual`; the application is not opened between 2026-09-23 and
  2026-10-04. Journal events that would have presented the end question
  (from 2026-09-23, P1) never occur; the calendar backstop check-in became
  due 2026-09-27 (start + 7).
- **Event (step 2):** the user reopens the application on 2026-10-05. The
  due questions are presented **once, in chronological order** (the event
  question and the backstop are the same logical question — one shared
  interaction state, one presentation): a single calm in-app card, not a
  backfilled queue. Nothing is created by the passage of time; the start
  remains the anchor; cycle day 16 on 2026-10-05.
- **Event (step 3):** the user corrects the start date 2026-09-20 →
  **2026-09-19** (an edit that changes a boundary value and leaves the period
  open). A **new epoch** begins for that period: pacing re-arms (first end
  enquiry no earlier than 2026-09-19 + 3 = 2026-09-22; spacing ≥ last event +
  2) while the **lifetime presentation cap is preserved** (presentations
  already made for this period still count; with one made, at most two
  remain).
- **Derived (after step 3):** eligible start 2026-09-19; the episode now
  2026-09-19 … 09-22; cycle day 17 on 2026-10-05; still open; no estimate
  (this example's record set has no prior history).
- **Eligible / Excluded:** as LC-03 at every step; the correction is a
  normal edit that recomputes everything derived.
- **User sees:** one calm card at reopening (never a stack of missed
  notifications); after the correction, a single fresh question opportunity —
  never a restart of the whole question lifecycle.
- **Reminder:** presentation counting is shared across channels
  (event/backstop/notification mirror), so switching surfaces cannot evade
  the caps.

## 5. Completion-gate coverage

| Gate condition (WO-01B §15) | Examples |
|---|---|
| Start-only menstrual records can anchor cycle calculations | LC-03, LC-09, LC-10, LC-16, LC-19; CALCULATION-SPEC Example L |
| End-only menstrual records cannot create cycle starts | LC-02, LC-11, LC-12; CALCULATION-SPEC Example M; BC-14, BC-22 |
| No-boundary menstrual observations remain useful and retained | LC-01, LC-13, LC-20; BC-04, BC-05 |
| Only completed eligible periods enter duration statistics | LC-04, LC-09, LC-10, LC-15, LC-17; CALCULATION-SPEC Examples I, N |
| Reminders never create or change a boundary assertion automatically | LC-13, LC-14, LC-17, LC-18, LC-19; BC-05, BC-10, BC-11, BC-12, BC-24 |
| Visual states distinguish record types | LC-01, LC-02, LC-03, LC-04, LC-20 (states A/B/C/D); BC-03, BC-15 (approximate qualifier) |
| Medication prompts optional, private, non-diagnostic | LC-01, LC-12 (applicability); HEALTH-GUIDANCE §2; BC-04, BC-13 (case 2) |
| Examples, matrices, specifications and checkers agree | every example is mirrored and asserted in `scripts/verify-spec-examples.mjs` |

WO-01C gates:

| Gate condition (WO-01C) | Examples |
|---|---|
| Boundary questions are optional, event-driven and never block saving | BC-01, BC-05, BC-06, BC-07 |
| Every question answer maps to exactly one stored effect or to interaction state only | BC-01, BC-02, BC-03, BC-04, BC-09, BC-10, BC-11 |
| Approximate boundaries are retained, displayed and never calculation inputs | BC-03, BC-15; CALCULATION-SPEC Example P |
| Exact and approximate assertions never coexist for one boundary; recovery dates are validated | BC-16, BC-17 |
| Question pacing (three-day threshold, two-day spacing, three-presentation cap) is mechanical | BC-08, BC-10, BC-11, BC-12, BC-13 |
| Recovered or conflicting boundaries are flagged and excluded, never silently repaired | BC-18, BC-19, BC-20, BC-21 |
| An end-only observation never changes a valid historical estimate | BC-22; CALCULATION-SPEC Example O |
| Question derivation is notification-independent and cap-safe across channels | BC-23, BC-24 |

## 6. Traceability

- Lifecycle states and eligibility matrix: `docs/DOMAIN-MODEL.md` §3.6, §5.1;
  boundary precision: §3.7.
- Calculation rules and worked arithmetic: `docs/CALCULATION-SPEC.md` §7
  (Examples L, M, N share BASE and the same derivations; Examples O and P
  cover the WO-01C rules and share BASE6 / BASE).
- Reminder, question and interaction rules: `docs/REMINDER-SPEC.md` §3–§7.
- Visual presentation: `docs/VISUAL-STATES.md`.
- Medication question: `docs/HEALTH-GUIDANCE.md`.
- Planned test cases: `docs/TEST-PLAN.md` (LC and BC cases).
