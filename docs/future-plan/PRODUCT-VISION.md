# Gekkabijin — Product Vision

**Document:** `docs/future-plan/PRODUCT-VISION.md`
**Status:** Vision record — not an implementation commitment

## Vision

Gekkabijin begins as a private menstrual-cycle journal and may eventually develop
into a broader personal reproductive and bleeding-event journal.

The longer-term objective is to give users a reliable, private place to record
different bleeding experiences and relevant circumstances over time.

The application should help users become more aware of their own patterns and
provide useful records they may choose to discuss with healthcare professionals.

It must not become a diagnostic system, and it must not claim to determine the
cause of an event.

Everything in this document is direction, not scope. The current implementation
scope remains menstrual-cycle journaling (see `docs/DOMAIN-MODEL.md`).

## Potential future event categories

Documented as possible future capabilities, **not current implementation
commitments**, and **not an exhaustive medical taxonomy**:

1. Menstrual bleeding.
2. Non-menstrual spotting.
3. Bleeding of unknown or uncertain origin.
4. Bleeding or spotting associated with contraceptive use or other medication.
5. Bleeding associated with illness or other circumstances.
6. Pregnancy-related and postpartum bleeding.
7. Birth-related recovery and bleeding.
8. Hemorrhoidal bleeding.
9. Other user-defined bleeding observations and events.

The architectural principle that makes this expansion safe is already fixed by
D-05: a bleeding event is an observation; whether it is a menstrual-period event
is a separate, explicit classification. The domain model keeps the two apart so
future categories can be added without reworking the record store.

## Contextual records

Potential future contextual information (all user-controlled, all optional):

- Medication and contraceptive changes.
- Illness or relevant health events.
- Pregnancy and childbirth milestones.
- User-defined notes.
- Other circumstances the user considers relevant.

Users remain in control of what they record. The application must never infer that
a medication, an illness, or any other circumstance *caused* a bleeding event.
Context and observation are stored as separate facts; any association the user
perceives is the user's own conclusion, stated by the user, never computed by the
product.

Status note (WO-01B): the minimal bridge now specified is the optional,
free-text `medicationContext` journal field
(`docs/DOMAIN-MODEL.md` §3.5, `docs/HEALTH-GUIDANCE.md` §3) — a private
journal fact, never parsed or interpreted. Structured contextual records as
described here (separate dated record kinds linked by date proximity) remain
future direction (F-002), documented and not approved; nothing in this section
is implemented by that field.

## Health-awareness objective

The product should help users:

- Maintain a more complete personal record.
- Recognize changes and recurring patterns in their own observations.
- Review historical information.
- Prepare useful records for a medical appointment.
- Decide when they want to seek professional advice.

The product must **not**:

- Diagnose, provide false reassurance, or tell users that an unexplained bleeding
  pattern is harmless.
- Recommend or prescribe treatment.
- Pressure users to record more than they know or wish to share with the app.

Any future safety-oriented guidance must be carefully reviewed and supported by
appropriate clinical sources before it enters a work order. The calm, generic
signposting wording specified by WO-01B (`docs/HEALTH-GUIDANCE.md` §4) follows
these boundaries and carries its own medical-wording review precondition
(HG-04); clinically sourced safety content (F-004) remains a separate,
not-approved direction.

## Boundaries that never move

Local-first privacy (no accounts, no backend, no cloud sync, no telemetry);
epistemic honesty (recorded facts, derived data and estimates always distinct);
inclusivity; calm and respectful tone. See `docs/ARCHITECTURE.md` §2 and
`docs/HANDOFF.md` §5.
