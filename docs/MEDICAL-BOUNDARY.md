# Gekkabijin — Permanent Medical Boundary

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/MEDICAL-BOUNDARY.md
**Status:** Permanent product principle, established by the owner in WO-03A §2.1 and §4.4 (2026-12-19), recorded as D-26 in `docs/DECISIONS.md`, and reinforced by the owner's D-18 decision of 2026-12-22 (explicitly non-medical product identity; no medication functionality)
**Scope:** Applies to every screen, notification, tooltip, empty state, warning, estimate, help text, export, document and test.

---

## 1. The principle

Gekkabijin is a private, local-first personal cycle journal. It is **not a
medical app and not a medical-advisory service**. The owner established this
as a permanent product boundary and firm product identity, not a temporary
release constraint or a wording preference.

The application records and organizes information that the user enters. Any
calculations or forecasts are mathematical estimates based on recorded
information. It acts like a mirror: it shows the user's own records back to
them. It must never infer medical meaning from those records, and it must
never evaluate the user's health.

## 2. What the application must never claim or imply

Gekkabijin must never claim or imply that it provides:

- Medical advice.
- Medical guidance.
- Medical diagnosis.
- Treatment.
- Clinical interpretation.
- Health assessments.
- Medical risk assessments.
- Fertility advice or guarantees.
- Pregnancy detection.
- Medical reassurance or warnings.
- Clinically validated or medically meaningful predictions.

It must not present itself as qualified or positioned to offer medical advice.
It must not describe itself as medically reviewed or medically validated, and
completion of a work order must not depend on such a claim. It must not
interpret unusual patterns or suggest what they mean medically.

## 3. What the application must not conclude

The application must not conclude or suggest, through any surface or generated
text, that:

- A user is healthy or unhealthy.
- A particular bleeding pattern indicates a condition.
- Missing records mean that bleeding did or did not occur.
- A cycle variation means something is medically wrong.
- A user is medically safe because an estimate appears normal.
- A medication caused an observation or a cycle change.

Observation is not classification. Bleeding is an observation; menstruation is
a classification that only the user can make. Missing days and missing
boundaries are never interpreted on the user's behalf.

## 4. Required product wording

The wording below is a product requirement. It may be shortened for small
screens only when the meaning is preserved. It is kept in
`src/content/disclosures.ts` and used directly by the interface.

**General product disclosure (D-18 revised, owner decision 2026-12-22):**

> Gekkabijin is a private personal journal, not a medical app or medical-advisory service. It records information you enter and provides mathematical estimates based on your recorded history. It does not provide medical advice, diagnosis, treatment, or clinical interpretation.

**Forecast disclosure:**

> Cycle estimates are mathematical estimates based on your recorded history. They are not medical advice, diagnosis, treatment, clinical predictions, guarantees, or medically validated results. Your actual cycle patterns may differ.

## 5. Where the disclosures appear

| Surface | What is shown |
|---|---|
| First use / onboarding | The general product disclosure appears in the first-use notice before the journal is used; acknowledgement is stored as a preference and can be cleared by deleting all data |
| Today | The forecast disclosure appears beside every estimate window; the cycle-day wording describes only a count from the user's own recorded start |
| Calendar | The subtitle distinguishes recorded days, estimates and missing days; the legend explains estimated period days; the forecast disclosure appears with the legend; the date detail panel marks estimated days as forecasts |
| Insights | A forecast card shows the estimate window, the number of recorded intervals used, the range and the forecast disclosure; the "How to read this" card shows the general product disclosure |
| Settings / About | The About card shows the complete general product disclosure |
| Documentation | This document, the README, `docs/ARCHITECTURE.md`, `docs/HEALTH-GUIDANCE.md` and `docs/DECISIONS.md` record the permanent boundary |
| Tests | Unit and browser tests verify that the disclosures are present and that affirmative medical-advice or diagnostic wording is absent |

A disclaimer hidden in Settings does not compensate for misleading wording
elsewhere.

## 6. Medication functionality

Medication-related functionality is not wanted (owner decision, 2026-12-22).
The active product has no medication notes, no medication context field, no
medication-specific prompts, no medication-related explanatory text and no
data structure that exists solely to support medication context. No euphemism
or replacement field captures medication information. The interface has no
healthcare-professional signposting.

**Legacy compatibility only:** a `medicationContext` value that already exists
in a record stored on a device or in an older export file is accepted by record
validation so that old records are not rejected or destroyed. Such a value is
preserved unchanged, is never displayed or editable, and is never read by any
selector, calculation, reminder or derived value. It cannot be created through
the interface, and it is not part of the active journal schema.

## 7. Calculation and forecast boundaries

Cycle estimates are mathematical outputs of the accepted D-02 rules applied to
the user's explicitly recorded, eligible menstrual-period starts. They are
labelled estimates, never facts, diagnoses, fertility indicators, pregnancy
tests or clinically validated predictions. Approximate boundaries remain
calculation-inert under the approved O-07 rule (D-19): approximate observations
are retained and shown with their precision, are never silently converted or
guessed, and are excluded from numerical calculations until the user explicitly
supplies an exact date. End-only observations never anchor estimates (D-23).

## 8. Enforcement

- `src/content/disclosures.ts` is the single source of the required wording.
- `tests/unit/contentBoundary.test.ts` checks the wording, its use in the
  interface, the absence of active medication functionality and the absence of
  prohibited affirmative medical copy.
- `tests/e2e/app.spec.ts` checks the first-use notice, the general and
  forecast disclosures in Today, Calendar, Insights and Settings, and the
  absence of medication UI text.
- Reviewers must reject any change that introduces medical interpretation,
  advice, diagnosis, treatment recommendation, reassurance, risk assessment,
  medication functionality or clinically validated framing.
- This boundary applies to future work as well. It may not be weakened without
  an explicit new owner decision recorded in `docs/DECISIONS.md`.
