# Gekkabijin — Asset Inventory

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/ASSETS.md
**Created:** WO-01A (work package 4), 2026-11-30; extended in WO-01D, 2026-12-01 and WO-03A, 2026-12-19
**Status:** Complete inventory of the repository's visual and binary assets

This document inventories every artwork, icon, screenshot and font asset in the
repository, separates production artwork from verification evidence, and records
provenance and licence status for each item. It exists so that no asset is
mystery meat: every binary file in the repository should be explainable from
this page.

---

## 1. Art direction (context for all assets)

The visual identity is fixed by the preservation contract
(`docs/HANDOFF.md` §5): night-blooming cereus motif; Japanese kimono-inspired
floral and textile aesthetics (sakura, ume, kiku and asanoha motifs); warm
ivory/cream surfaces; plum/aubergine hierarchy; muted sakura, dusty rose, sage,
muted lavender and restrained gold accents; warm charcoal text; Cormorant
Garamond display type with Source Sans 3 UI text. Presentation is elegant,
contemporary, calm, practical and inclusive. No work order has changed the
application's visual design; `src/styles/tokens.css` carries the palette and
`src/components/botanical/` carries the in-app botanical renderings (React
components, not files). The WO-01D repository artwork (§3 below) is new
presentation artwork drawn from this same identity — it changes no
application design and introduces no new interface.

## 2. Application icons (production assets)

Generated from the committed SVG source by `scripts/generate-icons.mjs`
(Playwright rasterisation; regenerable at any time).

| File | Class | Purpose | Provenance | Licence |
|---|---|---|---|---|
| `public/icons/gekkabijin.svg` | Production artwork (vector source) | Master application icon; cereus-blossom mark | Original project artwork from the verified baseline archive (SHA-256 `293f7976…`) | Project licence (GPL-3.0-only) — original work |
| `public/icons/gekkabijin-192.png` | Application icon | PWA/manifest icon, 192×192 | Generated from the SVG in the baseline; byte-identical to the baseline archive (SHA-256 `bf33d12b…`) | Project licence (GPL-3.0-only) |
| `public/icons/gekkabijin-512.png` | Application icon | PWA/manifest icon, 512×512 | Generated from the SVG in the baseline; byte-identical to the baseline archive (SHA-256 `544c335a…`) | Project licence (GPL-3.0-only) |
| `public/icons/gekkabijin-maskable-512.png` | Application icon | PWA maskable icon, 512×512 with safe-zone padding | Generated from the SVG in the baseline; byte-identical to the baseline archive (SHA-256 `80959e83…`) | Project licence (GPL-3.0-only) |

`public/manifest.webmanifest` references the three PNGs. Full SHA-256 values
are recorded in `docs/reports/WO-01-VERIFICATION-EVIDENCE.md` §5.

## 3. Repository presentation artwork (production assets, WO-01D)

Original artwork created for the repository's public presentation in WO-01D.
All three compositions use only the project design tokens (`src/styles/tokens.css`):
the night backgrounds are the dark-theme surfaces, the bloom petals the ivory,
sakura and rose accents, the ring and centre details the gold accent. The bloom
is an original three-whorl layered cereus; the moon, arching sage branch, sakura
blossoms and the asanoha tile echo the in-app botanical components. All text is
baked into vector paths (Cormorant Garamond 600 and Source Sans 3 from the
project's own bundled fonts, Noto Serif SC SemiBold for the kanji wordmark), so
the SVGs are self-contained: no font, image or network dependency of any kind.

| File | Class | Purpose | Provenance | Licence |
|---|---|---|---|---|
| `docs/assets/gekkabijin-hero.svg` | Production artwork (vector) | README hero banner (viewBox 1200×400): the layered cereus bloom beneath a warm moon on a night aubergine ground with a faint asanoha texture, an arching sage vine and drifting sakura; wordmark and tagline as paths | Original artwork created in WO-01D from the project design tokens and botanical motifs; no third-party or licensed-source material | Project licence (GPL-3.0-only) — original work |
| `docs/assets/gekkabijin-emblem.svg` | Production artwork (vector) | Product identity emblem (viewBox 640×640): a circular night seal — gold ring, cereus bloom under the moon, asanoha ground, the kanji wordmark 月下美人 and the spaced project name; reusable in future project materials | Original artwork created in WO-01D; same identity as the hero | Project licence (GPL-3.0-only) — original work |
| `docs/assets/gekkabijin-social-preview.png` | Production artwork (raster) | Social/share preview card (1280×640 PNG, 256-colour optimised): centred moon-and-bloom composition with the wordmark; recommended for upload as the repository social preview image | Rasterised in WO-01D from an equivalent vector composition (Playwright/Chromium — the repository's established rasterisation path, as used for the application icons) and losslessly palette-optimised | Project licence (GPL-3.0-only) — original work |

The SVG files are the vector masters (the PNG is a raster derivative). The
artwork deliberately complements the application's light-theme icon
(`public/icons/gekkabijin.svg`) with the dark-theme night mood — both are
expressions of the one preserved visual identity. Uploading the social preview
in the repository settings is an owner action; no repository file depends on
it.

## 4. Verification screenshots (evidence, not product artwork)

The 12 Stage A baseline PNGs in `docs/screenshots/` are **verification
evidence** captured by `scripts/capture-screenshots.mjs` against the running
prototype: five desktop (1440×900) sections, five mobile (390×844) sections,
one narrow-mobile (320×568) Today view and one tablet (820×1180) Today view.
They demonstrate the baseline's responsive layout at the recorded viewports.
They are **not** product artwork, are not referenced by the application, and
are kept separate from the application's own assets in `public/`. They are
retained as historical baseline evidence; WO-03A verification screenshots are
listed in §4b.

| File | Viewport / section | Provenance |
|---|---|---|
| `docs/screenshots/desktop-1440-today.png` | 1440×900, Today | Baseline archive, SHA-256 verified |
| `docs/screenshots/desktop-1440-calendar.png` | 1440×900, Calendar | Baseline archive, SHA-256 verified |
| `docs/screenshots/desktop-1440-log.png` | 1440×900, Log | Baseline archive, SHA-256 verified |
| `docs/screenshots/desktop-1440-insights.png` | 1440×900, Insights | Baseline archive, SHA-256 verified |
| `docs/screenshots/desktop-1440-settings-privacy.png` | 1440×900, Settings (privacy) | Baseline archive, SHA-256 verified |
| `docs/screenshots/mobile-390-today.png` | 390×844, Today | Baseline archive, SHA-256 verified |
| `docs/screenshots/mobile-390-calendar.png` | 390×844, Calendar | Baseline archive, SHA-256 verified |
| `docs/screenshots/mobile-390-log.png` | 390×844, Log | Baseline archive, SHA-256 verified |
| `docs/screenshots/mobile-390-insights.png` | 390×844, Insights | Baseline archive, SHA-256 verified |
| `docs/screenshots/mobile-390-settings-privacy.png` | 390×844, Settings (privacy) | Baseline archive, SHA-256 verified |
| `docs/screenshots/mobile-320-today.png` | 320×568, Today (narrow mobile) | Baseline archive, SHA-256 verified |
| `docs/screenshots/tablet-820-today.png` | 820×1180, Today (tablet) | Baseline archive, SHA-256 verified |

All twelve were restored to the repository in WO-01A after verifying each
file's SHA-256 against the checksums recorded in
`docs/reports/WO-01-VERIFICATION-EVIDENCE.md` §5 and byte-comparing each file
against the verified delivery archive (decision O-03, resolved).

## 4b. WO-03A verification screenshots (evidence, not product artwork)

The 10 `wo03a-*.png` files in `docs/screenshots/` are **verification evidence**
captured on 2026-12-19 from the running production build (`npm run build` and
`vite preview` on `127.0.0.1:4173`) with `scripts/capture-wo03a-screenshots.mjs`.
The records shown were temporary verification records entered into a throwaway
browser profile; they are not product sample data and are not shipped. The
images demonstrate the implemented disclosures, the five marker
treatments (O-06, accepted 2026-12-22), the legend/date-detail layout and responsive behaviour at
1440 px, 390 px and 320 px. They are not referenced by the application, and
they do not replace the Stage A baseline evidence in §4.

| File | Viewport / section | Provenance |
|---|---|---|
| `docs/screenshots/wo03a-today-desktop-1440.png` | 1440×900, Today, full page | Captured from the WO-03A production build; temporary verification records |
| `docs/screenshots/wo03a-calendar-desktop-1440.png` | 1440×900, Calendar, full page | Same capture; December 2026 with five record-state markers and an estimate |
| `docs/screenshots/wo03a-calendar-markers-closeup.png` | Calendar card with grid and legend (element capture, 2× scale) | Same capture; markers for completed period, open period, incomplete menstrual observation, unclassified bleeding, non-menstrual bleeding, estimate, journal entry |
| `docs/screenshots/wo03a-calendar-legend-detail.png` | Calendar layout with legend and date-detail panel (element capture, 2× scale) | Same capture; 1 December 2026 selected |
| `docs/screenshots/wo03a-calendar-320.png` | 320×568, Calendar, full page | Same capture; narrow mobile layout |
| `docs/screenshots/wo03a-calendar-mobile-390.png` | 390×844, Calendar, full page | Same capture; mobile layout |
| `docs/screenshots/wo03a-today-mobile-390.png` | 390×844, Today, full page | Same capture; mobile layout |
| `docs/screenshots/wo03a-log-desktop-1440.png` | 1440×900, Log, full page | Same capture; 16 December 2026 open period |
| `docs/screenshots/wo03a-insights-desktop-1440.png` | 1440×900, Insights, full page | Same capture; forecast card and general disclosure |
| `docs/screenshots/wo03a-settings-desktop-1440.png` | 1440×900, Settings, full page | Same capture; privacy, import/export, deletion and About disclosure |

## 4c. WO-05 Stage G verification screenshots (evidence, not product artwork)

The 14 `docs/screenshots/wo05/*.png` files are **verification evidence**
captured on 2026-12-22 and refreshed on 2026-12-23 for WO-05A from the running
production build with `dist/_headers` applied by `scripts/audit-wo05.mjs`
(fixed clock 2026-12-22, fictional verification fixtures in a throwaway browser
profile). The WO-05A refresh reflects the AUD-01 letter-case correction in the
seeded activity detail; the file list and viewports are unchanged. They are viewport
screenshots (not full page), are not product sample data, are not shipped and
are not referenced by the application. They demonstrate the five sections,
a representative dialog, empty/insufficient-data states, the storage-error
state, light and dark themes and narrow mobile layouts.

| File | Viewport / theme / state |
|---|---|
| `docs/screenshots/wo05/desktop-1440-light-today.png` | 1440×900, light, Today with seeded records and follow-up |
| `docs/screenshots/wo05/desktop-1440-light-calendar.png` | 1440×900, light, Calendar with markers and estimate |
| `docs/screenshots/wo05/desktop-1440-light-log.png` | 1440×900, light, Log editor |
| `docs/screenshots/wo05/desktop-1440-light-insights.png` | 1440×900, light, Insights with forecast and statistics |
| `docs/screenshots/wo05/desktop-1440-light-settings.png` | 1440×900, light, Settings (estimates, appearance, privacy) |
| `docs/screenshots/wo05/desktop-1440-light-delete-dialog.png` | 1440×900, light, Delete all journal data confirmation dialog |
| `docs/screenshots/wo05/desktop-1440-light-empty.png` | 1440×900, light, empty Today state |
| `docs/screenshots/wo05/desktop-1440-light-insufficient-insights.png` | 1440×900, light, Insights not-enough-history state |
| `docs/screenshots/wo05/desktop-1440-light-storage-error.png` | 1440×900, light, local storage unavailable error state |
| `docs/screenshots/wo05/mobile-390-dark-today.png` | 390×844, dark, Today |
| `docs/screenshots/wo05/mobile-390-dark-calendar.png` | 390×844, dark, Calendar |
| `docs/screenshots/wo05/mobile-390-light-insights.png` | 390×844, light, Insights |
| `docs/screenshots/wo05/mobile-320-light-calendar.png` | 320×568, light, Calendar (narrow mobile) |
| `docs/screenshots/wo05/mobile-320-dark-today.png` | 320×568, dark, Today (narrow mobile) |

## 5. Fonts (production assets, third-party)

Bundled locally via Fontsource packages; no remote font requests.

| Family | Role | Files | Licence |
|---|---|---|---|
| Cormorant Garamond | Display type | `node_modules/@fontsource/cormorant-garamond/` (bundled by the build); weights 400/500/600 latin | SIL Open Font License 1.1 — text: `licenses/CormorantGaramond-OFL.txt` |
| Source Sans 3 | UI and numeric type | `node_modules/@fontsource/source-sans-3/` (bundled by the build); weights 400–700 latin | SIL Open Font License 1.1 — text: `licenses/SourceSans3-OFL.txt` |

The OFL licence texts are committed at `licenses/` and apply to the fonts
independently of the project's GPL-3.0-only source licence.

## 6. In-application visual elements (code, not files)

The botanical artwork — cereus mark (`CereusMark.tsx`), moon header
(`MoonBotanicalHeader.tsx`), asanoha pattern (`AsanohaPattern.tsx`), cycle ring
(`CycleRing.tsx`) — is drawn as React/SVG code under `src/components/botanical/`,
covered by the project licence like all source. The moon is a visual metaphor
only; the product makes no lunar-cycle claim.

## 7. Restoration record (WO-01A)

The 15 binary files (3 icons, 12 screenshots) could not be transferred through
the text-only API connection used for the original Stage A publication and were
initially delivered only in the Stage A archive. In WO-01A they were restored
to the repository over a binary-capable connection after verification:

- Each file's SHA-256 was checked against the values recorded in
  `docs/reports/WO-01-VERIFICATION-EVIDENCE.md` §5 — 15/15 matched.
- Each file was byte-compared against the verified delivery archive
  (archive SHA-256 `293f7976d15791a7425fe76a3542409b2241063ab8161532fa2ea743a72a9ba6`) —
  15/15 identical.
- No asset was invented, regenerated or substituted; no third-party artwork or
  font was introduced.

There are no known unrecoverable assets and no unresolved licence questions.
