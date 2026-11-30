// Documentation consistency check for Stage A (WO-01).
// Verifies that every required document exists and that the required
// decision identifiers, scenarios and worked examples are present.
// Run: node scripts/verify-docs.mjs

import { readFileSync, existsSync } from 'node:fs';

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

// WO-01 section 8: required Stage A deliverables.
const required = [
  'docs/ARCHITECTURE.md',
  'docs/DOMAIN-MODEL.md',
  'docs/CALCULATION-SPEC.md',
  'docs/VALIDATION-SPEC.md',
  'docs/TEST-PLAN.md',
  'docs/DECISIONS.md',
  'docs/HANDOFF.md',
  'docs/future-plan/README.md',
  'docs/future-plan/PRODUCT-VISION.md',
  'docs/future-plan/BLEEDING-EVENT-JOURNAL.md',
  'docs/future-plan/PRODUCT-ROADMAP.md',
  'docs/future-plan/IDEA-REGISTER.md',
  'docs/future-plan/PROGRESS-LOG.md',
];
for (const path of required) expectFile(path, 'WO-01 section 8 deliverable');

// Decision register carries D-01..D-12 and the open items.
const decisions = expectFile('docs/DECISIONS.md', 'decision register');
for (let i = 1; i <= 12; i += 1) {
  expectContains(decisions, `D-${String(i).padStart(2, '0')}`, 'DECISIONS.md');
}
expectContains(decisions, 'O-01', 'DECISIONS.md open items');

// Domain model: the twelve required scenarios.
const domain = expectFile('docs/DOMAIN-MODEL.md', 'domain model');
for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
  expectContains(domain, `| ${n} |`, 'DOMAIN-MODEL.md scenario table');
}

// Calculation spec: worked examples A-J and the governing rules.
const calc = expectFile('docs/CALCULATION-SPEC.md', 'calculation spec');
for (const ex of ['Example A', 'Example B', 'Example C', 'Example D', 'Example E', 'Example F', 'Example G', 'Example H', 'Example I', 'Example J']) {
  expectContains(calc, ex, 'CALCULATION-SPEC.md');
}
for (const rule of ['Type-7', 'most recent six', 'half-day ties resolve toward', 'floor', 'ceiling', 'not in the future']) {
  expectContains(calc, rule, 'CALCULATION-SPEC.md rules');
}
// Verified numbers from scripts/verify-spec-examples.mjs.
expectContains(calc, '28.25', 'CALCULATION-SPEC.md Q1');
expectContains(calc, '32.5', 'CALCULATION-SPEC.md Q3');
expectContains(calc, '2026-11-30 to 2026-12-05', 'CALCULATION-SPEC.md Example C window');

// Test plan: the five required categories and the honesty rule.
const tests = expectFile('docs/TEST-PLAN.md', 'test plan');
for (const s of ['Domain and data integrity', 'Calculation correctness', 'Date and time behaviour', 'User interface and accessibility', 'Privacy and PWA']) {
  expectContains(tests, s, 'TEST-PLAN.md');
}
expectContains(tests, 'No test may be reported as passing unless it was actually run', 'TEST-PLAN.md honesty rule');

// Future plan: statuses and the not-approved marking.
const roadmap = expectFile('docs/future-plan/PRODUCT-ROADMAP.md', 'roadmap');
expectContains(roadmap, 'not approved for implementation', 'ROADMAP broader journal status');
const register = expectFile('docs/future-plan/IDEA-REGISTER.md', 'idea register');
expectContains(register, 'F-001', 'IDEA-REGISTER.md');
const log = expectFile('docs/future-plan/PROGRESS-LOG.md', 'progress log');
expectContains(log, 'WO-00 completed', 'PROGRESS-LOG.md');
expectContains(log, 'D-05 clarification', 'PROGRESS-LOG.md');

// No leftover placeholder markers in the new documents.
const newDocs = [
  ...required,
  'docs/HANDOFF.md',
];
const marker = /TODO|FIXME|to be completed|待补充|【[^】]*】/;
for (const path of newDocs) {
  const text = existsSync(path) ? readFileSync(path, 'utf8') : null;
  if (text && marker.test(text)) {
    failures.push(`${path}: contains a placeholder marker`);
  }
}

if (failures.length === 0) {
  console.log('Documentation consistency: ALL CHECKS PASSED');
  console.log(`${newDocs.length} documents verified.`);
  process.exit(0);
}
console.log('Documentation consistency: FAILURES');
for (const f of failures) console.log(`  - ${f}`);
process.exit(1);
