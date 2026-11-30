// Verify the worked examples and arithmetic rules documented in
// docs/CALCULATION-SPEC.md (Stage A).
//
// This is a documentation consistency check, not the production engine.
// It uses pure calendar arithmetic (no Date object, no timezone, no wall
// clock) so the numbers it prints are the numbers the specification means.
//
// Run: node scripts/verify-spec-examples.mjs
// Exit code 0 = every documented value reproduced.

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
 * anchorISO: the most recent explicitly recorded menstrual-period start.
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
// Assertion harness
// ---------------------------------------------------------------------------

let failures = 0;
function check(name, actual, expected) {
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
  const startsWithSpotting = [
    { date: '2026-07-15', kind: 'menstrual-start' },
    { date: '2026-08-12', kind: 'menstrual-start' },
    { date: '2026-09-09', kind: 'menstrual-start' },
    { date: '2026-10-06', kind: 'menstrual-start' },
    { date: '2026-09-20', kind: 'bleeding-observation', menstrual: false }, // unclassified
    { date: '2026-10-28', kind: 'bleeding-observation', menstrual: 'sp' }, // classified spotting, non-menstrual
  ];
  const startsWithout = startsWithSpotting.filter((o) => o.kind === 'menstrual-start');
  const derive = (obs) => {
    const starts = obs
      .filter((o) => o.kind === 'menstrual-start')
      .map((o) => o.date)
      .sort();
    const out = [];
    for (let i = 1; i < starts.length; i += 1) out.push(diffDays(starts[i - 1], starts[i]));
    return out;
  };
  const withSpotting = derive(startsWithSpotting);
  const without = derive(startsWithout);
  check('intervals unchanged by spotting', withSpotting, without);
  check('interval values', withSpotting, [28, 28, 27]);
  const r = estimate(withSpotting, '2026-10-06');
  check('centre date', r.centreDate, '2026-11-03');
  check('window', [r.windowStart, r.windowEnd], ['2026-11-02', '2026-11-03']);
  check('mean 27.67 rounds to 28', r.centreDays, 28);
}

section('Example G — two intervals: below the three-interval threshold');
{
  const r = estimate([28, 27], '2026-10-06');
  check('status', r.status, 'insufficient-history');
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
  const completed = [
    { start: '2026-10-06', end: '2026-10-09' }, // 4 days
    { start: '2026-11-02', end: '2026-11-06' }, // 5 days
  ];
  const open = { start: '2026-11-28', end: null }; // still open, excluded
  const durations = (periods) =>
    periods.filter((p) => p.end !== null).map((p) => diffDays(p.start, p.end) + 1);
  check('durations exclude the open period', durations([...completed, open]), [4, 5]);
  const mean = durations(completed).reduce((a, b) => a + b, 0) / 2;
  check('mean 4.5 rounds to 5 (half-day ties round up)', roundCentreToWholeDays(mean), 5);
  const min = Math.min(...durations(completed));
  const max = Math.max(...durations(completed));
  check('range', [min, max], [4, 5]);
}

section('Example J — order independence');
{
  const a = estimate([26, 28, 29, 31, 33, 34], '2026-11-02');
  const b = estimate([33, 26, 31, 28, 34, 29], '2026-11-02');
  check('shuffled intervals, same estimate', a, b);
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

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}`);
process.exit(failures === 0 ? 0 : 1);
