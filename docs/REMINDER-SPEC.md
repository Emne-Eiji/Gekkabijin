# Gekkabijin — Reminder, Confirmation-Question and Follow-Up Lifecycle Specification

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/REMINDER-SPEC.md
**Stage:** A (WO-01B work package 2, extended by WO-01C) — specification only; no reminder, notification, question or scheduling implementation is authorized by this document
**Status:** Stage A specification with the WO-01C boundary-confirmation and event-driven follow-up rules applied; awaiting product-owner acceptance
**Governing decisions:** D-16 (approved in WO-01B); D-13, D-14 (WO-01A); D-02, D-05, D-08 (WO-01); lifecycle states per D-15 (`docs/DOMAIN-MODEL.md` §3.6); boundary precision per D-19 and the confirmation-question lifecycle per D-20…D-22, D-25 (proposed in WO-01C, awaiting owner acceptance)

---

## 1. Purpose and scope

The application should help users complete records without making journaling
burdensome or coercive. This document specifies:

1. The **boundary-confirmation questions** (WO-01C): the explicit start and end
   questions the application asks so that users can state period boundaries at
   the moment they can most usefully do so — and the follow-up policy that
   recovers missing boundary information without repetition, pressure, or
   fabrication.
2. The **catch-up follow-ups** (WO-01B): the gentle calendar-window follow-ups
   for records whose questions were never answered.
3. The guarantees every question and follow-up must obey: optional,
   non-blocking, notification-independent, and never writing a record.

**Questions and reminders must be optional, non-blocking, and based on explicit
recorded dates plus explicit user answers.** Nothing in this document authorizes
implementation: no question, reminder, browser-notification or scheduling code,
and no service-worker changes. The twenty WO-01B lifecycle scenarios
(`docs/LIFECYCLE-EXAMPLES.md` LC-13, LC-14, LC-17, LC-18, LC-19) and the
twenty-four WO-01C boundary-confirmation scenarios (BC-01…BC-24) exercise this
specification; both are mirrored and asserted in
`scripts/verify-spec-examples.mjs`.

## 2. Principles

1. **Optional and non-blocking.** A user is never required to answer a
   follow-up to continue using the application; no feature, screen or save
   action is ever gated on a follow-up answer. A question may accompany a save
   flow but never blocks it.
2. **Based on explicit recorded dates and explicit answers.** A follow-up may
   only be derived from dates that exist in the user's records and from answers
   the user actually gave. A missing journal day generates nothing; a derived
   value generates nothing; an estimate never generates a reminder.
3. **Questions never write records.** Reminders never write records (D-16), and
   the confirmation questions inherit the same rule (D-22): no follow-up or
   question creates, edits or removes an observation, classification, boundary
   assertion, flow value or any other record field — ever
   (`docs/DOMAIN-MODEL.md` §8). The only things an interaction writes are its
   own state (answers, presentations, dismissals) in the preference store. A
   record changes only through the user's explicit action.
4. **Notification-independent.** The in-app follow-up is the always-available
   channel. Browser notifications (or a PWA notification channel) are an
   optional enhancement; if the permission is unavailable, declined or never
   requested, the product behaves identically.
5. **Local-first.** No backend, account, cloud service or transmission of
   personal records is involved in any reminder behaviour; any notification
   scheduling happens on the device.
6. **Derived and reproducible.** Follow-up eligibility is a pure function of
   (records, interaction state, today). It is recomputed like every other
   derived value and is never stored in a `DayRecord`
   (`docs/DOMAIN-MODEL.md` §5.2).
7. **Gentle tone.** Question language asks whether the user *knows* something
   and never pressures a guess ("If you know when it began…" not "When did it
   begin?"). "I don't remember", "I'm not sure", and skipping are always valid
   answers.
8. **Completeness only.** Follow-ups concern record completeness. No reminder
   is derived from estimates, cycle statistics, or any medical interpretation
   of the data.
9. **Event-driven first (WO-01C, D-21/D-22 — proposed).** Boundary questions
   prefer journal events — recording, editing or classifying an observation —
   over calendar timers. The calendar windows of §4 are backstops for questions
   that no journal event has answered, not the primary mechanism.
10. **One question, one state (WO-01C, D-22 — proposed).** Each question for
    each period has exactly one interaction state, keyed by (period, question,
    epoch). A question presented anywhere (event card, catch-up, notification
    mirror) is the *same* presentation counted once; the application never
    asks the same question in multiple places at once.

## 3. The boundary-confirmation questions (WO-01C)

### 3.1 The start-confirmation question (D-20 — proposed)

**When.** Presented at the moment a bleeding observation is classified
`menstrual` (at creation, or at the edit that sets the classification) — a
journal event — provided that:

- the date does not already carry a start assertion (exact or approximate);
- the day is not a continuation of a known-open period: an open period exists
  whose start ≤ the date and whose recorded episode the date continues (the
  date is within the episode's recorded run, or exactly one day after its last
  recorded day);
- the question has not already been answered for this period, or its retry
  budget (below) is exhausted.

A date carrying a start assertion never re-asks; a same-date duplicate
observation is an edit of the same record (D-04) and never re-asks.

**Wording.**

> **"Is today the first day of your period?"**

**Answers and effects.**

| Answer | Effect on records | Effect on interaction state |
|---|---|---|
| **"Yes, it started today."** | Creates an exact start assertion on the recorded date (`docs/DOMAIN-MODEL.md` §3.3); the period becomes start-confirmed and open (lifecycle state C) | The start question is permanently suppressed for that period; the end-question lifecycle (§3.3) begins |
| **"No, it started earlier."** | Nothing yet — the start-recovery question (§3.2) is presented **immediately**, in the same interaction; it is never deferred to a later reminder | The "started earlier" answer is recorded, keyed to this episode/period |
| **"I'm not sure."** | Nothing — no assertion is created, and the user is never forced to guess | The question is not repeated at this event; exactly one later opportunity (a retry) is retained for the same period, presented at the next eligible journal event (§3.4); afterwards the question is suppressed for the period |

Dismissal or skipping the card behaves exactly like "I'm not sure" for pacing
purposes (one later opportunity), and — as always — the user may mark a start
directly on the record at any time; that is a user-initiated edit, not an
answer.

### 3.2 The start-recovery question (D-20 — proposed)

**When.** Presented **immediately** after the answer "No, it started earlier"
— in the same interaction, never deferred to a later reminder (the moment the
user just said "earlier" is the moment they are thinking about it).

**Wording.**

> **"Do you remember when your period started?"**
>
> If you remember the date, adding it can help keep your cycle history
> accurate. An approximate date is also useful, and it's fine if you don't
> remember.

**Answers and effects.**

| Answer | Effect on records | Effect on interaction state |
|---|---|---|
| **An exact date** | Creates an exact start assertion on the entered date (validated: a real calendar date on or before the recording date — a later date is rejected `START_AFTER_OBSERVATION`, and the same date resolves to "started today" after an explicit confirm). If the entered date carries no bleeding observation, the assertion is pending until the user records and classifies that day (D-14); the interface may offer, never require, completing it | The start question is permanently suppressed for that period; the end-question lifecycle begins (pacing measured from the recovered start) |
| **An approximate date** | Creates an approximate start assertion on the entered date (`menstrualStartApprox`, D-19 — retained, displayed with its qualifier, never a calculation input) | As above: suppressed; the period is open-but-approximately-started; the end question follows the standard lifecycle |
| **"I don't remember."** | **Nothing is created** — the observation is retained without a fabricated start | The recovery question is **permanently suppressed** for that period; it is never asked again (the record stays in its lifecycle state; state A/B presentation and the §4 catch-ups apply) |

The recovery question is asked at most once per period (plus the immediate
follow-up above); after "I don't remember" it is never repeated, and the
catch-up content of §4.1 must not re-invite a start date for that period
(the end question may still be asked per its own pacing).

### 3.3 The end-confirmation question (D-21 — proposed)

**Who gets it.** An **open period** (exact start confirmed, no exact end —
lifecycle state C), and — with the adjusted pacing below — a boundary-less
menstrual episode (lifecycle state A) **once it has at least two recorded
menstrual-classified days**. An end-only record (state B) does not receive this
question: its end is already known, and its open question is the start-recovery
question (§3.2, §4.3).

**Wording.**

> **"Is today the last day of your period?"**

**Answers and effects.**

| Answer | Effect on records | Effect on interaction state |
|---|---|---|
| **"Yes, today is the last day."** | Creates an exact end assertion on the recorded date; the period closes when the association is unambiguous (the §4.2 pairing of `docs/DOMAIN-MODEL.md`; otherwise the assertion is flagged `ASSOCIATION_AMBIGUOUS` and held for clarification); the completed period becomes eligible for duration statistics, subject to every existing validation rule | The end question is **permanently suppressed** for that completed period — it is never asked again |
| **"No, my period is continuing."** | **No assertion** | The answer is recorded as interaction state (`continuing`) associated with that period; the next end enquiry is deferred (pacing rules below); the answer itself never alters the record |
| **"I'm not sure."** | **No assertion** | Recorded as `unsure`; same pacing as `continuing` (the states are stored distinctly — an unsure user did not affirm continuation) |

**Pacing rules (all values engineering defaults the owner may adjust; the
initial threshold is assessed in §3.3.1).** An end enquiry for a period is
*eligible* for presentation at a given opportunity only when every rule holds:

- **P1 — Not premature.** The first end enquiry for a period is presented no
  earlier than **three full days after the confirmed start** (eligible first
  date = start + 3). For records **without a known start**, the application
  does not pretend to know how long the period has lasted: pacing is measured
  from **the episode's earliest recorded day** (eligible first date = first
  recorded day + 3) and requires at least two recorded menstrual-classified
  days in the episode — a measure of *recording history*, never a claim about
  period length.
- **P2 — Spacing after a non-terminal answer or presentation.** After an
  answer (`continuing`, `unsure`) or an unanswered presentation on date D, the
  next enquiry is presented no earlier than **D + 2**, and only at a new
  opportunity (§3.4). The question is never repeated at the very next bleeding
  entry, and never on every subsequent entry.
- **P3 — Cap.** At most **three presentations** of the end question per period
  per epoch (an epoch is the period's creation, or a later user edit that
  changes its boundary values and leaves it still open). Three is also the
  lifetime cap per period across epochs. Answering "Yes, today is the last
  day" (or any closing of the period) ends all end enquiries for it.
- **P4 — Not while a relationship conflict is unresolved.** If the period is
  flagged `conflicted` or `ASSOCIATION_AMBIGUOUS` (`docs/VALIDATION-SPEC.md`
  §6), the generic end question is suppressed; the conflict-resolution prompt
  takes its place (§6).

**What "the recorded date" means.** The end question is anchored to the date
of the journal event that presents it (the day the user is recording or
reviewing), never to a timer.

### 3.3.1 Assessment of the three-day initial threshold (required by WO-01C §6.1)

The threshold is **clear and testable**: a single date comparison (event date ≥
start + 3) with no ambiguity, verifiable mechanically (BC-08) and stable under
travel/DST because it is pure calendar arithmetic. Its rationale is
interaction pacing only, **not a medical rule about normal period duration**:
the earliest phase of a period is when "is it over?" is least likely to be
answerable and most likely to be repetitive if asked alongside consecutive
daily entries; three days is the minimum spacing that avoids interrupting the
most common consecutive-recording pattern while still reaching the question
within the first week via the calendar backstop (§4.2). The value is an
engineering default the owner may adjust without a product-decision change.

### 3.4 Opportunities, priority and single-surface presentation

**A relevant journal event** is: the creation or edit of a bleeding
observation (in particular its classification), or an explicit user action on
a period's record detail. Opening the app alone is **not** an event (it can
only present already-due backstops); a non-bleeding journal entry is not an
event for boundary questions.

**Event-driven opportunity (preferred).** When a relevant journal event
occurs, the application evaluates all question eligibility and may present
**at most one** boundary question at that event, in this priority order:

1. a **conflict-resolution prompt** (a new start while an earlier period
   remains open, or another flagged relationship conflict — §6);
2. the **start question** (§3.1) for the observation being recorded;
3. the **end question** (§3.3) for the most relevant open period (the one the
   event's date belongs to, or the most recent open period);
4. a **catch-up** (§4) that is due and has not been presented this epoch.

**Calendar backstop.** If no journal event answers a question, the §4 windows
present it once at the next application open. A backstop presentation is
suppressed for an epoch once any presentation of that question has already
occurred in that epoch (no double-asking across channels), and it always
respects the same caps and suppressions.

**Multiple places, one question.** Presentation state is shared across every
surface (event card, Today-view catch-up list, notification mirror): marking a
question presented or answered anywhere updates the single interaction state,
so the user is never asked the same question twice by two surfaces.

## 4. Catch-up follow-ups (WO-01B windows, retained as backstops)

### 4.1 Follow-up after a menstrual observation with no start and no end (lifecycle state A)

- **Eligibility:** an observed episode of menstrual-classified days with no
  associated start assertion and no associated end assertion
  (`docs/DOMAIN-MODEL.md` §3.6 state A).
- **Timing:** approximately 4–7 days after the relevant observation. The
  follow-up window opens four local calendar days after the episode's last
  recorded day and closes seven local calendar days after it. The timing values
  are engineering defaults the owner may adjust (D-16).
- **If the application is not opened during the window:** the follow-up is
  offered once, at the next application open. It is not lost, and it is never
  backfilled as multiple notifications.
- **Content:** asks whether the bleeding continued, ended, or was a single-day
  occurrence; offers the user an opportunity to provide a known start or end
  date. **Content composition (WO-01C):** after the recovery question was
  answered "I don't remember" for that period, the start sub-content is
  suppressed — the catch-up then concerns the end only and must not re-invite
  a start date. Answering is never required, and the follow-up itself never
  creates a boundary assertion — only the user's explicit action does.
- **Single-day events:** a single-day menstrual observation with no known
  boundaries is displayed with a neutral label such as "menstrual observation —
  start and end unknown". It is **not** automatically described as menstrual
  spotting, and the recorded flow value is never changed automatically: flow
  intensity and period-boundary certainty are different pieces of information.
  If the user explicitly recorded `spotting` flow, that is preserved exactly.
- **If the user ignores the reminder:** the original observation is retained
  with its explicit classification; both boundaries stay unknown; it remains an
  incomplete menstrual observation; no completed period is created silently; no
  cycle-start anchor is manufactured. Nothing changes except that the follow-up
  is not asked again (per §5).
- **Medication question:** after a single-day menstrual observation or an
  incomplete observation, the optional medication/contraception context
  question of `docs/HEALTH-GUIDANCE.md` §2 may accompany this follow-up
  (once, dismissible, never required).

### 4.2 Check-in for an open period (lifecycle state C — start known, end unknown)

- **Eligibility:** an eligible exact start assertion with no eligible exact end
  assertion — an active, open menstrual-period record — whose end question has
  not already been answered or presented this epoch (§3.4 backstop rule).
- **Timing:** the **calendar backstop** of the end question: approximately
  seven local calendar days after the start date (engineering default,
  owner-adjustable). Journal events at or after start + 3 that satisfy the
  pacing rules are the preferred, earlier opportunities (§3.3).
- **Content:** asks whether the bleeding has ended. The user may record an end
  date, correct an earlier end date, or indicate that it is still ongoing —
  the same logical question as §3.3 ("Is today the last day of your period?",
  presented in the check-in wording). No answer is required.
- **If the user ignores the reminder:** the eligible start remains a valid
  cycle-start anchor; the record stays excluded from period-duration
  statistics; no end assertion is created; the application does not assume the
  bleeding continued for seven days; it does not infer an end date from the
  reminder date; it does not calculate a duration from the incomplete period.
  The record remains open until the user supplies an eligible end assertion or
  corrects the record. The start's cycle-start eligibility is unaffected.
- **Visible state:** while open, the record carries the open-period visual
  treatment (`docs/VISUAL-STATES.md` §3.2), independent of any follow-up.

### 4.3 Optional question after an end-only observation (lifecycle state B)

- **Eligibility:** an episode whose only boundary assertion is an associated
  exact end (start unknown) whose recovery question has not been answered
  "I don't remember" (which suppresses it permanently, §3.2).
- **Timing:** may accompany the same 4–7-day window after the recorded end
  date.
- **Content:** a gentle follow-up may ask whether the user knows when the
  bleeding began. It must not pressure the user to guess. No start date is
  manufactured from the answer; only an explicit user-recorded start assertion
  changes the state (and derived information is recomputed after the
  correction). While an unresolved end-only observation exists, the historical
  start-based estimate remains available and unchanged whenever the D-02
  threshold is met (`docs/CALCULATION-SPEC.md` §5.8) — the question is never
  framed as needed to "restore" an estimate.

### 4.4 No follow-up for other record kinds

Unclassified bleeding, explicitly non-menstrual bleeding, journal-only days and
missing days never generate follow-ups under this specification. (A pending or
conflicted boundary assertion may be surfaced by its own validation/flag
presentation — `docs/VALIDATION-SPEC.md` §6 — which is not a reminder and
creates nothing.) Completed periods (state D) generate no follow-up.

## 5. Reminder and interaction state model

Each question and follow-up moves through derived states:

| State | Meaning |
|---|---|
| ineligible | No record state supports it (or its window has not opened / pacing not satisfied) |
| due | The window or event opportunity has opened and the question is neither answered, dismissed nor superseded |
| presented | Shown to the user (in-app, and optionally via a browser notification) — one shared counter per (period, question, epoch) across all surfaces |
| answered | The user gave an answer; a *terminal* answer ("Yes, it started today", "Yes, today is the last day", an exact/approximate recovered date, "I don't remember") ends the question for that period; a *non-terminal* answer ("No, it started earlier", "No, my period is continuing", "I'm not sure") records interaction state and applies pacing |
| dismissed | The user explicitly dismissed it; recorded in the preference store keyed by (observation, follow-up type, epoch); never re-presented for that epoch |
| superseded | The user edited the records such that eligibility changed; the old follow-up disappears, and new eligibility may schedule at most one further follow-up (new epoch) |

**The eight interaction situations the model must distinguish (WO-01C §6):**

| # | Situation | Interaction state stored | Effect on questions |
|---|---|---|---|
| 1 | No boundary information supplied | `not-asked` or `asked-pending` for the start question | Start question eligible (once, plus one retry); end question eligible per P1 unknown-start pacing |
| 2 | Start confirmed, end unknown | start: `answered-terminal` | End question runs its full lifecycle (§3.3) |
| 3 | End confirmed, start unknown | end: `answered-terminal` (completed or end-only) | Recovery question eligible once, unless suppressed |
| 4 | User explicitly said the period is continuing | end: `answered-continuing` (with date) | End question deferred: next opportunity ≥ answer date + 2, at a new event; cap still applies |
| 5 | User does not remember a missing boundary | `answered-unknown` | That boundary's question is permanently suppressed for the period; the other boundary's question unaffected |
| 6 | User supplied an approximate historical boundary | `answered-terminal` (approximate) | Boundary question closed; approximate assertion retained and displayed; never numeric input |
| 7 | Period completed | start & end: `closed` | No questions for that period; re-opening requires an explicit correction (new epoch) |
| 8 | Conflicting or overlapping boundary information | `conflict-open` | Generic questions suppressed; the conflict-resolution prompt (§6) takes precedence |

Rules:

- **None of these states is a `DayRecord` field.** Reminder and interaction
  state is derived from records plus the preference/interaction store, which
  lives next to theme and show-estimates (`docs/DOMAIN-MODEL.md` §5.2, §6).
  Interaction entries are keyed by (period identifier, question type, epoch);
  a period identifier is its eligible start date (open periods) or its
  episode's first recorded day (unresolved records — an earlier back-fill is
  a record edit that begins a new epoch).
- **Answers never alter the classification, boundary assertions, flow or any
  other recorded content** (WO-01B §8; `docs/VALIDATION-SPEC.md` §6). A
  "continuing" or "I don't remember" answer is a hidden question state, not a
  changed record — the only record-visible effects of questions are the exact
  or approximate assertions the user explicitly confirms.
- **Deletion of the underlying records removes the derived follow-up** (no
  orphans), because eligibility is recomputed from the records.
- **Presentation counting is shared across channels** (event card, catch-up
  list, notification mirror) so the caps of §3.3 cannot be evaded by switching
  surfaces.

## 6. Behaviour rules

- **Reminder eligibility:** only from explicit recorded dates and explicit
  answers (§3, §4). Never from estimates, statistics, gaps or assumptions.
- **Timing relative to the recorded date:** pure local calendar arithmetic on
  (y, m, d) fields (`docs/CALCULATION-SPEC.md` §2.3). No timezone conversion,
  no UTC parsing of date-only strings, no wall-clock dependence beyond the
  definition of "today".
- **Event-driven preference:** a journal event (§3.4) is the preferred
  opportunity for every boundary question; the calendar windows of §4 are
  backstops. The application never invents a notification scheduler: all
  timing rules are evaluated lazily at event time or at application open, as
  deterministic functions of (records, interaction state, today).
- **Dismissal:** an explicit user action; per follow-up; never blocks or alters
  anything else; recorded in the preference store only.
- **Ignored questions:** no record changes. The presentation is counted; the
  next opportunity follows the pacing rules (≥ last presentation + 2); the cap
  (3 per period per epoch) eventually retires the question; the observation
  keeps its lifecycle state and its eligibility exactly as before.
- **Repeated-question prevention:** at most one active question per
  observation/period at any time; each question appears at most once per
  period per epoch (an epoch is: the period's creation, or a later user edit
  that changes its boundary values and leaves it still eligible); at most one
  retry for an unsure/dismissed start question; at most three end-question
  presentations per period per epoch and per lifetime (engineering defaults,
  owner-adjustable). No daily nagging, no stacking of missed windows, no
  re-asking after a terminal answer or after "I don't remember".
- **User correction after an answer or dismissal:** an edit that completes or
  closes the record removes eligibility; an edit that leaves the record
  incomplete begins a new epoch, which grants at most one backstop and re-arms
  pacing (first enquiry ≥ corrected anchor + 3; spacing ≥ last event + 2)
  while preserving the lifetime cap. Withdrawing an end (completed → open)
  re-opens the end question under a fresh epoch; changing a start date
  preserves answers not tied to the changed value.
- **A new period recorded while an earlier one remains open:** the earlier
  period is never auto-closed. The event may present the earlier period's
  resolution prompt — "Your previous period that started {S1} has no recorded
  end. Do you remember when it ended?" — once, with the options: supply the
  end date (validated: `END_BEFORE_START` and the overlap rules of
  `docs/VALIDATION-SPEC.md` §6), correct the new start (it was a continuation
  day, not a new period), or leave it unresolved (both records retained; the
  earlier period stays open and eligible to anchor). Two open periods remain
  a valid state (LC-09); the interval between their starts forms normally.
- **Conflicts:** while a relationship conflict is unresolved, its
  conflict-resolution prompt takes priority over generic questions for the
  affected periods (§3.4); the affected statistics stay excluded
  (`docs/VALIDATION-SPEC.md` §6). Resolution is always the user's explicit
  act.
- **Time-zone and local-date handling:** "today" is the device's local
  calendar date (`docs/CALCULATION-SPEC.md` §2.2); record dates never move;
  follow-up windows are computed from record dates, so travel never shifts a
  follow-up's basis.
- **Behaviour when the user has not opened the application for several days:**
  follow-ups that became due in the missed period are presented once, at the
  next open, in chronological order, as a single calm in-app list — never as a
  queue of repeated notifications. Nothing is inferred about the missed days.
- **Behaviour when the observation is edited or deleted:** eligibility and
  state are recomputed from the new records (§5). A deleted observation leaves
  no follow-up behind.
- **Presentation tone:** follow-ups appear as calm, dismissible, in-app
  elements (for example, one card in the Today view), never as intrusive
  notifications-by-default, badges, sounds or urgency patterns. See §8 and
  `docs/VISUAL-STATES.md` §4. This is a presentation requirement, not an
  authorization to implement UI now.
- **Privacy:** follow-up content reveals record-derived information only
  on-device; no follow-up information is transmitted, logged remotely, or
  included in URLs (D-07/P-05).

## 7. Notifications and channels (D-25 — proposed in WO-01C)

- **In-app is the contract.** The in-app follow-up (event card or catch-up
  list) is the always-available channel; every requirement of this document
  holds with browser notifications never enabled (LC-18, BC-23).
- **Permission is never a precondition.** Notification permission must not be
  requested merely to make ordinary journal interactions work; no journaling
  flow, question, or save action is ever gated on the permission; declining
  changes nothing, and the permission is never re-prompted repetitively.
- **Lock-screen privacy.** No notification may disclose sensitive journal
  details on a lock screen or any surface visible while the device is locked.
  Default notification content is the application name alone (for example,
  "Gekkabijin"); it never contains dates, cycle days, bleeding words, question
  text, or any journal-derived detail. Any richer notification content is a
  separate owner decision with a privacy review (D-25).
- **Notifications mirror; they never act.** A browser notification may mirror
  an in-app follow-up where available and permitted, but never creates,
  edits or removes a record, and never counts as an answer.
- **No badges.** No persistent or repetitive notification badges are used for
  unresolved optional questions; a badge implies pressure that the product
  must not apply.
- **Implementation honesty.** If a browser or PWA limitation affects delivery
  precision (for example, no delivery while the application is closed, or
  operating-system batching), that is an implementation constraint to document
  for a later implementation decision — the user-facing requirement (the
  in-app follow-up at next open) always holds.

## 8. Tone and user welfare (WO-01C §10)

The product should encourage careful record-keeping and help users recover
useful information. It must never:

- shame users for forgetting to record something;
- suggest they have done something wrong;
- repeatedly interrupt them;
- infer that missing information means a health problem — or that the user is
  healthy or unwell;
- diagnose, assess, or reassure users about medical conditions;
- make users feel obliged to provide information they do not remember.

Preferred communication: gentle, concise, neutral and practical; explain why
a question may be useful (the §3.2 supporting text is the model); make "I
don't remember" a valid answer; allow users to skip or dismiss any prompt;
avoid urgency unless a separately approved safety requirement exists (none is
approved). The product's responsibility is to preserve observations
accurately, calculate only what the data supports, and help users maintain
useful records. Every question's copy, like all user-facing guidance wording,
requires the medical-language review precondition (HG-04,
`docs/HEALTH-GUIDANCE.md` §5) before it reaches implementation or release.

## 9. Non-goals

- No reminder, question, notification or scheduling implementation
  (WO-01C authorizes specification work only).
- No reminders derived from estimates or cycle predictions; no
  medical-triggered alerts.
- No backend, account, cloud service, analytics or telemetry in reminder
  behaviour.
- No required answers, no blocking, no coercion, no repeated nagging, no
  badges, no lock-screen content.
- No elaborate notification scheduler: the interaction model is deliberately
  a simple, deterministic, lazily-evaluated state machine.

## 10. Traceability

- Lifecycle states and boundary precision: `docs/DOMAIN-MODEL.md` §3.6, §3.7;
  eligibility matrix: §5.1.
- Question answer effects on records (creation paths, association):
  `docs/DOMAIN-MODEL.md` §3.3, §3.4; schema: §6.
- Date semantics: `docs/CALCULATION-SPEC.md` §2; end-only historical
  estimates: §5.8 (Examples O, P).
- Validation coexistence, precision and conflict rules:
  `docs/VALIDATION-SPEC.md` §3, §6.
- Visual presentation of open/incomplete states and question surfaces:
  `docs/VISUAL-STATES.md` §3, §4.
- Validated scenarios: `docs/LIFECYCLE-EXAMPLES.md` (LC-13, LC-14, LC-17,
  LC-18, LC-19; BC-01…BC-24); the executable derivations used by the checker:
  `scripts/verify-spec-examples.mjs` (reminder and interaction sections).
- Planned tests: `docs/TEST-PLAN.md` (RM cases; BC cases).
