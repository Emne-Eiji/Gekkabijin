# Gekkabijin — Asset Inventory

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/ASSETS.md
**Created:** WO-01A (work package 4), 2026-11-30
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
contemporary, calm, practical and inclusive. This work order changes no visual
design; `src/styles/tokens.css` carries the palette and `src/components/botanical/`
carries the in-app botanical renderings (React components, not files).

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

## 3. Verification screenshots (evidence, not product artwork)

The 12 PNGs in `docs/screenshots/` are **verification evidence** captured by
`scripts/capture-screenshots.mjs` against the running prototype: five desktop
(1440×900) sections, five mobile (390×844) sections, one narrow-mobile
(320×568) Today view and one tablet (820×1180) Today view. They demonstrate
the baseline's responsive layout at the recorded viewports. They are **not**
product artwork, are not referenced by the application, and are kept separate
from the application's own assets in `public/`.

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

## 4. Fonts (production assets, third-party)

Bundled locally via Fontsource packages; no remote font requests.

| Family | Role | Files | Licence |
|---|---|---|---|
| Cormorant Garamond | Display type | `node_modules/@fontsource/cormorant-garamond/` (bundled by the build); weights 400/500/600 latin | SIL Open Font License 1.1 — text: `licenses/CormorantGaramond-OFL.txt` |
| Source Sans 3 | UI and numeric type | `node_modules/@fontsource/source-sans-3/` (bundled by the build); weights 400–700 latin | SIL Open Font License 1.1 — text: `licenses/SourceSans3-OFL.txt` |

The OFL licence texts are committed at `licenses/` and apply to the fonts
independently of the project's GPL-3.0-only source licence.

## 5. In-application visual elements (code, not files)

The botanical artwork — cereus mark (`CereusMark.tsx`), moon header
(`MoonBotanicalHeader.tsx`), asanoha pattern (`AsanohaPattern.tsx`), cycle ring
(`CycleRing.tsx`) — is drawn as React/SVG code under `src/components/botanical/`,
covered by the project licence like all source. The moon is a visual metaphor
only; the product makes no lunar-cycle claim.

## 6. Restoration record (WO-01A)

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
