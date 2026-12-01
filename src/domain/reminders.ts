/**
 * Reminder and follow-up derivation (D-16, WO-01B windows as backstops).
 *
 * Work order: WO-02 work package 4 (reminder and boundary-question
 * derivation — domain logic only; no browser notifications, no
 * notification permissions, no UI presentation, no persistence).
 * Governing rules: `docs/REMINDER-SPEC.md` §4 (the catch-up windows),
 * §4.3 (the end-only question), §5 (state model), §6 (behaviour rules);
 * `docs/HEALTH-GUIDANCE.md` §2 (the optional medication question).
 *
 * Reminders are optional, non-blocking derived presentation state: a pure
 * function of (records, dismissed keys, today, interaction state).
 * Dismissals live in the caller-held preference store, never in a
 * `DayRecord`; no reminder ever creates, alters or removes a boundary
 * assertion, classification or any record (D-16, D-22). Timing values are
 * engineering defaults the owner may adjust: the incomplete-observation
 * follow-up opens four local calendar days after the episode's last
 * recorded day (window ends seven days after it); the open-period check-in
 * opens seven days after the start; the end-only question opens four days
 * after the recorded end. A reminder that became due stays due until it is
 * answered, dismissed or superseded by an edit (presented once at the next
 * application open — LC-19).
 */

import { type LocalDate, addDays } from './localDate';
import { deriveLifecycleObservations } from './observations';
import { openPeriods } from './pairing';
import type { InteractionState } from './questions';
import { interactionKey } from './questions';
import type { DayRecord } from './types';

/** The incomplete-observation follow-up (REMINDER-SPEC §4.1, state A). */
export interface IncompleteObservationReminder {
  readonly type: 'incomplete-observation';
  readonly key: string;
  readonly dueFrom: LocalDate;
  readonly windowEnd: LocalDate;
  /** With the recovery question answered terminally or "I don't remember",
   *  the start sub-content is suppressed: the follow-up concerns the end
   *  only and must not re-invite a start date (WO-01C). */
  readonly question: 'continued-ended-or-single-day' | 'ended-only';
}

/** The optional question after an end-only observation (§4.3, state B). */
export interface EndOnlyReminder {
  readonly type: 'end-only';
  readonly key: string;
  readonly dueFrom: LocalDate;
  readonly question: 'when-did-it-begin';
}

/** The open-period check-in (§4.2, state C) — the calendar backstop of the
 *  end question, suppressed for an epoch once any presentation of that
 *  question has already occurred in it. */
export interface OpenPeriodReminder {
  readonly type: 'open-period';
  readonly key: string;
  readonly dueFrom: LocalDate;
  readonly question: 'has-the-bleeding-ended';
}

export type Reminder = IncompleteObservationReminder | EndOnlyReminder | OpenPeriodReminder;

/**
 * Derive every due follow-up. Dismissed keys (the preference store mirror)
 * suppress their reminder; the interaction state drives the WO-01C hooks:
 * an end-question presentation this epoch suppresses the open-period
 * backstop (one shared presentation counter), and a terminal or unknown
 * recovery answer suppresses the start sub-content of the state-A catch-up
 * and the end-only question entirely.
 *
 * Unclassified bleeding, explicitly non-menstrual bleeding, journal-only
 * days, missing days and completed periods generate nothing (§4.4).
 */
export function deriveReminders(
  records: readonly DayRecord[],
  today: LocalDate,
  dismissed: ReadonlySet<string> = new Set(),
  state: InteractionState = { answers: {}, presentations: {}, conflicts: { starts: [], ends: [] } },
): readonly Reminder[] {
  const out: Reminder[] = [];
  for (const observation of deriveLifecycleObservations(records)) {
    if (observation.state === 'no-boundaries') {
      const key = `incomplete:${observation.episodeStart}:${observation.episodeEnd}`;
      const recovery = state.answers[interactionKey(observation.episodeStart, 'recovery')];
      const startClosed =
        recovery !== undefined && (recovery.state === 'answered-terminal' || recovery.state === 'answered-unknown');
      if (!dismissed.has(key) && today >= addDays(observation.episodeEnd, 4)) {
        out.push({
          type: 'incomplete-observation',
          key,
          dueFrom: addDays(observation.episodeEnd, 4),
          windowEnd: addDays(observation.episodeEnd, 7),
          question: startClosed ? 'ended-only' : 'continued-ended-or-single-day',
        });
      }
    } else if (observation.state === 'end-only') {
      const key = `end-only:${observation.episodeStart}:${observation.episodeEnd}`;
      // A recovery question answered "I don't remember" for this episode
      // suppresses the end-only follow-up permanently (§4.3).
      const recovery = state.answers[interactionKey(observation.episodeStart, 'recovery')];
      const suppressed = recovery !== undefined && recovery.state === 'answered-unknown';
      if (!dismissed.has(key) && !suppressed && today >= addDays(observation.episodeEnd, 4)) {
        out.push({ type: 'end-only', key, dueFrom: addDays(observation.episodeEnd, 4), question: 'when-did-it-begin' });
      }
    }
  }
  for (const start of openPeriods(records)) {
    const key = `open:${start}`;
    const endPresentations = state.presentations[interactionKey(start, 'end')];
    const backstopSuppressed = endPresentations !== undefined && endPresentations.perEpoch >= 1;
    if (!dismissed.has(key) && !backstopSuppressed && today >= addDays(start, 7)) {
      out.push({ type: 'open-period', key, dueFrom: addDays(start, 7), question: 'has-the-bleeding-ended' });
    }
  }
  return out;
}

/**
 * The optional medication/contraception question (HEALTH-GUIDANCE §2,
 * D-18): offered after a single-day menstrual observation or an incomplete
 * observation (lifecycle states A or B). Never required, never a record,
 * never an inference — the derivation only reports where it may accompany
 * the follow-up.
 */
export function medicationQuestionEligibility(records: readonly DayRecord[]): readonly string[] {
  const out: string[] = [];
  for (const observation of deriveLifecycleObservations(records)) {
    if (observation.episodeStart === observation.episodeEnd || observation.state === 'no-boundaries' || observation.state === 'end-only') {
      out.push(`medication:${observation.episodeStart}:${observation.episodeEnd}`);
    }
  }
  return out;
}
