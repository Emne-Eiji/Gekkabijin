# Gekkabijin — Validation Specification

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/VALIDATION-SPEC.md
**Stage:** A (WO-01, corrected by WO-01A and WO-01B, extended by WO-01C) — specification only; no implementation is authorized by this document
**Status:** Stage A specification with the WO-01C precision and relationship-conflict rules applied; accepted by the product owner with Stage A (WO-01D, 2026-12-01); not yet implemented
**Governing decisions:** D-04 (owner-approved in WO-01); D-13, D-14 (owner-approved in WO-01A); D-15, D-18 (owner-approved in WO-01B); D-19, D-21, D-24 (approved in WO-01C; owner acceptance WO-01D, 2026-12-01)

---

## 1. Principles

1. **Validation happens at every input boundary:** the UI, the import pipeline, the
   migration path, and the repository. The same rules apply at each boundary —
   there is exactly one definition of a valid record.
2. **Rejection is explicit (D-04).** Duplicate dates and malformed records are
   rejected with an understandable, actionable error. There is no silent
   last-write-wins, no silent discard, and no silent repair of imported data.
3. **Never destroy to be tidy.** A genuine observation is never blocked or deleted
   merely because it conflicts with a simplistic rule. Conflicts are surfaced, not
   auto-resolved.
4. **Errors are for people.** Every rejection names the field, the offending value,
   and what the user can do about it.

## 2. Date validation

One validating constructor (`LocalDate.fromInput`) returns a typed result
(`{ ok: true, value }` or `{ ok: false, code, message }`) and never produces a
`NaN`. It is the only path by which a date enters the system; the UI, the import
validator and the migration code all call it.

Rules:

| Rule | Example rejection |
|---|---|
| Format is exactly `YYYY-MM-DD` | `2026/11/02`, `2026-11-2`, `26-11-02`, empty |
| Month 01–12 | `2026-13-01`, `2026-00-10` |
| Day exists in that month and year (Gregorian) | `2026-02-30`; `2027-02-29` (non-leap); `2026-04-31` |
| Century leap rule | `2100-02-29` invalid; `2000-02-29` valid |
| Year within 1900–current year | `1899-12-31` |
| Not in the future (device-local today) | tomorrow's date, any later date |

The existing `parseISODate` accepts any string and an unparseable value flows
through to become the literal text `NaN-NaN-NaN` used as a record key — this is the
weakest point of the baseline and is replaced by the validating constructor in the
domain stage.

## 3. Record validation

- Flow intensity, energy, pain and other enum values must be members of their
  documented domains.
- The bleeding classification must be one of the three documented states:
  `unclassified`, `menstrual`, `non-menstrual` (D-13). Any other value (for
  example a legacy `true`/`false` boolean or a free-text label such as `sp`) is
  rejected as an invalid enum value — never coerced, never defaulted, never
  silently repaired.
- A day record may carry any combination of observation, classification, start
  assertion and end assertion. Boundary assertions are structurally valid on any
  record; their **calculation eligibility** (not their validity) requires
  association with a `menstrual` classification on the same date (D-14, D-15;
  `docs/DOMAIN-MODEL.md` §3.3–3.4). No validation rule may infer or repair a
  classification, and no rule may reject a record merely because a boundary
  assertion is pending.
- `medicationContext` is **not** an active journal field (D-18 revised by the
  owner, 2026-12-22: no medication functionality). It is accepted only as a
  legacy compatibility field for records already stored on a device or present
  in older export files, so old data is never rejected or destroyed: where
  present it must be a string of at most 300 characters, preserved unchanged,
  never displayed, never editable and never used by any calculation. A
  non-string value or an over-limit length is still rejected with
  `CONTENT_LIMIT`/field-type errors — never silently truncated. No interface or
  import path can create or edit it.
- Content limits (engineering defaults, adjustable by the owner without a
  specification change other than this table): notes ≤ 2,000 characters;
  custom
  symptom name ≤ 60 characters, 1–12 custom symptoms per day; symptom and mood
  selections from the known sets or the custom channel; a day's record total size
  ≤ 16 KB.
- Boundary consistency: an end assertion must not precede the start it closes —
  rejected explicitly at entry time with both dates named.
- Two explicit starts close together are **allowed** (short intervals are real
  physiology and are the user's data); they form a short interval, not an error.

**Boundary precision (D-19, WO-01C):** the schema distinguishes exact
and approximate assertions per boundary (`menstrualStart` /
`menstrualStartApprox`, `menstrualEnd` / `menstrualEndApprox`;
`docs/DOMAIN-MODEL.md` §3.7, §6):

- `menstrualStartApprox` / `menstrualEndApprox`, where present, must be `true`
  (the same presence-flag shape as the exact fields); any other value is rejected
  (`FIELD_TYPE`), never coerced.
- An exact and an approximate assertion of the **same boundary on the same date**
  are mutually exclusive: a record carrying both `menstrualStart` and
  `menstrualStartApprox` (or `menstrualEnd` and `menstrualEndApprox`) is rejected
  with `BOUNDARY_PRECISION_CONFLICT` — the user must state one knowledge state,
  not both. (Exact and approximate assertions of **different** boundaries may
  coexist on one record, e.g. an exact end with no start claim.)
- A recovery answer supplying a date **later than the recording date that
  triggered the question** is rejected with `START_AFTER_OBSERVATION`; a date
  equal to the recording date resolves, after an explicit confirmation, to the
  "started today" path (exact start on that date).
- An approximate assertion is never silently converted to an exact one (or the
  reverse); the only path between them is an explicit user correction. An import
  or merge that would replace an existing exact assertion with an approximate one
  is rejected unless the user explicitly confirms the correction; the default is
  refusal, never silent downgrade.
- Precision flags never affect the *validity* of the underlying observation: a
  record with an approximate boundary is a valid record; only its calculation
  eligibility changes (inert, D-19).

## 4. Duplicate dates (D-04)

- The record store is keyed by date. A create that targets an existing date is
  rejected: `"A record for 2026-11-02 already exists. Open it to edit it, or
  choose another date."` No last-write-wins, no overwrite without an explicit
  edit intent.
- An edit is always scoped to the existing record for that date; it cannot create
  a second record.
- Import (below) reports every duplicate with its date and the action taken.

## 5. Import validation pipeline (specified now; implemented in a later stage)

Order of operations — nothing is written to the store until every step passes:

1. **File-level:** file type and extension; size limit (≤ 10 MB, engineering
   default; enforced under WO-03C, IR-02, as 10 × 1024 × 1024 = 10,485,760 bytes
   before the file is read, parsed or validated, in the interface and in the
   import parser; a file exactly at the limit is accepted and one byte above is
   rejected, so an oversized malformed file is rejected for its size only);
   parseable envelope.
2. **Envelope:** schema version present and supported (a future version is
   rejected with "exported by a newer version" guidance); format version recorded;
   no unexpected top-level fields.
3. **Record-level:** every record passes the same validation as §2–§4
   (dates, enums, limits, boundary consistency). The validator reports
   *all* failures, not just the first.
4. **Duplicate resolution:** duplicates against existing records are listed
   explicitly. In **merge** mode (the recommended default), existing records are
   kept, imported duplicates are skipped, and the summary lists each skipped date.
   In **replace** mode, the entire record set is swapped after an explicit
   destructive confirmation; a snapshot of the previous set is taken first.
5. **Atomicity:** the import either completes or leaves the store untouched.
   A half-imported dataset is never left behind.
6. **Preview:** the user sees what will be added, skipped or replaced before
   confirming.
7. **Trust boundary:** imported content is data, never instructions. It is never
   executed; no field is interpreted as code, URL or command.

Imported malformed data is never silently repaired (D-04): a record that fails
validation fails the import with a specific message, and the user decides what to
do.

## 6. Conflict and coexistence rules

Observations, classifications and boundary assertions coexist by design:

- An observation and a classification on the same date: normal, both retained.
- A classification without a start or end: normal — an incomplete menstrual
  observation, or the classified days of an open period (see the domain model
  §3.6; the former WO-01/01A term "partial period" is unified into these
  lifecycle states).
- A start assertion on a date that also has a menstrual classification and flow:
  normal, and calculation-eligible (D-14). With no eligible end assertion yet, the
  record is an open period: eligible for cycle-start calculations, excluded from
  duration statistics (D-15).
- An end assertion on a menstrual-classified date with no start assertion on the
  observation: normal — an end-only observation. Retained and displayed; never an
  anchor; never a completed period on its own (D-15). Its end may complete a
  previously started period.
- A start or end assertion on an **unclassified** observation, or on a date with no
  bleeding observation: **pending** — valid, retained, displayed, and inert for
  calculations until the classification is made. Not an error; the interface may
  offer (never require) completing the classification.
- A start or end assertion on an observation explicitly classified
  **non-menstrual**: **classification/boundary conflict** — accepted into the store
  (never silently deleted) but flagged as *conflicted*; the affected boundary
  anchors nothing and the app says so in plain language until the user corrects
  the record.
- An end assertion before its start: **rejected** (contradictory explicit
  statements).
- **Overlapping completed periods** (a start before the previous completed period
  ends): accepted into the store — never silently deleted — but flagged as
  *conflicted*; the affected intervals and durations are excluded from statistics
  until the user corrects the records, and the app says so in plain language.
  (Engineering default: preserve first, compute only from consistent data.)
- Reminder dismissals, ignored follow-ups and
  the boundary-confirmation answers ("it started earlier", "I don't remember",
  "it's continuing", "I'm not sure") never produce, alter or delete any of the
  above states: reminder and interaction state lives in the preference store, not
  in records (`docs/REMINDER-SPEC.md` §5–6, `docs/DOMAIN-MODEL.md` §5.2).

**Validation errors versus unresolved relationships (WO-01C, D-24).**
The rules above mix two distinct categories, which the application must also
distinguish in its behaviour and messaging:

| Category | Meaning | Handling |
|---|---|---|
| **Validation error** | The input contradicts itself or a structural rule (bad date format, invalid enum, duplicate create, `END_BEFORE_START`, `START_AFTER_OBSERVATION`, `BOUNDARY_PRECISION_CONFLICT`) | Rejected at the input boundary with an actionable error; nothing is written; the user is invited to correct the input |
| **Unresolved relationship** | Every observation and assertion is individually valid, but their mutual relationships are contradictory or ambiguous (recovered start inside an existing period, overlapping completed periods, a new start while an earlier period is open with an ambiguous end, an assertion that cannot be unambiguously associated with a period) | **Retained** in the store, flagged as `conflicted`/`ASSOCIATION_AMBIGUOUS`, excluded from the affected statistics until the user resolves them, and surfaced with a plain-language clarification prompt (never a blocking error) |

**WO-01C conflict rules (D-24).** For each case, the application
preserves the observations and asks the user to clarify; it never silently
closes an earlier period, moves a boundary, discards an observation, or picks a
convenient interpretation:

- **A new confirmed start while a previous period remains open:** valid (two open
  periods coexist; `docs/LIFECYCLE-EXAMPLES.md` LC-09). The earlier period is
  **never auto-closed**. The application may present its resolution opportunity
  — "Your previous period that started {S1} has no recorded end. Do you remember
  when it ended?" — once, at the event or via the standard end-question pacing;
  answering is optional. Supplying an end E < S2 completes the earlier period
  normally; E ≥ S2 creates the overlapping case below.
- **Two periods whose boundaries overlap** (overlapping completed periods, or a
  recovered end that would overlap a later period): both retained, both flagged
  `conflicted`, both excluded from duration statistics and their affected
  intervals excluded from the estimate window until the user corrects one of
  them (the pre-existing engineering default, now exercised by BC-18/BC-19).
- **A recovered historical start that conflicts with an existing start** — the
  recovered date falls strictly inside an existing completed period's
  [start, end] range: the new assertion is retained with its provenance and
  flagged `conflicted` together with the affected completed-period
  association. While the conflict is unresolved the original pairing is
  **preserved**: the existing end continues to close the original start —
  detection never re-pairs the end to the recovered start, never leaves the
  original start open, and never forms a second completed period from the
  recovered assertion; the recovered start pairs with nothing and anchors
  nothing (no interval, no cycle-day change, no estimate influence). The
  affected pairing is excluded from duration statistics and the intervals
  anchored at the flagged starts are excluded from the estimate window. No
  validation or calculation routine resolves the conflict as a side effect —
  detection, flagging, user resolution and recalculation are distinct
  operations. Only the user's explicit resolution — correct the recovered
  date, remove the assertion, or reclassify the observation (the three
  options of this section; none is selected for the user) — permits
  reassociation or reclassification of the affected records, after which
  every derived value recomputes from the resolved records
  (`docs/LIFECYCLE-EXAMPLES.md` BC-19). The original start is
  never silently moved or deleted.
- **An end date preceding its associated start:** rejected (`END_BEFORE_START`)
  at entry time — a contradictory explicit statement, not an unresolved
  relationship.
- **A user changing an exact date to another exact date:** a normal edit; the
  record re-validates and everything derived recomputes. If the new date would
  create an unresolved relationship (the rows above), it is flagged, not
  refused, and not silently accepted into statistics.
- **A user correcting an approximate date to an exact date:** a normal, explicit
  correction; the boundary is promoted to exact eligibility and every derived
  value recomputes (Example P; never a silent conversion).
- **Multiple observations on the same date:** one record per date (D-04) — a
  second create for the date is rejected (`DUPLICATE_DATE`); recording more
  information for that day is an edit of the same record. The start question is
  not re-asked for a date that already carries a start assertion, and same-day
  entries never spawn a second period.
- **A boundary that cannot be unambiguously associated with a period** (the
  deterministic pairing of `docs/DOMAIN-MODEL.md` §4.2 would close a different
  period than the one the user's answer or edit context refers to): the
  assertion is retained and flagged `ASSOCIATION_AMBIGUOUS`; it stays
  calculation-inert; the interface asks which period it belongs to; nothing is
  auto-paired away from the user's context.

## 7. Error taxonomy

Machine-readable codes with human messages (message text is indicative; the codes
are the contract):

| Code | Meaning | Message example |
|---|---|---|
| `DATE_FORMAT` | Not `YYYY-MM-DD` | "Enter the date as YYYY-MM-DD." |
| `DATE_CALENDAR` | Not a real calendar date | "2027-02-29 is not a real date (2027 is not a leap year)." |
| `DATE_YEAR_RANGE` | Before 1900 | "Dates before 1900 are not supported." |
| `DATE_FUTURE` | After today | "Records can't be in the future — today is {today}." |
| `DUPLICATE_DATE` | Create on an existing date | "A record for {date} already exists." |
| `END_BEFORE_START` | Contradictory boundaries | "The end {end} is before the start {start}." |
| `START_AFTER_OBSERVATION` | Recovery date after the recording that asked | "The start can't be after the day you recorded the observation." |
| `BOUNDARY_PRECISION_CONFLICT` | Exact and approximate flags for the same boundary | "This day has both an exact and an approximate period-{start/end} claim — choose one." |
| `ENUM_INVALID` | Unknown enum value | "'{value}' is not a valid classification — expected unclassified, menstrual or non-menstrual." |
| `CONTENT_LIMIT` | Over a size limit | "Notes are limited to 2,000 characters." |
| `IMPORT_ENVELOPE` | Bad file/version | "This file isn't a Gekkabijin export (unknown schema version)." |
| `IMPORT_RECORD` | A record failed validation | "Record {n} ({date}) failed: {reason}." |
| `STORAGE_*` | Repository failures (quota, unavailable, corrupted) | Defined with the persistence stage |

Flags (retained-but-held states, not errors): `conflicted` — an unresolved
boundary relationship (overlap, recovered-start conflict; §6);
`ASSOCIATION_AMBIGUOUS` — a boundary whose target period is ambiguous (§6). Both
are cleared only by an explicit user resolution.

Every error is actionable: it names what to fix and how.

## 8. Migration validation (specified now; implemented with persistence)

- Migrations run inside the versioned schema; a store written by an older version
   is upgraded explicitly, never implicitly reinterpreted.
- A snapshot is taken before any destructive migration step; failure aborts and
   restores.
- Records that fail validation during migration are quarantined and reported, not
   silently dropped or repaired.

## 9. Baseline gaps found (to be closed by the domain stage)

- `parseISODate` accepts anything; `NaN-NaN-NaN` can become a record key.
- No duplicate-date handling anywhere: the demo state map silently overwrites on
  date collision.
- No enum or content-limit validation on saving a demo entry.
- Import does not exist yet.

## 10. Traceability

- Test cases for every rule above: `docs/TEST-PLAN.md` §3.
- Date semantics and year boundaries: `docs/CALCULATION-SPEC.md` §2.
- Record and store shapes, boundary precision: `docs/DOMAIN-MODEL.md` §3.7, §6.
- Lifecycle states, end-only and open-period rules: `docs/DOMAIN-MODEL.md` §3.6, §5.1.
- Legacy `medicationContext` compatibility and the D-18 revision: `docs/HEALTH-GUIDANCE.md` §2.
- Validated example record sets: `docs/LIFECYCLE-EXAMPLES.md` (LC-01…LC-20 and
  the WO-01C boundary-confirmation examples BC-01…BC-24).
- Reminder-state privacy and preference-store rules: `docs/REMINDER-SPEC.md`.
