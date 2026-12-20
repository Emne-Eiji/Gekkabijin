# Gekkabijin — Medication and Health-Context Guidance Specification

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/HEALTH-GUIDANCE.md
**Stage:** A (WO-01B, work package 4) — specification only; no medication subsystem, no guidance-content implementation, and no UI implementation is authorized by this document
**Status:** Stage A specification; accepted by the product owner with Stage A (WO-01D, 2026-12-01); the optional descriptive `medicationContext` journal field is implemented. WO-03A (2026-12-19) recorded the permanent medical boundary (D-26) in `docs/MEDICAL-BOUNDARY.md`: Gekkabijin is not a medical tool, must not offer medical advice, interpretations, recommendations or reassurance, and must not be presented as medically reviewed or clinically validated. User-facing medication wording review under §5 was **not performed** and remains an acceptance item; this document does not claim such a review.
**Governing decisions:** D-18 (approved in WO-01B; boundary clarified under WO-03A); D-26 (WO-03A); D-05 (WO-01); D-13, D-14 (WO-01A); lifecycle states per D-15 (`docs/DOMAIN-MODEL.md` §3.6)

---

## 1. Purpose and scope

The product owner wants the application to help users consider whether
medication could be relevant when an observation appears unusual or incomplete.
This must be implemented — at a future, authorized stage — as careful,
non-diagnostic journaling guidance.

This document specifies: the optional medication question, the optional
user-controlled context field, and the calm, non-diagnostic guidance for
isolated or unusual observations. It does **not** authorize building a drug
interaction database, a medication classifier, automated causal analysis, or
any medication subsystem (WO-01B work packages 4 and 8).

## 2. The optional medication question

After a user records a single-day menstrual observation or an incomplete
observation (lifecycle states A or B, `docs/DOMAIN-MODEL.md` §3.6), the
application may ask:

> "Are you currently taking any medication or using contraception that you think may affect your menstrual cycle?"

The question must be:

- **Optional.** It is never required to save an observation.
- **Non-judgmental.** The wording implies no assessment of the user, their
  medication, or their record.
- **Easy to dismiss.** Dismissal is one action, stores nothing about the
  question itself, and never blocks or nags (frequency follows
  `docs/REMINDER-SPEC.md` §3.5: at most once per observation per epoch).
- **Clearly separate from the bleeding classification.** It is presented apart
  from the classification and flow controls, never embedded in them, and never
  phrased in a way that could be read as part of classifying the bleeding.
- **Never used to infer a cause.** No answer — yes, no, prefer-not-to-say, or
  dismissal — ever changes a classification, boundary assertion, calculation
  or derived value.

Answer options (direction, subject to §5): "Yes" (opens the optional context
field of §3), "No", "Prefer not to say", and dismissal. All four are equally
valid; "Prefer not to say" and dismissal store no medication information.

The application must not assume a medication caused a change in bleeding, and
must not build a drug interaction database, medication classifier, or
automated causal analysis (work package 4; WO-01B §10).

## 3. The optional `medicationContext` journal field

If the user chooses to record medication or contraception context, it is
stored in the optional journal field of the day record
(`docs/DOMAIN-MODEL.md` §3.5, §6):

- **Privacy-conscious and optional.** Free text, at most 300 characters
  (`docs/VALIDATION-SPEC.md` §3). Disclosure is never mandatory; no question
  about it is ever required to save a day.
- **Never transmitted.** The field never leaves the device: it is never
  exposed in URLs, analytics, telemetry, external services, crash reports or
  any network request (none exist in the approved architecture — P-08). It is
  stored like every other journal fact, locally.
- **Export and deletion.** As part of the user's own records, the field is
  included in a user-initiated local export (it is the user's data under their
  control) and removed when its record is deleted, or when complete deletion
  removes all app-owned stores.
- **Never interpreted.** The field is never parsed, classified, matched,
  correlated or rendered as a cause of anything. It is displayed only as the
  user's own note, in the user's own words. Any association between context
  and bleeding is the user's own conclusion, never the product's
  (`docs/future-plan/PRODUCT-VISION.md`, contextual records).
- **Descriptive context only (WO-03A clarification).** The implemented field
  is optional, neutral in wording ("Medication or contraception context
  (optional)") and stored like any other note. It is never analysed, never
  used to infer a cause and never presented as a cause. The application does
  not give medication guidance or claim medical review.
- **Future-compatible.** This single field is the minimal, schema-version-1
  bridge to the contextual-records direction (F-002), which remains future
  work, documented and not approved
  (`docs/future-plan/BLEEDING-EVENT-JOURNAL.md`). No medication subsystem, no
  structured medication records and no medication-change event kinds are
  specified or implied.

## 4. Non-diagnostic guidance for isolated or unusual observations

For an isolated or unusual observation, the application may provide calm
guidence along these lines (wording direction, subject to §5):

- Continue recording observations.
- Watch for what happens in the next cycle.
- Consider whether you have relevant medication or contraception context (the
  user may record it in §3, or not).
- Seek advice from an appropriately qualified healthcare professional if the
  pattern is unusual, persists, or causes concern.

The application must not:

- Diagnose a menstrual disorder.
- Declare a cycle abnormal.
- Infer that medication caused the event.
- Tell users that a single-day event is harmless.
- Tell users that they definitely have a medical condition.
- Delay or discourage professional care.
- Give medication-specific instructions.

This is not an automated medical triage system: the guidance is generic,
calm signposting attached to record review, with no automated assessment of
the user's data behind it. A completed menstrual record supports the approved
descriptive menstrual-cycle calculations and nothing medical beyond them
(`docs/CALCULATION-SPEC.md` §1, WO-01B §7 WP5.3).

## 5. Medical wording review requirement

Any user-facing guidance — the question of §2, its answer options, the
labels of §3, and the signposting text of §4 — must be reviewed for
appropriate medical wording before implementation or release. The wording in
this document is specification text defining required behaviour and
boundaries, not reviewed product copy; the review is a recorded acceptance
precondition (see `docs/TEST-PLAN.md`, HG cases), not a formality.

**WO-03A status (2026-12-19):** the optional question and the guidance wording
of §2–§4 were not added to the interface. The product uses neutral descriptive
labels for the `medicationContext` field and states that it is optional, local
and never analysed. The permanent boundary of D-26 and
`docs/MEDICAL-BOUNDARY.md` applies to all copy. The medical-language review has
not been performed, and no part of the product is described as medically
reviewed, medically validated or clinically validated. Any future
guidance-content implementation requires a separate owner-approved work order.

**WO-03C correction (2026-12-20, IR-03):** the WO-03A statement above was not
fully accurate. One unreviewed signposting sentence, "For questions about your
health, speak with a qualified healthcare professional.", was present on the
Insights screen. WO-03C removed that sentence from the interface. The sentence
is excluded pending the D-18 medical-language review; no replacement
health-related copy was added. The approved general and forecast disclosures
remain in place, and D-18 remains outstanding. This correction does not claim
any professional or medical review.

## 6. Non-goals

- No drug interaction database, medication classifier, automated causal
  analysis, dosage or adherence tracking, or medication reminders.
- No transmission of medication or health information anywhere; no
  analytics, telemetry, tracking, advertising or cloud sync of it.
- No medical triage, diagnosis, treatment recommendation, reassurance beyond
  evidence, or delay of professional care.
- No expansion into the broader future bleeding-event platform (contextual
  records remain documented future direction).
- No implementation of the question, field or guidance copy in this work
  order.

## 7. Traceability

- Domain field definition and privacy rules: `docs/DOMAIN-MODEL.md` §3.5, §6.
- Field validation and limits: `docs/VALIDATION-SPEC.md` §3.
- Follow-up frequency and dismissal behaviour: `docs/REMINDER-SPEC.md` §3.1,
  §3.5.
- Vision and boundaries: `docs/future-plan/PRODUCT-VISION.md`;
  `docs/future-plan/BLEEDING-EVENT-JOURNAL.md`.
- Planned tests: `docs/TEST-PLAN.md` (HG cases).
