# Gekkabijin — Reminder and Follow-Up Lifecycle Specification

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/REMINDER-SPEC.md
**Stage:** A (WO-01B, work package 2) — specification only; no reminder, notification or scheduling implementation is authorized by this document
**Status:** Stage A specification; awaiting product-owner acceptance
**Governing decisions:** D-16 (approved in WO-01B); D-13, D-14 (WO-01A); D-02, D-05, D-08 (WO-01); lifecycle states per D-15 (`docs/DOMAIN-MODEL.md` §3.6)

---

## 1. Purpose and scope

The application should help users complete records without making journaling
burdensome or coercive. This document specifies the reminder and follow-up
lifecycle: when an optional follow-up may appear, what it may ask, what happens
when it is answered, dismissed or ignored, and the guarantees that reminders can
never violate.

**Reminders must be optional, non-blocking, and based on explicit recorded
dates.** Nothing in this document authorizes implementation (WO-01B work
package 8): no reminder implementation, no browser-notification implementation,
no scheduling code, no service-worker changes. The twenty validated scenarios
that exercise this specification are in `docs/LIFECYCLE-EXAMPLES.md` (cases 13,
14, 17, 18, 19).

## 2. Principles

1. **Optional and non-blocking.** A user is never required to answer a
   follow-up to continue using the application; no feature, screen or save
   action is ever gated on a follow-up answer.
2. **Based on explicit recorded dates.** A follow-up may only be derived from
   dates that exist in the user's records. A missing journal day generates
   nothing; a derived value generates nothing; an estimate never generates a
   reminder.
3. **Reminders never write records.** No follow-up creates, edits or removes an
   observation, classification, boundary assertion, flow value or any other
   record field — ever (D-16; `docs/DOMAIN-MODEL.md` §8). The only thing a
   dismissal writes is its own dismissal state, in the preference store.
4. **Notification-independent.** The in-app follow-up is the always-available
   channel. Browser notifications (or a PWA notification channel) are an
   optional enhancement; if the permission is unavailable, declined or never
   requested, the product behaves identically.
5. **Local-first.** No backend, account, cloud service or transmission of
   personal records is involved in any reminder behaviour; any notification
   scheduling happens on the device.
6. **Derived and reproducible.** Follow-up eligibility is a pure function of
   (records, dismissal preferences, today). It is recomputed like every other
   derived value and is never stored in a `DayRecord`
   (`docs/DOMAIN-MODEL.md` §5.2).
7. **Gentle tone.** Follow-up language asks whether the user *knows* something
   and never pressures a guess ("If you know when it began…" not "When did it
   begin?").
8. **Completeness only.** Follow-ups concern record completeness. No reminder
   is derived from estimates, cycle statistics, or any medical interpretation
   of the data.

## 3. Follow-up types

### 3.1 Follow-up after a menstrual observation with no start and no end (lifecycle state A)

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
  date. Answering is never required, and the follow-up itself never creates a
  boundary assertion — only the user's explicit action does.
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
  is not asked again (per §3.5).
- **Medication question:** after a single-day menstrual observation or an
  incomplete observation, the optional medication/contraception context
  question of `docs/HEALTH-GUIDANCE.md` §2 may accompany this follow-up
  (once, dismissible, never required).

### 3.2 Check-in for an open period (lifecycle state C — start known, end unknown)

- **Eligibility:** an eligible start assertion with no eligible end assertion —
  an active, open menstrual-period record.
- **Timing:** approximately seven local calendar days after the start date
  (engineering default, owner-adjustable).
- **Content:** asks whether the bleeding has ended. The user may record an end
  date, correct an earlier end date, or indicate that it is still ongoing. No
  answer is required.
- **If the user ignores the reminder:** the eligible start remains a valid
  cycle-start anchor; the record stays excluded from period-duration
  statistics; no end assertion is created; the application does not assume the
  bleeding continued for seven days; it does not infer an end date from the
  reminder date; it does not calculate a duration from the incomplete period.
  The record remains open until the user supplies an eligible end assertion or
  corrects the record. The start's cycle-start eligibility is unaffected.
- **Visible state:** while open, the record carries the open-period visual
  treatment (`docs/VISUAL-STATES.md` §3.2), independent of any follow-up.

### 3.3 Optional question after an end-only observation (lifecycle state B)

- **Eligibility:** an episode whose only boundary assertion is an associated
  end (start unknown).
- **Timing:** may accompany the same 4–7-day window after the recorded end
  date.
- **Content:** a gentle follow-up may ask whether the user knows when the
  bleeding began. It must not pressure the user to guess. No start date is
  manufactured from the answer; only an explicit user-recorded start assertion
  changes the state (and derived information is recomputed after the
  correction).

### 3.4 No follow-up for other record kinds

Unclassified bleeding, explicitly non-menstrual bleeding, journal-only days and
missing days never generate follow-ups under this specification. (A pending or
conflicted boundary assertion may be surfaced by its own validation/flag
presentation — `docs/VALIDATION-SPEC.md` §6 — which is not a reminder and
creates nothing.) Completed periods (state D) generate no follow-up.

## 4. Reminder state model and storage

Each follow-up moves through derived states:

| State | Meaning |
|---|---|
| ineligible | No record state supports it (or its window has not opened) |
| due | The window has opened and the follow-up is neither answered, dismissed nor superseded |
| presented | Shown to the user (in-app, and optionally via a browser notification) |
| answered | The user took the underlying action (for example, added an end date); eligibility recomputes and the follow-up disappears |
| dismissed | The user explicitly dismissed it; recorded in the preference store keyed by (observation, follow-up type, epoch); never re-presented for that epoch |
| superseded | The user edited the records such that eligibility changed; the old follow-up disappears, and new eligibility may schedule at most one further follow-up (new epoch) |

Rules:

- **None of these states is a `DayRecord` field.** Reminder state is derived
  from records plus the dismissal preferences, which live in the preferences
  store next to theme and show-estimates (`docs/DOMAIN-MODEL.md` §5.2, §6).
- **A dismissal never alters the classification, boundary assertions, flow or
  any other recorded content** (WO-01B §8; `docs/VALIDATION-SPEC.md` §6). A
  dismissed reminder is a hidden question, not a changed record.
- Deletion of the underlying records removes the derived follow-up (no
  orphans), because eligibility is recomputed from the records.

## 5. Behaviour rules

- **Reminder eligibility:** only from explicit recorded dates (§3). Never from
  estimates, statistics, gaps or assumptions.
- **Timing relative to the recorded date:** pure local calendar arithmetic on
  (y, m, d) fields (`docs/CALCULATION-SPEC.md` §2.3). No timezone conversion,
  no UTC parsing of date-only strings, no wall-clock dependence beyond the
  definition of "today".
- **Dismissal:** an explicit user action; per follow-up; never blocks or alters
  anything else; recorded in the preference store only.
- **Ignored reminders:** no record changes. The follow-up is simply not asked
  again under the frequency rules below; the observation keeps its lifecycle
  state and its eligibility exactly as before.
- **Repeated-reminder prevention:** at most one active follow-up per
  observation at any time; each follow-up type appears at most once per
  observation per epoch (an epoch is: the observation's creation, or a later
  user edit that leaves it still eligible). No daily nagging, no stacking of
  missed windows, no re-asking after dismissal within the same epoch.
  Engineering default cap: at most three follow-ups per observation across all
  epochs (owner-adjustable).
- **User correction after dismissal:** an edit that completes or closes the
  record removes eligibility; an edit that leaves the record incomplete may
  schedule at most one new follow-up (new epoch) under the cap above.
- **Time-zone and local-date handling:** "today" is the device's local
  calendar date (`docs/CALCULATION-SPEC.md` §2.2); record dates never move;
  follow-up windows are computed from record dates, so travel never shifts a
  follow-up's basis.
- **Behaviour when the user has not opened the application for several days:**
  follow-ups that became due in the missed period are presented once, at the
  next open, in chronological order, as a single calm in-app list — never as a
  queue of repeated notifications. Nothing is inferred about the missed days.
- **Behaviour when the observation is edited or deleted:** eligibility and
  state are recomputed from the new records (§4). A deleted observation leaves
  no follow-up behind.
- **Notification channels:** browser notifications, where available and
  permitted, may mirror the in-app follow-up. Permission is never requested as
  a condition of any feature; declining changes nothing. If a browser or PWA
  limitation affects delivery precision (for example, no delivery while the
  application is closed, or operating-system batching), that is an
  implementation constraint to document for a later implementation decision —
  the user-facing requirement (the in-app follow-up at next open) always
  holds. Reminder timing is a proposed product behaviour under this work
  order; no silent change to the user-facing requirement may be made at
  implementation time.
- **Presentation tone:** follow-ups appear as calm, dismissible, in-app
  elements (for example, one card in the Today view), never as intrusive
  notifications-by-default, badges, sounds or urgency patterns. This is a
  presentation requirement, not an authorization to implement UI now.
- **Privacy:** follow-up content reveals record-derived information only
  on-device; no follow-up information is transmitted, logged remotely, or
  included in URLs (D-07/P-05).

## 6. Non-goals

- No reminder implementation, browser-notification implementation, scheduling
  or service-worker work (WO-01B work package 8).
- No reminders derived from estimates or cycle predictions; no
  medical-triggered alerts.
- No backend, account, cloud service, analytics or telemetry in reminder
  behaviour.
- No required answers, no blocking, no coercion, no repeated nagging.

## 7. Traceability

- Lifecycle states: `docs/DOMAIN-MODEL.md` §3.6; eligibility matrix: §5.1.
- Date semantics: `docs/CALCULATION-SPEC.md` §2.
- Validation coexistence rules: `docs/VALIDATION-SPEC.md` §6.
- Visual presentation of open/incomplete states: `docs/VISUAL-STATES.md`.
- Validated scenarios: `docs/LIFECYCLE-EXAMPLES.md` (LC-13, LC-14, LC-17,
  LC-18, LC-19); the executable derivation used by the checker:
  `scripts/verify-spec-examples.mjs` (reminder section).
- Planned tests: `docs/TEST-PLAN.md` (RM cases).
