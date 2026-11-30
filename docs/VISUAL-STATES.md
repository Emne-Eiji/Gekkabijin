# Gekkabijin — Visual-State and Accessibility Specification

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/VISUAL-STATES.md
**Stage:** A (WO-01B, work package 3) — specification and visual-state definition only; this document does not authorize changing application source
**Status:** Stage A specification; awaiting product-owner acceptance
**Governing decisions:** D-17 (approved in WO-01B); D-06, D-05 (WO-01); D-13, D-14 (WO-01A); D-15 (WO-01B); preservation contract: `docs/HANDOFF.md` §5

---

## 1. Purpose and scope

The future interface must make different bleeding and menstrual states visually
distinguishable. This document defines how the **existing** design system
should communicate those states. It is a specification of visual meaning, not a
redesign: the visual identity, palette, typography, layout and calendar
structure of the approved baseline are preserved (D-06), and no application
source, stylesheet or asset changes are authorized by this document.

## 2. The record states to distinguish

A user must be able to distinguish, at a glance, the five record states below
(and the absence of a state):

| # | Record state | Lifecycle reference | Indicative accessible label |
|---|---|---|---|
| 1 | Menstrual-period record — completed period | `docs/DOMAIN-MODEL.md` §3.6 D | "Menstrual period · N days" |
| 2 | Open period — active menstrual start, end not yet recorded | §3.6 C | "Period start recorded · end not yet recorded" |
| 3 | Incomplete menstrual observation — no start (with or without a recorded end) | §3.6 A / B | "Menstrual observation · start and end unknown" / "Menstrual observation · end recorded, start unknown" |
| 4 | Unclassified bleeding | `docs/DOMAIN-MODEL.md` §2 | "Bleeding recorded · not yet classified" |
| 5 | Explicitly non-menstrual bleeding | `docs/DOMAIN-MODEL.md` §2 | "Bleeding recorded · marked not menstrual" |

Journal-only days carry no bleeding marker. Missing days show nothing at all —
they are never visually filled, dotted or otherwise fabricated.

Pending and conflicted boundary assertions (D-14) follow the record state of
their day and are additionally surfaced in the date detail panel as
plain-language notices (`docs/VALIDATION-SPEC.md` §6); they are not separate
calendar markers.

## 3. Calendar day-cell treatments

### 3.1 Completed menstrual period

- Filled, solid petal/blossom-family marker on each day of the period, with the
  start day visually emphasised — continuing the baseline's existing
  "recorded" treatment family.
- Accessible label per §2; legend entry present.

### 3.2 Open period — active menstrual start (the live/open marker)

An eligible menstrual start with no eligible end must be visually prominent:

- A **distinctive live/open-state marker**: an open-ring or open-bud glyph —
  visually "unfinished" (hollow, unclosed) in contrast to the completed
  period's filled marker.
- A **subtle, slow pulsing treatment may be used** to attract attention: a
  gentle opacity/brightness drift with a period of multiple seconds. It is
  optional at implementation time.
- **Recognisable without animation:** the static open-ring glyph alone conveys
  the full meaning ("a menstrual period was explicitly started here and its
  end has not yet been recorded"); animation is never required to understand
  the state, and the marker is fully legible when animation is disabled.
- **Reduced motion:** under `prefers-reduced-motion` the pulse is disabled and
  the static glyph remains.
- **No rapid flashing or strobing** of any kind (photosensitivity safety); the
  pulse is a slow fade, never an abrupt blink.
- **Legibility in light and dark themes**; the glyph colour is never the sole
  carrier of meaning (shape and label carry it).
- **The marker must not obscure the calendar date, the day number, or other
  event indicators** (symptoms, notes) — it occupies the marker slot only.
- **Exclusivity:** this treatment is used **only** for open periods — never
  for every bleeding observation, never for estimates, never for
  unclassified bleeding.

### 3.3 Incomplete menstrual observations

Observations with no known start (states A and B) need a treatment distinct
from both completed periods and the active open-period marker:

- A clear hollow/dashed-outline marker (for example, a dashed petal outline),
  visually quieter than the open-period marker, with no pulse affordance.
- An accessible text label per §2; legend entry present.
- State B (end recorded, start unknown) may add a small end-tick to the same
  outline marker; the label differentiates the two states.

### 3.4 Unclassified and non-menstrual bleeding

- **Unclassified bleeding:** a small, neutral outline dot or teardrop marker,
  clearly distinct in shape from the petal family; accessible label "Bleeding
  recorded · not yet classified"; legend entry.
- **Explicitly non-menstrual bleeding:** a distinct outline glyph (for example,
  a small slashed/asterisk-style mark) differing in shape from all of the
  above; accessible label "Bleeding recorded · marked not menstrual"; legend
  entry.
- Day-cell background or accent tints **may** accompany these markers, but
  never replace shape + label (no colour-only distinction).

### 3.5 Legend and density

- The calendar provides a legend (or equivalent explanation) listing every
  marker and its meaning, as accessible text.
- At most **one primary marker per day cell** (plus the readable day number).
  Where several facts exist for a date (for example, an unclassified
  observation and journal symptoms), the bleeding/period state takes the
  marker slot and everything else is available in the date detail panel —
  cells are never crowded with multiple markers.

## 4. Proposed marker direction (for owner review — decision O-06)

A concrete direction within the existing token set (`src/styles/tokens.css`;
no new palette, no new fonts, no new assets are authorized now):

| State | Shape direction | Token family (accent only; never sole meaning) |
|---|---|---|
| Completed period (all days; start emphasised) | Filled petal / blossom | `--color-recorded` / `--color-recorded-soft` (today's "recorded" family) |
| Open period (live/open marker) | Open-ring or open-bud, hollow, unclosed; optional slow pulse | `--color-rose` family |
| Incomplete observation | Dashed petal outline (end-tick variant for state B) | `--color-rose` family, outline only |
| Unclassified bleeding | Small outline dot/teardrop | `--color-sage` family |
| Non-menstrual bleeding | Small slashed/asterisk outline glyph | `--color-lavender` family |

- Decorative accents (gold, sakura) are never used as text or as the sole
  indicator of any state, consistent with the measured contrast baseline.
- Non-text graphical objects aim for at least 3:1 contrast against their
  adjacent background in both themes (WCAG 2.2 non-text contrast); label text
  uses the standard text tokens and the 4.5:1 text rule.
- Marker sizes must fit the compact 36 px day cells without growth; the final
  glyph artwork, sizing and short label wording are a visual-baseline change
  that requires owner review before implementation (open decision O-06 in
  `docs/DECISIONS.md`). This section proposes the direction; it changes
  nothing now.

## 5. Accessibility requirements

- **Never colour alone.** Every state is conveyed by a combination of shape
  (or icon/pattern) and an accessible text label; colour is reinforcement
  only.
- **Accessible labels.** Every day cell exposes its state programmatically
  (for example, via an `aria-label` on the cell) in addition to the visible
  legend; the label is concise (respects the existing verbose-live-region fix
  direction).
- **Keyboard access.** Day cells are focusable and operable by keyboard alone;
  the state is conveyed on focus; the legend is reachable and readable.
- **Screen-reader access.** Date + state are announced concisely and in a
  stable order; the open-period state is announced as clearly as the completed
  state (the meaning "end not yet recorded" must be perceivable non-visually).
- **Reduced motion.** All animation, including the open-period pulse, is
  disabled or static-equivalent under `prefers-reduced-motion`.
- **Photosensitivity.** No flashing content; nothing faster than a slow,
  multi-second fade; no abrupt blinks.
- **Themes.** Light and dark themes both pass the full check set for every
  marker (contrast and legibility).
- **Objective.** WCAG 2.2 AA remains the target (a target, not a verified
  result; verification is planned at the interface stage).

## 6. Calendar constraints preserved (D-06)

- No calendar-wide redesign; the approved visual baseline and information
  architecture are untouched.
- Compact 36 px calendar cells are retained if usable and accessible; primary
  interactive targets preferably 44×44 CSS px.
- No horizontal overflow at any supported viewport; readable day numbers at
  all sizes; no cell overcrowding (one primary marker per cell, §3.5).
- Compact-calendar usability and the preservation contract
  (`docs/HANDOFF.md` §5) remain binding; material visible changes require
  prior owner approval.

## 7. Non-goals

- No UI implementation, stylesheet change, or visual redesign is authorized by
  this document; no new artwork or asset files are created.
- No colour-only distinctions; no animation required for meaning; no
  flashing; no marker that obscures dates or other indicators.
- No change to the estimate window's visual treatment beyond existing
  decisions (estimates stay visually and semantically labelled as estimates).

## 8. Traceability

- Record states and lifecycle: `docs/DOMAIN-MODEL.md` §2, §3.6, §5.1.
- Reminder behaviour that motivates the open-period state:
  `docs/REMINDER-SPEC.md` §3.2.
- Preservation contract and design tokens: `docs/HANDOFF.md` §5,
  `src/styles/tokens.css`, `docs/ASSETS.md` §1.
- Planned tests: `docs/TEST-PLAN.md` (UI cases, including the new visual-state
  cases).
