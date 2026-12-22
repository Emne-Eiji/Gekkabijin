# Gekkabijin — Health-Context Guidance (D-18, revised 2026-12-22)

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/HEALTH-GUIDANCE.md
**Status:** Superseded in part by the product owner's D-18 decision of 2026-12-22 (recorded in `docs/DECISIONS.md`). Carried forward from the WO-01B specification (accepted with Stage A under WO-01D, 2026-12-01) and the WO-03A medical boundary (D-26).
**Governing decisions:** D-18 (revised 2026-12-22); D-26 (WO-03A); D-05 (WO-01); D-13, D-14 (WO-01A); D-15, D-19 (WO-01B / WO-01C)

---

## 1. Owner decision of 2026-12-22

The product owner has revised D-18. **Medication-related functionality is not
wanted.** Gekkabijin is a private, local-first personal cycle journal and is
explicitly **not a medical app and not a medical-advisory service**.

D-18 revised means: no medication functionality exists in the product. The
former specification of this document — an optional medication question
after a single-day or incomplete observation, an optional free-text
`medicationContext` journal field, and calm guidance suggesting the user seek
advice from a healthcare professional — is **no longer product requirements**.
Those features are withdrawn:

- No medication question, field or prompt exists in the application.
- No medication-context input, label, placeholder or explanatory text exists
  in the interface.
- No healthcare-professional signposting, clinical terminology, medical
  interpretation, health assessment or recommendations triggered by recorded
  patterns exist in the interface.
- No replacement field or euphemism captures medication information.
- The `medicationQuestionEligibility` derivation was removed from
  `src/domain/reminders.ts`.

## 2. Legacy compatibility (stored records and old export files)

A record already stored on a device, or present in an export created before
the D-18 revision, may contain `journal.medicationContext` — the legacy `medicationContext` field. That value:

- is accepted by record validation so old records are not rejected and no
  user data is destroyed (a non-string value or a value over 300 characters is
  still rejected, as before — never truncated);
- is preserved unchanged in storage and in a later export, with no migration
  that removes or rewrites it;
- is never displayed in the interface, never editable, never shown as a cause,
  and **never used in any calculation, reminder or derived value**;
- cannot be created or changed through the interface.

`medicationContext` is not part of the active journal schema
(`docs/DOMAIN-MODEL.md` §3.5, §6; `docs/VALIDATION-SPEC.md` §3). It is kept
only as a read-only legacy compatibility field.

## 3. Non-medical identity

The required general product disclosure is the owner's baseline statement:

> Gekkabijin is a private personal journal, not a medical app or
> medical-advisory service. It records information you enter and provides
> mathematical estimates based on your recorded history. It does not provide
> medical advice, diagnosis, treatment, or clinical interpretation.

It appears at first use, in Settings / About and on Insights; the forecast
disclosure appears beside every estimate. Both are recorded in
`docs/MEDICAL-BOUNDARY.md`. No user-facing health guidance wording is
introduced by the D-18 revision; the product makes no medical-review claim.

## 4. Non-goals

- No drug interaction database, medication classifier, automated causal
  analysis, dosage or adherence tracking, or medication reminders.
- No transmission of medication or health information anywhere; no
  analytics, telemetry, tracking, advertising or cloud sync of it.
- No medical triage, diagnosis, treatment recommendation, reassurance beyond
  evidence, or delay of professional care.
- No expansion into the broader future bleeding-event platform (contextual
  records remain documented future direction).

## 5. Traceability

- Domain field definition and privacy rules: `docs/DOMAIN-MODEL.md` §3.5, §6.
- Field validation: `docs/VALIDATION-SPEC.md` §3.
- Permanent boundary and required wording: `docs/MEDICAL-BOUNDARY.md`.
- Owner decision: `docs/DECISIONS.md` D-18, D-26.
- Vision and boundaries: `docs/future-plan/PRODUCT-VISION.md`;
  `docs/future-plan/BLEEDING-EVENT-JOURNAL.md`.
- Tests: `tests/unit/contentBoundary.test.ts`, `tests/unit/validation.test.ts`,
  `tests/unit/reminders.test.ts`, `tests/e2e/app.spec.ts`.
