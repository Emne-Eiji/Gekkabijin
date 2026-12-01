import { describe, expect, it } from 'vitest';

// WO-02 WP0.5 — minimal infrastructure test for the unit-test runner.
//
// Purpose: prove that the runner executes TypeScript tests deterministically
// in plain Node (no browser, no DOM) before any domain code exists under
// test. These assertions are intentionally self-contained; they call no
// production function. They are removed from consideration by the domain
// suites, which take over once `src/domain` exists.
describe('unit-test infrastructure', () => {
  it('executes in a Node environment without DOM globals', () => {
    expect(typeof process).toBe('object');
    expect(typeof process.versions.node).toBe('string');
    // A DOM would betray a browser environment; the domain layer is pure
    // TypeScript and must be testable without one.
    expect(typeof globalThis.window).toBe('undefined');
    expect(typeof globalThis.document).toBe('undefined');
  });

  it('runs TypeScript syntax through the shared Vite pipeline', () => {
    const typed: number[] = [1, 2, 3];
    const total = typed.reduce((a, b) => a + b, 0);
    expect(total).toBe(6);
  });

  it('supports table-driven assertions with independently authored expected values', () => {
    const cases: ReadonlyArray<{ input: number; expected: number }> = [
      { input: 0, expected: 0 },
      { input: 1, expected: 1 },
      { input: 7, expected: 49 },
      { input: -3, expected: 9 },
    ];
    for (const { input, expected } of cases) {
      expect(input * input).toBe(expected);
    }
  });
});
