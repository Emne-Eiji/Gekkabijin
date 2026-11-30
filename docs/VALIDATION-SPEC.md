# Gekkabijin — Validation Specification

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/VALIDATION-SPEC.md
**Stage:** A (WO-01, corrected by WO-01A) — specification only; no implementation is authorized by this document
**Status:** Stage A audit corrections applied (WO-01A); awaiting product-owner acceptance
**Governing decisions:** D-04 (owner-approved in WO-01); D-13, D-14 (owner-approved in WO-01A)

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
  association with a `menstrual` classification on the same date (D-14;
  `docs/DOMAIN-MODEL.md` §3.3–3.4). No validation rule may infer or repair a
  classification, and no rule may reject a record merely because a boundary
  assertion is pending.
- Content limits (engineering defaults, adjustable by the owner without a
  specification change other than this table): notes ≤ 2,000 characters; custom
  symptom name ≤ 60 characters, 1–12 custom symptoms per day; symptom and mood
  selections from the known sets or the custom channel; a day's record total size
  ≤ 16 KB.
- Boundary consistency: an end assertion must not precede the start it closes —
  rejected explicitly at entry time with both dates named.
- Two explicit starts close together are **allowed** (short intervals are real
  physiology and are the user's data); they form a short interval, not an error.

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
   default); parseable envelope.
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
- A classification without a start or end: normal (partial period; see the domain
  model).
- A start assertion on a date that also has a menstrual classification and flow:
  normal, and calculation-eligible (D-14).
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
- **Overlapping confirmed periods** (a start before the previous confirmed period
  ends): accepted into the store — never silently deleted — but flagged as
  *conflicted*; the affected intervals and durations are excluded from statistics
  until the user corrects the records, and the app says so in plain language.
  (Engineering default: preserve first, compute only from consistent data.)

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
| `ENUM_INVALID` | Unknown enum value | "'{value}' is not a valid classification — expected unclassified, menstrual or non-menstrual." |
| `CONTENT_LIMIT` | Over a size limit | "Notes are limited to 2,000 characters." |
| `IMPORT_ENVELOPE` | Bad file/version | "This file isn't a Gekkabijin export (unknown schema version)." |
| `IMPORT_RECORD` | A record failed validation | "Record {n} ({date}) failed: {reason}." |
| `STORAGE_*` | Repository failures (quota, unavailable, corrupted) | Defined with the persistence stage |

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
- Record and store shapes: `docs/DOMAIN-MODEL.md` §6.
