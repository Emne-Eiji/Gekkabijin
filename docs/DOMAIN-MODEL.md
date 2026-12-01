# Gekkabijin — Domain Model Specification

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/DOMAIN-MODEL.md
**Stage:** A (WO-01, corrected by WO-01A and WO-01B, extended by WO-01C) — specification only; no implementation is authorized by this document
**Status:** Stage A specification with the WO-01C boundary-confirmation and incomplete-record follow-up rules applied; awaiting product-owner acceptance
**Governing decisions:** D-01, D-03, D-04, D-05 (owner-approved in WO-01); D-13, D-14 (owner-approved in WO-01A); D-15 … D-18 (owner-approved in WO-01B); D-19 … D-25 (proposed in WO-01C, awaiting owner acceptance)

---

## 1. Purpose

This document defines the production domain model: what a record is, what a
classification is, what a boundary assertion is, what is derived, and what each kind
of data may and may not be used for. It replaces the demonstration-era model
(`src/data/types.ts`) at implementation time; it does not implement anything now.

Since WO-01B, this document also defines the **observation lifecycle**: the four
states a menstrual observation can take as the user learns or records its
boundaries, and the calculation-specific eligibility of each state (§3.6, §5).

Since WO-01C, it additionally defines **boundary precision** (§3.7): the
difference between an exact boundary, an approximate boundary, a boundary the
user does not remember, and one not yet confirmed — and the rules that keep
them distinguishable — together with the **association rules** for boundary
assertions created through the confirmation questions (§3.3, §3.4) and the
relationship-conflict rules for recovered or corrected boundaries
(`docs/VALIDATION-SPEC.md` §6).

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

Classification and lifecycle are separate dimensions (D-15): an observation is
first classified or not (§3.2), and independently of that, its period boundaries
are known, partially known or unknown (§3.6). Neither dimension is ever inferred
from the other. WO-01C adds a third, equally independent dimension: **boundary
precision** (§3.7) — whether an asserted boundary is exact or approximate, and
whether a missing boundary is unknown or merely not yet confirmed. Precision is
never inferred from the classification, the lifecycle state, the flow value, the
date, or any surrounding record; approximate and exact information are never
interchangeable (D-19, proposed).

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
- Flow intensity and boundary certainty are different pieces of information: a
  single-day menstrual observation with unknown boundaries is **not** automatically
  `spotting`, and a recorded `spotting` flow is never reinterpreted as a statement
  about period boundaries (D-16; `docs/REMINDER-SPEC.md` §3.1).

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
  start date; such records are retained and displayed but anchor nothing (§3.6,
  state A).
- Derived episode boundaries are not start assertions. An episode whose first day
  was merely classified (never asserted as a start) does not anchor an interval.
- Historical and late-entered records follow the same rule: classification and
  assertion are both explicit claims stored on the day record, whenever that record
  was written.

**Creation paths (WO-01C, D-20 — proposed):** a start assertion enters the store
through exactly three paths, and all three produce the same stored fact:

1. **Direct marking** — the user marks a start on a day record (the original flow).
2. **The start-confirmation answer "Yes, it started today"** — asked when a
   menstrual-classified bleeding observation is recorded (`docs/REMINDER-SPEC.md`
   §3.1); the answer creates an exact start assertion on that date for that
   period, marks the period start-confirmed and open, and permanently suppresses
   the same start question for that period.
3. **The start-recovery answer "No, it started earlier" + an exact date**
   (`docs/REMINDER-SPEC.md` §3.2) — the answer creates an exact start assertion on
   the entered earlier date. The entered date must be a real calendar date on or
   before the recording date; a later date is a validation error, and the same
   date resolves to the "started today" path after an explicit confirmation. If
   the earlier date carries no bleeding observation, the assertion is **pending**
   per the association rule above until the user records and classifies that day
   (the interface may offer, never require, completing it).

**Association and duplicate protection (WO-01C):** every boundary assertion is
associated with exactly one period. Association precedence: the user's explicit
selection (when the interface presents a choice) > the currently open period
context > an ambiguity flag (`docs/VALIDATION-SPEC.md` §6), which retains the
assertion inert and asks the user to clarify. A date that already carries a start
assertion never receives a second one; a same-date duplicate observation is an
edit of the same day record (one record per date, D-04), and the start question
is not re-asked for a date that already carries a start assertion or for a day
that continues a known-open period. A start answer never writes over an existing
assertion; changing one is an explicit user correction (§8).

### 3.4 Explicit menstrual-period end assertion

The user's explicit statement that a menstrual period ended on a date.

- An end assertion follows the same association rule as a start assertion (D-14):
  it completes a period only when the same date carries a bleeding observation
  classified `menstrual`. A pending or conflicted end assertion does not complete
  anything, but it is retained.
- **An end assertion is never a cycle-start input (D-15).** An observation with a
  known end and no known start never anchors a cycle interval, never sets the
  cycle day, never anchors an estimate, and is never a substitute start. Its end
  date may complete a previously started period (§4.2), and it may be shown for
  context, but it can never create a cycle start.
- Required, together with an associated start assertion, for a period to count as
  *completed* and to enter duration statistics (§3.6, state D).
- A period with no associated end assertion is an open record: retained,
  displayed, excluded from duration statistics (§3.6, state C).

**Creation paths (WO-01C, D-21 — proposed):** an end assertion enters the store
through exactly two paths, both producing the same stored fact: direct marking,
and the end-confirmation answer "Yes, today is the last day" (`docs/REMINDER-SPEC.md`
§3.3), which creates an exact end assertion on the recorded date and closes the
relevant period when the boundary association is unambiguous (the pairing rule of
§4.2, with an ambiguity flag otherwise). The answers "No, my period is continuing"
and "I'm not sure" create **no assertion at all** — they are interaction state
(`docs/REMINDER-SPEC.md` §5) and never records. A completed period is never asked
the same end-confirmation question again; re-opening one requires an explicit
correction (§8).

### 3.5 Daily journal content

Moods, energy, physical symptoms, custom symptoms, notes and — optionally —
medication/contraception context are journal facts tied to a date. They are stored
and displayed with the day, and are independent of the bleeding model: recording a
symptom never implies anything about bleeding, and vice versa. No field is
mandatory merely to save a day.

The optional `medicationContext` journal field (D-18; added by WO-01B) is
free-text, user-entered, never required, never parsed, classified or interpreted,
never displayed as a cause of anything, and never transmitted anywhere or exposed
in URLs. Its length is limited (§7; `docs/HEALTH-GUIDANCE.md` §3). It exists so a
user *may* record context they consider relevant to their own observations; it
never becomes input to any calculation and never triggers inference.

### 3.6 Observation lifecycle states (D-15)

A menstrual-classified observation moves through lifecycle states as the user
learns or records its boundaries. The lifecycle state is **derived** from the
records (classification + boundary assertions; §5.2), never stored, and is the
basis for calculation eligibility (§5), reminder eligibility
(`docs/REMINDER-SPEC.md`) and visual presentation (`docs/VISUAL-STATES.md`).

**A. Menstrual observation — no start and no end known.** The user has explicitly
classified bleeding as menstrual but has recorded neither a start nor an end
boundary.

- Retained as an incomplete menstrual observation; never discarded.
- Displayed with a neutral label such as "menstrual observation — start and end
  unknown"; never automatically called a completed or confirmed period.
- No start date and no end date is invented; the record never silently becomes a
  completed period or a cycle-start anchor.
- Excluded from period-duration statistics; never used as a cycle-start anchor.
- Preserved for review and historical context; an optional, non-blocking follow-up
  may invite the user to add a known boundary (`docs/REMINDER-SPEC.md` §3.1).

**B. Menstrual observation — end known, start unknown.** Explicitly classified as
menstrual, with an eligible end assertion but no start assertion.

- Retained together with its end assertion; the end information is displayed as
  explicitly recorded.
- No start date is manufactured; the end date is never a substitute for a start.
- Not a completed period; excluded from period-duration statistics; never creates
  a cycle-start anchor.
- The end date may be useful for contextual interpretation when previous eligible
  cycle history exists, but it must never be used to manufacture a cycle interval
  or a start date. It may complete a previously started period (§4.2).
- A start assertion added later by the user changes the state and the derived
  results (recompute after corrections, §8).

**C. Menstrual observation — start known, end unknown (open period).** Explicitly
classified as menstrual, with an eligible start assertion but no eligible end
assertion.

- Retained together with its start assertion; treated as an active, open
  menstrual-period record with a visible open indicator.
- **The eligible start is a valid cycle-start anchor**: it may contribute to cycle
  intervals when a subsequent eligible start exists, determine the cycle day, and
  anchor the approved next-period estimate when sufficient eligible history exists
  (D-02 threshold).
- Not a completed period: excluded from period-duration statistics.
- No end date is ever inferred from elapsed time, journal gaps, the number of
  logged days, the last recorded bleeding day, reminder timing, or any default
  length.
- The record remains open until the user supplies an eligible end assertion or
  corrects it; an optional, non-blocking check-in may invite the user to record
  the end (`docs/REMINDER-SPEC.md` §3.2). Ignoring the check-in changes nothing
  (§8).

**D. Completed menstrual period — start and end known.** Explicitly classified
observations with eligible, valid start and end assertions.

- The full record is retained, including the original user assertions and their
  provenance.
- The eligible start is used for cycle intervals, cycle-day display and approved
  next-period estimates exactly as in state C.
- The eligible start-and-end pair enters completed-period duration statistics and
  other approved descriptive menstrual-cycle analysis where its data is eligible.

This is the most complete form of menstrual-period data. **A period does not need
a known end date for its explicitly recorded start to be useful for cycle
calculations** — that is the essential distinction between states C and A/B.

**Unclassified bleeding** and **explicitly non-menstrual bleeding** remain valid,
permanent records that never enter any menstrual calculation (§2, D-05, D-14). A
boundary assertion on such a record is pending or conflicted (§3.3) and stays
inert. A **missing journal day** is never interpreted as anything (§4.1). These
rows of the eligibility matrix (§5) are not lifecycle states of a menstrual
observation; they are the alternative record kinds the model keeps apart.

## 3.7 Boundary precision (D-19, proposed in WO-01C)

A boundary is not merely present or absent: the model distinguishes **four
knowledge states**, which are never treated as interchangeable:

| Knowledge state | Meaning | Representation |
|---|---|---|
| **Exact** | The user asserts this date precisely | `menstrualStart: true` / `menstrualEnd: true` (the original assertion fields) |
| **Approximate** | The user supplies a date but flags it as approximate ("around this date") | `menstrualStartApprox: true` / `menstrualEndApprox: true` (§6) |
| **Unknown** | The user answered that they do not remember, or never knew | No assertion; the recovery question is permanently suppressed for that period |
| **Not yet confirmed** | No assertion and no answer yet; the confirmation question is still open | No assertion; the question may be asked per `docs/REMINDER-SPEC.md` §3 |

Rules:

- An **approximate boundary is retained and displayed, but is never a numeric
calculation input** (D-19, proposed, pending owner acceptance — the alternative
of letting approximate data widen displayed ranges is open item O-07). It is
never an eligible start (no interval, no cycle day, no estimate anchor) and
never an eligible end (it completes no period and contributes no duration).
It follows the same association rule as an exact assertion (D-14): associated
when the same date carries a menstrual classification; pending or conflicted
otherwise — and even an associated approximate assertion stays calculation-inert.
- An approximate boundary is displayed with an explicit qualifier (for example,
"start recorded as approximate — around 2026-09-15"; `docs/VISUAL-STATES.md` §4)
and is never silently rendered as, or converted into, an exact date.
- Approximate information is **provenance-preserving**: it records what the user
actually remembers. Silently treating it as exact would manufacture certainty
the user never claimed; discarding it would lose real information. It is kept,
shown, and excluded from arithmetic.
- An approximate assertion never overwrites an existing exact assertion; the
reverse direction is an explicit user correction ("I now know the exact date"),
a normal edit that re-derives everything (§8) and promotes the boundary to
exact eligibility.
- "Unknown" and "not yet confirmed" are different facts: the first is an answer
(the question will not be asked again for that period), the second an open
question (which the interaction policy may present, at most within its caps —
`docs/REMINDER-SPEC.md` §3, §6). Both leave the record exactly as it is; a
boundary is never guessed, defaulted, or fabricated to move a record out of
either state.
- The lifecycle states of §3.6 are defined by **exact** boundaries. An episode
with an approximate start and no exact boundaries is displayed as an
incomplete observation carrying approximate start information (state A/B
presentation plus the approximate qualifier); it anchors nothing until the user
confirms an exact start.

## 4. Derived concepts

Derived data is computed from records on demand, is always reproducible, and is
never an authority.

### 4.1 Observed menstrual episode

A maximal run of consecutive calendar dates that carry menstrual-classified
observations.

- A single missing date breaks the run. The application never bridges a gap by
  assuming bleeding continued.
- An observed episode is a **display and review** concept, distinct from a
  completed period. It may begin and end without any boundary assertion.
- Episode boundaries are derived facts, labelled as derived, and never presented as
  user assertions.

### 4.2 Completed menstrual period

An associated start assertion (§3.3) paired with a later associated end assertion
(§3.4), with end ≥ start. (Called a "confirmed period" in WO-01/01A editions; the
term is unified to *completed period* by WO-01B, D-15.)

- **Pairing rule (made explicit by WO-01B, D-15):** an eligible end assertion
  completes the **most recent unconsumed eligible start on or before it** — an
  end closes the period that is currently open (the latest start), never an
  earlier one. Rationale: the end assertion is the user's statement about the
  period they are currently recording; pairing it with an earlier start would
  manufacture a duration the user never asserted. A start that no end ever
  closes remains an open period (§4.3). An end with no unconsumed start at or
  before it completes nothing: it is the end of an end-only observation (§3.6 B).
  (Before WO-01B this pairing order was unspecified; the lifecycle case
  "a start-only period followed by a later completed period"
  (`docs/LIFECYCLE-EXAMPLES.md` LC-10) requires the most-recent-start rule, and
  the checker implements exactly this rule.)
- Pairing is assertion-based, not episode-based: a missing middle day breaks the
  *episode* for display (§4.1) but does not invalidate an explicit boundary pair.
- Only completed periods enter duration statistics.
- Duration in days is inclusive: end − start + 1.
- An eligible end may close a period whose start lies in an earlier episode; the
  pairing follows the explicit assertions, and the resulting duration is the
  user's own recorded claim. Conflicts are handled by the flagging rules of
  `docs/VALIDATION-SPEC.md` §6, never by silent repair: while a relationship
  conflict is unresolved, the pairing that existed when the conflict was
  detected is preserved — an unresolved conflict never re-pairs an existing
  end to a recovered start and never leaves a previously paired start open —
  and reassociation happens only through the user's explicit resolution
  (BC-19). WO-01C extends those rules to recovered and corrected boundaries:
  a recovered start that falls within an existing completed period, a
  recovered end that creates overlapping completed periods, and any ambiguous
  association are flagged as relationship conflicts — retained, excluded from
  the affected statistics until the user resolves them, and never silently
  re-paired, moved or discarded (D-24, proposed).

### 4.3 Incomplete menstrual observations and open periods

Menstrual-classified observations whose boundary set is incomplete. Two distinct
cases (D-15):

- **Incomplete menstrual observation** — no start assertion (state A: no
  boundaries at all; state B: an end without a start). Retained and displayed
  (for example, "period days recorded, start not marked" or "end recorded, start
  not marked"). Anchors nothing: no interval, no cycle day, no estimate, no
  duration. **Correcting the WO-01A-era wording:** the earlier sentence "excluded
  from duration statistics *and from interval anchoring*" applied that exclusion to
  all partial records; WO-01B distinguishes the cases — only records without an
  eligible start are excluded from anchoring (this section), while open periods
  anchor (§4.4).
- **Open menstrual period** — an eligible start assertion without an eligible end
  assertion (state C). Retained, displayed with an open indicator, **and anchored
  like any completed period for cycle-start calculations**: intervals (§4.4),
  cycle day (§4.5), estimate. Only duration statistics exclude it, because its end
  is not known.

Both cases are valid, useful records. Neither is ever silently completed,
discarded, or promoted.

### 4.4 Cycle interval

The difference in days between two consecutive eligible start assertions (start
assertions associated with menstrual-classified observations, D-14).

- Requires two explicit eligible starts; the first may belong to an open period
  (§4.3) or to a completed period — both anchor identically.
- Intervals never use derived episode starts, end assertions, unclassified
  bleeding, or non-menstrual spotting. An end assertion is not a cycle-start
  input.
- The most recent start has no successor yet and contributes no interval.

### 4.5 Cycle day

For a given "today", the count of days since the most recent eligible start
assertion on or before today (inclusive day 1).

- If no explicit start exists on or before today, there is no cycle day. The
  application then shows a calm insufficient-information state rather than borrowing
  a default (D-03: no typical-length fallback).
- An open period's start sets the cycle day exactly like a completed period's
  start.

## 5. Eligibility matrix

### 5.1 Required baseline (D-15)

Eligibility is **calculation-specific**: no single global boolean (`complete`,
`eligible`) decides whether a record can be used everywhere. The matrix below is
the WO-01B required baseline; qualifications follow the table and are stated
explicitly rather than weakening any rule.

| Record state | Cycle-start anchor | Cycle interval | Cycle-day display | Next-period estimate | Period-duration statistics |
|---|---:|---:|---:|---:|---:|
| Menstrual observation, no start or end (§3.6 A) | No | No | No | No | No |
| Menstrual observation, end only (§3.6 B) | No | No | No | No | No |
| Menstrual observation, start only — open period (§3.6 C) | Yes | Yes, with the next eligible start | Yes | Yes, if sufficient history | No |
| Completed menstrual period, start and end (§3.6 D) | Yes | Yes, with the next eligible start | Yes | Yes, if sufficient history | Yes |
| Unclassified bleeding | No | No | No | No | No |
| Explicitly non-menstrual bleeding | No | No | No | No | No |
| Missing journal day | No | No | No | No | No |

**Important:** an end-only observation must never become a cycle-start anchor. Its
end date is not a substitute for a start date.

Qualifications (explicit, not weakenings):

1. *Cycle interval* requires a subsequent eligible start: the most recent eligible
   start contributes no interval yet. This applies equally to open and completed
   periods.
2. *Next-period estimate* additionally requires the D-02 threshold — at least
   three eligible intervals — and is anchored to the most recent eligible start
   (never an end, never a pending or conflicted assertion).
3. *Period-duration statistics* summarise only completed periods; an
   insufficient-data state is shown when fewer than two completed periods exist
   (`docs/CALCULATION-SPEC.md` §5.7).
4. An *end-only* observation's end assertion may complete a previously started
   period (§4.2); the resulting completed period is then eligible per the
   completed-period row. The end-only observation itself never anchors anything,
   and its end date never manufactures an interval or a start.
5. Extension rows (same rules, retained and inert — D-14): a boundary assertion on
   an **unclassified** observation or an **observation-less date** (pending), a
   boundary assertion on an explicitly **non-menstrual** observation (conflicted),
   a **journal-only day** (symptoms, mood, notes), an **approximate start**
   (`menstrualStartApprox`, §3.7 — retained, displayed, never an anchor), an
   **approximate end** (`menstrualEndApprox` — retained, displayed, completes
   nothing), and **periods flagged as relationship-conflicted** (recovered or
   overlapping boundaries; `docs/VALIDATION-SPEC.md` §6) are all "No" in every
   column until the user corrects or resolves them.
6. The derivation steps that collect eligible inputs are specified in
   `docs/CALCULATION-SPEC.md` §3–4; the twenty validated lifecycle examples are in
   `docs/LIFECYCLE-EXAMPLES.md` §3, and the twenty-four boundary-confirmation
   examples (WO-01C) are in its §4.
7. **Precision qualification (D-19, proposed):** only **exact** boundary assertions
   are ever calculation inputs. An approximate start never anchors; an approximate
   end never completes a period or contributes a duration. Approximate
   information is retained and displayed with its qualifier, never converted.
8. **End-only qualification (D-23, proposed):** an end-only observation never
   invalidates an otherwise valid historical start-based estimate — the estimate,
   anchored at the most recent eligible start, remains available and unchanged —
   but it never supplies a new cycle-start anchor or a duration
   (`docs/CALCULATION-SPEC.md` §5.8).

### 5.2 State families and their single sources of truth (WO-01B §8)

Five state families are deliberately kept apart, each defined in exactly one
place, none of them stored fields:

| State family | Definition | Source of truth |
|---|---|---|
| Cycle-start eligibility | Whether a record's start may anchor intervals, the cycle day or an estimate | Derived from records (classification + exact start assertions; §3.3, §3.7, §5.1) |
| Completed-period eligibility | Whether a start-and-end pair forms a completed period | Derived from records (§4.2) |
| Period-duration eligibility | Whether a period contributes to duration statistics | Identical to completed-period eligibility, minus periods flagged as relationship-conflicted (only completed, conflict-free periods contribute; §4.2–4.3) |
| Reminder and interaction state | Whether an optional follow-up or confirmation question is due, answered, dismissed or suppressed | Derived presentation state from record dates, plus a non-record preference/interaction store for dismissals **and answers** (`docs/REMINDER-SPEC.md` §5–6); never a `DayRecord` field; never alters records |
| Visual presentation state | How a record is rendered (open, incomplete, unclassified, non-menstrual, completed, approximate-qualified) | Derived from the record and lifecycle state (`docs/VISUAL-STATES.md`); no stored field |

Because every family is derived from the records (or, for dismissals and
interaction answers, held in a separate store outside the record schema), no
second source of truth can arise, and a dismissed reminder, an "I don't
remember" or a "still continuing" answer can never alter a classification or
boundary assertion (§8).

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
  menstrualStart?: true        // explicit EXACT start assertion on this date;
                                 // calculation input only when associated (D-14, §3.3)
  menstrualStartApprox?: true  // explicit APPROXIMATE start assertion (D-19,
                                 // proposed; WO-01C): retained and displayed with
                                 // an approximate qualifier, never a calculation
                                 // input; mutually exclusive with menstrualStart
  menstrualEnd?: true          // explicit EXACT end assertion on this date; completes a
                                 // period only when associated (D-14, §3.4); never
                                 // a cycle-start input (D-15)
  menstrualEndApprox?: true    // explicit APPROXIMATE end assertion (D-19,
                                 // proposed; WO-01C): retained and displayed, never
                                 // completes a period, never a duration input;
                                 // mutually exclusive with menstrualEnd
  journal?: {
    moods, energy, pain, symptoms, customSymptoms, notes
    medicationContext?: string // optional, free text, ≤ 300 characters (D-18);
                                 // never required, parsed, transmitted or used
                                 // for inference
  }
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
  excluded from calculations until corrected. Overlapping completed periods are
  accepted but flagged as conflicted and excluded from statistics until corrected
  (engineering default; see `docs/VALIDATION-SPEC.md` §6). Exact and approximate
  assertions of the same boundary are mutually exclusive on a record
  (`BOUNDARY_PRECISION_CONFLICT`, `docs/VALIDATION-SPEC.md` §3); an approximate
  assertion never replaces an exact one without an explicit user correction.
- Interaction answers ("it started earlier", "I don't remember", "it's
  continuing", "I'm not sure") and question presentations are **never stored in
  a `DayRecord`** — they live in the preference/interaction store keyed by
  (period, question, epoch) and are inputs to the follow-up derivation only
  (D-22, proposed; `docs/REMINDER-SPEC.md` §5).
- `medicationContext` is the only health-context field in schema version 1
  (D-18). It is user-entered free text with a length limit, stored like any other
  journal fact. It is never required to save a day, never analysed, never shown as
  a cause, never exported to URLs, and never leaves the device. The broader
  contextual-records direction remains future work
  (`docs/future-plan/BLEEDING-EVENT-JOURNAL.md`).
- **Lifecycle, reminder and visual states are never stored** (§5.2): they are
  derived. Reminder dismissals and other presentation preferences live in a
  separate preferences store, next to theme and show-estimates.
- The store contains **only user records**. Episodes, intervals, durations,
  statistics and estimates are derived, never persisted as authority.
- Schema carries an explicit version; migrations validate and snapshot before any
  destructive step. `updatedAt` is an instant used for ordering and multi-tab
  last-write resolution; the record deliberately stores no timezone name or offset
  (an offset can reveal location and is not needed for any calculation).
- Preferences stored separately: theme, show-estimates, reminder dismissals and
  the boundary-confirmation interaction answers. **No reminder state, question
  answer or presentation record is ever written into a `DayRecord`, and no
  reminder or question ever writes a boundary assertion, classification or any
  record (D-16, D-22). Typical cycle/period length preferences are removed
  entirely (D-03).**

Extensibility (future, not current scope): the classification domain can later
acquire additional explicit categories (contraceptive-related, illness-related,
pregnancy/postpartum, user-defined) beyond the three current states —
non-menstrual spotting is already expressible as `non-menstrual` — and contextual
records (medication changes as structured events, illness, milestones) can be
added as separate record kinds; `medicationContext` is the deliberately minimal,
free-text bridge to that direction and is specified now only as an optional
journal field. The eligibility gateway does not change with such expansion: only
the `menstrual` classification ever feeds menstrual-cycle calculations. No assumption
anywhere may equate "bleeding" with "menstrual".

## 7. The twelve required scenarios

How the model behaves in each scenario required by WO-00 (verified against this
specification; each row states what is stored, what is derived, what is
statistically eligible, and what the user is told):

| # | Scenario | Stored | Derived | Eligible | Communicated |
|---|---|---|---|---|---|
| 1 | User begins journaling mid-period: sees bleeding today, period started earlier, exact start unknown | Day records with bleeding + menstrual classification; no start assertion | Episode covering the observed days (§3.6 state A) | Days retained; no interval anchor; no cycle day | "Period days recorded. Mark a start date if you know when it began." Optional, non-coercive prompt only |
| 2 | Several bleeding days recorded; start never known | Bleeding observations + classifications | One episode of the observed run (§3.6 state A) | Retained; anchors nothing | Episode shown as recorded days; estimate unchanged (insufficient data until an explicit start exists) |
| 3 | Start known, end unknown | Associated start assertion + classified days, no end assertion | Open period (§3.6 state C) | Interval eligible with the *next* start; cycle day eligible; estimate eligible with sufficient history; duration statistics exclude this period | "Start recorded; end not yet marked" with an open indicator; duration counts exclude it |
| 4 | Isolated historical day (one classified day, nothing adjacent) | Day record with classification | Singleton episode (§3.6 state A) | Retained; no anchor, no duration | Shown as a recorded day; not a period; not silently deleted or completed |
| 5 | Start then explicit end | Associated start assertion, classified days, associated end assertion | Completed period (§3.6 state D) | Duration eligible; interval eligible when a next start exists | Period summary with duration; statistics include it |
| 6 | Correcting a previously entered start | Edited record: old start assertion removed/replaced on the correct date | All projections recompute | Eligibility follows the corrected records | UI shows recomputed values; no stale derived data; the correction is a normal edit, not a migration |
| 7 | Missing day between two observations | Two separate runs of classified days | Two episodes (the gap breaks the run) | No bridging; each episode judged on its own assertions | Calendar shows the gap as unrecorded; never filled in |
| 8 | Forgotten first day (days 2–5 recorded; later the user adds day 1 as the start) | New day 1 record with bleeding, menstrual classification and start assertion; existing days unchanged | Episode extends; interval anchor now exists | Estimate/statistics recompute and may now qualify | "Estimate updated" — basis shown; no fabricated history |
| 9 | Enough starts for intervals, insufficient completed periods for duration statistics | ≥4 start assertions, <2 completed periods | Intervals exist; durations missing | Estimate may qualify; duration statistics show insufficient data | Two independent statements: estimate with basis; "not enough completed periods to summarise duration yet" |
| 10 | Duplicate date (import or entry) | Rejected — nothing written | None | None | Explicit error naming the date and the conflicting record; no silent overwrite |
| 11 | Invalid calendar date (e.g., 2026-02-30, 2027-02-29) | Rejected before storage | None | None | Explicit error: "not a real calendar date"; the rest of the input is unaffected |
| 12 | Future date | Rejected | None | None | Explicit error explaining that records describe things that have happened; today is the device's local date |

The twenty WO-01B lifecycle examples — one for each state, correction and
reminder path — extend this table with full record sets, derivation results,
eligibility statements, user-visible behaviour and reminder applicability; the
twenty-four WO-01C boundary-confirmation examples (BC-01…BC-24) — one per
required scenario of WO-01C §12 — extend it with the confirmation-question
lifecycles, precision handling, conflict handling and the end-only
historical-estimate behaviour; see `docs/LIFECYCLE-EXAMPLES.md`.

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
- **Corrections between precision states are explicit** (§3.7): confirming an
  approximate boundary as exact ("I now know the exact date") promotes it to
  exact eligibility and recomputes every derived value; replacing an exact
  assertion with an approximate one is likewise an explicit correction, never a
  silent conversion. Correcting an exact date to another exact date re-validates
  the record against every boundary-consistency and relationship rule and
  recomputes; a corrected boundary that would conflict with other records is
  flagged and held for clarification, never silently accepted and never refused
  without explanation (`docs/VALIDATION-SPEC.md` §6).
- **Reminders, follow-ups, confirmation questions and any medication question
  never create, edit or remove a record, classification or boundary assertion
  (D-16, D-22).** Only the user's explicit action changes records; ignoring,
  dismissing or *answering* a follow-up leaves every record exactly as it was —
  answers that carry information ("it started earlier", "I don't remember",
  "it's continuing", "I'm not sure") are stored as interaction state in the
  preference store, never in a `DayRecord` (§5.2, §6). Dismissing a reminder is
  likewise stored in the preference store (§5.2, §6).

## 9. Baseline mapping (what changes at implementation time)

| Demo-era construct | Disposition |
|---|---|
| `DailyEntry.periodState: 'none' \| 'start' \| 'ongoing' \| 'end'` | Evolves naturally: `start` → start assertion associated with a menstrual classification; `end` → end assertion with the same association; `ongoing` → menstrual classification without a boundary claim — an incomplete observation or an open period per §3.6; `none` → no bleeding, or an unclassified observation. Flow becomes the bleeding observation |
| `CycleRecord` table (`isRecorded: true` literal type) | **Retired as stored data.** Cycles become derived projections. The literal `true` type, which cannot represent a non-recorded cycle, disappears with the table |
| Two sources of truth (entries vs. cycle array disagreeing) | Resolved: one record store; every derived value answers "why does the app think this?" from the user's own records |
| `Preferences.typicalCycleLength`, `typicalPeriodLength` | **Removed (D-03)**; never inputs to calculations; never presented as measured values |
| `mockSelectors.ts` averages/estimates | Replaced by the pure calculation engine specified in `docs/CALCULATION-SPEC.md` |
| `DEMO_TODAY` fixed date | Removed from production paths; today comes from the device clock at runtime |

## 10. Non-goals

- No automatic classification of bleeding as menstrual, and no inference of a
  classification from bleeding characteristics, dates, gaps, surrounding
  observations, or boundary assertions.
- No inference of missing days, missing boundaries, or causes; no automatic
  creation of boundary assertions by reminders, questions or any other mechanism.
- No silent conversion between boundary knowledge states (§3.7): exact never
  silently becomes approximate, approximate never silently becomes exact, and no
  boundary is ever fabricated to move a record out of "unknown" or "not yet
  confirmed".
- No use of end dates, approximate dates, interaction answers, reminder timing or
  journal gaps as cycle-estimation evidence; any proposal to use additional
  estimation evidence requires a separate specification, justification and owner
  approval (D-23; open item O-07 for approximate data).
- No medical semantics: no normal/abnormal labelling, no diagnosis, no ovulation or
  fertility or pregnancy inference; no inference that medication or contraception
  caused an observed change (`docs/HEALTH-GUIDANCE.md`).
- No implementation of the broader bleeding-event platform in the current scope;
  see `docs/future-plan/BLEEDING-EVENT-JOURNAL.md` for the future direction.

## 11. Traceability

- Scenarios 1–12: `docs/TEST-PLAN.md` §3 mirrors each as a test case; the twenty
  WO-01B lifecycle examples: `docs/LIFECYCLE-EXAMPLES.md` §3; the twenty-four
  WO-01C boundary-confirmation examples: `docs/LIFECYCLE-EXAMPLES.md` §4 (all
  mirrored and asserted in `scripts/verify-spec-examples.mjs`).
- Calculation rules: `docs/CALCULATION-SPEC.md` (§5.8 for the end-only historical
  estimate rule; worked Examples O and P for the WO-01C arithmetic).
- Reminder, confirmation-question and follow-up lifecycle: `docs/REMINDER-SPEC.md`.
- Visual states, question surfaces and their accessibility requirements:
  `docs/VISUAL-STATES.md`.
- Medication and health-context guidance: `docs/HEALTH-GUIDANCE.md`.
- Validation of every input boundary, precision and relationship conflict:
  `docs/VALIDATION-SPEC.md`.
- Future expansion: `docs/future-plan/`.
