/**
 * Boundary-confirmation questions and their interaction state (D-20, D-21,
 * D-22, D-25).
 *
 * Work order: WO-02 work package 4 (reminder and boundary-question
 * derivation).
 * Governing rules: `docs/REMINDER-SPEC.md` §3 (the questions and answers),
 * §3.3 pacing rules P1–P4, §3.4 (opportunities, priority, single-surface
 * presentation), §5 (the interaction-state model), §6 (behaviour rules);
 * `docs/DOMAIN-MODEL.md` §5.2/§6 (answers are interaction state, never
 * records).
 *
 * Answers, presentations and dismissals live in the preference/interaction
 * store keyed by (period, question, epoch) — NEVER in a `DayRecord`. They
 * never alter a classification, boundary assertion, flow value or any other
 * recorded content. The only record-visible effects of questions are the
 * exact or approximate assertions the user explicitly confirms, written
 * through the creation paths of `src/domain/answers.ts`.
 *
 * Notification independence (D-25, BC-23): the derivation takes exactly
 * (records, event date, interaction state) — no notification-permission
 * input exists, so no notification state can enter it.
 *
 * Timing values (three-day initial threshold, two-day spacing,
 * three-presentation cap) are engineering defaults the owner may adjust.
 */

import { type LocalDate, addDays } from './localDate';
import { approximateStarts, deriveEpisodes, menstrualDaysInRange } from './observations';
import {
  continuesOpenPeriod,
  openPeriods,
} from './pairing';
import { deriveLifecycleObservations } from './observations';
import type { DayRecord } from './types';

/** The boundary question types (REMINDER-SPEC §3). */
export type QuestionType = 'start' | 'recovery' | 'end';

/** Interaction answer states (REMINDER-SPEC §5). */
export type AnswerState =
  | 'asked-pending' // "I'm not sure" on the start question: one retry retained
  | 'answered-terminal' // a terminal answer: the question is permanently closed for the period
  | 'answered-unknown' // "I don't remember": permanently suppressed for that boundary
  | 'answered-continuing' // "No, my period is continuing": pacing defers
  | 'answered-unsure'; // "I'm not sure" on the end question: distinct state, same pacing

/** A stored interaction answer (never a record field). */
export interface InteractionAnswer {
  readonly state: AnswerState;
  /** The date the answer was given, when relevant to pacing. */
  readonly date?: LocalDate;
}

/** The shared presentation counter of one (period, question, epoch). */
export interface PresentationCounter {
  readonly lifetime: number;
  readonly perEpoch: number;
  readonly epoch: number;
  readonly last?: LocalDate;
}

/**
 * The interaction store mirror (the preference/interaction store of
 * DOMAIN-MODEL §5.2/§6). `conflicts` carries the derived relationship flags
 * and ambiguous-end holds (D-24) that suppress generic questions (P4) and
 * give the conflict-resolution prompt priority; the caller populates them
 * from `detectRecoveredStartConflict` / the association context.
 */
export interface InteractionState {
  readonly answers: Readonly<Record<string, InteractionAnswer>>;
  readonly presentations: Readonly<Record<string, PresentationCounter>>;
  readonly conflicts: {
    readonly starts: readonly LocalDate[];
    readonly ends: readonly LocalDate[];
  };
}

/** The empty interaction store: no answers, no presentations, no conflicts. */
export function emptyInteractionState(): InteractionState {
  return { answers: {}, presentations: {}, conflicts: { starts: [], ends: [] } };
}

/** The store key of (period, question): `${period}:${question}`. */
export function interactionKey(period: LocalDate, question: QuestionType): string {
  return `${period}:${question}`;
}

/** Record a presentation: one shared counter per (period, question, epoch)
 *  across every surface — event card, catch-up list, notification mirror —
 *  so the caps cannot be evaded by switching channels (D-22, BC-24). */
export function markPresented(
  state: InteractionState,
  period: LocalDate,
  question: QuestionType,
  date: LocalDate,
): InteractionState {
  const key = interactionKey(period, question);
  const existing = state.presentations[key];
  const next: PresentationCounter = existing
    ? { ...existing, lifetime: existing.lifetime + 1, perEpoch: existing.perEpoch + 1, last: date }
    : { lifetime: 1, perEpoch: 1, epoch: 0, last: date };
  return { ...state, presentations: { ...state.presentations, [key]: next } };
}

/** Record an interaction answer: state only, never a record change. */
export function recordAnswer(
  state: InteractionState,
  period: LocalDate,
  question: QuestionType,
  answer: InteractionAnswer,
): InteractionState {
  return { ...state, answers: { ...state.answers, [interactionKey(period, question)]: answer } };
}

/** The start/recovery answer of a period, if either is terminal or unknown. */
function startAnsweredFor(state: InteractionState, period: LocalDate): InteractionAnswer | null {
  const start = state.answers[interactionKey(period, 'start')];
  const recovery = state.answers[interactionKey(period, 'recovery')];
  if (start && (start.state === 'answered-terminal' || start.state === 'answered-unknown')) return start;
  if (recovery && (recovery.state === 'answered-terminal' || recovery.state === 'answered-unknown')) return recovery;
  return null;
}

/** The eligibility outcome of a question derivation, with its reason. */
export interface QuestionEligibility {
  readonly due: boolean;
  readonly reason: string;
  readonly key?: string;
  readonly firstEligible?: LocalDate;
  readonly nextEligible?: LocalDate;
}

/**
 * The start-confirmation question (REMINDER-SPEC §3.1, D-20), presented at
 * the journal event that records a menstrual-classified bleeding
 * observation. Eligible only when: the event is a menstrual journal event;
 * the date carries no start assertion (exact or approximate); the day is
 * not a continuation of a known-open period; the question is neither
 * answered (terminal or unknown) nor suppressed; the retry budget (one
 * later opportunity) is not exhausted; and the question is not repeated at
 * the same event.
 */
export function startQuestionDue(
  records: readonly DayRecord[],
  eventDate: LocalDate,
  state: InteractionState,
): QuestionEligibility {
  const record = records.find((candidate) => candidate.date === eventDate);
  if (!record || record.bleeding?.classification !== 'menstrual') {
    return { due: false, reason: 'not-a-menstrual-journal-event' };
  }
  if (record.menstrualStart === true || record.menstrualStartApprox === true) {
    return { due: false, reason: 'date-already-carries-a-start-assertion' };
  }
  if (continuesOpenPeriod(records, eventDate) !== null) {
    return { due: false, reason: 'day-continues-a-known-open-period' };
  }
  const episodes = deriveEpisodes(records);
  const episode = episodes.find((candidate) => eventDate >= candidate.start && eventDate <= candidate.end);
  if (!episode) {
    return { due: false, reason: 'no-episode' };
  }
  const key = interactionKey(episode.start, 'start');
  if (startAnsweredFor(state, episode.start)) {
    return { due: false, reason: 'question-suppressed-for-this-period' };
  }
  const presentation = state.presentations[key];
  if (presentation) {
    if (presentation.lifetime >= 2) return { due: false, reason: 'retry-budget-exhausted' };
    if (eventDate <= (presentation.last ?? eventDate)) {
      return { due: false, reason: 'not-repeated-at-this-event' };
    }
  }
  return { due: true, reason: 'start-question-eligible', key };
}

/**
 * The end-confirmation question (REMINDER-SPEC §3.3, D-21) with the pacing
 * rules P1–P4. Target selection: the open period whose episode the event
 * date belongs to (or exactly one day after its last recorded day); else
 * an open-but-approximately-started period paced from the approximate
 * start as the user's stated boundary (BC-03 — interaction timing only,
 * never a cycle-calculation input); else a boundary-less menstrual episode
 * with at least two recorded menstrual days; else the most recent open
 * period.
 *
 *  P1 — first enquiry no earlier than three full days after the confirmed
 *       start, or after the episode's first recorded day when no start is
 *       known (a measure of recording history, never a period-length
 *       claim). P2 — after a non-terminal answer or an unanswered
 *       presentation on D, no enquiry before D + 2, and only at a new
 *       opportunity. P3 — at most three presentations per period per epoch
 *       and per lifetime. P4 — suppressed while a relationship conflict is
 *       unresolved (the conflict-resolution prompt takes its place).
 */
export function endQuestionDue(
  records: readonly DayRecord[],
  eventDate: LocalDate,
  state: InteractionState,
): QuestionEligibility {
  const open = openPeriods(records);
  const episodes = deriveEpisodes(records);

  let target: LocalDate | null = null;
  let anchor: LocalDate | null = null;

  // Target selection, in order: the open period whose episode the event's
  // date belongs to (within the recorded run, or exactly one day after its
  // last recorded day)…
  for (const start of open) {
    const episode = episodes.find((candidate) => start >= candidate.start && start <= candidate.end);
    if (
      episode &&
      ((eventDate >= episode.start && eventDate <= episode.end) || eventDate === addDays(episode.end, 1))
    ) {
      target = start;
      anchor = start;
      break;
    }
  }
  // …an open-but-approximately-started period (D-19), paced from the
  // approximate start date as the user's stated boundary (BC-03 —
  // interaction timing only, never a cycle-calculation input)…
  if (target === null) {
    for (const approximateStart of approximateStarts(records)) {
      const episode = episodes.find(
        (candidate) => approximateStart >= candidate.start && approximateStart <= candidate.end,
      );
      if (
        episode &&
        ((eventDate >= episode.start && eventDate <= episode.end) || eventDate === addDays(episode.end, 1))
      ) {
        target = episode.start;
        anchor = approximateStart;
        break;
      }
    }
  }
  // …a boundary-less menstrual episode containing the event date with at
  // least two recorded menstrual days — a measure of recording history,
  // never a claim about period length (a single-day observation is never
  // an end-question target; its follow-up is the calmer catch-up)…
  if (target === null) {
    const episode = episodes.find(
      (candidate) => eventDate >= candidate.start && eventDate <= candidate.end,
    );
    if (episode) {
      const observation = deriveLifecycleObservations(records).find(
        (o) => o.episodeStart === episode.start,
      );
      if (observation && observation.state === 'no-boundaries' && menstrualDaysInRange(records, episode.start, episode.end) >= 2) {
        target = episode.start;
        anchor = episode.start;
      }
    }
  }
  // …otherwise the most recent open period.
  if (target === null && open.length > 0) {
    target = open[open.length - 1];
    anchor = target;
  }
  if (target === null || anchor === null) {
    return { due: false, reason: 'no-relevant-open-period-or-episode' };
  }

  const key = interactionKey(target, 'end');
  const answer = state.answers[key];
  if (answer && answer.state === 'answered-terminal') {
    return { due: false, reason: 'question-answered-terminally' };
  }
  if (state.conflicts.starts.includes(target)) {
    return { due: false, reason: 'conflict-open' };
  }
  if (eventDate < addDays(anchor, 3)) {
    return { due: false, reason: 'premature-p1', firstEligible: addDays(anchor, 3) };
  }
  const candidates = [answer?.date, state.presentations[key]?.last].filter(
    (value): value is LocalDate => value !== undefined,
  );
  const lastInteraction =
    candidates.length > 0 ? [...candidates].sort()[candidates.length - 1] : undefined;
  if (lastInteraction !== undefined && eventDate < addDays(lastInteraction, 2)) {
    return { due: false, reason: 'spacing-p2', nextEligible: addDays(lastInteraction, 2) };
  }
  const presentation = state.presentations[key];
  if (presentation && (presentation.lifetime >= 3 || presentation.perEpoch >= 3)) {
    return { due: false, reason: 'cap-p3' };
  }
  return { due: true, reason: 'end-question-eligible', key };
}

/** The earlier-period resolution opportunity (REMINDER-SPEC §6, D-24). */
export interface OpenPeriodResolutionOpportunity {
  readonly type: 'open-period-resolution';
  readonly openStart: LocalDate;
  readonly newStart: LocalDate;
}

/**
 * At the journal event that records a new confirmed start, an earlier open
 * period with no end may receive ONE resolution opportunity
 * ("Your previous period that started {S1} has no recorded end. Do you
 * remember when it ended?"). The earlier period is never auto-closed; two
 * open periods coexist (LC-09).
 */
export function openPeriodResolutionOpportunity(
  records: readonly DayRecord[],
  eventDate: LocalDate,
): OpenPeriodResolutionOpportunity | null {
  const record = records.find((candidate) => candidate.date === eventDate);
  if (!record || record.menstrualStart !== true) return null;
  const episodes = deriveEpisodes(records);
  for (const start of openPeriods(records)) {
    if (start >= eventDate) continue;
    const episode = episodes.find((candidate) => start >= candidate.start && start <= candidate.end);
    if (episode && eventDate > episode.end) {
      return { type: 'open-period-resolution', openStart: start, newStart: eventDate };
    }
  }
  return null;
}

/** The single question presented at a journal event (REMINDER-SPEC §3.4). */
export type EventQuestion =
  | { readonly type: 'conflict-resolution'; readonly priority: 1 }
  | ({ readonly type: 'open-period-resolution'; readonly priority: 1 } & OpenPeriodResolutionOpportunity)
  | { readonly type: 'start-question'; readonly priority: 2; readonly key: string }
  | { readonly type: 'end-question'; readonly priority: 3; readonly key: string }
  | { readonly type: 'none'; readonly priority: 0 };

/**
 * The one boundary question derived for a journal event, in the fixed
 * D-22 priority order: conflict resolution > start question > end question
 * (catch-ups are handled at application open by the reminder derivation).
 * At most one boundary question is presented per journal event, and the
 * derivation takes no notification-permission input (D-25).
 */
export function questionAtEvent(records: readonly DayRecord[], eventDate: LocalDate, state: InteractionState): EventQuestion {
  if (state.conflicts.starts.length > 0) return { type: 'conflict-resolution', priority: 1 };
  const resolution = openPeriodResolutionOpportunity(records, eventDate);
  if (resolution) return { ...resolution, priority: 1 };
  const startQuestion = startQuestionDue(records, eventDate, state);
  if (startQuestion.due && startQuestion.key) return { type: 'start-question', priority: 2, key: startQuestion.key };
  const endQuestion = endQuestionDue(records, eventDate, state);
  if (endQuestion.due && endQuestion.key) return { type: 'end-question', priority: 3, key: endQuestion.key };
  return { type: 'none', priority: 0 };
}

/**
 * A start-date correction that leaves the period open begins a new epoch
 * (REMINDER-SPEC §6, BC-24): answers not tied to the changed value are
 * preserved, per-epoch presentation state re-arms (a fresh pacing budget),
 * and the lifetime presentation cap is preserved.
 */
export function remapStartEdit(state: InteractionState, oldStart: LocalDate, newStart: LocalDate): InteractionState {
  let answers: Record<string, InteractionAnswer> = { ...state.answers };
  let presentations: Record<string, PresentationCounter> = { ...state.presentations };
  for (const question of ['start', 'recovery', 'end'] as const) {
    const oldKey = interactionKey(oldStart, question);
    const newKey = interactionKey(newStart, question);
    const presentation = presentations[oldKey];
    if (presentation) {
      delete presentations[oldKey];
      presentations[newKey] = { ...presentation, epoch: presentation.epoch + 1, perEpoch: 0 };
    }
    const answer = answers[oldKey];
    if (answer) {
      delete answers[oldKey];
      answers[newKey] = answer;
    }
  }
  return { answers, presentations, conflicts: { ...state.conflicts } };
}

/**
 * Return the interaction state with the given derived conflict flags
 * (D-24): the caller populates these from `detectRecoveredStartConflict`
 * and the association context; they suppress generic questions (P4) and
 * give the conflict-resolution prompt priority while unresolved.
 */
export function withConflicts(
  state: InteractionState,
  conflicts: { starts: readonly LocalDate[]; ends?: readonly LocalDate[] },
): InteractionState {
  return {
    ...state,
    conflicts: { starts: conflicts.starts, ends: conflicts.ends ?? state.conflicts.ends },
  };
}
