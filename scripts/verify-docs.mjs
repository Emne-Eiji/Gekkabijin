// Repository documentation consistency check (Stage A, WO-01; extended in
// WO-01A, WO-01B and WO-01C). Verifies that every required document exists,
// that the required decision identifiers, scenarios, worked examples,
// classification states, lifecycle states, boundary-precision terminology and
// asset files are present, that removed files are really gone, that internal
// documentation links resolve, and that the living documentation carries no
// obsolete model references or placeholders.
// Run: node scripts/verify-docs.mjs

import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const failures = [];

function expectFile(path, description) {
  if (!existsSync(path)) {
    failures.push(`missing file: ${path} (${description})`);
    return null;
  }
  return readFileSync(path, 'utf8');
}

function expectContains(text, needle, where) {
  if (text !== null && !text.includes(needle)) {
    failures.push(`${where}: expected to contain "${needle}"`);
  }
}

function expectAbsent(path, description) {
  if (existsSync(path)) {
    failures.push(`forbidden file present: ${path} (${description})`);
  }
}

// ---------------------------------------------------------------------------
// Required and forbidden files
// ---------------------------------------------------------------------------

// WO-01 §8 deliverables plus the WO-01A, WO-01B, WO-01C, WO-01C-A,
// WO-01D and WO-01D-A additions.
const required = [
  'README.md',
  'docs/README.md',
  'docs/ARCHITECTURE.md',
  'docs/DOMAIN-MODEL.md',
  'docs/CALCULATION-SPEC.md',
  'docs/VALIDATION-SPEC.md',
  'docs/TEST-PLAN.md',
  'docs/DECISIONS.md',
  'docs/HANDOFF.md',
  'docs/ASSETS.md',
  'docs/REMINDER-SPEC.md',
  'docs/VISUAL-STATES.md',
  'docs/HEALTH-GUIDANCE.md',
  'docs/LIFECYCLE-EXAMPLES.md',
  'docs/VERIFICATION.md',
  'docs/future-plan/README.md',
  'docs/future-plan/PRODUCT-VISION.md',
  'docs/future-plan/BLEEDING-EVENT-JOURNAL.md',
  'docs/future-plan/PRODUCT-ROADMAP.md',
  'docs/future-plan/IDEA-REGISTER.md',
  'docs/future-plan/PROGRESS-LOG.md',
  'docs/reports/WO-01-VERIFICATION-EVIDENCE.md',
  'docs/reports/WO-01-STAGE-A-COMPLETION-REPORT.md',
  'docs/reports/WO-01A-COMPLETION-REPORT.md',
  'docs/reports/WO-01B-COMPLETION-REPORT.md',
  'docs/reports/WO-01C-COMPLETION-REPORT.md',
  'docs/reports/WO-01C-A-COMPLETION-REPORT.md',
  'docs/reports/WO-01D-COMPLETION-REPORT.md',
  'docs/reports/WO-01D-A-COMPLETION-REPORT.md',
  'docs/MEDICAL-BOUNDARY.md',
  'docs/reports/WO-03A-COMPLETION-REPORT.md',
  'docs/reports/WO-03A-B-COMPLETION-REPORT.md',
  'docs/reports/WO-03C-REMEDIATION-REPORT.md',
  'docs/reports/WO-05-STAGE-G-REPORT.md',
  'docs/reports/WO-05-EVIDENCE-INDEX.md',
  'docs/reports/WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md',
];
for (const path of required) expectFile(path, 'required deliverable');

// Removed in WO-01A WP5: obsolete standalone development-prompt document.
expectAbsent('docs/GLM-5.4-INITIAL-PROMPT.md', 'obsolete agent prompt removed in WO-01A');

// WO-05 WP2: hosting security headers and restrictive CSP configuration.
const headers = expectFile('public/_headers', 'hosting security headers');
for (const needle of [
  'Content-Security-Policy:',
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'X-Content-Type-Options: nosniff',
  'Referrer-Policy: no-referrer',
  'Permissions-Policy:',
  'Strict-Transport-Security:',
]) {
  expectContains(headers, needle, 'public/_headers');
}
if (headers !== null && /unsafe-eval|unsafe-inline/.test(headers)) {
  failures.push('public/_headers: unsafe-eval/unsafe-inline is not permitted');
}

// Binary assets restored in WO-01A WP4 (public/icons + docs/screenshots).
const requiredAssets = [
  'public/icons/gekkabijin.svg',
  'public/icons/gekkabijin-192.png',
  'public/icons/gekkabijin-512.png',
  'public/icons/gekkabijin-maskable-512.png',
  'licenses/CormorantGaramond-OFL.txt',
  'licenses/SourceSans3-OFL.txt',
];
const screenshots = [
  'desktop-1440-today.png',
  'desktop-1440-calendar.png',
  'desktop-1440-log.png',
  'desktop-1440-insights.png',
  'desktop-1440-settings-privacy.png',
  'mobile-390-today.png',
  'mobile-390-calendar.png',
  'mobile-390-log.png',
  'mobile-390-insights.png',
  'mobile-390-settings-privacy.png',
  'mobile-320-today.png',
  'tablet-820-today.png',
];
for (const s of screenshots) requiredAssets.push(`docs/screenshots/${s}`);
// Repository presentation artwork added in WO-01D (see docs/ASSETS.md §3).
const artwork = [
  'docs/assets/gekkabijin-hero.svg',
  'docs/assets/gekkabijin-emblem.svg',
  'docs/assets/gekkabijin-social-preview.png',
];
for (const a of artwork) requiredAssets.push(a);
// WO-03A fresh verification screenshots (see docs/ASSETS.md §4b).
const wo03aScreenshots = [
  'wo03a-today-desktop-1440.png',
  'wo03a-calendar-desktop-1440.png',
  'wo03a-calendar-markers-closeup.png',
  'wo03a-calendar-legend-detail.png',
  'wo03a-calendar-320.png',
  'wo03a-calendar-mobile-390.png',
  'wo03a-today-mobile-390.png',
  'wo03a-log-desktop-1440.png',
  'wo03a-insights-desktop-1440.png',
  'wo03a-settings-desktop-1440.png',
];
for (const s of wo03aScreenshots) requiredAssets.push(`docs/screenshots/${s}`);
for (const path of requiredAssets) expectFile(path, 'asset file (see docs/ASSETS.md)');

// ---------------------------------------------------------------------------
// Decision register: D-01..D-25 and the open items
// ---------------------------------------------------------------------------

const decisions = expectFile('docs/DECISIONS.md', 'decision register');
for (let i = 1; i <= 25; i += 1) {
  expectContains(decisions, `D-${String(i).padStart(2, '0')}`, 'DECISIONS.md');
}
expectContains(decisions, 'O-01', 'DECISIONS.md open items');
expectContains(decisions, 'O-06', 'DECISIONS.md WO-01B open item');
expectContains(decisions, 'O-07', 'DECISIONS.md WO-01C open item');
expectContains(decisions, 'unclassified', 'DECISIONS.md D-13 classification states');
expectContains(decisions, 'non-menstrual', 'DECISIONS.md D-13 classification states');
expectContains(decisions, 'open period', 'DECISIONS.md D-15 lifecycle states');
expectContains(decisions, 'completed period', 'DECISIONS.md D-15 lifecycle states');
expectContains(decisions, 'preference store', 'DECISIONS.md D-16 reminder state');
expectContains(decisions, 'BOUNDARY_PRECISION_CONFLICT', 'DECISIONS.md D-19 precision conflict');
expectContains(decisions, 'START_AFTER_OBSERVATION', 'DECISIONS.md D-20 recovery validation');
expectContains(decisions, 'ASSOCIATION_AMBIGUOUS', 'DECISIONS.md D-24 ambiguity flag');
expectContains(decisions, 'Approved (WO-01C', 'DECISIONS.md D-19…D-25 approved in WO-01C');
expectContains(decisions, 'owner acceptance with Stage A under WO-01D, 2026-12-01', 'DECISIONS.md D-19…D-25 owner acceptance source and date');
expectContains(decisions, 'D-26', 'DECISIONS.md permanent medical boundary');
expectContains(decisions, '**Resolved 2026-12-19 (WO-03A §4.1)', 'DECISIONS.md O-01 resolution');
expectContains(decisions, '**Resolved 2026-12-22 (owner decision):** the owner accepts the existing O-06', 'DECISIONS.md O-06 resolution');
expectContains(decisions, '**Resolved 2026-12-22 (owner decision, implemented and verified):** exact dates remain eligible', 'DECISIONS.md O-07 resolution');
expectContains(decisions, 'Explicitly non-medical product identity', 'DECISIONS.md D-18 revision');

// ---------------------------------------------------------------------------
// Domain model: classification states, association rules, lifecycle states,
// the twelve scenarios and the pairing rule
// ---------------------------------------------------------------------------

const domain = expectFile('docs/DOMAIN-MODEL.md', 'domain model');
for (const term of [
  "'unclassified' | 'menstrual' | 'non-menstrual'",
  'A start assertion alone can never anchor',
  'classification/boundary conflict',
  'no start and no end known',
  'end known, start unknown',
  'start known, end unknown',
  'Completed menstrual period',
  'An end assertion is never a cycle-start input',
  'most recent unconsumed eligible start',
  'Menstrual observation, start only — open period',
  'medicationContext',
  'Boundary precision',
  'menstrualStartApprox',
  'menstrualEndApprox',
  'never a numeric',
]) {
  expectContains(domain, term, 'DOMAIN-MODEL.md classification, lifecycle and precision model');
}
for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
  expectContains(domain, `| ${n} |`, 'DOMAIN-MODEL.md scenario table');
}

// ---------------------------------------------------------------------------
// Calculation spec: worked examples A-N and the governing rules
// ---------------------------------------------------------------------------

const calc = expectFile('docs/CALCULATION-SPEC.md', 'calculation spec');
for (const ex of [
  'Example A', 'Example B', 'Example C', 'Example D', 'Example E',
  'Example F', 'Example G', 'Example H', 'Example I', 'Example J', 'Example K',
  'Example L', 'Example M', 'Example N', 'Example O', 'Example P',
]) {
  expectContains(calc, ex, 'CALCULATION-SPEC.md');
}
for (const rule of [
  'Type-7', 'most recent six', 'half-day ties resolve toward', 'floor', 'ceiling',
  'not in the future', 'eligible start', 'eligible end',
  'An end assertion is never a cycle-start input',
  'A start-only period (open period) remains fully eligible',
]) {
  expectContains(calc, rule, 'CALCULATION-SPEC.md rules');
}
// Verified numbers from scripts/verify-spec-examples.mjs.
expectContains(calc, '28.25', 'CALCULATION-SPEC.md Q1');
expectContains(calc, '32.5', 'CALCULATION-SPEC.md Q3');
expectContains(calc, '2026-11-30 to 2026-12-05', 'CALCULATION-SPEC.md Example C window');
expectContains(calc, '2026-10-19 to 2026-10-19', 'CALCULATION-SPEC.md Example L window');
// WO-01C: the end-only historical-estimate rule and Example O/P arithmetic.
expectContains(calc, 'End-only observations and the historical estimate', 'CALCULATION-SPEC.md §5.8');
expectContains(calc, 'bit-identical', 'CALCULATION-SPEC.md Example O');
expectContains(calc, 'Example P', 'CALCULATION-SPEC.md approximate promotion');

// ---------------------------------------------------------------------------
// Validation spec: classification rejection, medication field, coexistence
// ---------------------------------------------------------------------------

const validation = expectFile('docs/VALIDATION-SPEC.md', 'validation spec');
for (const term of [
  'never coerced',
  'classification/boundary conflict',
  'pending',
  'medicationContext',
  'BOUNDARY_PRECISION_CONFLICT',
  'START_AFTER_OBSERVATION',
  'ASSOCIATION_AMBIGUOUS',
]) {
  expectContains(validation, term, 'VALIDATION-SPEC.md');
}

// ---------------------------------------------------------------------------
// Test plan: the five required categories, the honesty rule, the WO-01A and
// WO-01B cases
// ---------------------------------------------------------------------------

const tests = expectFile('docs/TEST-PLAN.md', 'test plan');
for (const s of [
  'Domain and data integrity', 'Calculation correctness', 'Date and time behaviour',
  'User interface and accessibility', 'Privacy and PWA',
  'Lifecycle, reminder and guidance cases',
  'Boundary-confirmation cases',
]) {
  expectContains(tests, s, 'TEST-PLAN.md');
}
expectContains(tests, 'No test may be reported as passing unless it was actually run', 'TEST-PLAN.md honesty rule');
for (const id of ['DI-15', 'DI-16', 'DI-17', 'DI-18', 'CC-14', 'DI-19', 'DI-20', 'CC-15', 'CC-16', 'CC-17', 'UI-11', 'UI-12', 'UI-13', 'UI-14', 'UI-15', 'UI-16', 'HG-04']) {
  expectContains(tests, id, 'TEST-PLAN.md WO-01A/WO-01B cases');
}
for (const id of ['DI-21', 'DI-22', 'DI-23', 'DI-24', 'CC-18', 'CC-19', 'CC-20', 'CC-21', 'RM-11', 'RM-12', 'RM-13', 'RM-14', 'UI-17', 'UI-18', 'UI-19', 'IN-01', 'IN-02']) {
  expectContains(tests, id, 'TEST-PLAN.md WO-01C/WO-01C-A cases');
}
for (let i = 1; i <= 20; i += 1) {
  expectContains(tests, `LC-${String(i).padStart(2, '0')}`, 'TEST-PLAN.md lifecycle cases');
}
for (let i = 1; i <= 24; i += 1) {
  expectContains(tests, `BC-${String(i).padStart(2, '0')}`, 'TEST-PLAN.md boundary-confirmation cases');
}
for (let i = 1; i <= 10; i += 1) {
  expectContains(tests, `RM-${String(i).padStart(2, '0')}`, 'TEST-PLAN.md reminder cases');
}
expectContains(tests, '§2d', 'TEST-PLAN.md WO-01C verification record');
expectContains(tests, '§2e', 'TEST-PLAN.md WO-01C-A verification record');

// ---------------------------------------------------------------------------
// Future plan: statuses, the not-approved marking, the WO-01A log entry
// ---------------------------------------------------------------------------

const roadmap = expectFile('docs/future-plan/PRODUCT-ROADMAP.md', 'roadmap');
expectContains(roadmap, 'not approved for implementation', 'ROADMAP broader journal status');
expectContains(roadmap, 'WO-01B observation lifecycle', 'ROADMAP WO-01B foundation row');
expectContains(roadmap, 'WO-01C boundary confirmation', 'ROADMAP WO-01C foundation row');
const register = expectFile('docs/future-plan/IDEA-REGISTER.md', 'idea register');
expectContains(register, 'F-001', 'IDEA-REGISTER.md');
const log = expectFile('docs/future-plan/PROGRESS-LOG.md', 'progress log');
expectContains(log, 'WO-00 completed', 'PROGRESS-LOG.md');
expectContains(log, 'D-05 clarification', 'PROGRESS-LOG.md');
expectContains(log, 'WO-01A', 'PROGRESS-LOG.md WO-01A entry');
expectContains(log, 'WO-01B', 'PROGRESS-LOG.md WO-01B entry');
expectContains(log, 'WO-01C', 'PROGRESS-LOG.md WO-01C entry');
expectContains(log, 'WO-01D', 'PROGRESS-LOG.md WO-01D entry');
expectContains(log, 'WO-01D-A', 'PROGRESS-LOG.md WO-01D-A entry');
expectContains(log, 'WO-03A', 'PROGRESS-LOG.md WO-03A entry');
expectContains(log, 'WO-03A-B', 'PROGRESS-LOG.md WO-03A-B entry');
expectContains(log, 'WO-03C', 'PROGRESS-LOG.md WO-03C entry');

// ---------------------------------------------------------------------------
// WO-01B behaviour specifications: key rules of each document
// ---------------------------------------------------------------------------

const reminder = expectFile('docs/REMINDER-SPEC.md', 'reminder specification');
for (const term of [
  'optional, non-blocking',
  'Reminders never write records',
  'preference store',
  'Notification-independent',
  'No medication question:',
  'boundary-confirmation questions',
  'start-recovery question',
  'end-confirmation question',
  'P3 — Cap',
  'interaction state',
]) {
  expectContains(reminder, term, 'REMINDER-SPEC.md');
}

const visual = expectFile('docs/VISUAL-STATES.md', 'visual-state specification');
for (const term of [
  'open period',
  'Never colour alone',
  'prefers-reduced-motion',
  'Recognisable without animation',
  'legend',
  'Confirmation-question surfaces',
  'approximate — around',
]) {
  expectContains(visual, term, 'VISUAL-STATES.md');
}

const medical = expectFile('docs/MEDICAL-BOUNDARY.md', 'permanent medical boundary');
for (const term of [
  'permanent product boundary',
  'Gekkabijin is a private personal journal, not a medical app or medical-advisory service',
  'Cycle estimates are mathematical estimates based on your recorded history',
  'never infer medical meaning',
  'medicationContext',
  'medically reviewed',
  'Legacy compatibility only',
]) {
  expectContains(medical, term, 'MEDICAL-BOUNDARY.md');
}

const health = expectFile('docs/HEALTH-GUIDANCE.md', 'health-context guidance specification');
for (const term of [
  'D-18 revised',
  'No medication question, field or prompt exists',
  'legacy `medicationContext`',
  'never displayed',
  'never used in any calculation',
]) {
  expectContains(health, term, 'HEALTH-GUIDANCE.md');
}

const lifecycleExamples = expectFile('docs/LIFECYCLE-EXAMPLES.md', 'lifecycle examples');
for (let i = 1; i <= 20; i += 1) {
  expectContains(lifecycleExamples, `### LC-${String(i).padStart(2, '0')} `, 'LIFECYCLE-EXAMPLES.md example headers');
}
for (let i = 1; i <= 24; i += 1) {
  expectContains(lifecycleExamples, `### BC-${String(i).padStart(2, '0')} `, 'LIFECYCLE-EXAMPLES.md boundary-confirmation example headers');
}
for (const term of ['**Stored:**', '**Derived:**', '**Eligible:**', '**Excluded:**', '**User sees:**', '**Reminder:**']) {
  expectContains(lifecycleExamples, term, 'LIFECYCLE-EXAMPLES.md six-part statements');
}
expectContains(lifecycleExamples, 'is mirrored exactly in', 'LIFECYCLE-EXAMPLES.md checker-mirroring claim');
expectContains(lifecycleExamples, 'BASE6', 'LIFECYCLE-EXAMPLES.md §2b baseline');

// ---------------------------------------------------------------------------
// Licence declarations
// ---------------------------------------------------------------------------

const pkg = expectFile('package.json', 'package manifest');
expectContains(pkg, '"license": "GPL-3.0-only"', 'package.json SPDX identifier');
const readme = expectFile('README.md', 'public readme');
expectContains(readme, 'GNU General Public License', 'README.md licence section');
if (!existsSync('LICENSE')) failures.push('missing file: LICENSE (GPLv3 full text)');

// ---------------------------------------------------------------------------
// Internal documentation link check (living documents only)
// ---------------------------------------------------------------------------

const livingDocs = [
  ...required.filter((p) => !p.startsWith('docs/reports/') && p !== 'docs/VERIFICATION.md'),
];

const linkRe = /\]\(([^)]+)\)/g;
const backtickPathRe = /`((?:docs|scripts|src|tests|public|licenses)\/[A-Za-z0-9_./-]+\.(?:md|json|mjs|ts|tsx|css|svg|png|webmanifest|txt))`/g;

function checkLinks(path, text) {
  if (text === null) return;
  let m;
  linkRe.lastIndex = 0;
  while ((m = linkRe.exec(text)) !== null) {
    const target = m[1].split('#')[0];
    if (!target || /^[a-z]+:\/\//i.test(target) || target.startsWith('#') || target.startsWith('mailto:')) continue;
    const resolved = resolve(dirname(path), target);
    if (!existsSync(resolved)) {
      failures.push(`${path}: broken link "${m[1]}"`);
    }
  }
  backtickPathRe.lastIndex = 0;
  while ((m = backtickPathRe.exec(text)) !== null) {
    if (!existsSync(m[1])) {
      failures.push(`${path}: referenced file "${m[1]}" does not exist`);
    }
  }
}
for (const path of livingDocs) {
  checkLinks(path, existsSync(path) ? readFileSync(path, 'utf8') : null);
}

// ---------------------------------------------------------------------------
// Obsolete model/agent references must not appear in living documentation
// (historical records under docs/reports/, docs/VERIFICATION.md and
// docs/evidence/ are exempt: they are labelled historical development records)
// ---------------------------------------------------------------------------

const agentRe = /\b(GLM|Qwen|LOKI|DeepSeek|ChatGPT|LLM|agent)\b/;
for (const path of livingDocs) {
  const text = existsSync(path) ? readFileSync(path, 'utf8') : null;
  if (text === null) continue;
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    if (agentRe.test(line)) {
      failures.push(`${path}:${i + 1}: obsolete model/agent reference: "${line.trim().slice(0, 70)}"`);
    }
  });
}

// ---------------------------------------------------------------------------
// No leftover placeholder markers in the living documents
// ---------------------------------------------------------------------------

const marker = /TODO|FIXME|to be completed|待补充|【[^】]*】/;
for (const path of livingDocs) {
  const text = existsSync(path) ? readFileSync(path, 'utf8') : null;
  if (text && marker.test(text)) {
    failures.push(`${path}: contains a placeholder marker`);
  }
}

// ---------------------------------------------------------------------------
// Result
// ---------------------------------------------------------------------------

const checkedCount = required.length + requiredAssets.length + livingDocs.length;
if (failures.length === 0) {
  console.log('Documentation consistency: ALL CHECKS PASSED');
  console.log(
    `${required.length} required documents, ${requiredAssets.length} asset files and ` +
      `${livingDocs.length} living documents verified (content, links, terminology, placeholders).`
  );
  process.exit(0);
}
console.log('Documentation consistency: FAILURES');
for (const f of failures) console.log(`  - ${f}`);
process.exit(1);
