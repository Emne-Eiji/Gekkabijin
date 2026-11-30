# Gekkabijin — A private cycle journal

**WO-01: UI/UX skeleton and demonstration frontend**  
**Version:** 0.1.0  
**Status:** Handoff candidate for GLM 5.4 production engineering

Gekkabijin is a private cycle-journal product concept with a calm, contemporary visual identity inspired by the night-blooming cereus and refined Japanese botanical/textile motifs. This repository currently contains a frontend prototype with fictional demonstration records. It is not a production period tracker and must not be used to store personal health information.

## Current phase boundary

Implemented in this phase:

- Five-section React interface: Today, Calendar, Log, Insights and Settings.
- Responsive mobile, tablet and desktop layouts.
- Locally bundled Cormorant Garamond and Source Sans 3 fonts, with licence texts in `licenses/`.
- Original botanical and app icon assets.
- Fictional in-memory demonstration data and temporary interactions.
- Web app manifest, icons and HTML metadata.
- Playwright end-to-end test definitions and screenshot artifacts.

Not implemented:

- Production cycle calculations or medical interpretation.
- Persistent personal records or IndexedDB.
- Production data export, import or deletion.
- Service worker, tested offline behavior or complete PWA functionality.
- Authentication, accounts, cloud sync, backend, analytics, telemetry or advertising.
- Hosting or deployment configuration.

**Do not enter real menstrual, symptom, mood, fertility or other personal health information into this prototype.** Demo entries are fictional and temporary. A browser refresh resets the in-memory state.

## Technology

- Node.js (Qwen's inspection reported 20.20.2; use a currently supported Node.js LTS release compatible with Vite 6)
- npm
- React 18
- TypeScript 5
- Vite 6
- Plain CSS custom properties; no component library
- Playwright and axe-core for browser testing

## Setup

```bash
npm ci
```

If Playwright's browser binary is not already installed:

```bash
npx playwright install chromium
```

On Linux, Playwright may also require its documented system browser dependencies. Install only the dependencies appropriate to the target development machine.

## Development and checks

```bash
npm run dev
```

Open `http://localhost:5173`.

```bash
npm run typecheck
npm run build
npm run test:e2e
npm run screenshots
```

`npm run test:e2e` starts the Vite development server through the Playwright configuration unless a compatible server is already listening on port 5173. Test projects cover desktop Chromium and an iPhone-sized Chromium viewport.

`npm run screenshots` runs `scripts/capture-screenshots.mjs`. Review the script before running if changing viewport or output paths; generated screenshots should not overwrite approved reference evidence without review.

## Repository map

```text
src/
  app/                 App shell state and section navigation
  components/
    botanical/         Cereus, moon/botanical and cycle-ring visuals
    layout/            Shared application layout
    ui/                Reusable controls, cards, dialogs and demo notice
  data/                Type definitions, fictional data and demo selectors
  features/
    today/             Today overview
    calendar/          Monthly calendar and selected-date details
    log/               Temporary daily-entry interface
    insights/          Descriptive demo summaries and charts
    settings/          Appearance, privacy and data-management panels
  lib/                 Date helpers
  styles/              Design tokens, global and component styling
  main.tsx             React entry point
public/
  icons/               App icons
  manifest.webmanifest PWA manifest only; no service worker
licenses/              Bundled font licence texts
scripts/                Screenshot and icon utilities
tests/e2e/              Playwright browser tests
docs/
  screenshots/          Supplied viewport screenshots
  HANDOFF.md             GLM 5.4 production handoff
  VERIFICATION.md        Evidence and verification limitations
```

## Privacy and network principles

The product requirement is local-first and privacy-preserving: personal records must remain on the user's device. No telemetry, analytics, tracking, advertising, user accounts, cloud database or cloud synchronization are authorized. Do not introduce remote fonts, scripts, illustrations or other third-party application assets. Hosting may deliver application code and updates, but must not receive personal records.

The current prototype uses in-memory mock state only. The presence of a manifest does not mean that offline operation is implemented. Read `docs/HANDOFF.md` before modifying the application.

## Product and medical boundaries

Gekkabijin is a personal journaling and period-monitoring tool, not a diagnostic or treatment product. It must not diagnose conditions, recommend treatment, guarantee ovulation or fertile windows, detect pregnancy, or imply that a symptom combination establishes a medical state. Recorded facts and estimates must be clearly distinguished. Irregular cycles must not be presented as inherently abnormal. The moon is a visual metaphor only; do not imply menstrual cycles synchronize with lunar phases.

## Licence

This project's source code is licensed under the GNU General Public License version 3 only (SPDX identifier: `GPL-3.0-only`), authorized by the product owner's publication authorization on 2026-11-30. The full licence text is in `LICENSE`. The bundled font licence texts (SIL Open Font License) in `licenses/` remain unchanged and continue to apply to their respective fonts.
