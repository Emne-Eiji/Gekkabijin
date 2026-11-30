// Repository documentation consistency check (Stage A, WO-01; extended in
// WO-01A). Verifies that every required document exists, that the required
// decision identifiers, scenarios, worked examples, classification states and
// asset files are present, that removed files are really gone, that internal
// documentation links resolve, and that the living documentation carries no
// obsolete model/agent references.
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

// WO-01 §8 deliverables plus the WO-01A additions.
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
];
for (const path of required) expectFile(path, 'required deliverable');

// Removed in WO-01A WP5: obsolete standalone development-prompt document.
expectAbsent('docs/GLM-5.4-INITIAL-PROMPT.md', 'obsolete agent prompt removed in WO-01A');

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
for (const path of requiredAssets) expectFile(path, 'asset file (see docs/ASSETS.md)');

// ---------------------------------------------------------------------------
// Decision register: D-01..D-14 and the open items
// ---------------------------------------------------------------------------

const decisions = expectFile('docs/DECISIONS.md', 'decision register');
for (let i = 1; i <= 14; i += 1) {
  expectContains(decisions, `D-${String(i).padStart(2, '0')}`, 'DECISIONS.md');
}
expectContains(decisions, 'O-01', 'DECISIONS.md open items');
expectContains(decisions, 'unclassified', 'DECISIONS.md D-13 classification states');
expectContains(decisions, 'non-menstrual', 'DECISIONS.md D-13 classification states');

// ---------------------------------------------------------------------------
// Domain model: classification states, association rules, twelve scenarios
// ---------------------------------------------------------------------------

const domain = expectFile('docs/DOMAIN-MODEL.md', 'domain model');
for (const term of [
  "'unclassified' | 'menstrual' | 'non-menstrual'",
  'A start assertion alone can never anchor',
  'classification/boundary conflict',
]) {
  expectContains(domain, term, 'DOMAIN-MODEL.md classification model');
}
for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
  expectContains(domain, `| ${n} |`, 'DOMAIN-MODEL.md scenario table');
}

// ---------------------------------------------------------------------------
// Calculation spec: worked examples A-K and the governing rules
// ---------------------------------------------------------------------------

const calc = expectFile('docs/CALCULATION-SPEC.md', 'calculation spec');
for (const ex of [
  'Example A', 'Example B', 'Example C', 'Example D', 'Example E',
  'Example F', 'Example G', 'Example H', 'Example I', 'Example J', 'Example K',
]) {
  expectContains(calc, ex, 'CALCULATION-SPEC.md');
}
for (const rule of [
  'Type-7', 'most recent six', 'half-day ties resolve toward', 'floor', 'ceiling',
  'not in the future', 'eligible start', 'eligible end',
]) {
  expectContains(calc, rule, 'CALCULATION-SPEC.md rules');
}
// Verified numbers from scripts/verify-spec-examples.mjs.
expectContains(calc, '28.25', 'CALCULATION-SPEC.md Q1');
expectContains(calc, '32.5', 'CALCULATION-SPEC.md Q3');
expectContains(calc, '2026-11-30 to 2026-12-05', 'CALCULATION-SPEC.md Example C window');

// ---------------------------------------------------------------------------
// Validation spec: classification rejection and coexistence rules
// ---------------------------------------------------------------------------

const validation = expectFile('docs/VALIDATION-SPEC.md', 'validation spec');
for (const term of ['never coerced', 'classification/boundary conflict', 'pending']) {
  expectContains(validation, term, 'VALIDATION-SPEC.md');
}

// ---------------------------------------------------------------------------
// Test plan: the five required categories, the honesty rule, the WO-01A cases
// ---------------------------------------------------------------------------

const tests = expectFile('docs/TEST-PLAN.md', 'test plan');
for (const s of [
  'Domain and data integrity', 'Calculation correctness', 'Date and time behaviour',
  'User interface and accessibility', 'Privacy and PWA',
]) {
  expectContains(tests, s, 'TEST-PLAN.md');
}
expectContains(tests, 'No test may be reported as passing unless it was actually run', 'TEST-PLAN.md honesty rule');
for (const id of ['DI-15', 'DI-16', 'DI-17', 'DI-18', 'CC-14']) {
  expectContains(tests, id, 'TEST-PLAN.md WO-01A cases');
}

// ---------------------------------------------------------------------------
// Future plan: statuses, the not-approved marking, the WO-01A log entry
// ---------------------------------------------------------------------------

const roadmap = expectFile('docs/future-plan/PRODUCT-ROADMAP.md', 'roadmap');
expectContains(roadmap, 'not approved for implementation', 'ROADMAP broader journal status');
const register = expectFile('docs/future-plan/IDEA-REGISTER.md', 'idea register');
expectContains(register, 'F-001', 'IDEA-REGISTER.md');
const log = expectFile('docs/future-plan/PROGRESS-LOG.md', 'progress log');
expectContains(log, 'WO-00 completed', 'PROGRESS-LOG.md');
expectContains(log, 'D-05 clarification', 'PROGRESS-LOG.md');
expectContains(log, 'WO-01A', 'PROGRESS-LOG.md WO-01A entry');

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

const agentRe = /\b(GLM|Qwen|LOKI|DeepSeek|ChatGPT|LLM|agents?)\b/;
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
