// Verify the worked examples, arithmetic rules, domain-record schema and
// calculation-eligibility rules documented in docs/CALCULATION-SPEC.md and
// docs/DOMAIN-MODEL.md (Stage A, corrected by WO-01A, extended by WO-01B).
//
// This is a documentation consistency check, not the production engine.
// It uses pure calendar arithmetic (no Date object, no timezone, no wall
// clock) so the numbers it prints are the numbers the specification means.
//
// It checks five things:
//   1. Arithmetic: every documented worked example value is reproduced.
//   2. Domain schema: every example record set is validated against the
//      DayRecord shape of DOMAIN-MODEL.md §6, including the three permitted
//      classification states (D-13) and the optional medicationContext
//      journal field (D-18). Invalid or malformed records are
//      rejected — never coerced, never silently repaired.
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
const DAY_FIELDS = new Set(['date', 'bleeding', 'menstrualStart', 'menstrualEnd', 'journal', 'updatedAt']);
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
 * a pure function of (records, dismissed keys, today). Reminders are derived
 * presentation state — this function never mutates or returns records, and
 * the only "write" a dismissal causes is its own key in the caller-held set
 * (the preference store in the product). Follow-up timing is an engineering
 * default: the incomplete-observation follow-up opens 4 days after the
 * episode's last recorded day (window ends 7 days after it); the open-period
 * check-in opens 7 days after the start; the end-only question opens 4 days
 * after the end. A reminder that has become due stays due until it is
 * answered, dismissed or superseded by an edit (presented once at the next
 * application open — see LC-19).
 */
function deriveReminders(records, todayISO, dismissed = new Set()) {
  const out = [];
  for (const o of lifecycleObservations(records)) {
    if (o.state === 'no-boundaries') {
      const key = `incomplete:${o.episodeStart}:${o.episodeEnd}`;
      if (!dismissed.has(key) && todayISO >= addDays(o.episodeEnd, 4)) {
        out.push({
          type: 'incomplete-observation',
          key,
          dueFrom: addDays(o.episodeEnd, 4),
          windowEnd: addDays(o.episodeEnd, 7),
          question: 'continued-ended-or-single-day',
        });
      }
    } else if (o.state === 'end-only') {
      const key = `end-only:${o.episodeStart}:${o.episodeEnd}`;
      if (!dismissed.has(key) && todayISO >= addDays(o.episodeEnd, 4)) {
        out.push({ type: 'end-only', key, dueFrom: addDays(o.episodeEnd, 4), question: 'when-did-it-begin' });
      }
    }
  }
  for (const start of openPeriods(records)) {
    const key = `open:${start}`;
    if (!dismissed.has(key) && todayISO >= addDays(start, 7)) {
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
