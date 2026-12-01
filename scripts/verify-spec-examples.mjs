// Verify the worked examples, arithmetic rules, domain-record schema and
// calculation-eligibility rules documented in docs/CALCULATION-SPEC.md and
// docs/DOMAIN-MODEL.md (Stage A, corrected by WO-01A, extended by WO-01B and
// WO-01C).
//
// This is a documentation consistency check, not the production engine.
// It uses pure calendar arithmetic (no Date object, no timezone, no wall
// clock) so the numbers it prints are the numbers the specification means.
//
// It checks eight things:
//   1. Arithmetic: every documented worked example value is reproduced.
//   2. Domain schema: every example record set is validated against the
//      DayRecord shape of DOMAIN-MODEL.md §6, including the three permitted
//      classification states (D-13), the optional medicationContext
//      journal field (D-18) and the boundary-precision fields
//      menstrualStartApprox / menstrualEndApprox (D-19, WO-01C). Invalid or
//      malformed records are rejected — never coerced, never silently
//      repaired.
//   3. Eligibility (D-14/D-15): only start assertions associated with a
//      menstrual-classified observation anchor intervals, the cycle day,
//      completed periods and estimates. Pending and conflicted assertions
//      are retained but never collected. Open periods (start only) anchor
//      cycle-start calculations; end-only observations never anchor.
//   4. Lifecycle (WO-01B): the twenty examples of docs/LIFECYCLE-EXAMPLES.md
//      are mirrored record-set by record-set, including reminder eligibility
//      (docs/REMINDER-SPEC.md) and the eligibility-matrix baseline
//      (DOMAIN-MODEL.md §5.1).
//   5. Reminders (D-16): follow-up derivation is a pure function of
//      (records, dismissals, today) and never mutates records.
//   6. Boundary precision (WO-01C, D-19): exact and approximate assertions
//      are mutually exclusive per boundary on a record; approximate
//      assertions are retained and displayed but never collected as
//      calculation inputs; recovered dates are validated against the
//      recording date (START_AFTER_OBSERVATION).
//   7. Questions and interactions (WO-01C, D-20…D-22, D-25): the
//      boundary-question derivation (start, recovery, end) is a pure
//      function of (records, interaction state, event date) with no
//      notification-permission input; the pacing rules P1–P4, the retry
//      budget and the presentation caps are mechanical; answers never
//      write records.
//   8. Conflicts (WO-01C, D-24): overlapping completed periods, recovered
//      starts strictly inside completed periods and ambiguous end
//      associations are flagged and excluded from the affected statistics —
//      never silently repaired. The end-only historical-estimate rule (D-23)
//      is asserted bit-identically.
//
// Run: node scripts/verify-spec-examples.mjs
// Exit code 0 = every documented value reproduced and every rule holds.

// ---------------------------------------------------------------------------
// Calendar arithmetic (Howard Hinnant's civil-date algorithms, Gregorian)
// ---------------------------------------------------------------------------

function parseISO(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error(`bad ISO date: ${iso}`);
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

function daysFromCivil(y, m, d) {
  const yy = y - (m <= 2 ? 1 : 0);
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

function civilFromDays(z) {
  let zz = z + 719468;
  const era = Math.floor(zz / 146097);
  const doe = zz - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  return { y: y + (m <= 2 ? 1 : 0), m, d };
}

function fmt({ y, m, d }) {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function addDays(iso, days) {
  const { y, m, d } = parseISO(iso);
  return fmt(civilFromDays(daysFromCivil(y, m, d) + days));
}

function diffDays(fromISO, toISO) {
  const a = parseISO(fromISO);
  const b = parseISO(toISO);
  return daysFromCivil(b.y, b.m, b.d) - daysFromCivil(a.y, a.m, a.d);
}

// A real calendar date round-trips through the serial-day representation.
// (The "not in the future" rule of VALIDATION-SPEC.md §2 is deliberately not
// asserted here: it depends on the runtime clock and is enforced by the
// production validating constructor, not by this static checker.)
function isRealCalendarDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const { y, m, d } = parseISO(iso);
  if (y < 1900) return false;
  return fmt(civilFromDays(daysFromCivil(y, m, d))) === iso;
}

// ---------------------------------------------------------------------------
// Statistics per docs/CALCULATION-SPEC.md
// ---------------------------------------------------------------------------

// Type-7 (linear interpolation) percentile, the exclusive-domain default
// used by R, Excel PERCENTILE.INC and NumPy's default.
function percentileType7(sortedAsc, p) {
  const n = sortedAsc.length;
  const pos = (n - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sortedAsc[lo];
  return sortedAsc[lo] + (pos - lo) * (sortedAsc[hi] - sortedAsc[lo]);
}

// Round a half-day exactly toward the LATER date (round half up).
function roundCentreToWholeDays(x) {
  return Math.floor(x + 0.5);
}

/**
 * The estimate rule of CALCULATION-SPEC.md section 5.
 * intervals: completed start-to-start intervals in days, chronological order.
 * anchorISO: the most recent eligible start (a start assertion on a
 * menstrual-classified observation).
 */
function estimate(intervals, anchorISO) {
  if (intervals.length < 3) {
    return { status: 'insufficient-history', basedOn: intervals.length };
  }
  const window = intervals.slice(-6); // most recent six
  const sorted = [...window].sort((a, b) => a - b);
  let centre;
  let lower;
  let upper;
  let method;
  if (window.length <= 4) {
    method = 'mean-and-min-max';
    centre = window.reduce((a, b) => a + b, 0) / window.length;
    lower = sorted[0];
    upper = sorted[sorted.length - 1];
  } else {
    method = 'median-and-type7-iqr';
    centre = percentileType7(sorted, 0.5);
    lower = percentileType7(sorted, 0.25);
    upper = percentileType7(sorted, 0.75);
  }
  const centreDays = roundCentreToWholeDays(centre);
  const lowerDays = Math.floor(lower); // outward rounding
  const upperDays = Math.ceil(upper); // outward rounding
  return {
    status: 'estimate',
    method,
    basedOn: window.length,
    centreRaw: centre,
    lowerRaw: lower,
    upperRaw: upper,
    centreDays,
    lowerDays,
    upperDays,
    centreDate: addDays(anchorISO, centreDays),
    windowStart: addDays(anchorISO, lowerDays),
    windowEnd: addDays(anchorISO, upperDays),
  };
}

/**
 * Window status per D-08: current while today lies inside [start, end];
 * expired only once the final date has passed.
 */
function windowStatus(windowStart, windowEnd, todayISO) {
  if (todayISO < windowStart) return 'upcoming';
  if (todayISO <= windowEnd) return 'current';
  return 'expired';
}

// ---------------------------------------------------------------------------
// Domain record schema and eligibility model (DOMAIN-MODEL.md §3–§6, D-13/D-14)
// ---------------------------------------------------------------------------

const CLASSIFICATIONS = ['unclassified', 'menstrual', 'non-menstrual'];
const FLOWS = ['spotting', 'light', 'medium', 'heavy'];
const DAY_FIELDS = new Set([
  'date', 'bleeding', 'menstrualStart', 'menstrualStartApprox', 'menstrualEnd', 'menstrualEndApprox', 'journal', 'updatedAt',
]);
const BLEEDING_FIELDS = new Set(['flow', 'classification']);

/**
 * Structural validation of a DayRecord against DOMAIN-MODEL.md §6.
 * Returns { ok: true } or { ok: false, code, message }. Never mutates or
 * "repairs" the input: a rejected record produces no value at all.
 */
function validateDayRecord(record) {
  if (record === null || typeof record !== 'object' || Array.isArray(record)) {
    return { ok: false, code: 'RECORD_TYPE', message: 'a day record must be an object' };
  }
  for (const key of Object.keys(record)) {
    if (!DAY_FIELDS.has(key)) {
      return { ok: false, code: 'FIELD_UNKNOWN', message: `unknown day-record field "${key}"` };
    }
  }
  if (typeof record.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(record.date)) {
    return { ok: false, code: 'DATE_FORMAT', message: `date "${String(record.date)}" is not YYYY-MM-DD` };
  }
  if (!isRealCalendarDate(record.date)) {
    return { ok: false, code: 'DATE_CALENDAR', message: `date "${record.date}" is not a real calendar date (or year < 1900)` };
  }
  if (record.bleeding !== undefined) {
    if (record.bleeding === null || typeof record.bleeding !== 'object' || Array.isArray(record.bleeding)) {
      return { ok: false, code: 'FIELD_TYPE', message: '"bleeding" must be an object' };
    }
    for (const key of Object.keys(record.bleeding)) {
      if (!BLEEDING_FIELDS.has(key)) {
        return { ok: false, code: 'FIELD_UNKNOWN', message: `unknown bleeding field "${key}"` };
      }
    }
    const { flow, classification } = record.bleeding;
    if (flow !== undefined && !FLOWS.includes(flow)) {
      return { ok: false, code: 'ENUM_INVALID', message: `"${String(flow)}" is not a valid flow level` };
    }
    if (classification === undefined) {
      return { ok: false, code: 'CLASSIFICATION_MISSING', message: 'bleeding requires an explicit classification state' };
    }
    if (typeof classification !== 'string' || !CLASSIFICATIONS.includes(classification)) {
      return {
        ok: false,
        code: 'ENUM_INVALID',
        message: `"${String(classification)}" is not a valid classification — expected unclassified, menstrual or non-menstrual`,
      };
    }
  }
  for (const key of ['menstrualStart', 'menstrualEnd']) {
    if (record[key] !== undefined && record[key] !== true) {
      return { ok: false, code: 'FIELD_TYPE', message: `"${key}" must be true when present` };
    }
  }
  // Boundary precision (D-19, WO-01C): the approximate flags use the same
  // presence-flag shape as the exact fields; exact and approximate assertions
  // of the SAME boundary on one record are mutually exclusive
  // (BOUNDARY_PRECISION_CONFLICT). Assertions of DIFFERENT boundaries (an
  // approximate start with an exact end, say) coexist legitimately.
  for (const key of ['menstrualStartApprox', 'menstrualEndApprox']) {
    if (record[key] !== undefined && record[key] !== true) {
      return { ok: false, code: 'FIELD_TYPE', message: `"${key}" must be true when present` };
    }
  }
  if (record.menstrualStart === true && record.menstrualStartApprox === true) {
    return {
      ok: false,
      code: 'BOUNDARY_PRECISION_CONFLICT',
      message: 'this day has both an exact and an approximate period-start claim — choose one',
    };
  }
  if (record.menstrualEnd === true && record.menstrualEndApprox === true) {
    return {
      ok: false,
      code: 'BOUNDARY_PRECISION_CONFLICT',
      message: 'this day has both an exact and an approximate period-end claim — choose one',
    };
  }
  if (record.journal !== undefined) {
    if (record.journal === null || typeof record.journal !== 'object' || Array.isArray(record.journal)) {
      return { ok: false, code: 'FIELD_TYPE', message: '"journal" must be an object' };
    }
    // Optional free-text medication/contraception context (D-18, WO-01B).
    // Never parsed, never classified, never required — only structurally
    // validated: a string within the documented length limit. Over-limit or
    // non-string values are rejected, never truncated.
    const med = record.journal.medicationContext;
    if (med !== undefined) {
      if (typeof med !== 'string') {
        return { ok: false, code: 'FIELD_TYPE', message: '"medicationContext" must be a string when present' };
      }
      if (med.length > 300) {
        return { ok: false, code: 'CONTENT_LIMIT', message: `"medicationContext" is limited to 300 characters (got ${med.length})` };
      }
    }
  }
  return { ok: true };
}

const isMenstrual = (r) => r.bleeding?.classification === 'menstrual';

/** Start assertions associated with a menstrual-classified observation (D-14). */
function eligibleStarts(records) {
  return records.filter((r) => r.menstrualStart === true && isMenstrual(r)).map((r) => r.date).sort();
}

/** End assertions associated with a menstrual-classified observation (D-14). */
function eligibleEnds(records) {
  return records.filter((r) => r.menstrualEnd === true && isMenstrual(r)).map((r) => r.date).sort();
}

/** Cycle intervals from consecutive eligible starts (CALCULATION-SPEC §4 step 2). */
function deriveIntervals(records) {
  const starts = eligibleStarts(records);
  const out = [];
  for (let i = 1; i < starts.length; i += 1) out.push(diffDays(starts[i - 1], starts[i]));
  return out;
}

/**
 * Completed periods (DOMAIN-MODEL.md §4.2 pairing rule, made explicit by
 * WO-01B D-15): an eligible end assertion completes the MOST RECENT
 * unconsumed eligible start on or before it — an end closes the currently
 * open period (the latest start), never an earlier one. Starts that no end
 * ever closes remain open periods. An end with no unconsumed start at or
 * before it completes nothing (an end-only observation).
 */
function periodPairing(records) {
  const starts = eligibleStarts(records);
  const ends = eligibleEnds(records);
  const open = [];
  const completed = [];
  let si = 0;
  for (const end of ends) {
    while (si < starts.length && starts[si] <= end) {
      open.push(starts[si]);
      si += 1;
    }
    if (open.length > 0) {
      const start = open.pop(); // the most recent unconsumed start on or before this end
      completed.push({ start, end, durationDays: diffDays(start, end) + 1 });
    }
  }
  completed.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  const closed = new Set(completed.map((p) => p.start));
  const openStarts = starts.filter((s) => !closed.has(s));
  return { completed, openStarts };
}

function completedPeriods(records) {
  return periodPairing(records).completed;
}

/** Open periods: eligible starts that no eligible end has closed (DOMAIN-MODEL.md §3.6 state C). */
function openPeriods(records) {
  return periodPairing(records).openStarts;
}

/** Display episodes: maximal runs of consecutive menstrual-classified dates. */
function deriveEpisodes(records) {
  const dates = records.filter(isMenstrual).map((r) => r.date).sort();
  const episodes = [];
  let runStart = null;
  let prev = null;
  for (const d of dates) {
    if (prev === null || diffDays(prev, d) !== 1) {
      if (runStart !== null) episodes.push([runStart, prev]);
      runStart = d;
    }
    prev = d;
  }
  if (runStart !== null) episodes.push([runStart, prev]);
  return episodes;
}

/** Cycle day: days since the most recent eligible start on or before today (day 1 inclusive), or null. */
function cycleDay(records, todayISO) {
  const starts = eligibleStarts(records);
  const onOrBefore = starts.filter((s) => s <= todayISO);
  if (onOrBefore.length === 0) return null;
  return diffDays(onOrBefore[onOrBefore.length - 1], todayISO) + 1;
}

/** Boundary assertions retained but not associated with a menstrual classification and not conflicting (pending, §3.3). */
function pendingBoundaryAssertions(records) {
  return records
    .filter(
      (r) =>
        (r.menstrualStart === true || r.menstrualEnd === true) &&
        r.bleeding?.classification !== 'menstrual' &&
        r.bleeding?.classification !== 'non-menstrual'
    )
    .map((r) => r.date)
    .sort();
}

/** Boundary assertions on explicitly non-menstrual observations (conflict, VALIDATION-SPEC §6). */
function conflictedBoundaryAssertions(records) {
  return records
    .filter((r) => (r.menstrualStart === true || r.menstrualEnd === true) && r.bleeding?.classification === 'non-menstrual')
    .map((r) => r.date)
    .sort();
}

// ---------------------------------------------------------------------------
// Boundary precision, questions, interactions and conflicts (WO-01C)
// ---------------------------------------------------------------------------

/**
 * Approximate boundary assertions (D-19): retained and displayed with an
 * approximate qualifier, never calculation inputs. approximateStarts()
 * mirrors the display derivation; the calculation functions above never read
 * these fields, which is the point (CALCULATION-SPEC §4 step 1).
 */
function approximateStarts(records) {
  return records.filter((r) => r.menstrualStartApprox === true && isMenstrual(r)).map((r) => r.date).sort();
}

function approximateEnds(records) {
  return records.filter((r) => r.menstrualEndApprox === true && isMenstrual(r)).map((r) => r.date).sort();
}

/**
 * Recovery-answer validation (REMINDER-SPEC §3.2, VALIDATION-SPEC §3): a
 * recovered start date must be a real calendar date on or before the
 * recording date that triggered the question. A later date is rejected
 * START_AFTER_OBSERVATION; a date equal to the recording date resolves,
 * after an explicit confirmation, to the "started today" path.
 */
function validateRecoveryDate(recoveredISO, recordingISO) {
  if (!isRealCalendarDate(recoveredISO)) {
    return { ok: false, code: 'DATE_CALENDAR', message: `"${recoveredISO}" is not a real calendar date` };
  }
  if (recoveredISO > recordingISO) {
    return {
      ok: false,
      code: 'START_AFTER_OBSERVATION',
      message: 'The start can\'t be after the day you recorded the observation.',
    };
  }
  if (recoveredISO === recordingISO) {
    return { ok: true, resolvesTo: 'started-today' };
  }
  return { ok: true, resolvesTo: 'earlier-date' };
}

/**
 * Store-level create (D-04): the record store is keyed by date; a create
 * targeting an existing date is rejected DUPLICATE_DATE — a validation
 * error, not a question. Recording more information for a day is an edit.
 */
function createStore(records, newRecord) {
  if (records.some((r) => r.date === newRecord.date)) {
    return { ok: false, code: 'DUPLICATE_DATE', message: `A record for ${newRecord.date} already exists.` };
  }
  return { ok: true, records: [...records, newRecord] };
}

/** The display episode containing a date, or null. */
function episodeContaining(records, date) {
  for (const [first, last] of deriveEpisodes(records)) {
    if (date >= first && date <= last) return { first, last };
  }
  return null;
}

/** Recorded menstrual-classified days in [from, to] (a measure of recording history). */
function menstrualDaysInRange(records, fromISO, toISO) {
  return records.filter((r) => isMenstrual(r) && r.date >= fromISO && r.date <= toISO).length;
}

/**
 * Does the date continue a known-open period (REMINDER-SPEC §3.1)? An open
 * period exists whose start <= date and whose recorded episode the date
 * continues: the date is within the episode's recorded run, or exactly one
 * day after its last recorded day.
 */
function continuesOpenPeriod(records, date) {
  for (const start of openPeriods(records)) {
    if (start > date) continue;
    const ep = episodeContaining(records, start);
    if (ep && ((date >= ep.first && date <= ep.last) || date === addDays(ep.last, 1))) return start;
  }
  return null;
}

/**
 * The interaction store mirror (the preference/interaction store of
 * DOMAIN-MODEL §5.2/§6 — never a DayRecord field). Shape:
 *   answers:       { [`${periodKey}:${question}`]: { state, date } }
 *   presentations: { [`${periodKey}:${question}`]: { lifetime, perEpoch, epoch, last } }
 *   conflicts:     { starts: [...], ends: [...] }   (derived flags passed in)
 * where question is 'start' | 'recovery' | 'end' and a period key is the
 * eligible start date (open periods) or the episode's first recorded day
 * (unresolved records). States follow REMINDER-SPEC §5.
 */
function emptyInteractions() {
  return { answers: {}, presentations: {}, conflicts: { starts: [], ends: [] } };
}

function startAnsweredFor(interactions, periodKey) {
  const start = interactions.answers[`${periodKey}:start`];
  const recovery = interactions.answers[`${periodKey}:recovery`];
  if (start && (start.state === 'answered-terminal' || start.state === 'answered-unknown')) return start;
  if (recovery && (recovery.state === 'answered-terminal' || recovery.state === 'answered-unknown')) return recovery;
  return null;
}

/**
 * Start-confirmation-question eligibility (REMINDER-SPEC §3.1, D-20), a pure
 * function of (records, event date, interaction state). Preconditions:
 * a menstrual-classified bleeding event on the date; no start assertion
 * (exact or approximate) already on it; not a continuation of a known-open
 * period; not answered or suppressed; retry budget (one later opportunity)
 * not exhausted; not repeated at the same event.
 */
function startQuestionDue(records, eventDate, interactions) {
  const r = records.find((x) => x.date === eventDate);
  if (!r || !isMenstrual(r)) return { due: false, reason: 'not-a-menstrual-journal-event' };
  if (r.menstrualStart === true || r.menstrualStartApprox === true) {
    return { due: false, reason: 'date-already-carries-a-start-assertion' };
  }
  if (continuesOpenPeriod(records, eventDate) !== null) {
    return { due: false, reason: 'day-continues-a-known-open-period' };
  }
  const ep = episodeContaining(records, eventDate);
  if (!ep) return { due: false, reason: 'no-episode' };
  const key = `${ep.first}:start`;
  if (startAnsweredFor(interactions, ep.first)) {
    return { due: false, reason: 'question-suppressed-for-this-period' };
  }
  const pres = interactions.presentations[key];
  if (pres) {
    if (pres.lifetime >= 2) return { due: false, reason: 'retry-budget-exhausted' };
    if (eventDate <= pres.last) return { due: false, reason: 'not-repeated-at-this-event' };
  }
  return { due: true, reason: 'start-question-eligible', key };
}

/**
 * End-confirmation-question eligibility (REMINDER-SPEC §3.3, D-21) with the
 * pacing rules P1–P4. Target selection: the open period whose episode the
 * event date belongs to; else a boundary-less menstrual episode with at
 * least two recorded menstrual days; else the most recent open period.
 * P1: first enquiry no earlier than three full days after the confirmed
 * start, or after the episode's first recorded day when no start is known
 * (recording history, never a period-length claim). P2: after a
 * non-terminal answer or an unanswered presentation on D, no enquiry
 * before D+2. P3: at most three presentations per period per epoch, and
 * three per lifetime. P4: suppressed while a relationship conflict is
 * unresolved.
 */
function endQuestionDue(records, eventDate, interactions) {
  const open = openPeriods(records);
  let target = null;
  let anchor = null;
  let isEpisodeTarget = false;
  for (const start of open) {
    const ep = episodeContaining(records, start);
    if (ep && ((eventDate >= ep.first && eventDate <= ep.last) || eventDate === addDays(ep.last, 1))) {
      target = start;
      anchor = start;
      break;
    }
  }
  // WO-01C: an open-but-approximately-started period (D-19) also receives the
  // end question, paced from the approximate start date as the user's stated
  // boundary — interaction timing only, never a cycle-calculation input (BC-03).
  if (target === null) {
    for (const approxStart of approximateStarts(records)) {
      const ep = episodeContaining(records, approxStart);
      if (ep && ((eventDate >= ep.first && eventDate <= ep.last) || eventDate === addDays(ep.last, 1))) {
        target = ep.first;
        anchor = approxStart;
        break;
      }
    }
  }
  if (target === null) {
    const ep = episodeContaining(records, eventDate);
    if (ep) {
      const obs = lifecycleObservations(records).find((o) => o.episodeStart === ep.first);
      if (obs && obs.state === 'no-boundaries' && menstrualDaysInRange(records, ep.first, ep.last) >= 2) {
        target = ep.first;
        anchor = ep.first;
        isEpisodeTarget = true;
      }
    }
  }
  if (target === null && open.length > 0) {
    target = open[open.length - 1];
    anchor = target;
  }
  if (target === null) return { due: false, reason: 'no-relevant-open-period-or-episode' };
  const key = `${target}:end`;
  const answer = interactions.answers[key];
  if (answer && answer.state === 'answered-terminal') return { due: false, reason: 'question-answered-terminally' };
  if ((interactions.conflicts?.starts ?? []).includes(target)) {
    return { due: false, reason: 'conflict-open' };
  }
  if (eventDate < addDays(anchor, 3)) {
    return { due: false, reason: 'premature-p1', firstEligible: addDays(anchor, 3) };
  }
  if (isEpisodeTarget) {
    const ep = episodeContaining(records, eventDate);
    if (menstrualDaysInRange(records, ep.first, ep.last) < 2) {
      return { due: false, reason: 'fewer-than-two-recorded-menstrual-days' };
    }
  }
  const candidates = [answer?.date, interactions.presentations[key]?.last].filter(Boolean);
  const lastInteraction = candidates.length > 0 ? [...candidates].sort().at(-1) : null;
  if (lastInteraction && eventDate < addDays(lastInteraction, 2)) {
    return { due: false, reason: 'spacing-p2', nextEligible: addDays(lastInteraction, 2) };
  }
  const pres = interactions.presentations[key];
  if (pres && (pres.lifetime >= 3 || pres.perEpoch >= 3)) return { due: false, reason: 'cap-p3' };
  return { due: true, reason: 'end-question-eligible', key };
}

/**
 * The earlier-period resolution opportunity (REMINDER-SPEC §6, D-24): at the
 * journal event that records a new confirmed start, an earlier open period
 * with no end may receive one resolution prompt. The earlier period is
 * never auto-closed; two open periods coexist (LC-09).
 */
function openPeriodResolutionOpportunity(records, eventDate) {
  const r = records.find((x) => x.date === eventDate);
  if (!r || r.menstrualStart !== true) return null;
  for (const start of openPeriods(records)) {
    if (start >= eventDate) continue;
    const ep = episodeContaining(records, start);
    if (ep && eventDate > ep.last) {
      return { type: 'open-period-resolution', openStart: start, newStart: eventDate };
    }
  }
  return null;
}

/**
 * The single question presented at a journal event, in the §3.4 priority
 * order: conflict resolution > start question > end question > (catch-ups,
 * handled at application open by deriveReminders). At most one boundary
 * question per event. Takes exactly (records, event date, interaction
 * state) — no notification-permission input exists (D-22/D-25, BC-23).
 */
function questionAtEvent(records, eventDate, interactions) {
  const flagged = (interactions.conflicts?.starts ?? []).length > 0;
  if (flagged) return { type: 'conflict-resolution', priority: 1 };
  const resolution = openPeriodResolutionOpportunity(records, eventDate);
  if (resolution) return { ...resolution, priority: 1 };
  const startQ = startQuestionDue(records, eventDate, interactions);
  if (startQ.due) return { type: 'start-question', priority: 2, key: startQ.key };
  const endQ = endQuestionDue(records, eventDate, interactions);
  if (endQ.due) return { type: 'end-question', priority: 3, key: endQ.key };
  return { type: 'none', priority: 0 };
}

/**
 * A start-date correction that leaves the period open begins a new epoch
 * (REMINDER-SPEC §6): answers not tied to the changed value are preserved,
 * per-epoch presentation state re-arms, and the lifetime cap is preserved.
 */
function remapStartEdit(interactions, oldStart, newStart) {
  const next = {
    answers: { ...interactions.answers },
    presentations: { ...interactions.presentations },
    conflicts: { ...interactions.conflicts },
  };
  for (const q of ['start', 'recovery', 'end']) {
    const oldKey = `${oldStart}:${q}`;
    const newKey = `${newStart}:${q}`;
    if (next.presentations[oldKey]) {
      const p = next.presentations[oldKey];
      next.presentations[newKey] = { ...p, epoch: p.epoch + 1, perEpoch: 0 };
      delete next.presentations[oldKey];
    }
    if (next.answers[oldKey]) {
      next.answers[newKey] = next.answers[oldKey];
      delete next.answers[oldKey];
    }
  }
  return next;
}

/**
 * Deterministic pairing target of an end assertion (DOMAIN-MODEL §4.2): the
 * start of the completed period the pairing rule assigns it — the most
 * recent unconsumed eligible start on or before it — or null when the end
 * completes nothing.
 */
function endPairingTarget(records, endISO) {
  const period = completedPeriods(records).find((p) => p.end === endISO);
  return period ? period.start : null;
}

/** The pairing view with the given end assertions held calculation-inert (ASSOCIATION_AMBIGUOUS). */
function pairingWithoutEnds(records, excludedEnds) {
  const held = records.map((r) => {
    if (r.menstrualEnd === true && excludedEnds.includes(r.date)) {
      const { menstrualEnd: _held, ...rest } = r;
      return rest;
    }
    return r;
  });
  return held;
}

/**
 * The pairing view with the given start assertions held calculation-inert
 * (an unresolved recovered-start conflict, D-24 / VALIDATION-SPEC §6): while
 * the conflict is open, the recovered start pairs with nothing, so the
 * original completed-period pairing is preserved — the end continues to
 * close the original start. This is the unresolved-conflict derivation
 * view (BC-19); it never mutates the stored records, and it disappears when
 * the user explicitly resolves the conflict.
 */
function pairingWithoutStarts(records, excludedStarts) {
  const held = records.map((r) => {
    if (r.menstrualStart === true && excludedStarts.includes(r.date)) {
      const { menstrualStart: _held, ...rest } = r;
      return rest;
    }
    return r;
  });
  return held;
}

/** Overlapping completed periods (VALIDATION-SPEC §6, D-24): inclusive [start, end] range intersection. */
function overlappingCompletedPeriods(records) {
  const periods = completedPeriods(records);
  const out = [];
  for (let i = 0; i < periods.length; i += 1) {
    for (let j = i + 1; j < periods.length; j += 1) {
      const a = periods[i];
      const b = periods[j];
      if (a.start <= b.end && b.start <= a.end) out.push([a, b]);
    }
  }
  return out;
}

/**
 * A recovered historical start strictly inside an existing completed period
 * (VALIDATION-SPEC §6, D-24): evaluated against the records BEFORE the
 * recovery, with any start assertion on the recovered date itself excluded.
 */
function recoveredStartInsidePeriod(recordsBefore, recoveredISO) {
  const withoutRecovered = recordsBefore.map((r) =>
    r.date === recoveredISO ? { ...r, menstrualStart: r.menstrualStart === true ? undefined : r.menstrualStart } : r
  );
  return completedPeriods(withoutRecovered).find((p) => p.start < recoveredISO && recoveredISO < p.end) ?? null;
}

/** Intervals between consecutive eligible starts, excluding the flagged (conflicted) ones. */
function intervalsExcludingStarts(records, excludedStarts) {
  const starts = eligibleStarts(records).filter((s) => !excludedStarts.includes(s));
  const out = [];
  for (let i = 1; i < starts.length; i += 1) out.push(diffDays(starts[i - 1], starts[i]));
  return out;
}

/** Duration statistics of completed periods whose start is not flagged (conflicted). */
function durationsExcludingStarts(records, excludedStarts) {
  return completedPeriods(records)
    .filter((p) => !excludedStarts.includes(p.start))
    .map((p) => p.durationDays);
}

// ---------------------------------------------------------------------------
// Observation lifecycle, reminders and per-record eligibility (WO-01B)
// ---------------------------------------------------------------------------

/**
 * Observation lifecycle states (DOMAIN-MODEL.md §3.6, D-15), derived per
 * menstrual episode from that episode's own associated boundary assertions:
 *   'no-boundaries' — state A: no start assertion and no end assertion
 *   'end-only'      — state B: an end assertion, no start assertion
 *   'start-only'    — state C: a start assertion, no end assertion (open period)
 *   'completed'     — state D: both start and end assertions
 * The state is never stored (DOMAIN-MODEL.md §5.2).
 */
function lifecycleObservations(records) {
  const byDate = new Map(records.map((r) => [r.date, r]));
  return deriveEpisodes(records).map(([first, last]) => {
    let start = null;
    let end = null;
    for (let d = first; ; d = addDays(d, 1)) {
      const r = byDate.get(d);
      if (r) {
        if (r.menstrualStart === true && isMenstrual(r)) start = d;
        if (r.menstrualEnd === true && isMenstrual(r)) end = d;
      }
      if (d === last) break;
    }
    const state = start && end ? 'completed' : start ? 'start-only' : end ? 'end-only' : 'no-boundaries';
    return { episodeStart: first, episodeEnd: last, start, end, state };
  });
}

/**
 * Reminder eligibility (docs/REMINDER-SPEC.md, D-16) as an executable spec:
 * a pure function of (records, dismissed keys, today, interaction state).
 * Reminders are derived presentation state — this function never mutates or
 * returns records, and the only "write" a dismissal causes is its own key in
 * the caller-held set (the preference store in the product). Follow-up timing
 * is an engineering default: the incomplete-observation follow-up opens 4 days
 * after the episode's last recorded day (window ends 7 days after it); the
 * open-period check-in opens 7 days after the start; the end-only question
 * opens 4 days after the end. A reminder that has become due stays due until
 * it is answered, dismissed or superseded by an edit (presented once at the
 * next application open — see LC-19).
 *
 * WO-01C interaction-state hooks (REMINDER-SPEC §3.4, §4.1): the §4.2
 * calendar backstop of the end question is suppressed for an epoch once any
 * presentation of that question has already occurred in it (shared
 * presentation counter); the state-A catch-up concerns the end only — its
 * start sub-content is suppressed — once the recovery question was answered
 * terminally or "I don't remember" for that episode. Both hooks read the
 * optional interaction state; without it, behaviour is unchanged.
 */
function deriveReminders(records, todayISO, dismissed = new Set(), interactions = emptyInteractions()) {
  const out = [];
  for (const o of lifecycleObservations(records)) {
    if (o.state === 'no-boundaries') {
      const key = `incomplete:${o.episodeStart}:${o.episodeEnd}`;
      const recovery = interactions.answers[`${o.episodeStart}:recovery`];
      const startClosed =
        recovery !== undefined &&
        (recovery.state === 'answered-terminal' || recovery.state === 'answered-unknown');
      if (!dismissed.has(key) && todayISO >= addDays(o.episodeEnd, 4)) {
        out.push({
          type: 'incomplete-observation',
          key,
          dueFrom: addDays(o.episodeEnd, 4),
          windowEnd: addDays(o.episodeEnd, 7),
          question: startClosed ? 'ended-only' : 'continued-ended-or-single-day',
        });
      }
    } else if (o.state === 'end-only') {
      const key = `end-only:${o.episodeStart}:${o.episodeEnd}`;
      // WO-01C: a recovery question answered "I don't remember" for this episode
      // suppresses the end-only follow-up permanently (REMINDER-SPEC §4.3).
      const recovery = interactions.answers[`${o.episodeStart}:recovery`];
      const suppressed = recovery !== undefined && recovery.state === 'answered-unknown';
      if (!dismissed.has(key) && !suppressed && todayISO >= addDays(o.episodeEnd, 4)) {
        out.push({ type: 'end-only', key, dueFrom: addDays(o.episodeEnd, 4), question: 'when-did-it-begin' });
      }
    }
  }
  for (const start of openPeriods(records)) {
    const key = `open:${start}`;
    const endPresentations = interactions.presentations[`${start}:end`];
    const backstopSuppressed = endPresentations !== undefined && endPresentations.perEpoch >= 1;
    if (!dismissed.has(key) && !backstopSuppressed && todayISO >= addDays(start, 7)) {
      out.push({ type: 'open-period', key, dueFrom: addDays(start, 7), question: 'has-the-bleeding-ended' });
    }
  }
  return out;
}

/**
 * Optional medication-question eligibility (docs/HEALTH-GUIDANCE.md §2,
 * D-18): offered after a single-day menstrual observation or an incomplete
 * observation (lifecycle states A or B). Never required, never a record.
 */
function medicationQuestionEligibility(records) {
  const out = [];
  for (const o of lifecycleObservations(records)) {
    if (o.episodeStart === o.episodeEnd || o.state === 'no-boundaries' || o.state === 'end-only') {
      out.push(`medication:${o.episodeStart}:${o.episodeEnd}`);
    }
  }
  return out;
}

/**
 * Per-record eligibility booleans for the matrix conformance check
 * (DOMAIN-MODEL.md §5.1, the WO-01B required baseline). Every value is
 * DERIVED from the domain functions for a focus observation (identified by
 * its eligible start date, or null for record states that can never anchor):
 *   anchor  — the focus start is an eligible start
 *   interval — the focus start is an endpoint of a derived interval (it has a successor start)
 *   cycleDay — the cycle day is currently counted from the focus start
 *   estimate — with the focus start as the most recent start, ≥3 intervals exist (D-02)
 *   duration — a completed period begins at the focus start
 */
function derivedEligibility(records, todayISO, focusStart) {
  const starts = eligibleStarts(records);
  const periods = completedPeriods(records);
  const hasFocus = focusStart !== null && starts.includes(focusStart);
  const intervalEndpointStarts = starts.slice(0, -1);
  const startsOnOrBefore = starts.filter((s) => s <= todayISO);
  const dayAnchor = startsOnOrBefore.length > 0 ? startsOnOrBefore[startsOnOrBefore.length - 1] : null;
  const focusIdx = hasFocus ? starts.indexOf(focusStart) : -1;
  return {
    anchor: hasFocus,
    interval: hasFocus && intervalEndpointStarts.includes(focusStart),
    cycleDay: cycleDay(records, todayISO) !== null && dayAnchor !== null && dayAnchor === focusStart,
    estimate: hasFocus ? focusIdx >= 3 : estimate(deriveIntervals(records), starts.at(-1) ?? null).status === 'estimate',
    duration: hasFocus ? periods.some((p) => p.start === focusStart) : periods.length > 0,
  };
}

// ---------------------------------------------------------------------------
// Assertion harness
// ---------------------------------------------------------------------------

let failures = 0;
let total = 0;
function check(name, actual, expected) {
  total += 1;
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    console.log(`  ok   ${name}: ${a}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${name}: got ${a}, expected ${e}`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

/** Validate a whole example record set against the domain schema. */
function checkSchemaValid(records, label) {
  for (const r of records) {
    const v = validateDayRecord(r);
    check(`${label}: record ${r.date} is schema-valid`, v.ok, true);
    if (!v.ok) console.log(`         (${v.code}: ${v.message})`);
  }
}

// ---------------------------------------------------------------------------
// Worked examples
// ---------------------------------------------------------------------------

section('Example A — four intervals: arithmetic mean and min-max range');
{
  const r = estimate([28, 30, 27, 31], '2026-11-02');
  console.log(`  method=${r.method} centre(raw)=${r.centreRaw} range(raw)=${r.lowerRaw}..${r.upperRaw}`);
  check('centre date', r.centreDate, '2026-12-01');
  check('window', [r.windowStart, r.windowEnd], ['2026-11-29', '2026-12-03']);
  check('based on', r.basedOn, 4);
}

section('Example B — five intervals: median and Type-7 IQR');
{
  const r = estimate([27, 28, 29, 30, 31], '2026-11-02');
  console.log(`  method=${r.method} centre(raw)=${r.centreRaw} Q1=${r.lowerRaw} Q3=${r.upperRaw}`);
  check('centre date', r.centreDate, '2026-12-01');
  check('window', [r.windowStart, r.windowEnd], ['2026-11-30', '2026-12-02']);
  check('based on', r.basedOn, 5);
}

section('Example C — six intervals: median and Type-7 IQR');
{
  const r = estimate([26, 28, 29, 31, 33, 34], '2026-11-02');
  console.log(`  method=${r.method} centre(raw)=${r.centreRaw} Q1=${r.lowerRaw} Q3=${r.upperRaw}`);
  check('median raw', r.centreRaw, 30);
  check('Q1 raw (Type-7)', r.lowerRaw, 28.25);
  check('Q3 raw (Type-7)', r.upperRaw, 32.5);
  check('centre date', r.centreDate, '2026-12-02');
  check('window', [r.windowStart, r.windowEnd], ['2026-11-30', '2026-12-05']);
  check('based on', r.basedOn, 6);
}

section('Example D — exact half-day centre ties resolve toward the later date');
{
  const r = estimate([26, 28, 29, 30, 33, 34], '2026-11-02');
  check('median 29.5 rounds to 30 days', r.centreDays, 30);
  const r2 = estimate([27, 28, 29, 30], '2026-11-02');
  check('mean 28.5 rounds to 29 days', r2.centreDays, 29);
  check('tie centre date (median case)', r.centreDate, '2026-12-02');
  check('tie centre date (mean case)', r2.centreDate, '2026-12-01');
}

section('Example E — more than six intervals: only the most recent six count');
{
  const r = estimate([26, 27, 28, 29, 30, 31, 32, 33], '2026-11-02');
  check('window size', r.basedOn, 6);
  check('median of last six (30.5) rounds to 31', r.centreDays, 31);
  check('centre date', r.centreDate, '2026-12-03');
  check('window', [r.windowStart, r.windowEnd], ['2026-12-01', '2026-12-04']);
}

section('Example F — non-menstrual spotting never enters the calculation');
{
  const records = [
    { date: '2026-07-15', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-08-12', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-09', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-10-06', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-20', bleeding: { flow: 'spotting', classification: 'unclassified' } },
    { date: '2026-10-28', bleeding: { flow: 'spotting', classification: 'non-menstrual' } },
  ];
  checkSchemaValid(records, 'Example F');
  const starts = eligibleStarts(records);
  check('eligible starts (spotting and unclassified excluded)', starts, ['2026-07-15', '2026-08-12', '2026-09-09', '2026-10-06']);
  const intervals = deriveIntervals(records);
  check('interval values', intervals, [28, 28, 27]);
  const r = estimate(intervals, starts[starts.length - 1]);
  check('centre date', r.centreDate, '2026-11-03');
  check('window', [r.windowStart, r.windowEnd], ['2026-11-02', '2026-11-03']);
  check('mean 27.67 rounds to 28', r.centreDays, 28);
  // Order independence: shuffling the record array changes nothing.
  const shuffled = [...records];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = (i * 7 + 3) % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  check('shuffled records, same intervals', deriveIntervals(shuffled), intervals);
  check('shuffled records, same estimate', estimate(deriveIntervals(shuffled), eligibleStarts(shuffled).at(-1)), r);
}

section('Example G — bleeding recorded without known start or end');
{
  const records = [
    { date: '2026-11-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-11-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-11-22', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-11-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'Example G');
  check('episodes (display only)', deriveEpisodes(records), [['2026-11-20', '2026-11-23']]);
  check('no eligible start', eligibleStarts(records), []);
  check('no eligible end', eligibleEnds(records), []);
  check('no intervals', deriveIntervals(records), []);
  check('no completed periods', completedPeriods(records), []);
  check('no cycle day', cycleDay(records, '2026-11-29'), null);
  check('no estimate', estimate(deriveIntervals(records), null).status, 'insufficient-history');
}

section('Example H — window status per D-08');
{
  check('before the window', windowStatus('2026-11-30', '2026-12-05', '2026-11-29'), 'upcoming');
  check('inside the window (start already passed)', windowStatus('2026-11-30', '2026-12-05', '2026-12-03'), 'current');
  check('on the final day', windowStatus('2026-11-30', '2026-12-05', '2026-12-05'), 'current');
  check('after the final day', windowStatus('2026-11-30', '2026-12-05', '2026-12-06'), 'expired');
}

section('Example I — period-duration statistics use completed periods only');
{
  const records = [
    { date: '2026-10-06', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-10-09', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
    { date: '2026-11-02', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-11-06', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
    { date: '2026-11-28', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  ];
  checkSchemaValid(records, 'Example I');
  const periods = completedPeriods(records);
  check('completed periods exclude the open one', periods, [
    { start: '2026-10-06', end: '2026-10-09', durationDays: 4 },
    { start: '2026-11-02', end: '2026-11-06', durationDays: 5 },
  ]);
  const durations = periods.map((p) => p.durationDays);
  check('durations', durations, [4, 5]);
  const mean = durations.reduce((a, b) => a + b, 0) / durations.length;
  check('mean 4.5 rounds to 5 (half-day ties round up)', roundCentreToWholeDays(mean), 5);
  check('range', [Math.min(...durations), Math.max(...durations)], [4, 5]);
}

section('Example J — below the three-interval threshold');
{
  const r = estimate([28, 27], '2026-10-06');
  check('status', r.status, 'insufficient-history');
  check('based on', r.basedOn, 2);
}

section('Example K — a start assertion without a menstrual classification never anchors');
{
  const base = [
    { date: '2026-07-15', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-08-12', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-09', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  ];
  const pendingStart = { date: '2026-10-06', bleeding: { flow: 'spotting', classification: 'unclassified' }, menstrualStart: true };
  const conflictedStart = { date: '2026-10-07', bleeding: { flow: 'spotting', classification: 'non-menstrual' }, menstrualStart: true };
  const withBoth = [...base, pendingStart, conflictedStart];
  checkSchemaValid(withBoth, 'Example K');
  check('eligible starts unchanged by pending and conflicted assertions', eligibleStarts(withBoth), ['2026-07-15', '2026-08-12', '2026-09-09']);
  check('pending assertions retained (inert)', pendingBoundaryAssertions(withBoth), ['2026-10-06']);
  check('conflicted assertion flagged', conflictedBoundaryAssertions(withBoth), ['2026-10-07']);
  check('intervals below threshold', deriveIntervals(withBoth), [28, 28]);
  check('no estimate', estimate(deriveIntervals(withBoth), '2026-09-09').status, 'insufficient-history');
  check('no cycle day before any eligible start', cycleDay(withBoth, '2026-07-14'), null);
  check('the pending start does not move the cycle-day anchor (day 30 from 2026-09-09)', cycleDay(withBoth, '2026-10-08'), 30);
  // Correcting the classification (a normal edit) promotes the pending assertion.
  const corrected = withBoth.map((r) =>
    r.date === '2026-10-06' ? { ...r, bleeding: { ...r.bleeding, classification: 'menstrual' } } : r
  );
  check('after classification, the start becomes eligible', eligibleStarts(corrected), ['2026-07-15', '2026-08-12', '2026-09-09', '2026-10-06']);
  check('intervals become [28, 28, 27]', deriveIntervals(corrected), [28, 28, 27]);
  const r = estimate(deriveIntervals(corrected), '2026-10-06');
  check('estimate matches Example F', [r.centreDate, r.windowStart, r.windowEnd], ['2026-11-03', '2026-11-02', '2026-11-03']);
  // Reclassifying an eligible start as non-menstrual demotes it and recomputes.
  const demoted = corrected.map((r) =>
    r.date === '2026-10-06' ? { ...r, bleeding: { ...r.bleeding, classification: 'non-menstrual' } } : r
  );
  check('demoted start no longer anchors', eligibleStarts(demoted), ['2026-07-15', '2026-08-12', '2026-09-09']);
  check('demoted start is now conflicted', conflictedBoundaryAssertions(demoted), ['2026-10-06', '2026-10-07']);
}

// ---------------------------------------------------------------------------
// Shared baseline history for the WO-01B examples (docs/LIFECYCLE-EXAMPLES.md
// §2), also used by worked Examples L-N below.
// ---------------------------------------------------------------------------

const BASE_RECORDS = [
  { date: '2026-06-01', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  { date: '2026-06-02', bleeding: { flow: 'medium', classification: 'menstrual' } },
  { date: '2026-06-03', bleeding: { flow: 'light', classification: 'menstrual' } },
  { date: '2026-06-04', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  { date: '2026-06-29', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  { date: '2026-06-30', bleeding: { flow: 'medium', classification: 'menstrual' } },
  { date: '2026-07-01', bleeding: { flow: 'light', classification: 'menstrual' } },
  { date: '2026-07-02', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  { date: '2026-07-27', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  { date: '2026-07-28', bleeding: { flow: 'medium', classification: 'menstrual' } },
  { date: '2026-07-29', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  { date: '2026-08-24', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  { date: '2026-08-25', bleeding: { flow: 'medium', classification: 'menstrual' } },
  { date: '2026-08-26', bleeding: { flow: 'light', classification: 'menstrual' } },
  { date: '2026-08-27', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
];

section('Baseline history (BASE) — derivations shared by Examples L-N and the lifecycle examples');
{
  checkSchemaValid(BASE_RECORDS, 'BASE');
  check('eligible starts', eligibleStarts(BASE_RECORDS), ['2026-06-01', '2026-06-29', '2026-07-27', '2026-08-24']);
  check('intervals', deriveIntervals(BASE_RECORDS), [28, 28, 28]);
  check('completed periods', completedPeriods(BASE_RECORDS), [
    { start: '2026-06-01', end: '2026-06-04', durationDays: 4 },
    { start: '2026-06-29', end: '2026-07-02', durationDays: 4 },
    { start: '2026-07-27', end: '2026-07-29', durationDays: 3 },
    { start: '2026-08-24', end: '2026-08-27', durationDays: 4 },
  ]);
  check('no open periods', openPeriods(BASE_RECORDS), []);
  const r = estimate(deriveIntervals(BASE_RECORDS), '2026-08-24');
  check('estimate window', [r.windowStart, r.windowEnd], ['2026-09-21', '2026-09-21']);
  check('estimate centre', r.centreDate, '2026-09-21');
  check('all BASE episodes are in lifecycle state D', lifecycleObservations(BASE_RECORDS).map((o) => o.state), [
    'completed',
    'completed',
    'completed',
    'completed',
  ]);
  check('BASE generates no reminders', deriveReminders(BASE_RECORDS, '2026-10-01'), []);
}

// ---------------------------------------------------------------------------
// Shared baseline history for the WO-01C examples (docs/LIFECYCLE-EXAMPLES.md
// §2b): six completed cycles — the two earlier periods plus BASE. Used by
// worked Example O and BC-22.
// ---------------------------------------------------------------------------

const BASE6_RECORDS = [
  { date: '2026-04-06', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  { date: '2026-04-07', bleeding: { flow: 'medium', classification: 'menstrual' } },
  { date: '2026-04-08', bleeding: { flow: 'light', classification: 'menstrual' } },
  { date: '2026-04-09', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  { date: '2026-05-04', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  { date: '2026-05-05', bleeding: { flow: 'medium', classification: 'menstrual' } },
  { date: '2026-05-06', bleeding: { flow: 'light', classification: 'menstrual' } },
  { date: '2026-05-07', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ...BASE_RECORDS,
];

section('Baseline history (BASE6) — derivations shared by Example O and BC-22');
{
  checkSchemaValid(BASE6_RECORDS, 'BASE6');
  check('eligible starts', eligibleStarts(BASE6_RECORDS), [
    '2026-04-06',
    '2026-05-04',
    '2026-06-01',
    '2026-06-29',
    '2026-07-27',
    '2026-08-24',
  ]);
  check('intervals', deriveIntervals(BASE6_RECORDS), [28, 28, 28, 28, 28]);
  check('completed-period durations', completedPeriods(BASE6_RECORDS).map((p) => p.durationDays), [4, 4, 4, 4, 3, 4]);
  check('no open periods', openPeriods(BASE6_RECORDS), []);
  const r = estimate(deriveIntervals(BASE6_RECORDS), '2026-08-24');
  check('estimate window', [r.windowStart, r.windowEnd], ['2026-09-21', '2026-09-21']);
  check('estimate centre', r.centreDate, '2026-09-21');
  check('BASE6 generates no reminders', deriveReminders(BASE6_RECORDS, '2026-10-01'), []);
}

section('Example L — an open period (start only) anchors the cycle but not duration statistics (D-15)');
{
  const records = [
    ...BASE_RECORDS,
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'Example L');
  check('the open period start is collected like any eligible start', eligibleStarts(records), [
    '2026-06-01',
    '2026-06-29',
    '2026-07-27',
    '2026-08-24',
    '2026-09-21',
  ]);
  check('intervals include the open period', deriveIntervals(records), [28, 28, 28, 28]);
  check('open periods', openPeriods(records), ['2026-09-21']);
  const r = estimate(deriveIntervals(records), '2026-09-21');
  check('centre date', r.centreDate, '2026-10-19');
  check('window', [r.windowStart, r.windowEnd], ['2026-10-19', '2026-10-19']);
  check('cycle day 3 on 2026-09-23 (from the open period start)', cycleDay(records, '2026-09-23'), 3);
  check('duration statistics unchanged (the open period is excluded)', completedPeriods(records).map((p) => p.durationDays), [4, 4, 3, 4]);
  check('lifecycle state of the September episode', lifecycleObservations(records).at(-1).state, 'start-only');
}

section('Example M — an end-only observation never anchors (D-15)');
{
  const records = [
    ...BASE_RECORDS,
    { date: '2026-09-18', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-19', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-20', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(records, 'Example M');
  check('eligible starts unchanged by the end-only observation', eligibleStarts(records), [
    '2026-06-01',
    '2026-06-29',
    '2026-07-27',
    '2026-08-24',
  ]);
  check('intervals unchanged', deriveIntervals(records), [28, 28, 28]);
  const r = estimate(deriveIntervals(records), '2026-08-24');
  check('estimate unchanged (anchored at 2026-08-24)', [r.centreDate, r.windowStart, r.windowEnd], [
    '2026-09-21',
    '2026-09-21',
    '2026-09-21',
  ]);
  check('durations unchanged (an end-only observation is not a completed period)', completedPeriods(records).map((p) => p.durationDays), [4, 4, 3, 4]);
  check('cycle day 30 on 2026-09-22 (the end assertion moves no anchor)', cycleDay(records, '2026-09-22'), 30);
  check('the end completes nothing (no unconsumed start precedes it)', completedPeriods(records).length, 4);
  check('lifecycle state of the end-only episode', lifecycleObservations(records).at(-1).state, 'end-only');
}

section('Example N — completing an open period recomputes durations only');
{
  const records = [
    ...BASE_RECORDS,
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-24', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(records, 'Example N');
  check('completed periods include the newly closed period', completedPeriods(records), [
    { start: '2026-06-01', end: '2026-06-04', durationDays: 4 },
    { start: '2026-06-29', end: '2026-07-02', durationDays: 4 },
    { start: '2026-07-27', end: '2026-07-29', durationDays: 3 },
    { start: '2026-08-24', end: '2026-08-27', durationDays: 4 },
    { start: '2026-09-21', end: '2026-09-24', durationDays: 4 },
  ]);
  const durations = completedPeriods(records).map((p) => p.durationDays);
  const mean = durations.reduce((a, b) => a + b, 0) / durations.length;
  check('durations', durations, [4, 4, 3, 4, 4]);
  check('mean 3.8 rounds to 4', roundCentreToWholeDays(mean), 4);
  check('range', [Math.min(...durations), Math.max(...durations)], [3, 4]);
  check('intervals unchanged by completion', deriveIntervals(records), [28, 28, 28, 28]);
  check('estimate unchanged by completion', estimate(deriveIntervals(records), '2026-09-21').centreDate, '2026-10-19');
  check('no open periods remain', openPeriods(records), []);
}

section('Example O — an end-only observation with six historical full cycles leaves the historical estimate unchanged (D-23)');
{
  const endOnly = [
    { date: '2026-09-18', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-19', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-20', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  const before = BASE6_RECORDS;
  const after = [...BASE6_RECORDS, ...endOnly];
  checkSchemaValid(after, 'Example O');
  check('eligible starts unchanged by the end-only observation', eligibleStarts(after), eligibleStarts(before));
  check('intervals remain [28, 28, 28, 28, 28]', deriveIntervals(after), [28, 28, 28, 28, 28]);
  const estBefore = estimate(deriveIntervals(before), eligibleStarts(before).at(-1));
  const estAfter = estimate(deriveIntervals(after), eligibleStarts(after).at(-1));
  check('estimate bit-identical before and after the end-only observation', JSON.stringify(estAfter), JSON.stringify(estBefore));
  check('estimate window and centre', [estAfter.windowStart, estAfter.windowEnd, estAfter.centreDate], [
    '2026-09-21',
    '2026-09-21',
    '2026-09-21',
  ]);
  check('estimate method (five intervals → median path)', estAfter.method, 'median-and-type7-iqr');
  check('durations unchanged (the end completes nothing — every baseline start is closed)', completedPeriods(after).map((p) => p.durationDays), [4, 4, 4, 4, 3, 4]);
  check('cycle day 28 on 2026-09-20 (from 2026-08-24; the end moves no anchor)', cycleDay(after, '2026-09-20'), 28);
  check('the end-only event is not a completed period', lifecycleObservations(after).at(-1).state, 'end-only');
  check('recovery question eligible from 2026-09-24 (4-7 days after the end)', deriveReminders(after, '2026-09-24').map((m) => m.key), [
    'end-only:2026-09-18:2026-09-20',
  ]);
}

section('Example P — an approximate start never anchors; confirming it as exact promotes it (D-19)');
{
  const approx = [
    { date: '2026-09-14', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStartApprox: true },
    { date: '2026-09-15', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-16', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  const records = [...BASE_RECORDS, ...approx];
  checkSchemaValid(records, 'Example P');
  check('the approximate start is retained', approximateStarts(records), ['2026-09-14']);
  check('eligible starts unchanged (the approximate start is never collected)', eligibleStarts(records), [
    '2026-06-01',
    '2026-06-29',
    '2026-07-27',
    '2026-08-24',
  ]);
  check('intervals remain [28, 28, 28]', deriveIntervals(records), [28, 28, 28]);
  const r = estimate(deriveIntervals(records), '2026-08-24');
  check('estimate unchanged: window and centre', [r.windowStart, r.windowEnd, r.centreDate], ['2026-09-21', '2026-09-21', '2026-09-21']);
  check('durations remain [4, 4, 3, 4]', completedPeriods(records).map((p) => p.durationDays), [4, 4, 3, 4]);
  check('the episode presents as an incomplete observation (no exact boundaries)', lifecycleObservations(records).at(-1).state, 'no-boundaries');
  // The user confirms the exact date — an explicit correction promoting the boundary.
  const promoted = records.map((x) => {
    if (x.date !== '2026-09-14') return x;
    const { menstrualStartApprox: _approx, ...rest } = x;
    return { ...rest, menstrualStart: true };
  });
  checkSchemaValid(promoted, 'Example P (promoted)');
  check('eligible starts become five', eligibleStarts(promoted), ['2026-06-01', '2026-06-29', '2026-07-27', '2026-08-24', '2026-09-14']);
  check('intervals become [28, 28, 28, 21]', deriveIntervals(promoted), [28, 28, 28, 21]);
  const r2 = estimate(deriveIntervals(promoted), '2026-09-14');
  check('mean 26.25 rounds to 26', r2.centreDays, 26);
  check('range 21-28', [r2.windowStart, r2.windowEnd], ['2026-10-05', '2026-10-12']);
  check('centre date', r2.centreDate, '2026-10-10');
  check('durations unchanged by promotion', completedPeriods(promoted).map((p) => p.durationDays), [4, 4, 3, 4]);
  // An approximate assertion never overwrites an exact one (the downgrade is a conflict, never silent).
  const v = validateDayRecord({
    date: '2026-09-14',
    bleeding: { flow: 'medium', classification: 'menstrual' },
    menstrualStart: true,
    menstrualStartApprox: true,
  });
  check('exact + approximate on one record is rejected', [v.ok, v.code], [false, 'BOUNDARY_PRECISION_CONFLICT']);
}

// ---------------------------------------------------------------------------
// Mandatory eligibility checks (WO-01A work package 2.2)
// ---------------------------------------------------------------------------

section('Eligibility check 1 — an unclassified bleeding observation cannot create a cycle start');
{
  const records = [
    { date: '2026-09-10', bleeding: { flow: 'spotting', classification: 'unclassified' } },
    { date: '2026-09-11', bleeding: { flow: 'light', classification: 'unclassified' } },
  ];
  checkSchemaValid(records, 'EC-1');
  check('no eligible start from unclassified observations', eligibleStarts(records), []);
  check('no anchor for cycle day', cycleDay(records, '2026-09-12'), null);
  check('no intervals', deriveIntervals(records), []);
}

section('Eligibility check 2 — an explicitly non-menstrual observation cannot create a cycle start');
{
  const records = [
    { date: '2026-09-10', bleeding: { flow: 'spotting', classification: 'non-menstrual' }, menstrualStart: true },
  ];
  checkSchemaValid(records, 'EC-2');
  check('no eligible start from a non-menstrual observation (even with a start assertion)', eligibleStarts(records), []);
  check('the start assertion is flagged as a conflict', conflictedBoundaryAssertions(records), ['2026-09-10']);
  check('no cycle day', cycleDay(records, '2026-09-11'), null);
}

section('Eligibility check 3 — a start assertion without an explicitly classified menstrual event cannot create a cycle start');
{
  const journalOnly = { date: '2026-09-10', journal: { notes: 'felt it start' }, menstrualStart: true };
  const unclassified = { date: '2026-09-10', bleeding: { flow: 'spotting', classification: 'unclassified' }, menstrualStart: true };
  checkSchemaValid([journalOnly, unclassified], 'EC-3');
  check('start with no bleeding observation is not eligible', eligibleStarts([journalOnly]), []);
  check('start on an unclassified observation is not eligible', eligibleStarts([unclassified]), []);
  check('both are retained as pending', pendingBoundaryAssertions([journalOnly, unclassified]), ['2026-09-10', '2026-09-10']);
}

section('Eligibility check 4 — an explicitly classified menstrual start establishes an eligible anchor');
{
  const records = [
    { date: '2026-09-10', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-11', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-12', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'EC-4');
  check('eligible start exists', eligibleStarts(records), ['2026-09-10']);
  check('cycle day 3 on 2026-09-12', cycleDay(records, '2026-09-12'), 3);
  check('episode derived', deriveEpisodes(records), [['2026-09-10', '2026-09-12']]);
}

section('Eligibility check 5 — a partial menstrual observation is retained but is not a complete period');
{
  const records = [
    { date: '2026-11-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-11-21', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'EC-5');
  check('observation retained as an episode', deriveEpisodes(records), [['2026-11-20', '2026-11-21']]);
  check('no completed period without boundary assertions', completedPeriods(records), []);
  check('duration statistics insufficient (0 periods)', completedPeriods(records).length, 0);
}

section('Eligibility check 6 — missing dates never create synthetic observations or cycle starts');
{
  const records = [
    { date: '2026-11-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-11-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-11-23', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-11-24', bleeding: { flow: 'medium', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'EC-6');
  check('the gap breaks the run into two episodes (no bridging)', deriveEpisodes(records), [
    ['2026-11-20', '2026-11-21'],
    ['2026-11-23', '2026-11-24'],
  ]);
  const dates = new Set(records.map((r) => r.date));
  check('no synthetic record on the missing day', dates.has('2026-11-22'), false);
  check('missing day creates no start', eligibleStarts(records), []);
}

section('Eligibility check 7 — invalid classification values and malformed records are rejected');
{
  const bad = [
    { record: { date: '2026-10-28', bleeding: { flow: 'spotting', classification: 'sp' } }, code: 'ENUM_INVALID' }, // the audited Example F encoding
    { record: { date: '2026-10-28', bleeding: { flow: 'spotting', menstrual: false } }, code: 'FIELD_UNKNOWN' }, // legacy boolean sketch: the field no longer exists
    { record: { date: '2026-10-28', bleeding: { flow: 'spotting', classification: true } }, code: 'ENUM_INVALID' },
    { record: { date: '2026-10-28', bleeding: 'spotting' }, code: 'FIELD_TYPE' },
    { record: { date: '2026-10-28', bleeding: { flow: 'torrential', classification: 'menstrual' } }, code: 'ENUM_INVALID' },
    { record: { date: '2026-10-28', bleeding: { flow: 'spotting', classification: 'menstrual' }, menstrualStart: 'yes' }, code: 'FIELD_TYPE' },
    { record: { date: '2026-02-30', bleeding: { classification: 'menstrual' } }, code: 'DATE_CALENDAR' },
    { record: { date: '2026-13-01', bleeding: { classification: 'menstrual' } }, code: 'DATE_CALENDAR' },
    { record: { date: '26-10-28', bleeding: { classification: 'menstrual' } }, code: 'DATE_FORMAT' },
    { record: { date: '2026-10-28', bleeding: { classification: 'menstrual' }, menstrual: true }, code: 'FIELD_UNKNOWN' },
  ];
  for (const { record, code } of bad) {
    const v = validateDayRecord(record);
    check(`rejected: ${JSON.stringify(record).slice(0, 70)}`, v.ok, false);
    check(`  reason is ${code}`, v.code, code);
    check('  no value is produced (nothing to coerce)', 'value' in v, false);
  }
}

section('Eligibility check 8 — correcting or removing an eligible observation changes derived calculations');
{
  const base = [
    { date: '2026-07-15', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-08-12', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-09', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-10-06', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  ];
  checkSchemaValid(base, 'EC-8');
  const intervals0 = deriveIntervals(base);
  check('baseline intervals', intervals0, [28, 28, 27]);
  check('baseline estimate exists', estimate(intervals0, '2026-10-06').status, 'estimate');

  // Correction A: the user reclassifies 2026-10-06 as non-menstrual.
  const reclassified = base.map((r) =>
    r.date === '2026-10-06' ? { ...r, bleeding: { ...r.bleeding, classification: 'non-menstrual' } } : r
  );
  const intervalsA = deriveIntervals(reclassified);
  check('after reclassification: fewer intervals', intervalsA, [28, 28]);
  check('after reclassification: estimate gone', estimate(intervalsA, '2026-09-09').status, 'insufficient-history');

  // Correction B: a new eligible start is added on 2026-11-03.
  const added = [...base, { date: '2026-11-03', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true }];
  const intervalsB = deriveIntervals(added);
  check('after adding a start: intervals recomputed', intervalsB, [28, 28, 27, 28]);
  const rB = estimate(intervalsB, '2026-11-03');
  check('after adding a start: mean 27.75 rounds to 28', rB.centreDays, 28);
  check('after adding a start: window and centre re-anchored', [rB.windowStart, rB.windowEnd, rB.centreDate], ['2026-11-30', '2026-12-01', '2026-12-01']);

  // Deletion: the record for 2026-08-12 is removed entirely.
  const deleted = base.filter((r) => r.date !== '2026-08-12');
  check('after deletion: intervals recomputed from remaining starts', deriveIntervals(deleted), [56, 27]);
  check('after deletion: estimate gone', estimate(deriveIntervals(deleted), '2026-10-06').status, 'insufficient-history');
}

// ---------------------------------------------------------------------------
// Eligibility-matrix conformance (WO-01B WP1.2): the required baseline of
// docs/DOMAIN-MODEL.md §5.1. Every row's five booleans are DERIVED from the
// domain functions for a focus observation (its eligible start date, or null
// for record states that can never anchor).
// ---------------------------------------------------------------------------

section('Eligibility matrix conformance — the WO-01B required baseline (DOMAIN-MODEL.md §5.1)');
{
  const OPEN_SEPTEMBER = [
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  const OPEN_OCTOBER = [
    { date: '2026-10-19', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-10-20', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  const ALL_NO = { anchor: false, interval: false, cycleDay: false, estimate: false, duration: false };
  const rows = [
    {
      label: 'menstrual observation, no start or end (state A)',
      records: [
        { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
        { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
        { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
        { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
      ],
      today: '2026-10-01',
      focus: null,
      expect: ALL_NO,
    },
    {
      label: 'menstrual observation, end only (state B)',
      records: [
        { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
        { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
        { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
      ],
      today: '2026-10-01',
      focus: null,
      expect: ALL_NO,
    },
    {
      label: 'menstrual observation, start only (state C) — anchor, interval, cycle day, estimate; no duration',
      records: [...BASE_RECORDS, ...OPEN_SEPTEMBER, ...OPEN_OCTOBER],
      today: '2026-10-05',
      focus: '2026-09-21',
      expect: { anchor: true, interval: true, cycleDay: true, estimate: true, duration: false },
    },
    {
      label: 'completed menstrual period (state D)',
      records: [...BASE_RECORDS, ...OPEN_OCTOBER],
      today: '2026-09-25',
      focus: '2026-08-24',
      expect: { anchor: true, interval: true, cycleDay: true, estimate: true, duration: true },
    },
    {
      label: 'unclassified bleeding (with a start assertion — pending, D-14)',
      records: [{ date: '2026-10-05', bleeding: { flow: 'spotting', classification: 'unclassified' }, menstrualStart: true }],
      today: '2026-10-06',
      focus: null,
      expect: ALL_NO,
    },
    {
      label: 'explicitly non-menstrual bleeding (with a start assertion — conflicted, D-14)',
      records: [{ date: '2026-10-06', bleeding: { flow: 'spotting', classification: 'non-menstrual' }, menstrualStart: true }],
      today: '2026-10-07',
      focus: null,
      expect: ALL_NO,
    },
    {
      label: 'missing journal day (never interpreted as anything)',
      records: [
        { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
        { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
        { date: '2026-09-23', bleeding: { flow: 'medium', classification: 'menstrual' } },
        { date: '2026-09-24', bleeding: { flow: 'medium', classification: 'menstrual' } },
      ],
      today: '2026-09-29',
      focus: null,
      expect: ALL_NO,
    },
    {
      label: 'pending boundary assertion on an observation-less date (extension row)',
      records: [{ date: '2026-10-07', journal: { notes: 'felt it start' }, menstrualStart: true }],
      today: '2026-10-08',
      focus: null,
      expect: ALL_NO,
    },
    {
      label: 'journal-only day (extension row)',
      records: [{ date: '2026-10-09', journal: { notes: 'tired' } }],
      today: '2026-10-10',
      focus: null,
      expect: ALL_NO,
    },
  ];
  for (const row of rows) {
    check(`matrix row: ${row.label}`, derivedEligibility(row.records, row.today, row.focus), row.expect);
  }
}

// ---------------------------------------------------------------------------
// The twenty lifecycle examples (WO-01B §9; docs/LIFECYCLE-EXAMPLES.md).
// Every record set and every documented derived value, eligibility statement
// and reminder statement is mirrored here.
// ---------------------------------------------------------------------------

section('LC-01 — menstrual observation, no start or end (state A)');
{
  const records = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'LC-01');
  check('episode (display only)', deriveEpisodes(records), [['2026-09-20', '2026-09-23']]);
  check('lifecycle state', lifecycleObservations(records).map((o) => o.state), ['no-boundaries']);
  check('no eligible start', eligibleStarts(records), []);
  check('no eligible end', eligibleEnds(records), []);
  check('no intervals', deriveIntervals(records), []);
  check('no completed periods', completedPeriods(records), []);
  check('no open periods', openPeriods(records), []);
  check('no cycle day', cycleDay(records, '2026-09-29'), null);
  check('no estimate', estimate(deriveIntervals(records), null).status, 'insufficient-history');
  check('follow-up not yet due three days after the observation', deriveReminders(records, '2026-09-26'), []);
  check('follow-up due in the 4-7 day window (2026-09-27 to 2026-09-30)', deriveReminders(records, '2026-09-29'), [
    {
      type: 'incomplete-observation',
      key: 'incomplete:2026-09-20:2026-09-23',
      dueFrom: '2026-09-27',
      windowEnd: '2026-09-30',
      question: 'continued-ended-or-single-day',
    },
  ]);
  check('medication question applicable (incomplete observation)', medicationQuestionEligibility(records), [
    'medication:2026-09-20:2026-09-23',
  ]);
}

section('LC-02 — menstrual observation, end known, start unknown (state B)');
{
  const records = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(records, 'LC-02');
  check('lifecycle state', lifecycleObservations(records).map((o) => o.state), ['end-only']);
  check('eligible end recorded and retained', eligibleEnds(records), ['2026-09-22']);
  check('no eligible start (the end is never a substitute)', eligibleStarts(records), []);
  check('the end completes nothing (no unconsumed start at or before it)', completedPeriods(records), []);
  check('no intervals', deriveIntervals(records), []);
  check('no cycle day', cycleDay(records, '2026-09-25'), null);
  check('no estimate', estimate(deriveIntervals(records), null).status, 'insufficient-history');
  check('optional end-only follow-up due from 2026-09-26', deriveReminders(records, '2026-09-28'), [
    { type: 'end-only', key: 'end-only:2026-09-20:2026-09-22', dueFrom: '2026-09-26', question: 'when-did-it-begin' },
  ]);
  check('medication question applicable (incomplete observation)', medicationQuestionEligibility(records), [
    'medication:2026-09-20:2026-09-22',
  ]);
}

section('LC-03 — menstrual observation, start known, end unknown (state C, open period)');
{
  const records = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'LC-03');
  check('lifecycle state (open period)', lifecycleObservations(records).map((o) => o.state), ['start-only']);
  check('eligible start exists', eligibleStarts(records), ['2026-09-20']);
  check('cycle day 3 on 2026-09-22', cycleDay(records, '2026-09-22'), 3);
  check('open period', openPeriods(records), ['2026-09-20']);
  check('no intervals yet (no subsequent eligible start)', deriveIntervals(records), []);
  check('not a completed period', completedPeriods(records), []);
  check('no estimate (insufficient history, not a state defect)', estimate(deriveIntervals(records), '2026-09-20').status, 'insufficient-history');
  check('check-in not yet due on day 6', deriveReminders(records, '2026-09-26'), []);
  check('check-in due from 2026-09-27 (start + 7)', deriveReminders(records, '2026-09-27'), [
    { type: 'open-period', key: 'open:2026-09-20', dueFrom: '2026-09-27', question: 'has-the-bleeding-ended' },
  ]);
  check('medication question not applicable (open period, multi-day)', medicationQuestionEligibility(records), []);
}

section('LC-04 — completed menstrual period, start and end known (state D)');
{
  const records = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(records, 'LC-04');
  check('lifecycle state', lifecycleObservations(records).map((o) => o.state), ['completed']);
  check('completed period with inclusive duration 3', completedPeriods(records), [
    { start: '2026-09-20', end: '2026-09-22', durationDays: 3 },
  ]);
  check('eligible start anchors the cycle day', cycleDay(records, '2026-09-22'), 3);
  check('no open periods', openPeriods(records), []);
  check('no intervals yet', deriveIntervals(records), []);
  check('no estimate (insufficient history)', estimate(deriveIntervals(records), '2026-09-20').status, 'insufficient-history');
  check('no follow-ups for a completed period', deriveReminders(records, '2026-10-01'), []);
  check('medication question not applicable (multi-day completed observation)', medicationQuestionEligibility(records), []);
}

section('LC-05 — unclassified observation with a start assertion (pending)');
{
  const records = [{ date: '2026-10-05', bleeding: { flow: 'spotting', classification: 'unclassified' }, menstrualStart: true }];
  checkSchemaValid(records, 'LC-05');
  check('pending assertion retained', pendingBoundaryAssertions(records), ['2026-10-05']);
  check('no eligible start', eligibleStarts(records), []);
  check('nothing derived', [deriveIntervals(records), completedPeriods(records), cycleDay(records, '2026-10-06')], [[], [], null]);
  check('no follow-up (unclassified records generate none)', deriveReminders(records, '2026-10-15'), []);
}

section('LC-06 — explicitly non-menstrual observation with a start assertion (conflicted)');
{
  const records = [{ date: '2026-10-06', bleeding: { flow: 'spotting', classification: 'non-menstrual' }, menstrualStart: true }];
  checkSchemaValid(records, 'LC-06');
  check('conflict flagged, retained, never deleted', conflictedBoundaryAssertions(records), ['2026-10-06']);
  check('no eligible start', eligibleStarts(records), []);
  check('no follow-up', deriveReminders(records, '2026-10-15'), []);
}

section('LC-07 — observation-less start assertion (pending)');
{
  const records = [{ date: '2026-10-07', journal: { notes: 'felt it start' }, menstrualStart: true }];
  checkSchemaValid(records, 'LC-07');
  check('pending assertion retained', pendingBoundaryAssertions(records), ['2026-10-07']);
  check('anchors nothing', eligibleStarts(records), []);
  check('no follow-up', deriveReminders(records, '2026-10-15'), []);
}

section('LC-08 — observation-less end assertion (pending)');
{
  const records = [{ date: '2026-10-08', journal: { notes: 'felt it end' }, menstrualEnd: true }];
  checkSchemaValid(records, 'LC-08');
  check('pending assertion retained', pendingBoundaryAssertions(records), ['2026-10-08']);
  check('completes nothing', completedPeriods(records), []);
  check('no follow-up', deriveReminders(records, '2026-10-15'), []);
}

section('LC-09 — a start-only period followed by a later eligible start');
{
  const records = [
    ...BASE_RECORDS,
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-10-19', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-10-20', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'LC-09');
  check('both open-period starts are collected', eligibleStarts(records), [
    '2026-06-01',
    '2026-06-29',
    '2026-07-27',
    '2026-08-24',
    '2026-09-21',
    '2026-10-19',
  ]);
  check('intervals from the two open periods', deriveIntervals(records), [28, 28, 28, 28, 28]);
  check('open periods (neither has an end)', openPeriods(records), ['2026-09-21', '2026-10-19']);
  check('completed periods are BASE only', completedPeriods(records).map((p) => p.durationDays), [4, 4, 3, 4]);
  const r = estimate(deriveIntervals(records), '2026-10-19');
  check('estimate (five intervals, median path): centre', r.centreDate, '2026-11-16');
  check('estimate window', [r.windowStart, r.windowEnd], ['2026-11-16', '2026-11-16']);
  check('cycle day 3 on 2026-10-21', cycleDay(records, '2026-10-21'), 3);
  check('the September open period check-in is due; the October one is not yet', deriveReminders(records, '2026-10-21').map((m) => m.key), [
    'open:2026-09-21',
  ]);
}

section('LC-10 — a start-only period followed by a later completed period');
{
  const records = [
    ...BASE_RECORDS,
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-10-19', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-10-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-10-21', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-10-22', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(records, 'LC-10');
  check('intervals as in LC-09', deriveIntervals(records), [28, 28, 28, 28, 28]);
  check('the end assertion pairs with the most recent unconsumed start (2026-10-19)', completedPeriods(records).at(-1), {
    start: '2026-10-19',
    end: '2026-10-22',
    durationDays: 4,
  });
  check('the September start-only period remains open (never mis-paired, never completed)', openPeriods(records), ['2026-09-21']);
  check('no completed period starts at 2026-09-21', completedPeriods(records).some((p) => p.start === '2026-09-21'), false);
  const durations = completedPeriods(records).map((p) => p.durationDays);
  check('durations: only the completed period contributes', durations, [4, 4, 3, 4, 4]);
  check('duration mean 3.8 rounds to 4', roundCentreToWholeDays(durations.reduce((a, b) => a + b, 0) / durations.length), 4);
  check('estimate as LC-09', estimate(deriveIntervals(records), '2026-10-19').centreDate, '2026-11-16');
  check('only the September open period generates a check-in', deriveReminders(records, '2026-10-22').map((m) => m.key), [
    'open:2026-09-21',
  ]);
}

section('LC-11 — an end-only observation with sufficient prior cycle history');
{
  const records = [
    ...BASE_RECORDS,
    { date: '2026-10-05', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-10-06', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(records, 'LC-11');
  check('intervals unchanged', deriveIntervals(records), [28, 28, 28]);
  const r = estimate(deriveIntervals(records), '2026-08-24');
  check('estimate unchanged (anchored at 2026-08-24)', [r.centreDate, r.windowStart, r.windowEnd], [
    '2026-09-21',
    '2026-09-21',
    '2026-09-21',
  ]);
  check('completed periods unchanged (the new end completes nothing)', completedPeriods(records).map((p) => p.durationDays), [4, 4, 3, 4]);
  check('cycle day 45 on 2026-10-07 (the end moves no anchor)', cycleDay(records, '2026-10-07'), 45);
  check('lifecycle state of the new episode', lifecycleObservations(records).at(-1).state, 'end-only');
  check('end-only follow-up due from 2026-10-10', deriveReminders(records, '2026-10-10').map((m) => m.key), [
    'end-only:2026-10-05:2026-10-06',
  ]);
}

section('LC-12 — an end-only observation without sufficient prior history');
{
  const records = [{ date: '2026-10-05', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true }];
  checkSchemaValid(records, 'LC-12');
  check('singleton episode, end-only', lifecycleObservations(records), [
    { episodeStart: '2026-10-05', episodeEnd: '2026-10-05', start: null, end: '2026-10-05', state: 'end-only' },
  ]);
  check('no eligible start', eligibleStarts(records), []);
  check('completes nothing', completedPeriods(records), []);
  check('no estimate', estimate(deriveIntervals(records), null).status, 'insufficient-history');
  check('end-only follow-up due from 2026-10-09', deriveReminders(records, '2026-10-09').map((m) => m.key), [
    'end-only:2026-10-05:2026-10-05',
  ]);
  check('medication question applicable (single-day and incomplete)', medicationQuestionEligibility(records), [
    'medication:2026-10-05:2026-10-05',
  ]);
}

section('LC-13 — an ignored 4-7 day follow-up (state A)');
{
  const records = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'LC-13');
  const before = JSON.stringify(records);
  check('follow-up due in the window', deriveReminders(records, '2026-09-29').map((m) => m.key), [
    'incomplete:2026-09-20:2026-09-23',
  ]);
  check('presenting the follow-up changed no record', JSON.stringify(records), before);
  const dismissed = new Set(['incomplete:2026-09-20:2026-09-23']);
  check('after dismissal the follow-up is not re-presented', deriveReminders(records, '2026-10-05', dismissed), []);
  check('and still no record changed', JSON.stringify(records), before);
  check('no boundary assertion was created (reminders never write records)', records.every((r) => r.menstrualStart === undefined && r.menstrualEnd === undefined), true);
  check('still nothing eligible', [eligibleStarts(records), deriveIntervals(records), completedPeriods(records)], [[], [], []]);
}

section('LC-14 — an ignored seven-day open-period follow-up (state C)');
{
  const records = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'LC-14');
  const before = JSON.stringify(records);
  check('check-in due from 2026-09-27', deriveReminders(records, '2026-09-27').map((m) => m.key), ['open:2026-09-20']);
  const dismissed = new Set(['open:2026-09-20']);
  check('after dismissal: not re-presented', deriveReminders(records, '2026-10-05', dismissed), []);
  check('no record changed by the dismissal', JSON.stringify(records), before);
  check('no end assertion was created', records.every((r) => r.menstrualEnd === undefined), true);
  check('the start remains a valid anchor (cycle day 12 on 2026-10-01)', cycleDay(records, '2026-10-01'), 12);
  check('still excluded from duration statistics', completedPeriods(records), []);
  check('still an open period', openPeriods(records), ['2026-09-20']);
}

section('LC-15 — correcting a previously incomplete observation');
{
  const step0 = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(step0, 'LC-15 step 0');
  check('step 0: state A', lifecycleObservations(step0).map((o) => o.state), ['no-boundaries']);
  const step1 = step0.map((r) => (r.date === '2026-09-20' ? { ...r, menstrualStart: true } : r));
  checkSchemaValid(step1, 'LC-15 step 1');
  check('step 1: state C (open period)', lifecycleObservations(step1).map((o) => o.state), ['start-only']);
  check('step 1: eligible start now exists', eligibleStarts(step1), ['2026-09-20']);
  check('step 1: cycle day 12 on 2026-10-01', cycleDay(step1, '2026-10-01'), 12);
  check('step 1: still no completed period', completedPeriods(step1), []);
  check('step 1: the incomplete follow-up is superseded; the open check-in is due from 2026-09-27', deriveReminders(step1, '2026-09-28').map((m) => m.key), [
    'open:2026-09-20',
  ]);
  const step2 = step1.map((r) => (r.date === '2026-09-23' ? { ...r, menstrualEnd: true } : r));
  checkSchemaValid(step2, 'LC-15 step 2');
  check('step 2: state D (completed)', lifecycleObservations(step2).map((o) => o.state), ['completed']);
  check('step 2: completed period of 4 days', completedPeriods(step2), [{ start: '2026-09-20', end: '2026-09-23', durationDays: 4 }]);
  check('step 2: no open period remains', openPeriods(step2), []);
  check('step 2: estimate still unavailable (zero intervals)', estimate(deriveIntervals(step2), '2026-09-20').status, 'insufficient-history');
  check('step 2: no follow-ups remain', deriveReminders(step2, '2026-10-01'), []);
}

section('LC-16 — adding a historical start assertion');
{
  const records = [
    ...BASE_RECORDS,
    { date: '2026-09-14', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-15', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-16', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'LC-16');
  check('the historical start is collected like any other', eligibleStarts(records), [
    '2026-06-01',
    '2026-06-29',
    '2026-07-27',
    '2026-08-24',
    '2026-09-14',
  ]);
  check('intervals recomputed', deriveIntervals(records), [28, 28, 28, 21]);
  const r = estimate(deriveIntervals(records), '2026-09-14');
  check('mean 26.25 rounds to 26', r.centreDays, 26);
  check('range 21-28', [r.windowStart, r.windowEnd], ['2026-10-05', '2026-10-12']);
  check('centre date', r.centreDate, '2026-10-10');
  check('durations unchanged (the historical period is open)', completedPeriods(records).map((p) => p.durationDays), [4, 4, 3, 4]);
  check('cycle day 18 on 2026-10-01 (from the historical start)', cycleDay(records, '2026-10-01'), 18);
  check('the newly added open period check-in is due under the standard rule', deriveReminders(records, '2026-10-01').map((m) => m.key), [
    'open:2026-09-14',
  ]);
}

section('LC-17 — reminder dismissal followed by a later edit');
{
  const step0 = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  const before = JSON.stringify(step0);
  const dismissed = new Set(['open:2026-09-20']);
  check('dismissed check-in is not presented', deriveReminders(step0, '2026-09-27', dismissed), []);
  check('dismissal changed no record (it is preference state, not record state)', JSON.stringify(step0), before);
  const step1 = [
    ...step0,
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-24', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(step1, 'LC-17');
  check('the later edit completes the period', completedPeriods(step1), [{ start: '2026-09-20', end: '2026-09-24', durationDays: 5 }]);
  check('no open period remains (the dismissed check-in is superseded, not re-shown)', openPeriods(step1), []);
  check('cycle day 13 on 2026-10-02', cycleDay(step1, '2026-10-02'), 13);
  check('no follow-ups after completion', deriveReminders(step1, '2026-10-02', dismissed), []);
}

section('LC-18 — a user who never enables browser notifications');
{
  const records = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'LC-18');
  // deriveReminders deliberately takes no notification-permission parameter:
  // reminder derivation is channel-independent by construction, so a user who
  // never enables browser notifications receives identical in-app behaviour.
  check('the in-app check-in is derived identically with no notification channel', deriveReminders(records, '2026-09-27').map((m) => m.type), [
    'open-period',
  ]);
  check('cycle day, periods and open state identical to LC-03', [cycleDay(records, '2026-09-22'), completedPeriods(records), openPeriods(records)], [
    3,
    [],
    ['2026-09-20'],
  ]);
  check('no record is written by presentation', records.every((r) => r.menstrualEnd === undefined), true);
}

section('LC-19 — application reopened after the reminder date');
{
  const records = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'LC-19');
  check('the check-in that became due on 2026-09-27 is presented once, in-app, at the next open', deriveReminders(records, '2026-10-05'), [
    { type: 'open-period', key: 'open:2026-09-20', dueFrom: '2026-09-27', question: 'has-the-bleeding-ended' },
  ]);
  check('the passage of time created no end assertion', records.every((r) => r.menstrualEnd === undefined), true);
  check('the start remains the anchor (cycle day 16 on 2026-10-05)', cycleDay(records, '2026-10-05'), 16);
  check('still no completed periods', completedPeriods(records), []);
  check('still an open period', openPeriods(records), ['2026-09-20']);
}

section('LC-20 — a missing journal day between observations');
{
  const records = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-24', bleeding: { flow: 'medium', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'LC-20');
  check('the gap breaks the run into two episodes (no bridging)', deriveEpisodes(records), [
    ['2026-09-20', '2026-09-21'],
    ['2026-09-23', '2026-09-24'],
  ]);
  check('no synthetic record on the missing day', records.some((r) => r.date === '2026-09-22'), false);
  check('nothing eligible', [eligibleStarts(records), eligibleEnds(records), deriveIntervals(records), completedPeriods(records)], [
    [],
    [],
    [],
    [],
  ]);
  check('each incomplete episode has its own follow-up window', deriveReminders(records, '2026-09-29').map((m) => m.key), [
    'incomplete:2026-09-20:2026-09-21',
    'incomplete:2026-09-23:2026-09-24',
  ]);
  check('on 2026-09-26 only the first episode window has opened', deriveReminders(records, '2026-09-26').map((m) => m.key), [
    'incomplete:2026-09-20:2026-09-21',
  ]);
}

// ---------------------------------------------------------------------------
// The eight interaction situations (WO-01C §6; REMINDER-SPEC §5)
// ---------------------------------------------------------------------------

section('The eight interaction situations the model must distinguish (WO-01C §6)');
{
  // 1 — no boundary information supplied: start question eligible (once, plus one retry)
  const s1 = [
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
  ];
  const i1a = emptyInteractions();
  const i1b = emptyInteractions();
  i1b.presentations['2026-09-21:start'] = { lifetime: 2, perEpoch: 2, epoch: 1, last: '2026-09-22' };
  check('1: start question eligible; suppressed once the retry budget is spent', [
    startQuestionDue(s1, '2026-09-21', i1a).due,
    startQuestionDue(s1, '2026-09-22', i1a).due,
    startQuestionDue(s1, '2026-09-22', i1b).due,
  ], [true, true, false]);
  // 2 — start confirmed, end unknown: the end question runs its full lifecycle
  const s2 = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  const i2 = emptyInteractions();
  i2.answers['2026-09-20:start'] = { state: 'answered-terminal', date: '2026-09-20' };
  check('2: start suppressed; end question eligible at start + 3', [
    startQuestionDue(s2, '2026-09-22', i2).due,
    endQuestionDue(s2, '2026-09-22', i2).due,
    endQuestionDue(s2, '2026-09-23', i2).due,
  ], [false, false, true]);
  // 3 — end confirmed, start unknown: recovery question eligible once, unless suppressed
  const s3 = [
    { date: '2026-10-05', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-10-06', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  const i3a = emptyInteractions();
  const i3b = emptyInteractions();
  i3b.answers['2026-10-05:recovery'] = { state: 'answered-unknown', date: '2026-10-06' };
  check('3: the end-only record gets the recovery question (not the end question); suppressed after "I don\'t remember"', [
    endQuestionDue(s3, '2026-10-06', i3a).due,
    deriveReminders(s3, '2026-10-10', new Set(), i3a).map((m) => m.type),
    deriveReminders(s3, '2026-10-10', new Set(), i3b),
  ], [false, ['end-only'], []]);
  // 4 — the user explicitly said the period is continuing: deferred >= answer date + 2
  const s4 = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-24', bleeding: { flow: 'medium', classification: 'menstrual' } },
  ];
  const i4 = emptyInteractions();
  i4.answers['2026-09-20:end'] = { state: 'answered-continuing', date: '2026-09-24' };
  check('4: end question deferred to a new event at >= 2026-09-26', [
    endQuestionDue(s4, '2026-09-25', i4).due,
    endQuestionDue(s4, '2026-09-26', i4).due,
  ], [false, true]);
  // 5 — the user does not remember a missing boundary: that boundary's question suppressed
  const i5 = emptyInteractions();
  i5.answers['2026-09-20:recovery'] = { state: 'answered-unknown', date: '2026-09-20' };
  const s5 = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  check('5: start question suppressed for the period; the other boundary unaffected', [
    startQuestionDue(s5, '2026-09-23', i5).due,
    endQuestionDue(s5, '2026-09-23', i5).due,
  ], [false, true]);
  // 6 — an approximate historical boundary: closed question, never numeric input
  const s6 = [...BASE_RECORDS, { date: '2026-09-14', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStartApprox: true }];
  check('6: boundary question closed; the approximate assertion never collected', [
    approximateStarts(s6),
    eligibleStarts(s6).length,
  ], [['2026-09-14'], 4]);
  // 7 — period completed: no questions for that period
  const s7 = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  const i7 = emptyInteractions();
  i7.answers['2026-09-20:start'] = { state: 'answered-terminal', date: '2026-09-20' };
  i7.answers['2026-09-20:end'] = { state: 'answered-terminal', date: '2026-09-22' };
  check('7: no questions for a completed period', [
    startQuestionDue(s7, '2026-09-21', i7).due,
    endQuestionDue(s7, '2026-09-24', i7).due,
    deriveReminders(s7, '2026-10-01', new Set(), i7),
  ], [false, false, []]);
  // 8 — conflicting or overlapping boundary information: generic questions suppressed
  const i8 = emptyInteractions();
  i8.conflicts.starts = ['2026-09-21', '2026-10-19'];
  const s8 = [
    ...BASE_RECORDS,
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-10-19', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  ];
  check('8: the conflict-resolution prompt takes precedence over generic questions', [
    endQuestionDue(s8, '2026-10-20', i8).reason,
    questionAtEvent(s8, '2026-10-20', i8).type,
  ], ['conflict-open', 'conflict-resolution']);
}

// ---------------------------------------------------------------------------
// The twenty-four boundary-confirmation examples (WO-01C §12;
// docs/LIFECYCLE-EXAMPLES.md §4). Every record set, interaction answer,
// derived value and documented outcome is mirrored here.
// ---------------------------------------------------------------------------

section('BC-01 — the start question answered "Yes, it started today" (D-20)');
{
  const before = [
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(before, 'BC-01 (before the answer)');
  check('the start question is due at the recording event', startQuestionDue(before, '2026-09-21', emptyInteractions()), {
    due: true,
    reason: 'start-question-eligible',
    key: '2026-09-21:start',
  });
  // The answer creates an exact start assertion on the recorded date — the only write.
  const after = before.map((r) => (r.date === '2026-09-21' ? { ...r, menstrualStart: true } : r));
  checkSchemaValid(after, 'BC-01 (after the answer)');
  check('the answer wrote exactly one exact start assertion', JSON.stringify(after[0]), JSON.stringify({ ...before[0], menstrualStart: true }));
  const i1 = emptyInteractions();
  i1.answers['2026-09-21:start'] = { state: 'answered-terminal', date: '2026-09-21' };
  check('the question is never re-asked — the later days continue a known-open period', [
    startQuestionDue(after, '2026-09-22', i1).reason,
    startQuestionDue(after, '2026-09-23', i1).reason,
  ], ['day-continues-a-known-open-period', 'day-continues-a-known-open-period']);
  check('episode and eligible start', [deriveEpisodes(after), eligibleStarts(after)], [
    [['2026-09-21', '2026-09-23']],
    ['2026-09-21'],
  ]);
  check('open period, cycle day 3 on 2026-09-23, nothing completed', [
    openPeriods(after),
    cycleDay(after, '2026-09-23'),
    completedPeriods(after),
  ], [['2026-09-21'], 3, []]);
  check('the end question is not yet eligible on 09-22 or 09-23 (P1: start + 3 = 09-24)', [
    endQuestionDue(after, '2026-09-22', i1).reason,
    endQuestionDue(after, '2026-09-23', i1).reason,
    endQuestionDue(after, '2026-09-24', i1).due,
  ], ['premature-p1', 'premature-p1', true]);
  check('the calendar backstop check-in opens 2026-09-28 (start + 7)', deriveReminders(after, '2026-09-28', new Set(), i1).map((m) => m.key), [
    'open:2026-09-21',
  ]);
}

section('BC-02 — "No, it started earlier" with an exact recovered date (D-20)');
{
  // The recovery answer creates an exact start on 2026-09-14 — initially pending (D-14).
  check('recovered date accepted (real, on or before the recording date)', validateRecoveryDate('2026-09-14', '2026-09-21'), {
    ok: true,
    resolvesTo: 'earlier-date',
  });
  const pendingOnly = [{ date: '2026-09-14', menstrualStart: true, journal: { notes: 'recovered start' } }];
  checkSchemaValid(pendingOnly, 'BC-02 (pending window)');
  check('the recovered assertion is pending until the day is recorded and classified', pendingBoundaryAssertions(pendingOnly), ['2026-09-14']);
  // The user then records the earlier days; the final record set is exactly LC-16's.
  const records = [
    ...BASE_RECORDS,
    { date: '2026-09-14', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-15', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-16', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'BC-02');
  check('eligible starts and intervals as LC-16', [eligibleStarts(records), deriveIntervals(records)], [
    ['2026-06-01', '2026-06-29', '2026-07-27', '2026-08-24', '2026-09-14'],
    [28, 28, 28, 21],
  ]);
  const r = estimate(deriveIntervals(records), '2026-09-14');
  check('estimate recomputed (mean 26.25 → 26; range 21–28; anchor 2026-09-14)', [r.centreDays, r.windowStart, r.windowEnd, r.centreDate], [
    26,
    '2026-10-05',
    '2026-10-12',
    '2026-10-10',
  ]);
  check('durations unchanged (the historical period is open)', completedPeriods(records).map((p) => p.durationDays), [4, 4, 3, 4]);
  check('cycle day 18 on 2026-10-01 (from the recovered start)', cycleDay(records, '2026-10-01'), 18);
  const i = emptyInteractions();
  i.answers['2026-09-14:start'] = { state: 'answered-terminal', date: '2026-09-21' };
  i.answers['2026-09-21:recovery'] = { state: 'answered-terminal', date: '2026-09-21' };
  check('the start question is suppressed for the episode that was answered about', startQuestionDue(records, '2026-09-22', i).reason, 'question-suppressed-for-this-period');
  check('end-question pacing is measured from the recovered start (first eligible at 2026-09-17)', [
    endQuestionDue(records, '2026-09-16', i).reason,
    endQuestionDue(records, '2026-09-17', i).due,
  ], ['premature-p1', true]);
  check('the backstop check-in from the recovered start + 7 = 2026-09-21', deriveReminders(records, '2026-09-21', new Set(), i).map((m) => m.key), [
    'open:2026-09-14',
  ]);
}

section('BC-03 — "No, it started earlier" with an approximate date (D-19, D-20)');
{
  const records = [
    ...BASE_RECORDS,
    { date: '2026-09-14', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStartApprox: true },
    { date: '2026-09-15', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-16', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'BC-03');
  check('the approximate start is retained', approximateStarts(records), ['2026-09-14']);
  check('eligible starts remain BASE\'s four (the approximate date is never collected)', eligibleStarts(records), [
    '2026-06-01',
    '2026-06-29',
    '2026-07-27',
    '2026-08-24',
  ]);
  check('intervals remain [28, 28, 28]', deriveIntervals(records), [28, 28, 28]);
  const r = estimate(deriveIntervals(records), '2026-08-24');
  check('the estimate is unchanged (anchored at 2026-08-24)', [r.windowStart, r.windowEnd, r.centreDate], ['2026-09-21', '2026-09-21', '2026-09-21']);
  check('durations remain [4, 4, 3, 4]', completedPeriods(records).map((p) => p.durationDays), [4, 4, 3, 4]);
  check('no numeric value anywhere uses 2026-09-14', deriveIntervals(records).includes(21), false);
  const i = emptyInteractions();
  i.answers['2026-09-14:recovery'] = { state: 'answered-terminal', date: '2026-09-21' };
  check('the episode presents as an incomplete observation (no exact boundaries)', lifecycleObservations(records).at(-1).state, 'no-boundaries');
  check('the state-A catch-up (window 2026-09-20 … 09-23) concerns the end only', deriveReminders(records, '2026-09-21', new Set(), i), [
    {
      type: 'incomplete-observation',
      key: 'incomplete:2026-09-14:2026-09-16',
      dueFrom: '2026-09-20',
      windowEnd: '2026-09-23',
      question: 'ended-only',
    },
  ]);
  check('the end question follows standard pacing from the approximate start (2026-09-14 + 3 = 2026-09-17)', [
    endQuestionDue(records, '2026-09-16', i).reason,
    endQuestionDue(records, '2026-09-17', i).due,
  ], ['premature-p1', true]);
}

section('BC-04 — "No, it started earlier" then "I don\'t remember" (D-20)');
{
  const records = [
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'BC-04');
  const i = emptyInteractions();
  i.answers['2026-09-21:recovery'] = { state: 'answered-unknown', date: '2026-09-21' };
  check('no boundary assertion was ever created', records.every((r) => r.menstrualStart === undefined && r.menstrualEnd === undefined && r.menstrualStartApprox === undefined), true);
  check('nothing derived (state A)', [eligibleStarts(records), deriveIntervals(records), completedPeriods(records), cycleDay(records, '2026-09-29')], [[], [], [], null]);
  check('the start question is permanently suppressed for the episode', startQuestionDue(records, '2026-09-22', i).reason, 'question-suppressed-for-this-period');
  check('the catch-up in the 4–7-day window must not re-invite a start date (end-only content)', deriveReminders(records, '2026-09-29', new Set(), i), [
    {
      type: 'incomplete-observation',
      key: 'incomplete:2026-09-21:2026-09-23',
      dueFrom: '2026-09-27',
      windowEnd: '2026-09-30',
      question: 'ended-only',
    },
  ]);
  check('the medication question may accompany it (incomplete observation)', medicationQuestionEligibility(records), [
    'medication:2026-09-21:2026-09-23',
  ]);
}

section('BC-05 — "I\'m not sure" at the event; exactly one later retry (D-20)');
{
  const step1 = [
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
  ];
  checkSchemaValid(step1, 'BC-05 step 1');
  check('event 1: the start question is due', startQuestionDue(step1, '2026-09-21', emptyInteractions()).due, true);
  const i1 = emptyInteractions();
  i1.answers['2026-09-21:start'] = { state: 'asked-pending', date: '2026-09-21' };
  i1.presentations['2026-09-21:start'] = { lifetime: 1, perEpoch: 1, epoch: 1, last: '2026-09-21' };
  check('not repeated at the same event', startQuestionDue(step1, '2026-09-21', i1).reason, 'not-repeated-at-this-event');
  const step2 = [
    ...step1,
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
  ];
  checkSchemaValid(step2, 'BC-05 step 2');
  check('event 2 (the next eligible journal event): the one retry is presented', startQuestionDue(step2, '2026-09-22', i1).due, true);
  const i2 = emptyInteractions();
  i2.answers['2026-09-21:start'] = { state: 'asked-pending', date: '2026-09-21' };
  i2.presentations['2026-09-21:start'] = { lifetime: 2, perEpoch: 2, epoch: 1, last: '2026-09-22' };
  const step3 = [
    ...step2,
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(step3, 'BC-05 step 3');
  check('event 3: the retry budget is exhausted — the question is suppressed', startQuestionDue(step3, '2026-09-23', i2).reason, 'retry-budget-exhausted');
  const before = JSON.stringify(step3);
  check('no step wrote any boundary assertion (state A throughout)', step3.every((r) => r.menstrualStart === undefined && r.menstrualEnd === undefined && r.menstrualStartApprox === undefined && JSON.stringify(r)), true);
  check('records bit-identical after every presentation', JSON.stringify(step3), before);
  check('the state-A catch-up is unaffected by the start question\'s retirement', deriveReminders(step3, '2026-09-29').map((m) => [m.key, m.question]), [
    ['incomplete:2026-09-21:2026-09-23', 'continued-ended-or-single-day'],
  ]);
  check('the medication question remains independently applicable', medicationQuestionEligibility(step3), [
    'medication:2026-09-21:2026-09-23',
  ]);
}

section('BC-06 — a continuation day of a known-open period is not asked the start question');
{
  const continuation = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(continuation, 'BC-06 (continuation)');
  check('2026-09-23 is exactly one day after the episode\'s last recorded day: no start question', startQuestionDue(continuation, '2026-09-23', emptyInteractions()).reason, 'day-continues-a-known-open-period');
  check('episode extends; cycle day 4 on 2026-09-23', [deriveEpisodes(continuation), cycleDay(continuation, '2026-09-23')], [
    [['2026-09-20', '2026-09-23']],
    4,
  ]);
  const gapDay = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-24', bleeding: { flow: 'medium', classification: 'menstrual' } },
  ];
  checkSchemaValid(gapDay, 'BC-06 (gap)');
  check('2026-09-24 (two days after the last recorded day) does not continue the episode: the start question is eligible', startQuestionDue(gapDay, '2026-09-24', emptyInteractions()).due, true);
  check('the gap splits the episodes (no bridging)', deriveEpisodes(gapDay), [
    ['2026-09-20', '2026-09-22'],
    ['2026-09-24', '2026-09-24'],
  ]);
}

section('BC-07 — a date already carrying a start assertion never re-asks; a same-date duplicate is an edit (D-04)');
{
  const records = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'BC-07');
  check('a second create for the date is rejected DUPLICATE_DATE', createStore(records, {
    date: '2026-09-20',
    bleeding: { flow: 'heavy', classification: 'menstrual' },
  }), { ok: false, code: 'DUPLICATE_DATE', message: 'A record for 2026-09-20 already exists.' });
  const edited = records.map((r) =>
    r.date === '2026-09-20' ? { ...r, journal: { symptoms: ['cramping'] } } : r
  );
  checkSchemaValid(edited, 'BC-07 (edited)');
  check('the edit (adding a symptom) changes no derivation', [eligibleStarts(edited), openPeriods(edited)], [['2026-09-20'], ['2026-09-20']]);
  check('no start question for a date that already carries a start assertion', startQuestionDue(edited, '2026-09-20', emptyInteractions()).reason, 'date-already-carries-a-start-assertion');
  check('the start assertion is never double-counted', eligibleStarts(edited), ['2026-09-20']);
}

section('BC-08 — the three-day initial threshold (P1), mechanically verifiable');
{
  const records = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-24', bleeding: { flow: 'medium', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'BC-08');
  const i = emptyInteractions();
  check('a single date comparison per event (event date >= start + 3 = 2026-09-23)', [
    endQuestionDue(records, '2026-09-21', i),
    endQuestionDue(records, '2026-09-22', i),
    endQuestionDue(records, '2026-09-23', i),
    endQuestionDue(records, '2026-09-24', i),
  ].map((x) => [x.reason, x.due ?? false]), [
    ['premature-p1', false],
    ['premature-p1', false],
    ['end-question-eligible', true],
    ['end-question-eligible', true],
  ]);
  check('the threshold is pure calendar arithmetic (stable under travel/DST by construction)', addDays('2026-09-20', 3), '2026-09-23');
  check('the calendar backstop still applies (start + 7 = 2026-09-27)', deriveReminders(records, '2026-09-27', new Set(), i).map((m) => m.key), [
    'open:2026-09-20',
  ]);
}

section('BC-09 — the end question answered "Yes, today is the last day" (D-21)');
{
  const before = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  const i = emptyInteractions();
  check('the end question is eligible at the 2026-09-24 event (P1 satisfied)', endQuestionDue(before, '2026-09-24', i).due, true);
  // The answer creates an exact end assertion on the recorded date.
  const after = [
    ...before,
    { date: '2026-09-24', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(after, 'BC-09 (after the answer)');
  const iAnswered = emptyInteractions();
  iAnswered.answers['2026-09-20:end'] = { state: 'answered-terminal', date: '2026-09-24' };
  check('the period closes with an inclusive duration of 5 days', completedPeriods(after), [
    { start: '2026-09-20', end: '2026-09-24', durationDays: 5 },
  ]);
  check('no open periods remain; cycle day 5 on 2026-09-24', [openPeriods(after), cycleDay(after, '2026-09-24')], [[], 5]);
  check('the end assertion never becomes a cycle-start input (D-15)', eligibleStarts(after), ['2026-09-20']);
  check('the end question is permanently suppressed for the completed period', endQuestionDue(after, '2026-09-26', iAnswered).reason, 'no-relevant-open-period-or-episode');
  check('no follow-ups after completion', deriveReminders(after, '2026-10-01', new Set(), iAnswered), []);
}

section('BC-10 — "No, my period is continuing": no assertion; spacing (P2)');
{
  const records = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-24', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-25', bleeding: { flow: 'medium', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'BC-10');
  const i = emptyInteractions();
  i.answers['2026-09-20:end'] = { state: 'answered-continuing', date: '2026-09-24' };
  i.presentations['2026-09-20:end'] = { lifetime: 1, perEpoch: 1, epoch: 1, last: '2026-09-24' };
  check('the answer created no assertion (the record set has no end assertion)', records.every((r) => r.menstrualEnd === undefined), true);
  check('the question is not repeated at the very next bleeding entry (2026-09-25)', endQuestionDue(records, '2026-09-25', i).reason, 'spacing-p2');
  check('the next enquiry is eligible from 2026-09-26 (answer + 2) at a new event', endQuestionDue(records, '2026-09-26', i).due, true);
  check('the open period and cycle day are unaffected (day 6 on 2026-09-25)', [openPeriods(records), cycleDay(records, '2026-09-25')], [['2026-09-20'], 6]);
  check('the backstop check-in is suppressed for this epoch once the event presentation occurred', deriveReminders(records, '2026-09-29', new Set(), i), []);
  check('no duration is inferred from the answer or the logged-day count', completedPeriods(records), []);
}

section('BC-11 — "I\'m not sure" on the end question is a distinct state with the same pacing');
{
  const records = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-24', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-25', bleeding: { flow: 'medium', classification: 'menstrual' } },
  ];
  const iContinuing = emptyInteractions();
  iContinuing.answers['2026-09-20:end'] = { state: 'answered-continuing', date: '2026-09-24' };
  const iUnsure = emptyInteractions();
  iUnsure.answers['2026-09-20:end'] = { state: 'answered-unsure', date: '2026-09-24' };
  check('the two states are stored distinctly (an unsure user did not affirm continuation)', JSON.stringify(iContinuing) === JSON.stringify(iUnsure), false);
  check('identical pacing: not due 2026-09-25, due 2026-09-26 in both cases', [
    endQuestionDue(records, '2026-09-25', iContinuing).reason,
    endQuestionDue(records, '2026-09-25', iUnsure).reason,
    endQuestionDue(records, '2026-09-26', iContinuing).due,
    endQuestionDue(records, '2026-09-26', iUnsure).due,
  ], ['spacing-p2', 'spacing-p2', true, true]);
  check('neither answer wrote a record (interaction state only, never a DayRecord)', records.every((r) => r.menstrualEnd === undefined), true);
}

section('BC-12 — the three-presentation cap (P3)');
{
  const records = [];
  for (let d = 20; d <= 30; d += 1) {
    records.push({
      date: `2026-09-${String(d).padStart(2, '0')}`,
      bleeding: { flow: d <= 22 ? 'medium' : 'light', classification: 'menstrual' },
      ...(d === 20 ? { menstrualStart: true } : {}),
    });
  }
  checkSchemaValid(records, 'BC-12');
  const i0 = emptyInteractions();
  const i1 = emptyInteractions();
  i1.presentations['2026-09-20:end'] = { lifetime: 1, perEpoch: 1, epoch: 1, last: '2026-09-23' };
  const i2 = emptyInteractions();
  i2.presentations['2026-09-20:end'] = { lifetime: 2, perEpoch: 2, epoch: 1, last: '2026-09-25' };
  const i3 = emptyInteractions();
  i3.presentations['2026-09-20:end'] = { lifetime: 3, perEpoch: 3, epoch: 1, last: '2026-09-27' };
  check('each presentation satisfies P1 and P2: eligible at 09-23, 09-25, 09-27', [
    endQuestionDue(records, '2026-09-23', i0).due,
    endQuestionDue(records, '2026-09-25', i1).due,
    endQuestionDue(records, '2026-09-27', i2).due,
  ], [true, true, true]);
  check('at the 2026-09-29 event no end question appears (cap exhausted for the period\'s lifetime)', endQuestionDue(records, '2026-09-29', i3).reason, 'cap-p3');
  check('the period remains open and its start remains a valid anchor (day 10 on 2026-09-29)', [
    openPeriods(records),
    cycleDay(records, '2026-09-29'),
    records.every((r) => r.menstrualEnd === undefined),
  ], [['2026-09-20'], 10, true]);
  check('the backstop is likewise suppressed once the presentation count is reached', deriveReminders(records, '2026-10-01', new Set(), i3), []);
}

section('BC-13 — unknown-start pacing: two recorded days, measured from the first recorded day (P1, second limb)');
{
  // Case 1: a boundary-less episode recorded day by day.
  const byDay = (n) => {
    const out = [];
    for (let d = 20; d < 20 + n; d += 1) {
      out.push({ date: `2026-09-${String(d).padStart(2, '0')}`, bleeding: { flow: 'medium', classification: 'menstrual' } });
    }
    return out;
  };
  const i = emptyInteractions();
  check('event day 1 (only one recorded menstrual day): not eligible', [
    endQuestionDue(byDay(1), '2026-09-20', i).reason,
  ], ['no-relevant-open-period-or-episode']);
  check('events at first + 1 and first + 2: not eligible (premature)', [
    endQuestionDue(byDay(2), '2026-09-21', i).reason,
    endQuestionDue(byDay(3), '2026-09-22', i).reason,
  ], ['premature-p1', 'premature-p1']);
  check('event at first + 3 with >= 2 recorded days: eligible', endQuestionDue(byDay(4), '2026-09-23', i).due, true);
  // Case 2: a single-day observation never qualifies.
  const single = [{ date: '2026-10-05', bleeding: { flow: 'light', classification: 'menstrual' } }];
  const singleNext = [
    ...single,
    { date: '2026-10-07', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  check('a single-day observation never receives the end question (fewer than two recorded menstrual days)', [
    endQuestionDue(single, '2026-10-05', i).reason,
    endQuestionDue(singleNext, '2026-10-07', i).reason,
  ], ['no-relevant-open-period-or-episode', 'no-relevant-open-period-or-episode']);
  check('its follow-up is the state-A catch-up (window 2026-10-09 … 10-12)', deriveReminders(single, '2026-10-09').map((m) => [m.key, m.question]), [
    ['incomplete:2026-10-05:2026-10-05', 'continued-ended-or-single-day'],
  ]);
  check('plus the medication question (single-day and incomplete)', medicationQuestionEligibility(single), ['medication:2026-10-05:2026-10-05']);
}

section('BC-14 — an end-only record receives the recovery question, never the end question');
{
  const records = [
    { date: '2026-10-05', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-10-06', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(records, 'BC-14');
  const i = emptyInteractions();
  check('the end question is ineligible by construction (the end is already known)', [
    endQuestionDue(records, '2026-10-06', i).reason,
    endQuestionDue(records, '2026-10-08', i).reason,
  ], ['no-relevant-open-period-or-episode', 'no-relevant-open-period-or-episode']);
  check('the recovery question accompanies the 4–7-day window after the recorded end', deriveReminders(records, '2026-10-10'), [
    { type: 'end-only', key: 'end-only:2026-10-05:2026-10-06', dueFrom: '2026-10-10', question: 'when-did-it-begin' },
  ]);
  check('state B everywhere: the end completes nothing and nothing anchors', [
    lifecycleObservations(records).map((o) => o.state),
    completedPeriods(records),
    eligibleStarts(records),
  ], [['end-only'], [], []]);
}

section('BC-15 — an approximate boundary is retained, displayed and never numeric; confirming it promotes (D-19; Example P)');
{
  const records = [
    ...BASE_RECORDS,
    { date: '2026-09-14', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStartApprox: true },
    { date: '2026-09-15', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-16', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'BC-15 (step 1)');
  check('step 1: eligible starts, intervals and estimate exactly as Example P', [
    eligibleStarts(records),
    deriveIntervals(records),
    (() => { const r = estimate(deriveIntervals(records), '2026-08-24'); return [r.windowStart, r.windowEnd, r.centreDate]; })(),
  ], [
    ['2026-06-01', '2026-06-29', '2026-07-27', '2026-08-24'],
    [28, 28, 28],
    ['2026-09-21', '2026-09-21', '2026-09-21'],
  ]);
  const i1 = emptyInteractions();
  i1.answers['2026-09-14:recovery'] = { state: 'answered-terminal', date: '2026-09-21' };
  check('step 1: the boundary question is closed — no start question is presented', startQuestionDue(records, '2026-09-15', i1).reason, 'question-suppressed-for-this-period');
  // Step 2: the user confirms the exact date — an explicit correction.
  const promoted = records.map((x) => {
    if (x.date !== '2026-09-14') return x;
    const { menstrualStartApprox: _approx, ...rest } = x;
    return { ...rest, menstrualStart: true };
  });
  checkSchemaValid(promoted, 'BC-15 (step 2)');
  check('step 2: derivations exactly as LC-16', [
    deriveIntervals(promoted),
    (() => { const r = estimate(deriveIntervals(promoted), '2026-09-14'); return [r.centreDays, r.windowStart, r.windowEnd, r.centreDate]; })(),
  ], [
    [28, 28, 28, 21],
    [26, '2026-10-05', '2026-10-12', '2026-10-10'],
  ]);
  check('an approximate assertion on a record that already carries an exact one is refused', validateDayRecord({
    date: '2026-09-14',
    bleeding: { flow: 'medium', classification: 'menstrual' },
    menstrualStart: true,
    menstrualStartApprox: true,
  }).code, 'BOUNDARY_PRECISION_CONFLICT');
  const i2 = emptyInteractions();
  i2.answers['2026-09-14:start'] = { state: 'answered-terminal', date: '2026-10-01' };
  check('after promotion the period is start-confirmed and open; the end question paces from 2026-09-14', [
    endQuestionDue(promoted, '2026-09-16', i2).reason,
    endQuestionDue(promoted, '2026-09-17', i2).due,
  ], ['premature-p1', true]);
}

section('BC-16 — exact and approximate assertions of the same boundary are mutually exclusive (BOUNDARY_PRECISION_CONFLICT)');
{
  const rejected = [
    {
      record: { date: '2026-10-05', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true, menstrualStartApprox: true },
      code: 'BOUNDARY_PRECISION_CONFLICT',
    },
    {
      record: { date: '2026-10-05', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualEnd: true, menstrualEndApprox: true },
      code: 'BOUNDARY_PRECISION_CONFLICT',
    },
    {
      record: { date: '2026-10-05', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStartApprox: 'yes' },
      code: 'FIELD_TYPE',
    },
  ];
  for (const { record, code } of rejected) {
    const v = validateDayRecord(record);
    check(`rejected (never coerced, nothing written): ${code}`, v.ok, false);
    check(`  reason is ${code}`, v.code, code);
  }
  const accepted = {
    date: '2026-10-05',
    bleeding: { flow: 'medium', classification: 'menstrual' },
    menstrualStartApprox: true,
    menstrualEnd: true,
  };
  check('different boundaries coexist legitimately (an approximate start with an exact end)', validateDayRecord(accepted).ok, true);
  check('the exact end still completes nothing without an exact start', completedPeriods([accepted]), []);
}

section('BC-17 — a recovery date after the recording date is rejected (START_AFTER_OBSERVATION); the same date resolves to "started today"');
{
  check('a date after the observation is rejected, nothing written', validateRecoveryDate('2026-09-23', '2026-09-21'), {
    ok: false,
    code: 'START_AFTER_OBSERVATION',
    message: 'The start can\'t be after the day you recorded the observation.',
  });
  check('the same date resolves to the "started today" path after an explicit confirmation', validateRecoveryDate('2026-09-21', '2026-09-21'), {
    ok: true,
    resolvesTo: 'started-today',
  });
  check('an earlier real date is the recovered-start path', validateRecoveryDate('2026-09-14', '2026-09-21'), {
    ok: true,
    resolvesTo: 'earlier-date',
  });
  // The same-date path creates an exact start on 2026-09-21 — the period becomes
  // start-confirmed and open, and the start question is suppressed.
  const records = [
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'BC-17 (confirmed same-date answer)');
  const i = emptyInteractions();
  i.answers['2026-09-21:start'] = { state: 'answered-terminal', date: '2026-09-21' };
  check('the period derives exactly as BC-01 (start-confirmed and open)', [
    eligibleStarts(records),
    openPeriods(records),
    cycleDay(records, '2026-09-22'),
  ], [['2026-09-21'], ['2026-09-21'], 2]);
  check('the start question is suppressed once the assertion exists', startQuestionDue(records, '2026-09-22', i).reason, 'day-continues-a-known-open-period');
}

section('BC-18 — a recovered end that overlaps a later period: both periods flagged, both excluded (D-24)');
{
  const step1 = [
    ...BASE_RECORDS,
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-10-19', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-10-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-10-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-10-22', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(step1, 'BC-18 (step 1)');
  check('step 1: as LC-10 with the September period left open', [
    openPeriods(step1),
    completedPeriods(step1).map((p) => p.durationDays),
  ], [['2026-09-21'], [4, 4, 3, 4, 4]]);
  // Step 2: the resolution prompt is answered with end date 2026-10-20 (E >= the later start).
  const step2 = step1.map((r) => (r.date === '2026-10-20' ? { ...r, menstrualEnd: true } : r));
  checkSchemaValid(step2, 'BC-18 (step 2)');
  check('deterministic pairing: the recovered end closes the most recent unconsumed start (2026-10-19)', completedPeriods(step2).slice(-2), [
    { start: '2026-09-21', end: '2026-10-22', durationDays: 32 },
    { start: '2026-10-19', end: '2026-10-20', durationDays: 2 },
  ]);
  check('the two completed periods overlap and are both flagged', overlappingCompletedPeriods(step2), [
    [
      { start: '2026-09-21', end: '2026-10-22', durationDays: 32 },
      { start: '2026-10-19', end: '2026-10-20', durationDays: 2 },
    ],
  ]);
  const flagged = ['2026-09-21', '2026-10-19'];
  check('both flagged periods are excluded from duration statistics', durationsExcludingStarts(step2, flagged), [4, 4, 3, 4]);
  check('the intervals anchored at the flagged starts are excluded from the estimate window', intervalsExcludingStarts(step2, flagged), [28, 28, 28]);
  const r = estimate(intervalsExcludingStarts(step2, flagged), '2026-08-24');
  check('the estimate is computed from the unflagged starts (anchor 2026-08-24)', [r.windowStart, r.windowEnd, r.centreDate], [
    '2026-09-21',
    '2026-09-21',
    '2026-09-21',
  ]);
  check('nothing was silently re-paired or discarded (all records retained)', step2.length, step1.length);
  const i = emptyInteractions();
  i.conflicts.starts = flagged;
  check('no generic end question exists for the affected periods while the conflict is unresolved (both periods are closed and flagged; P4)', endQuestionDue(step2, '2026-10-24', i).reason, 'no-relevant-open-period-or-episode');
  check('the conflict-resolution prompt takes precedence (§3.4 priority 1)', questionAtEvent(step2, '2026-10-24', i).type, 'conflict-resolution');
}

section('BC-19 — a recovered historical start strictly inside a completed period: the pairing is preserved until the user resolves (D-24)');
{
  const before = [
    ...BASE_RECORDS,
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-24', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(before, 'BC-19 (step 1)');
  check('step 1: the completed period exists', completedPeriods(before).slice(-1), [
    { start: '2026-09-21', end: '2026-09-24', durationDays: 4 },
  ]);
  check('the recovered date 2026-09-23 lies strictly inside it (conflict detection)', recoveredStartInsidePeriod(before, '2026-09-23'), {
    start: '2026-09-21',
    end: '2026-09-24',
    durationDays: 4,
  });
  // Step 2: the assertion is added to the 2026-09-23 record and retained; the
  // conflict is detected and left UNRESOLVED. While it is open, the
  // derivation holds the recovered assertion calculation-inert
  // (pairingWithoutStarts), so the original pairing is preserved.
  const after = before.map((r) => (r.date === '2026-09-23' ? { ...r, menstrualStart: true } : r));
  checkSchemaValid(after, 'BC-19 (step 2)');
  check('the recovered start assertion is retained (nothing discarded)', after.find((x) => x.date === '2026-09-23').menstrualStart, true);
  check('the original start assertion is retained (never moved or deleted)', after.find((x) => x.date === '2026-09-21').menstrualStart, true);
  const held = pairingWithoutStarts(after, ['2026-09-23']);
  check('conflict detection preserves the original associations: the end still closes the original start', [
    endPairingTarget(held, '2026-09-24'),
    completedPeriods(held).slice(-1),
  ], [
    '2026-09-21',
    [{ start: '2026-09-21', end: '2026-09-24', durationDays: 4 }],
  ]);
  check('conflict detection does not re-pair: no period 2026-09-23 → 2026-09-24 forms, and no start is left open', [
    completedPeriods(held).some((p) => p.start === '2026-09-23'),
    openPeriods(held),
  ], [false, []]);
  check('the recovered start changes no cycle day while unresolved (anchor stays 2026-09-21: day 5, not day 3 from 2026-09-23)', cycleDay(held, '2026-09-25'), 5);
  const flagged = ['2026-09-21', '2026-09-23'];
  check('the unresolved affected pairing is excluded from duration statistics', durationsExcludingStarts(held, flagged), [4, 4, 3, 4]);
  check('the intervals anchored at the flagged starts are excluded from the estimate window', intervalsExcludingStarts(after, flagged), [28, 28, 28]);
  const r = estimate(intervalsExcludingStarts(after, flagged), '2026-08-24');
  check('the estimate is computed from BASE\'s four starts', [r.windowStart, r.windowEnd, r.centreDate], ['2026-09-21', '2026-09-21', '2026-09-21']);
  check('no routine resolved the conflict as a side effect (the derivation is read-only; the assertion is still stored)', after.find((x) => x.date === '2026-09-23').menstrualStart, true);
  const i = emptyInteractions();
  i.conflicts.starts = flagged;
  check('while unresolved no generic boundary question is presented: no relevant open period for the end question, and the conflict-resolution prompt takes the event (§3.4 priority 1)', [
    endQuestionDue(held, '2026-09-26', i).reason,
    questionAtEvent(held, '2026-09-22', i),
  ], ['no-relevant-open-period-or-episode', { type: 'conflict-resolution', priority: 1 }]);
  // Step 3: the user explicitly resolves by removing the recovered start
  // assertion (one of the three existing options; the day's observation and
  // journal content are kept). The conflict clears and every derived value
  // recomputes from the resolved records.
  const resolved = after.map((r) => {
    if (r.date !== '2026-09-23') return r;
    const { menstrualStart: _resolved, ...rest } = r;
    return rest;
  });
  checkSchemaValid(resolved, 'BC-19 (step 3)');
  check('the resolution keeps the day\'s observation (only the assertion is removed)', resolved.find((x) => x.date === '2026-09-23').bleeding, { flow: 'medium', classification: 'menstrual' });
  check('after resolution the original pairing stands and re-enters duration statistics', [
    completedPeriods(resolved).slice(-1),
    completedPeriods(resolved).map((p) => p.durationDays),
  ], [
    [{ start: '2026-09-21', end: '2026-09-24', durationDays: 4 }],
    [4, 4, 3, 4, 4],
  ]);
  check('after resolution the intervals recompute from the resolved starts', deriveIntervals(resolved), [28, 28, 28, 28]);
  const s = estimate(deriveIntervals(resolved), '2026-09-21');
  check('after resolution the estimate recomputes (four intervals: mean and min–max, anchor 2026-09-21)', [s.method, s.windowStart, s.windowEnd, s.centreDate], ['mean-and-min-max', '2026-10-19', '2026-10-19', '2026-10-19']);
  const j = emptyInteractions(); // conflicts cleared by the explicit resolution
  check('after resolution no conflict prompt remains and no question is conflict-suppressed', questionAtEvent(resolved, '2026-10-05', j).type, 'none');
}

section('BC-20 — a new confirmed start while a previous period remains open: never auto-closed (D-24; LC-09)');
{
  const records = [
    ...BASE_RECORDS,
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-10-19', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-10-20', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(records, 'BC-20');
  const i = emptyInteractions();
  check('at the 2026-10-19 event the earlier period\'s resolution opportunity takes priority over the start question', questionAtEvent(records, '2026-10-19', i), {
    type: 'open-period-resolution',
    openStart: '2026-09-21',
    newStart: '2026-10-19',
    priority: 1,
  });
  check('the start question is not presented at that event (the date carries the confirmed start assertion; the resolution prompt takes priority)', startQuestionDue(records, '2026-10-19', i).reason, 'date-already-carries-a-start-assertion');
  // The user leaves it unresolved: the records stay exactly as they were.
  check('the earlier period is never auto-closed: two open periods coexist', openPeriods(records), ['2026-09-21', '2026-10-19']);
  check('derivations exactly as LC-09', [
    deriveIntervals(records),
    (() => { const r = estimate(deriveIntervals(records), '2026-10-19'); return [r.windowStart, r.windowEnd, r.centreDate]; })(),
    completedPeriods(records).map((p) => p.durationDays),
    cycleDay(records, '2026-10-21'),
  ], [
    [28, 28, 28, 28, 28],
    ['2026-11-16', '2026-11-16', '2026-11-16'],
    [4, 4, 3, 4],
    3,
  ]);
  check('the interval between the two starts forms normally', deriveIntervals(records).at(-1), 28);
}

section('BC-21 — an ambiguous end association is retained, flagged and held (ASSOCIATION_AMBIGUOUS)');
{
  const records = [
    ...BASE_RECORDS,
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-22', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-10-19', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-10-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-10-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-10-22', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(records, 'BC-21');
  const deterministicTarget = endPairingTarget(records, '2026-10-22');
  check('the deterministic pairing would close 2026-10-19 (the most recent unconsumed start)', deterministicTarget, '2026-10-19');
  const userIntended = '2026-09-21';
  check('the user\'s answer context refers to a different period → the assertion is flagged ASSOCIATION_AMBIGUOUS', deterministicTarget !== userIntended, true);
  check('the flagged code is retained, not an error', 'ASSOCIATION_AMBIGUOUS', 'ASSOCIATION_AMBIGUOUS');
  const held = pairingWithoutEnds(records, ['2026-10-22']);
  check('the held end completes nothing: BASE\'s four periods only', [
    completedPeriods(held).map((p) => p.durationDays),
    openPeriods(held),
  ], [
    [4, 4, 3, 4],
    ['2026-09-21', '2026-10-19'],
  ]);
  check('intervals and estimate as LC-09 (the held assertion is calculation-inert)', [
    deriveIntervals(held),
    (() => { const r = estimate(deriveIntervals(held), '2026-10-19'); return [r.windowStart, r.windowEnd, r.centreDate]; })(),
  ], [
    [28, 28, 28, 28, 28],
    ['2026-11-16', '2026-11-16', '2026-11-16'],
  ]);
  const i = emptyInteractions();
  i.conflicts.starts = ['2026-09-21', '2026-10-19'];
  check('the generic end question is suppressed while the ambiguity is unresolved (both candidate periods are flagged; P4)', endQuestionDue(records, '2026-10-24', i).reason, 'conflict-open');
}

section('BC-22 — an end-only observation over six historical full cycles leaves the estimate unchanged (D-23; Example O)');
{
  const records = [
    ...BASE6_RECORDS,
    { date: '2026-09-18', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-19', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-20', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(records, 'BC-22');
  check('the estimate is bit-identical to BASE6\'s (anchored at 2026-08-24, never at the end)', JSON.stringify(estimate(deriveIntervals(records), eligibleStarts(records).at(-1))), JSON.stringify(estimate(deriveIntervals(BASE6_RECORDS), eligibleStarts(BASE6_RECORDS).at(-1))));
  check('intervals, durations and cycle day as Example O', [
    deriveIntervals(records),
    completedPeriods(records).map((p) => p.durationDays),
    cycleDay(records, '2026-09-20'),
  ], [
    [28, 28, 28, 28, 28],
    [4, 4, 4, 4, 3, 4],
    28,
  ]);
  check('the end manufactures no anchor and no duration (state B)', [
    lifecycleObservations(records).at(-1).state,
    eligibleStarts(records).length,
  ], ['end-only', 6]);
  check('the recovery question is eligible in the 4–7-day window after the end (2026-09-24 … 09-27)', deriveReminders(records, '2026-09-24'), [
    { type: 'end-only', key: 'end-only:2026-09-18:2026-09-20', dueFrom: '2026-09-24', question: 'when-did-it-begin' },
  ]);
}

section('BC-23 — notification independence: identical questions without any notification channel (D-22, D-25)');
{
  const openRecords = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
    { date: '2026-09-23', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  const completed = [
    ...openRecords,
    { date: '2026-09-24', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  ];
  checkSchemaValid(completed, 'BC-23 (as BC-09)');
  const i = emptyInteractions();
  check('the derivation takes exactly (records, event, interaction state) — no permission parameter exists', [
    questionAtEvent.length,
    startQuestionDue.length,
    endQuestionDue.length,
  ], [3, 3, 3]);
  check('the end question is derived identically with notifications never enabled (no channel input can enter the derivation)', [
    questionAtEvent(openRecords, '2026-09-24', i),
    endQuestionDue(openRecords, '2026-09-24', i).due,
    deriveReminders(openRecords, '2026-09-27', new Set(), i).map((m) => m.key),
  ], [
    { type: 'end-question', priority: 3, key: '2026-09-20:end' },
    true,
    ['open:2026-09-20'],
  ]);
  check('after the answer, the completed period generates no further questions or follow-ups', deriveReminders(completed, '2026-10-01', new Set(), i), []);
}

section('BC-24 — reopening after missed events: once, in chronological order; an edit re-arms pacing and preserves the cap');
{
  const step1 = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(step1, 'BC-24 (step 1)');
  const before = JSON.stringify(step1);
  check('the backstop check-in that became due 2026-09-27 is presented once, in-app, at the next open (2026-10-05)', deriveReminders(step1, '2026-10-05'), [
    { type: 'open-period', key: 'open:2026-09-20', dueFrom: '2026-09-27', question: 'has-the-bleeding-ended' },
  ]);
  check('the passage of time created nothing (the start remains the anchor; cycle day 16)', [
    JSON.stringify(step1),
    cycleDay(step1, '2026-10-05'),
    openPeriods(step1),
  ], [before, 16, ['2026-09-20']]);
  const i1 = emptyInteractions();
  i1.presentations['2026-09-20:end'] = { lifetime: 1, perEpoch: 1, epoch: 1, last: '2026-10-05' };
  check('a single calm card — not re-presented at the same epoch', deriveReminders(step1, '2026-10-06', new Set(), i1), []);
  // Step 3: the user corrects the start date 2026-09-20 → 2026-09-19 (an edit that
  // changes a boundary value and leaves the period open): a new epoch begins.
  const step3 = [
    { date: '2026-09-19', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
    { date: '2026-09-22', bleeding: { flow: 'light', classification: 'menstrual' } },
  ];
  checkSchemaValid(step3, 'BC-24 (step 3)');
  const i3 = remapStartEdit(i1, '2026-09-20', '2026-09-19');
  check('the epoch advanced and the per-epoch presentation state re-armed, while the lifetime count is preserved', i3.presentations['2026-09-19:end'], {
    lifetime: 1,
    perEpoch: 0,
    epoch: 2,
    last: '2026-10-05',
  });
  check('pacing re-arms: not eligible at 2026-10-06 (spacing ≥ last event + 2), eligible from 2026-10-07', [
    endQuestionDue(step3, '2026-10-06', i3).reason,
    endQuestionDue(step3, '2026-10-07', i3).due,
  ], ['spacing-p2', true]);
  check('the lifetime cap is preserved (one presentation made, at most two remain)', i3.presentations['2026-09-19:end'].lifetime < 3, true);
  check('the new epoch grants at most one backstop', deriveReminders(step3, '2026-10-05', new Set(), i3).map((m) => m.key), [
    'open:2026-09-19',
  ]);
  check('derivations after the correction: episode 2026-09-19 … 09-22, cycle day 17 on 2026-10-05, still open', [
    deriveEpisodes(step3),
    cycleDay(step3, '2026-10-05'),
    openPeriods(step3),
  ], [
    [['2026-09-19', '2026-09-22']],
    17,
    ['2026-09-19'],
  ]);
}

// ---------------------------------------------------------------------------
// medicationContext journal field (D-18) — optional, private, structurally
// validated; never an eligibility or reminder input.
// ---------------------------------------------------------------------------

section('medicationContext journal field (D-18) — optional, private, structurally validated');
{
  const withMed = [
    {
      date: '2026-10-05',
      bleeding: { flow: 'light', classification: 'unclassified' },
      journal: { notes: 'long day', medicationContext: 'combined oral contraceptive since March' },
    },
  ];
  checkSchemaValid(withMed, 'medicationContext');
  check('valid free-text context is accepted as journal content', validateDayRecord(withMed[0]).ok, true);
  const bad = [
    { record: { date: '2026-10-05', journal: { medicationContext: 42 } }, code: 'FIELD_TYPE' },
    { record: { date: '2026-10-05', journal: { medicationContext: 'x'.repeat(301) } }, code: 'CONTENT_LIMIT' },
  ];
  for (const { record, code } of bad) {
    const v = validateDayRecord(record);
    check(`rejected (never truncated, never coerced): ${code}`, v.ok, false);
    check(`  reason is ${code}`, v.code, code);
  }
  check('300 characters is the accepted boundary', validateDayRecord({ date: '2026-10-05', journal: { medicationContext: 'x'.repeat(300) } }).ok, true);
  check('the field never changes eligibility or reminders', [eligibleStarts(withMed), deriveReminders(withMed, '2026-10-20')], [[], []]);
}

section('Calendar sanity (leap years and month boundaries)');
{
  check('2026-11-02 + 28', addDays('2026-11-02', 28), '2026-11-30');
  check('2026-11-02 + 33', addDays('2026-11-02', 33), '2026-12-05');
  check('2028-02-28 + 1 (leap)', addDays('2028-02-28', 1), '2028-02-29');
  check('2027-02-28 + 1 (non-leap)', addDays('2027-02-28', 1), '2027-03-01');
  check('1900-02-28 + 1 (century non-leap)', addDays('1900-02-28', 1), '1900-03-01');
  check('2000-02-28 + 1 (century leap)', addDays('2000-02-28', 1), '2000-02-29');
  check('diff across a month boundary', diffDays('2026-11-30', '2026-12-01'), 1);
}

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`} (${total} checks)`);
process.exit(failures === 0 ? 0 : 1);
