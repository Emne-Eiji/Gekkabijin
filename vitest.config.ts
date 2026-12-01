import { defineConfig } from 'vitest/config';

// Unit-test configuration for the pure domain engine (WO-02, O-05 / WP0.1).
//
// - `environment: 'node'`: the domain layer is pure TypeScript with no DOM,
//   no browser and no network; tests must run in plain Node so that a stray
//   DOM or browser dependency would fail loudly here rather than silently
//   passing.
// - `include`: only the unit suite under `tests/unit`. The Playwright E2E
//   suite lives in `tests/e2e` and is executed separately via
//   `npm run test:e2e`; it must never be picked up by Vitest.
// - The application production build (`tsc -b && vite build`) uses
//   `tsconfig.json`, which includes `src` only, so no test file can enter a
//   production build.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
  },
});
