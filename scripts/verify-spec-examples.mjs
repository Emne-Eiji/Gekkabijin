// Verify the worked examples, arithmetic rules, domain-record schema and
// calculation-eligibility rules documented in docs/CALCULATION-SPEC.md and
// docs/DOMAIN-MODEL.md (Stage A, corrected by WO-01A).
//
// This is a documentation consistency check, not the production engine.
// It uses pure calendar arithmetic (no Date object, no timezone, no wall
// clock) so the numbers it prints are the numbers the specification means.
//
// It checks three things:
//   1. Arithmetic: every documented worked example value is reproduced.
//   2. Domain schema: every example record set is validated against the
//      DayRecord shape of DOMAIN-MODEL.md §6, including the three permitted
//      classification states (D-13). Invalid or malformed records are
//      rejected — never coerced, never silently repaired.
//   3. Eligibility (D-14): only start assertions associated with a
//      menstrual-classified observation anchor intervals, the cycle day,
//      completed periods and estimates. Pending and conflicted assertions
//      are retained but never collected.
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
 * Completed periods: an eligible start paired with a later eligible end
 * (each start consumes the earliest unconsumed eligible end on or after it).
 */
function completedPeriods(records) {
  const starts = eligibleStarts(records);
  const ends = eligibleEnds(records);
  const periods = [];
  let si = 0;
  let ei = 0;
  while (si < starts.length && ei < ends.length) {
    while (ei < ends.length && ends[ei] < starts[si]) ei += 1;
    if (ei >= ends.length) break;
    periods.push({ start: starts[si], end: ends[ei], durationDays: diffDays(starts[si], ends[ei]) + 1 });
    si += 1;
    ei += 1;
  }
  return periods;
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
