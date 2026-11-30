# Gekkabijin — Calculation Specification

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/CALCULATION-SPEC.md
**Stage:** A (WO-01, corrected by WO-01A and WO-01B) — specification only; no implementation is authorized by this document
**Status:** Stage A audit corrections and observation-lifecycle rules applied (WO-01A, WO-01B); awaiting product-owner acceptance
**Governing decisions:** D-02, D-05, D-08 (owner-approved in WO-01); D-13, D-14 (owner-approved in WO-01A); D-15 (owner-approved in WO-01B)

All worked-example arithmetic and every domain-record example in this document is
reproduced by `scripts/verify-spec-examples.mjs`, which also validates each example
record against the domain schema of `docs/DOMAIN-MODEL.md` §6 and against the
lifecycle eligibility matrix of `docs/DOMAIN-MODEL.md` §5.1 (see
`docs/reports/WO-01A-COMPLETION-REPORT.md` and
`docs/reports/WO-01B-COMPLETION-REPORT.md` for the current verified counts). If
this document and the script disagree, the discrepancy is a defect in one of them
and must be fixed before implementation. Earlier inconsistent renderings of these
examples in earlier development reports are superseded by the values here.

---

## 1. Scope and boundaries

The calculation engine computes descriptive statistics from explicitly recorded
menstrual-period starts and derives one forward-looking estimate window for the
next period. It does not infer ovulation, fertility, pregnancy or any medical
state, and it produces no recommendation.

Boundaries are enforced structurally:

- The module exposes no function that returns a fertility or ovulation value; the
  type system has no such field.
- No screen can describe a cycle as normal or abnormal.
- Every derived value carries a provenance kind (`recorded` / `derived` /
  `estimate`); an estimate cannot be rendered through a record-rendering path.
- There is no code path from estimate to record.

## 2. Time semantics

### 2.1 Two time types, deliberately

| Type | Meaning | Representation | Used for |
|---|---|---|---|
| Local calendar date | Which day a record is about | `YYYY-MM-DD` string, parsed as local calendar fields | Record dates, episode grouping, all date arithmetic |
| Instant | At what moment a record was written | RFC 3339 UTC timestamp | `updatedAt`, ordering, multi-tab last-write resolution |

Conflating these is the classic off-by-one-day defect in period trackers. Date-only
strings are never parsed through the UTC parser (which shifts the day in any zone
west of UTC); they are split into calendar fields, as the existing
`src/lib/dateUtils.ts` already does. Instants are never displayed as calendar days.

### 2.2 Today

"Today" is the device's local calendar date, computed from the device clock at
runtime, and recomputed on application start, on `visibilitychange`, and on a timer
to the next local midnight. A record for a given date stays on that calendar date
when the user travels; only "today" moves.

### 2.3 Arithmetic is calendar arithmetic

All day arithmetic (add days, difference in days) is pure calendar arithmetic on
(y, m, d) values. It does not depend on timezone, DST, or the wall clock. The
existing `diffDays` divides milliseconds and rounds, which is correct for shifts of
up to one hour (DST); the production engine uses explicit calendar arithmetic so
even that assumption disappears.

### 2.4 Validation and year boundaries

A date is valid when: the format is exactly `YYYY-MM-DD`; the month is 01–12; the
day exists in that month of that year (Gregorian rules, including leap years:
divisible by 4, except centuries not divisible by 400 — 2028-02-29 valid,
2027-02-29 and 2100-02-29 invalid); the year is within **1900 through the current
year**; and the date is **not in the future** (a journal records what happened).
Validation lives in exactly one constructor that returns a typed result and never a
`NaN`. See `docs/VALIDATION-SPEC.md`.

## 3. Inputs and eligibility (D-05, D-13, D-14, D-15)

Cycle calculations operate **only** on observations explicitly classified as
menstrual (`classification: 'menstrual'`), together with boundary assertions
associated with that classification. Concretely:

- An **eligible start** is a start assertion recorded on a date that also carries a
  bleeding observation classified `menstrual`. Only eligible starts may anchor a
  cycle interval, an estimate, or the cycle day.
- An **eligible end** is an end assertion recorded on a date that also carries a
  bleeding observation classified `menstrual`. Only an eligible start paired with
  a later eligible end forms a completed period.
- **An end assertion is never a cycle-start input (D-15).** An observation with a
  known end and an unknown start (an end-only observation) never anchors an
  interval, never sets the cycle day, and never anchors an estimate. Its end date
  may complete a previously started period, and it may be displayed for context;
  it can never substitute for a start.
- **A start-only period (open period) remains fully eligible for cycle-start
  calculations (D-15):** its eligible start may anchor an interval (when a
  subsequent eligible start exists), set the cycle day, and anchor the estimate
  when sufficient eligible history exists. Only completed-period formation — and
  therefore duration statistics — requires an eligible end. A period does not need
  a known end date for its start to anchor cycle calculations.
- A start or end assertion recorded on an unclassified observation, on a
  non-menstrual observation, or on a date with no bleeding observation is retained
  in the store (pending or conflicted; see `docs/DOMAIN-MODEL.md` §3.3–3.4) but is
  never collected as a calculation input.
- Unclassified bleeding, non-menstrual spotting, derived episode boundaries,
  symptoms, moods, notes and preferences never create an interval, anchor an
  estimate, change the cycle day, or enter any statistic.
- A missing journal day is never interpreted as bleeding or non-bleeding. Episode
  grouping never bridges a missing date.
- Incomplete menstrual observations (no start) are retained and displayed but
  anchor nothing; open periods (start only) are retained, displayed as open, and
  anchor cycle-start calculations while remaining excluded from duration
  statistics.
- The user's typical-length preferences are not inputs (they no longer exist;
  D-03).

The record-state view of these same rules — the WO-01B required eligibility
matrix over the four lifecycle states, unclassified bleeding, non-menstrual
bleeding and missing days — is `docs/DOMAIN-MODEL.md` §5.1; the two documents
state one rule set in two projections, and the checker validates examples against
both.

## 4. Derivation steps

The procedure is deliberately statable in a few steps, because an engine nobody can
paraphrase cannot be audited:

1. **Collect eligible starts.** All start assertions that are associated with a
   menstrual-classified observation (D-14), ordered by date. Start assertions on
   unclassified observations, non-menstrual observations, or observation-less
   dates are not collected; the underlying records are retained unchanged.
   Eligible starts from open periods and from completed periods are collected
   alike (D-15): the presence or absence of an end never affects this step.
   (Order independence: the engine sorts by date; input array order never
   matters.)
2. **Derive intervals.** For each pair of consecutive eligible starts, the
   difference in days. Both endpoints are eligible starts by construction; an end
   assertion is never an interval endpoint or an anchor.
3. **Derive completed periods.** An eligible start paired with a later eligible
   end (end ≥ start) yields a completed period; its duration is end − start + 1
   (inclusive). Periods without an eligible end, and periods flagged as
   conflicting (see `docs/VALIDATION-SPEC.md` §6), are excluded.
4. **Group display episodes.** Consecutive calendar dates with menstrual
   classifications form episodes; a missing date breaks a run; no bridging.
   Episodes are display facts only.

## 5. Statistics and the estimate (D-02)

### 5.1 Window

Take the **most recent six** eligible intervals (by start chronology). Older
intervals appear in historical charts but do not influence the forward estimate.

### 5.2 Centre and range

- **Three or four intervals in the window:** arithmetic **mean** as the central
  estimate; **minimum-to-maximum** range.
- **Five or six intervals:** **median** as the central estimate;
  **interquartile range** using **Type-7 linear interpolation** percentiles:
  position `p = (n − 1) · q`; if `p` is an integer, the value at index `p`;
  otherwise `x[floor(p)] + (p − floor(p)) · (x[ceil(p)] − x[floor(p)])`.

  Do not substitute median for mean in the three- or four-interval case, and do not
  use mean in the five- or six-interval case.

### 5.3 Rounding

- **Centre:** round to the nearest whole day; **exact half-day ties resolve toward
  the later date** (round half up: `floor(x + 0.5)`).
- **Range boundaries:** round **outward** — lower bound by floor, upper bound by
  ceiling. The range is never narrower than the data.

### 5.4 Threshold

At least **three** eligible intervals are required before any cycle estimate is
presented. With fewer, the app shows a calm insufficient-history state and explains
what would unlock an estimate (explicit start assertions).

### 5.5 Anchor and window dates

- The estimate is anchored to the **most recent eligible start** (an explicitly
  menstrual-classified start assertion — never a pending or conflicted one).
- Window start = anchor + lower bound (days); window end = anchor + upper bound
  (days); centre date = anchor + rounded centre.
- The estimate is always labelled as an estimate, with its basis (how many
  intervals, which method, over what range).

### 5.6 Expiry (D-08)

An estimate window may be displayed while the current date falls within it. An
estimate becomes **expired only after its final date has passed**. A window whose
first date has already passed but whose final date has not is **current** and is
still displayed. After expiry, the app replaces the window with an explanatory
state (the window has passed; recording a period start will refresh it) — it never
shows a past window as if it were live.

### 5.7 Period-duration statistics

Descriptive statistics of **completed periods only** (eligible start + eligible
end). No outlier discarding; no medical thresholds; no "normal" labelling. Centre:
mean rounded as in §5.3 (half-day ties round up); range: min–max. A period that is
still open (no eligible end assertion) is excluded — including it would bias
duration downward — while remaining fully eligible for cycle-start calculations
(§3, D-15). Duration is never inferred from the number of days the user happened
to log, the last recorded bleeding day, missing journal dates, reminder timing, a
default period length, or a typical-length preference. Insufficient data states
are shown when fewer than two completed periods exist. (Statistic choice for
durations is an engineering default; the owner may revise at any stage.)

## 6. Provenance and persistence

- Recorded facts: observations, classifications, boundary assertions.
- Derived historical data: episodes, intervals, completed periods, durations,
  statistics.
- Estimates: the forward window and its centre.

Derived data and estimates are recomputed from records whenever records change;
they are never stored as authority and never written back as records.

## 7. Worked examples

All values below, and every example record set, are reproduced by
`scripts/verify-spec-examples.mjs`. Example records use the schema of
`docs/DOMAIN-MODEL.md` §6: a bleeding observation carries
`classification: 'unclassified' | 'menstrual' | 'non-menstrual'`, and boundary
assertions are meaningful as calculation inputs only when associated with a
`menstrual` classification on the same date (D-14).

### Example A — four intervals: mean and min–max

Intervals 28, 30, 27, 31 (chronological, each derived from eligible starts),
anchor 2026-11-02.

- Mean = 29 → centre 2026-12-01.
- Min 27, max 31 → window 2026-11-29 to 2026-12-03.
- Basis: "your last 4 recorded intervals (27–31 days)".

### Example B — five intervals: median and Type-7 IQR

Intervals 27, 28, 29, 30, 31, anchor 2026-11-02.

- Median = 29 → centre 2026-12-01.
- Q1 (Type-7) = 28, Q3 = 30 → outward-rounded range 28–30 days → window
  2026-11-30 to 2026-12-02.

### Example C — six intervals: median and Type-7 IQR

Intervals 26, 28, 29, 31, 33, 34, anchor 2026-11-02.

- Median = 30 → centre 2026-12-02.
- Q1 (Type-7) = 28.25 (between 28 and 29 at position 1.25); Q3 = 32.5 (between 31
  and 33 at position 3.75) → floor 28, ceiling 33 → range 28–33 days.
- Window: 2026-11-30 to 2026-12-05; centre 2026-12-02.
- The interface says "estimated between 30 Nov and 5 Dec, based on your last 6
  recorded cycles (28–33 days)" — never "due on 2 December".

### Example D — exact half-day ties round toward the later date

- Median case: intervals 26, 28, 29, 30, 33, 34 → median 29.5 → 30 days.
- Mean case: intervals 27, 28, 29, 30 → mean 28.5 → 29 days.

### Example E — more than six intervals: only the most recent six count

Intervals 26, 27, 28, 29, 30, 31, 32, 33, anchor 2026-11-02. The window is the
last six (28, 29, 30, 31, 32, 33): median 30.5 → 31 days; Q1 29.25 → 29; Q3 31.75
→ 32. Centre 2026-12-03; window 2026-12-01 to 2026-12-04. The two oldest intervals
do not move the estimate.

### Example F — non-menstrual spotting never enters the calculation

Start assertions 2026-07-15, 2026-08-12, 2026-09-09, 2026-10-06, each on a
menstrual-classified observation (intervals 28, 28, 27). The user also records
spotting on 2026-10-28 with `classification: 'non-menstrual'` (an explicit
negative classification), and bleeding on 2026-09-20 left
`classification: 'unclassified'`.

- The spotting and unclassified bleeding are stored and displayed.
- The eligible starts are unchanged; intervals remain [28, 28, 27].
- Estimate: mean 27.67 → 28 days; range 27–28 → window 2026-11-02 to 2026-11-03,
  centre 2026-11-03, anchored at 2026-10-06.
- The same inputs in any array order produce the same result (order independence).

### Example G — bleeding recorded without known start or end

The user records menstrual-classified bleeding on 2026-11-20, 21, 22, 23 — no
start assertion, no end assertion, and no earlier history.

- Stored: four day records with bleeding observations and menstrual
  classifications.
- Derived: one observed episode 2026-11-20 to 2026-11-23 (display only).
- Eligible: nothing — no interval (no eligible start), no cycle day, no duration
  (no eligible end), no estimate (insufficient history).
- Communicated: the episode is shown as recorded days; Today says there is not
  enough information for an estimate yet, and offers (never requires) marking a
  start or end if the user knows one. The record is never blocked, discarded or
  completed artificially.

### Example H — window status (D-08)

Window 2026-11-30 to 2026-12-05:

| Today | Status | Shown |
|---|---|---|
| 2026-11-29 | upcoming | Yes, as an upcoming estimate |
| 2026-12-03 | current (start passed, final day not) | Yes — not hidden because its first date passed |
| 2026-12-05 | current (final day) | Yes |
| 2026-12-06 | expired | No — replaced by the explanatory state |

### Example I — duration statistics use completed periods only

Completed periods (eligible start + eligible end): 2026-10-06 → 2026-10-09
(4 days), 2026-11-02 → 2026-11-06 (5 days); an open period began 2026-11-28
(no end). Durations [4, 5]; the open period is excluded. Mean 4.5 → 5 days (tie
rounds up); range 4–5.

### Example J — below the threshold

Two intervals (28, 27): no estimate. The app states how many recorded eligible
starts exist and that one more explicit, classified start will unlock an estimate.

### Example K — a start assertion without a menstrual classification never anchors

Records: eligible starts 2026-07-15, 2026-08-12, 2026-09-09 (each on a
menstrual-classified observation), plus a day 2026-10-06 carrying a bleeding
observation left `unclassified` **with a start assertion** — and, in a second
variant, a day 2026-10-07 classified explicitly `non-menstrual` with a start
assertion.

- The 2026-10-06 and 2026-10-07 start assertions are pending (unclassified) and
  conflicted (non-menstrual) respectively: both are stored, neither is collected
  as a calculation input.
- Eligible starts remain the first three; intervals [28, 28] → below the
  three-interval threshold → no estimate (insufficient-history state).
- The pending 2026-10-06 assertion does not move the cycle-day anchor: on
  2026-10-08 the cycle day is still 30, counted from 2026-09-09, and before any
  eligible start there is no cycle day at all.
- When the user later classifies 2026-10-06 as menstrual (a normal edit), its
  start assertion becomes associated and eligible: intervals become [28, 28, 27]
  and the estimate of Example F appears. When the user instead reclassifies an
  existing eligible start's day as non-menstrual, that start stops anchoring and
  the derived values recompute from the remaining eligible starts.

### Example L — an open period (start only) anchors the cycle but not duration statistics (D-15)

Baseline history: completed periods starting (and ending) 2026-06-01 → 2026-06-04,
2026-06-29 → 2026-07-02, 2026-07-27 → 2026-07-29, 2026-08-24 → 2026-08-27 — four
eligible starts, intervals [28, 28, 28], durations [4, 4, 3, 4]. The user then
records an **open period**: menstrual-classified bleeding on 2026-09-21, 09-22,
09-23 with a start assertion on 2026-09-21 and **no end assertion**.

- The open period's start is collected like any eligible start: intervals become
  [28, 28, 28, 28] (2026-08-24 → 2026-09-21 is 28).
- Four intervals → mean 28 → centre 2026-10-19; range 28–28 → window
  2026-10-19 to 2026-10-19, anchored at 2026-09-21.
- Cycle day on 2026-09-23 is 3 (from the open period's start).
- Duration statistics are unchanged: [4, 4, 3, 4] — the open period is excluded
  because its end is not known.
- Basis: "your last 4 recorded intervals (28–28 days)". The open period is
  displayed as open; nothing is inferred about its end.

### Example M — an end-only observation never anchors (D-15)

The same baseline history, and the user records menstrual-classified bleeding on
2026-09-18, 09-19, 09-20 **with an end assertion on 2026-09-20 and no start
assertion**.

- Eligible starts are unchanged (the four baseline starts); intervals remain
  [28, 28, 28]; the estimate remains anchored at 2026-08-24: mean 28 → centre
  2026-09-21, window 2026-09-21 to 2026-09-21.
- Duration statistics are unchanged — the end-only observation is not a completed
  period.
- Cycle day on 2026-09-22 is 30, counted from 2026-08-24; the end assertion moves
  no anchor.
- The end date is stored and displayed as explicitly recorded. Nothing is
  manufactured from it: no start, no interval, no duration.

### Example N — completing an open period recomputes durations only

Continue from Example L. The user later records an end assertion on 2026-09-24
(a menstrual-classified day).

- The period 2026-09-21 → 2026-09-24 is now completed (4 days, inclusive).
- Duration statistics become [4, 4, 3, 4, 4]: mean 3.8 → 4; range 3–4.
- Intervals and the estimate are unchanged: [28, 28, 28, 28], anchored at
  2026-09-21 — completion affects duration statistics, not cycle-start
  calculations.
- If the user instead corrects the start date (a normal edit), every derived value
  recomputes from the corrected records; nothing derived is cached as authority.

## 8. Explainability

Every estimate carries:

- A one-sentence basis: "Estimated between X and Y, based on your last N recorded
  cycles (L–U days)."
- A disclosure listing the contributing intervals and their start dates.
- The statement that estimates are not certain and never become records.

## 9. Purity and determinism requirements

- The engine is a pure function of its inputs (records + today). Same input, same
  output, regardless of array order, storage order, timezone, or clock skew beyond
  the definition of today.
- No I/O, no React, no storage access inside the calculation module.
- Unit tests drive it table-driven; the browser then verifies it end-to-end against
  real stored data (see `docs/TEST-PLAN.md` §4).

## 10. What this specification does not authorize

No calculation code exists yet. Implementation of this engine is Stage B work and
requires the owner's acceptance of Stage A and a new work order. Nothing in the
current application (the demo `mockSelectors.ts` module) implements this
specification, and the documentation checker (`scripts/verify-spec-examples.mjs`)
is a specification-consistency tool, not the production engine.
