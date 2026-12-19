# Gekkabijin — Permanent Medical Boundary

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/MEDICAL-BOUNDARY.md
**Status:** Permanent product principle, established by the owner in WO-03A §2.1 and §4.4 (2026-12-19), recorded as D-26 in `docs/DECISIONS.md`
**Scope:** Applies to every screen, notification, tooltip, empty state, warning, estimate, help text, export, document and test.

---

## 1. The principle

Gekkabijin is a journal and reflection tool, not a medical tool or medical-advice
platform. The owner established this as a permanent product boundary, not a
temporary release constraint.

The application records, organizes, calculates from, and displays information
that the user chooses to report. It acts like a mirror: it shows the user's own
records back to them. It must never infer medical meaning from those records.

## 2. What the application must never claim or imply

Gekkabijin must never claim or imply that it provides:

- Medical advice.
- Medical diagnosis.
- Treatment recommendations.
- Clinical interpretation.
- Health assessments.
- Medical risk assessments.
- Fertility advice or guarantees.
- Pregnancy detection.
- Medical reassurance or warnings.
- Clinically validated predictions.

It must not present itself as qualified or positioned to offer medical advice.
It must not describe itself as medically reviewed or medically validated, and
completion of a work order must not depend on such a claim.

## 3. What the application must not conclude

The application must not conclude or suggest, through any surface or generated
text, that:

- A user is healthy or unhealthy.
- A particular bleeding pattern indicates a condition.
- Missing records mean that bleeding did or did not occur.
- A cycle variation means something is medically wrong.
- A user is medically safe because an estimate appears normal.
- A medication caused an observation or a cycle change.

Observation is not classification. Bleeding is an observation; menstruation is a
classification that only the user can make. Missing days and missing boundaries
are never interpreted on the user's behalf.

## 4. Required product wording

The wording below is a product requirement. It may be shortened for small
screens only when the meaning is preserved. It is kept in
`src/content/disclosures.ts` and used directly by the interface.

**General product disclosure:**

> Gekkabijin is a personal journal, not a medical tool. It does not provide medical advice, diagnosis, treatment recommendations, health assessments, or clinical interpretation. It records, organizes, and displays information that you choose to report. It does not determine what those records mean medically.

**Forecast disclosure:**

> Cycle estimates are mathematical forecasts calculated from your previously recorded history. They are not medical advice, clinical predictions, guarantees, or medically validated results. Your actual cycle patterns may differ.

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

## 6. Medication context

The optional `medicationContext` journal field is user-entered descriptive
context only. It is never required, never parsed, never classified, never used
to infer a cause, never presented as a cause, and never transmitted or exposed in
URLs, caches or logs. The interface labels it neutrally and states that it is
stored only on the device and never analysed.

The application must not infer that a medication caused an observation or cycle
change, recommend medication changes, or offer medication guidance. A
medical-language review of user-facing medication wording was not performed in
WO-03A and is recorded as an acceptance item in `docs/DECISIONS.md` (D-18). The
product does not present itself as medically reviewed or clinically validated.

## 7. Calculation and forecast boundaries

Cycle estimates are mathematical outputs of the accepted D-02 rules applied to
the user's explicitly recorded, eligible menstrual-period starts. They are
labelled estimates, never facts, diagnoses, fertility indicators, pregnancy
tests or clinically validated predictions. Approximate boundaries remain
calculation-inert under the strict rule (D-19, O-07). End-only observations
never anchor estimates (D-23).

## 8. Enforcement

- `src/content/disclosures.ts` is the single source of the required wording.
- `tests/unit/contentBoundary.test.ts` checks the wording, its use in the
  interface and the absence of prohibited affirmative medical copy.
- `tests/e2e/app.spec.ts` checks the first-use notice and the general and
  forecast disclosures in Today, Calendar, Insights and Settings.
- Reviewers must reject any change that introduces medical interpretation,
  advice, diagnosis, treatment recommendation, reassurance, risk assessment or
  clinically validated framing.
- This boundary applies to future work as well. It may not be weakened without
  an explicit new owner decision recorded in `docs/DECISIONS.md`.
