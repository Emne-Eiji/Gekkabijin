# Gekkabijin — Visual-State and Accessibility Specification

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/VISUAL-STATES.md
**Stage:** A (WO-01B work package 3, extended by WO-01C) — specification and visual-state definition only; this document does not authorize changing application source
**Status:** Stage A specification with the WO-01C question-surface and approximate-boundary display rules applied; accepted by the product owner with Stage A (WO-01D, 2026-12-01); implemented under WO-03/WO-03A; calendar marker artwork and wording accepted and implemented under O-06 (owner decision, 2026-12-22)
**Governing decisions:** D-17 (approved in WO-01B); D-06, D-05 (WO-01); D-13, D-14 (WO-01A); D-15 (WO-01B); D-19, D-21, D-22, D-25 (approved in WO-01C; owner acceptance WO-01D, 2026-12-01); preservation contract: `docs/HANDOFF.md` §5

---

## 1. Purpose and scope

The future interface must make different bleeding and menstrual states visually
distinguishable. This document defines how the **existing** design system
should communicate those states, and — since WO-01C — how the
boundary-confirmation questions (`docs/REMINDER-SPEC.md` §3) should be
presented. It is a specification of visual meaning and interaction surfaces,
not a redesign: the visual identity, palette, typography, layout and calendar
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

**Boundary precision is a label qualifier, not a sixth marker (D-19, WO-01C).**
An approximate start or end reuses the marker family of its record state
(incomplete observation or open period) with a distinct accessible label:
"start recorded as approximate — around {date}" / "end recorded as
approximate — around {date}". No new calendar marker shape is introduced
(§3.5 density limits are preserved); the precision is always visible and
stated in the date detail panel, and never conveyed by colour alone.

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

## 4. Confirmation-question surfaces and approximate-boundary display (WO-01C)

The boundary-confirmation questions of `docs/REMINDER-SPEC.md` §3 are part of
the product's calm, non-intrusive character. Their presentation rules (D-21,
D-22, D-25):

- **Inline, not modal.** Questions render as calm, dismissible inline cards or
  panels (in the log flow for at-entry questions, in the Today view for
  follow-ups and backstops, in the record detail for recovery actions). The
  at-entry start question may accompany a save flow as an optional step, but
  **never blocks saving** — an unanswered question never prevents the
  observation from being recorded. Excessive modal dialogs are avoided; a
  modal is acceptable only where the existing baseline already uses one for
  the same interaction, and never for a mere follow-up.
- **One question at a time.** Each surface presents at most one boundary
  question, in the priority order of `docs/REMINDER-SPEC.md` §3.4 (conflict
  resolution > start question > end question > catch-up). No stacked
  question queues.
- **Keyboard accessible.** Every answer option is a real focusable control;
  the card is reachable and operable by keyboard alone; dismissing moves focus
  back to the invoking flow (the save button, the day cell, the Today view)
  rather than dropping it.
- **Clear accessible labels.** Each option carries its full meaning
  programmatically (for example, "Yes, it started today", "No, it started
  earlier", "I'm not sure") — never colour-only or icon-only options; the
  question text is exposed as the card's accessible name.
- **Skippable and calm.** A visible dismiss/skip control ("Not now" or
  equivalent) is always present; no countdown, no urgency colour, no sound, no
  animation is required to notice or act on a question. Under
  `prefers-reduced-motion` any question-related motion is disabled (the
  optional open-period pulse of §3.2 already follows this rule).
- **No badges, no nagging.** Unresolved optional questions never produce a
  persistent notification badge, a dot on navigation, or any persistent
  status indicator — presence of a question is communicated only by the calm
  card itself, which disappears when dismissed (D-25).
- **Date-entry support (recovery and end questions).** Where an answer asks
  for a date (exact or approximate), the surface offers: a date entry (exact),
  an explicit "approximate" choice alongside the date, and "I don't
  remember". The approximate choice is visually and semantically distinct
  (labelled "around {date}"), so the user always knows which precision they
  are asserting (`docs/VALIDATION-SPEC.md` §3).
- **Conflict presentation.** Conflict-resolution prompts use the same calm
  card treatment with plain language, stating that both records are kept and
  nothing has been changed; they never use warning colours or error styling
  (`docs/VALIDATION-SPEC.md` §6).

## 5. Accepted marker direction (O-06, accepted 2026-12-22)

The owner accepted the existing marker direction and wording under O-06 on
2026-12-22. The implementation in `src/data/calendarStates.ts`,
`src/features/calendar/CalendarGrid.tsx` and `src/styles/components.css`
follows this direction. The markers use the existing token set
(`src/styles/tokens.css`); no new palette, font or asset was introduced.

| State | Implemented shape | Token family (accent only; never sole meaning) |
|---|---|---|
| Completed period (all days; start emphasised) | Filled solid marker (`.marker--recorded`); the day cell uses the completed-period treatment | `--color-recorded` / `--color-recorded-soft` (today's "recorded" family) |
| Open period (live/open marker) | Hollow ring with a solid outline (`.marker--open`); static — no animation is required or used | `--color-rose` family |
| Incomplete observation | Hollow marker with a dashed outline (`.marker--incomplete`); states A and B share the shape and are told apart by their accessible labels | `--color-rose` family, outline only |
| Unclassified bleeding | Small outline dot with a dotted edge (`.marker--unclassified`) | neutral `--color-text-secondary` outline; day-cell accent in the `--color-sage` family |
| Non-menstrual bleeding | Small square outline turned 45° (`.marker--non-menstrual`) | neutral `--color-text-secondary` outline; day-cell accent in the `--color-lavender` family |

- Decorative accents (gold, sakura) are never used as text or as the sole
  indicator of any state, consistent with the measured contrast baseline.
- Non-text graphical objects aim for at least 3:1 contrast against their
  adjacent background in both themes (WCAG 2.2 non-text contrast); label text
  uses the standard text tokens and the 4.5:1 text rule.
- The marker sizes fit the compact 36 px day cells; the day-cell background
  and border in the state token family are a supporting accent only and never
  the sole meaning. The accepted direction is implemented; no owner review is
  pending (O-06 resolved 2026-12-22 in `docs/DECISIONS.md`).

## 6. Accessibility requirements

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

## 7. Calendar constraints preserved (D-06)

- No calendar-wide redesign; the approved visual baseline and information
  architecture are untouched.
- Compact 36 px calendar cells are retained if usable and accessible; primary
  interactive targets preferably 44×44 CSS px.
- No horizontal overflow at any supported viewport; readable day numbers at
  all sizes; no cell overcrowding (one primary marker per cell, §3.5).
- Compact-calendar usability and the preservation contract
  (`docs/HANDOFF.md` §5) remain binding; material visible changes require
  prior owner approval.

## 8. Non-goals

- No UI implementation, stylesheet change, or visual redesign is authorized by
  this document; no new artwork or asset files are created.
- No colour-only distinctions; no animation required for meaning; no
  flashing; no marker that obscures dates or other indicators.
- No modal-only question flows, no blocking saves, no badges or urgency
  treatments for optional questions, and no question content on lock-screen
  notifications (§4; `docs/REMINDER-SPEC.md` §7).
- No change to the estimate window's visual treatment beyond existing
  decisions (estimates stay visually and semantically labelled as estimates).

## 9. Traceability

- Record states, lifecycle and boundary precision: `docs/DOMAIN-MODEL.md` §2,
  §3.6, §3.7, §5.1.
- Reminder behaviour and confirmation questions that motivate the open-period
  state and the question surfaces: `docs/REMINDER-SPEC.md` §3–§4.
- Preservation contract and design tokens: `docs/HANDOFF.md` §5,
  `src/styles/tokens.css`, `docs/ASSETS.md` §1.
- Planned tests: `docs/TEST-PLAN.md` (UI cases, including the visual-state and
  question-surface cases).
