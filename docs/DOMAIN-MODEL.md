# Gekkabijin — Domain Model Specification

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/DOMAIN-MODEL.md
**Stage:** A (WO-01, corrected by WO-01A) — specification only; no implementation is authorized by this document
**Status:** Stage A audit corrections applied (WO-01A); awaiting product-owner acceptance
**Governing decisions:** D-01, D-03, D-04, D-05 (owner-approved in WO-01); D-13, D-14 (owner-approved in WO-01A)

---

## 1. Purpose

This document defines the production domain model: what a record is, what a
classification is, what a boundary assertion is, what is derived, and what each kind
of data may and may not be used for. It replaces the demonstration-era model
(`src/data/types.ts`) at implementation time; it does not implement anything now.

## 2. Core principle (D-05)

> **Bleeding is an observation. Menstruation is a classification. They are not
> interchangeable.**

The model must distinguish four record kinds:

1. **Observed bleeding or spotting** — a dated observation that bleeding occurred,
   with an optional flow intensity. Valid on its own, whatever its cause, whether or
   not anything else is known.
2. **Explicitly classified menstrual-period observations** — the user's explicit
   statement that an observation is part of a menstrual period.
3. **Explicit menstrual-period start and end assertions** — the user's explicit
   statements that a period began, and that it ended, on given dates.
4. **Unclassified bleeding observations** — the default state of any bleeding
   observation: observed, but not asserted to be menstrual.

A user must be able to record bleeding or spotting without claiming it is
menstruation. A missing start or end must never prevent recording an observation.
The application must never automatically classify bleeding as menstrual, and must
never interpret a missing journal day as either bleeding or non-bleeding.

Every bleeding observation carries an explicit **classification state** (D-13):

- `unclassified` — the default state: observed, and no menstrual claim has been made.
- `menstrual` — the user's explicit statement that the observation is part of a
  menstrual period.
- `non-menstrual` — the user's explicit statement that it is not part of a menstrual
  period.

`unclassified` and `non-menstrual` are different facts: the first means "no
classification has been made"; the second is an explicit negative classification.
The application never converts one into the other, and never infers a
classification from bleeding characteristics, dates, gaps, surrounding
observations, or boundary assertions.

**Critical calculation rule (D-14):** menstrual-cycle calculations operate only on
observations explicitly classified as menstrual, together with boundary assertions
associated with that classification. An unclassified or non-menstrual observation,
or a boundary assertion on its own, can never create a cycle start, anchor an
interval, change the cycle day, enter interval or duration statistics, or
influence estimates.

## 3. Record concepts

### 3.1 Bleeding observation

A dated, user-recorded observation that bleeding or spotting occurred.

- Fields: date (local calendar date, `YYYY-MM-DD`), optional flow intensity
  (`spotting | light | medium | heavy`), an explicit classification state
  (§2), updated-at instant.
- Preserved even when the user does not know the cause, does not know whether it is
  menstrual, does not know the beginning or end of the episode, is entering
  historical information, or later corrects it.
- An observation is valid and useful while remaining ineligible for some or all
  calculations. Validity and eligibility are independent.

### 3.2 Bleeding classification (explicit, three states)

A separate, explicit, user-controlled classification of a bleeding observation,
with exactly the three permitted states of §2 (D-13).

- The default state of a recorded observation is `unclassified` — observed, no
  menstrual claim made. It is a valid, permanent state, not an error and not a
  state the application may force the user to leave.
- A classification is never inferred from the mere presence of bleeding, from flow
  intensity, from a date's proximity to another record, or from any surrounding
  record.
- Changing the classification is a normal edit: setting it, withdrawing it (back to
  `unclassified`), or setting an explicit `non-menstrual` value. Any of these
  removes the day from menstrual calculations accordingly; the underlying bleeding
  observation is retained unless the user deletes it.
- Only the `menstrual` classification ever contributes to menstrual-cycle
  calculations (§5).

### 3.3 Explicit menstrual-period start assertion

The user's explicit statement that a menstrual period began on a date.

- A start assertion is a boundary annotation on a day record. It is a calculation
  input **only when it is associated with an explicitly classified menstrual
  observation**: the same date must carry a bleeding observation whose
  classification is `menstrual` (D-14).
- **A start assertion alone can never anchor a cycle interval, an estimate, or a
  cycle day, and can never establish menstrual eligibility.** It provides boundary
  information *for* an explicitly classified menstrual-period observation; it does
  not classify the observation, and no rule may infer the classification from the
  assertion.
- Association states of a start assertion:
  - **Associated** (classification `menstrual` on the same date): the only kind of
    event that may anchor a cycle interval, an estimate, or the cycle day.
  - **Pending** (no bleeding observation on the date, or classification
    `unclassified`): the record and the assertion are both retained — boundary
    certainty is never a prerequisite for keeping an observation, and a missing
    classification is never a reason to discard a boundary claim — but the
    assertion anchors nothing until the classification is made. The interface may
    offer (never require) completing the classification.
  - **Conflicted** (classification explicitly `non-menstrual`): the record is
    retained, flagged as a classification/boundary conflict
    (`docs/VALIDATION-SPEC.md` §6), and excluded from calculations until the user
    corrects it.
- A user may record menstrual-classified bleeding without knowing or asserting the
  start date; such records are retained and displayed but anchor nothing.
- Derived episode boundaries are not start assertions. An episode whose first day
  was merely classified (never asserted as a start) does not anchor an interval.
- Historical and late-entered records follow the same rule: classification and
  assertion are both explicit claims stored on the day record, whenever that record
  was written.

### 3.4 Explicit menstrual-period end assertion

The user's explicit statement that a menstrual period ended on a date.

- An end assertion follows the same association rule as a start assertion (D-14):
  it completes a period only when the same date carries a bleeding observation
  classified `menstrual`. A pending or conflicted end assertion does not complete
  anything, but it is retained.
- Required, together with an associated start assertion, for a period to count as
  *completed* and to enter duration statistics.
- A period with no associated end assertion is a partial record: retained,
  displayed, excluded from duration statistics.

### 3.5 Daily journal content

Moods, energy, physical symptoms, custom symptoms and notes are journal facts tied
to a date. They are stored and displayed with the day, and are independent of the
bleeding model: recording a symptom never implies anything about bleeding, and vice
versa. No field is mandatory merely to save a day.

## 4. Derived concepts

Derived data is computed from records on demand, is always reproducible, and is
never an authority.

### 4.1 Observed menstrual episode

A maximal run of consecutive calendar dates that carry menstrual-classified
observations.

- A single missing date breaks the run. The application never bridges a gap by
  assuming bleeding continued.
- An observed episode is a **display and review** concept, distinct from a
  confirmed period. It may begin and end without any boundary assertion.
- Episode boundaries are derived facts, labelled as derived, and never presented as
  user assertions.

### 4.2 Confirmed menstrual period

An associated start assertion (§3.3) paired with a later associated end assertion
(§3.4), with end ≥ start.

- Pairing is assertion-based, not episode-based: a missing middle day breaks the
  *episode* for display (§4.1) but does not invalidate an explicit boundary pair.
- Only confirmed periods enter duration statistics.
- Duration in days is inclusive: end − start + 1.

### 4.3 Partial menstrual period

Menstrual-classified days that lack an associated start assertion, an associated
end assertion, or both.

- Retained and displayed (for example, "period days recorded, start not marked").
- Excluded from duration statistics and from interval anchoring, per the rules
  above.

### 4.4 Cycle interval

The difference in days between two consecutive explicit start assertions.

- Requires two explicit starts. Intervals never use derived episode starts,
  unclassified bleeding, or non-menstrual spotting.
- The most recent start has no successor yet and contributes no interval.

### 4.5 Cycle day

For a given "today", the count of days since the most recent explicit start
assertion on or before today (inclusive day 1).

- If no explicit start exists on or before today, there is no cycle day. The
  application then shows a calm insufficient-information state rather than borrowing
  a default (D-03: no typical-length fallback).

## 5. Eligibility matrix

"A record can be valid and useful to the user while remaining ineligible for a
particular calculation." Eligibility is defined per calculation:

| Input | Anchor a cycle interval | Cycle interval | Cycle-day display | Period-duration statistics | Cycle statistics | Cycle estimate |
|---|---|---|---|---|---|---|
| Start assertion **associated with** a menstrual-classified observation | Yes | Yes (with the next start) | Yes | Yes (with an associated end) | Yes | Yes (most recent only, as anchor) |
| Start assertion on an unclassified observation (pending, §3.3) | No | No | No | No | No | No |
| Start assertion on a non-menstrual observation (conflict, §3.3) | No | No | No | No | No | No |
| Start assertion with no bleeding observation on the date (pending) | No | No | No | No | No | No |
| End assertion associated with a menstrual-classified observation | No | No | No | Yes (with an associated start) | No | No |
| Menstrual-classified day (no boundary assertion) | No | No | No | No | No | No |
| Bleeding observation, unclassified | No | No | No | No | No | No |
| Bleeding observation, classified non-menstrual | No | No | No | No | No | No |
| Journal-only day (symptoms, mood, notes) | No | No | No | No | No | No |
| Missing day | Never interpreted as anything | — | — | — | — | — |

## 6. Storage model (schema version 1 preview)

The authoritative store is a per-date record set. Shape (final field names are an
implementation decision):

```
DayRecord {
  date: string                 // local calendar date, YYYY-MM-DD, the key
  bleeding?: {
    flow?: 'spotting' | 'light' | 'medium' | 'heavy'
    classification: 'unclassified' | 'menstrual' | 'non-menstrual'
                                 // explicit classification state (D-13); required
                                 // whenever bleeding exists; 'unclassified' is the
                                 // default state and is distinct from an explicit
                                 // 'non-menstrual' classification
  }
  menstrualStart?: true        // explicit start assertion on this date; calculation
                                 // input only when associated (D-14, §3.3)
  menstrualEnd?: true          // explicit end assertion on this date; completes a
                                 // period only when associated (D-14, §3.4)
  journal?: { moods, energy, pain, symptoms, customSymptoms, notes }
  updatedAt: string            // instant (RFC 3339 UTC), never displayed as a calendar day
}
```

Rules:

- **One record per date.** Duplicate dates are rejected explicitly (D-04); there is
  no silent last-write-wins.
- `classification` replaces the earlier boolean sketch (`menstrual: boolean`),
  which conflated "not classified" with "classified non-menstrual" and could not
  represent the three required states. No implementation exists yet, so this is a
  specification correction (D-13), not a schema migration.
- A date may carry an observation, a classification, a start assertion and an end
  assertion in any combination; observations and boundary assertions coexist where
  appropriate and are never silently reconciled. The calculation eligibility of a
  boundary assertion requires association with a menstrual classification on the
  same date (§3.3–3.4).
- Boundary consistency: an end assertion may not precede the start it closes
  (rejected explicitly at validation time). A boundary assertion recorded on an
  observation explicitly classified non-menstrual is flagged as a conflict and
  excluded from calculations until corrected. Overlapping confirmed periods are
  accepted but flagged as conflicted and excluded from statistics until corrected
  (engineering default; see `docs/VALIDATION-SPEC.md` §6).
- The store contains **only user records**. Episodes, intervals, durations,
  statistics and estimates are derived, never persisted as authority.
- Schema carries an explicit version; migrations validate and snapshot before any
  destructive step. `updatedAt` is an instant used for ordering and multi-tab
  last-write resolution; the record deliberately stores no timezone name or offset
  (an offset can reveal location and is not needed for any calculation).
- Preferences stored separately: theme, show-estimates. **Typical cycle/period
  length preferences are removed entirely (D-03).**

Extensibility (future, not current scope): the classification domain can later
acquire additional explicit categories (contraceptive-related, illness-related,
pregnancy/postpartum, user-defined) beyond the three current states —
non-menstrual spotting is already expressible as `non-menstrual` — and contextual
records (medication changes, illness, milestones) can be added as separate record
kinds. The eligibility gateway does not change with such expansion: only the
`menstrual` classification ever feeds menstrual-cycle calculations. No assumption
anywhere may equate "bleeding" with "menstrual".

## 7. The twelve required scenarios

How the model behaves in each scenario required by WO-00 (verified against this
specification; each row states what is stored, what is derived, what is
statistically eligible, and what the user is told):

| # | Scenario | Stored | Derived | Eligible | Communicated |
|---|---|---|---|---|---|
| 1 | User begins journaling mid-period: sees bleeding today, period started earlier, exact start unknown | Day records with bleeding + menstrual classification; no start assertion | Episode covering the observed days | Days retained; no interval anchor; no cycle day | "Period days recorded. Mark a start date if you know when it began." Optional, non-coercive prompt only |
| 2 | Several bleeding days recorded; start never known | Bleeding observations + classifications | One episode of the observed run | Retained; anchors nothing | Episode shown as recorded days; estimate unchanged (insufficient data until an explicit start exists) |
| 3 | Start known, end unknown | Associated start assertion + classified days, no end assertion | Partial period | Interval eligible with the *next* start; duration statistics exclude this period | "Start recorded; end not yet marked." Duration counts exclude it |
| 4 | Isolated historical day (one classified day, nothing adjacent) | Day record with classification | Singleton episode | Retained; no anchor, no duration | Shown as a recorded day; not a period; not silently deleted or completed |
| 5 | Start then explicit end | Associated start assertion, classified days, associated end assertion | Confirmed period | Duration eligible; interval eligible when a next start exists | Period summary with duration; statistics include it |
| 6 | Correcting a previously entered start | Edited record: old start assertion removed/replaced on the correct date | All projections recompute | Eligibility follows the corrected records | UI shows recomputed values; no stale derived data; the correction is a normal edit, not a migration |
| 7 | Missing day between two observations | Two separate runs of classified days | Two episodes (the gap breaks the run) | No bridging; each episode judged on its own assertions | Calendar shows the gap as unrecorded; never filled in |
| 8 | Forgotten first day (days 2–5 recorded; later the user adds day 1 as the start) | New day 1 record with bleeding, menstrual classification and start assertion; existing days unchanged | Episode extends; interval anchor now exists | Estimate/statistics recompute and may now qualify | "Estimate updated" — basis shown; no fabricated history |
| 9 | Enough starts for intervals, insufficient completed periods for duration statistics | ≥4 start assertions, <2 confirmed periods | Intervals exist; durations missing | Estimate may qualify; duration statistics show insufficient data | Two independent statements: estimate with basis; "not enough completed periods to summarise duration yet" |
| 10 | Duplicate date (import or entry) | Rejected — nothing written | None | None | Explicit error naming the date and the conflicting record; no silent overwrite |
| 11 | Invalid calendar date (e.g., 2026-02-30, 2027-02-29) | Rejected before storage | None | None | Explicit error: "not a real calendar date"; the rest of the input is unaffected |
| 12 | Future date | Rejected | None | None | Explicit error explaining that records describe things that have happened; today is the device's local date |

## 8. Corrections and deletion

- Users can add historical observations and edit or delete existing records.
- Every correction recomputes all derived projections; derived data is never cached
  as authority, so nothing can go stale.
- Corrections must not silently destroy information: replacing a start assertion
  edits that assertion; it does not delete the day's other content.
- Deleting a day removes its record (and its assertions) and recomputes
  projections. Complete deletion removes all records, preferences and app-owned
  stores and reports success or failure honestly (future stage).
- Estimates are never stored as records, so deleting records never leaves an
  orphaned estimate.

## 9. Baseline mapping (what changes at implementation time)

| Demo-era construct | Disposition |
|---|---|
| `DailyEntry.periodState: 'none' \| 'start' \| 'ongoing' \| 'end'` | Evolves naturally: `start` → start assertion associated with a menstrual classification; `end` → end assertion with the same association; `ongoing` → menstrual classification without a boundary claim; `none` → no bleeding, or an unclassified observation. Flow becomes the bleeding observation |
| `CycleRecord` table (`isRecorded: true` literal type) | **Retired as stored data.** Cycles become derived projections. The literal `true` type, which cannot represent a non-recorded cycle, disappears with the table |
| Two sources of truth (entries vs. cycle array disagreeing) | Resolved: one record store; every derived value answers "why does the app think this?" from the user's own records |
| `Preferences.typicalCycleLength`, `typicalPeriodLength` | **Removed (D-03)**; never inputs to calculations; never presented as measured values |
| `mockSelectors.ts` averages/estimates | Replaced by the pure calculation engine specified in `docs/CALCULATION-SPEC.md` |
| `DEMO_TODAY` fixed date | Removed from production paths; today comes from the device clock at runtime |

## 10. Non-goals

- No automatic classification of bleeding as menstrual, and no inference of a
  classification from bleeding characteristics, dates, gaps, surrounding
  observations, or boundary assertions.
- No inference of missing days, missing boundaries, or causes.
- No medical semantics: no normal/abnormal labelling, no diagnosis, no ovulation or
  fertility or pregnancy inference.
- No implementation of the broader bleeding-event platform in the current scope;
  see `docs/future-plan/BLEEDING-EVENT-JOURNAL.md` for the future direction.

## 11. Traceability

- Scenarios 1–12: `docs/TEST-PLAN.md` §3 mirrors each as a test case.
- Calculation rules: `docs/CALCULATION-SPEC.md`.
- Validation of every input boundary: `docs/VALIDATION-SPEC.md`.
- Future expansion: `docs/future-plan/`.
