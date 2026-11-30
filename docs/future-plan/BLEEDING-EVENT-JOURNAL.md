# Gekkabijin — Future Concept: A Broader Bleeding-Event Journal

**Document:** `docs/future-plan/BLEEDING-EVENT-JOURNAL.md`
**Status:** Documented / Future direction — **not approved for implementation**

## Why it may be valuable

Many people experience bleeding that is not clearly menstrual — spotting of
unknown origin, bleeding related to contraceptive changes, illness, pregnancy,
postpartum recovery, or other causes. A journal that can record *any* bleeding
observation, without forcing a menstrual interpretation, would give users:

- A single, complete record instead of fragments scattered across notes or
  memory.
- The ability to review their own history and see their own patterns.
- Material they may choose to bring to a healthcare professional.

## How it differs from menstrual-cycle tracking

Menstrual-cycle tracking answers: *when did my periods start and end, how regular
are my intervals, and when might the next one begin?* It needs explicit menstrual
classification and boundary assertions, and it produces cycle statistics and one
labelled estimate.

A bleeding-event journal answers: *what bleeding did I observe, when, and what
context did I record around it?* It is broader, deliberately descriptive, and
produces no cycle arithmetic from unclassified events. The two coexist: cycle
calculations continue to run only on explicitly classified menstrual events,
exactly as D-05 requires today.

**Architectural principle (binding for any future implementation):**

> **A bleeding event must not automatically become a menstrual-period event.**

Observation and classification stay separate record kinds. Unclassified events
never anchor, shift or enter cycle mathematics.

## Possible event categories

The categories documented in `PRODUCT-VISION.md` §"Potential future event
categories": menstrual bleeding; non-menstrual spotting; unknown/uncertain origin;
contraceptive- or medication-associated; illness-associated;
pregnancy/postpartum; birth recovery; hemorrhoidal; user-defined. These are
examples of future product direction, not an exhaustive medical taxonomy, and each
would be an explicit, user-selected classification.

## How observations could remain unclassified

The default state of any bleeding record is *observed, cause unknown,
menstruation not claimed*. Classification is always an explicit user action, and
withdrawing it never deletes the observation. This is exactly the model the
current domain specification builds (`docs/DOMAIN-MODEL.md` §2–3); the future
journal extends the category list rather than changing the principle.

## How users could add contextual information

Contextual records (medication changes, illness, milestones, notes) would be
separate dated records linked by date proximity in views — never by inference.
The product would never assert a causal relationship between context and bleeding;
it would simply let both facts coexist for the user's own review.

Status note (WO-01B): the optional, free-text `medicationContext` journal field
now specified (`docs/DOMAIN-MODEL.md` §3.5, `docs/HEALTH-GUIDANCE.md` §3) is
**not** this platform — it is a single private journal fact and requires no
new record kinds. Structured contextual records remain future direction
(F-002), documented and not approved.

## How the model could preserve historical corrections

Corrections follow the established rules: editing or deleting a record recomputes
all derived projections; nothing is silently destroyed; conflicting or incomplete
historical entries are retained and flagged rather than repaired
(`docs/VALIDATION-SPEC.md` §6). Category corrections ("I thought this was
menstrual; it wasn't") reclassify the event and remove it from cycle mathematics
without losing the observation.

## Privacy and data-minimization requirements

- Everything stays local-first: no accounts, no backend, no cloud sync, no
  telemetry. Export/import remains user-controlled and local.
- Data minimization: record what the user chooses, ask for nothing more, infer
  nothing. Category selection is never required to save an observation.
- No personal records in URLs, logs, caches or crash reports.
- The same honest limits apply: browser storage is not automatically encrypted;
  exported files are sensitive and the user's responsibility.

## Risks of misclassification and false medical inference

- **Misclassification risk:** users may guess a cause; the product must never
  present a user classification as a medical fact, and must keep labels plain
  ("you marked this as…").
- **False inference risk:** the product must never suggest that a category
  explains a pattern or that a pattern is medically significant or harmless.
  Descriptive statistics only; no normal/abnormal labelling; no diagnosis.
- **Scope creep risk:** this journal must not silently expand the current release;
  it advances only through the promotion path in `README.md` and an owner decision.

## Why this is not part of current Stage A implementation

WO-01 defines the current scope as menstrual-cycle journaling and explicitly
defers the broader bleeding-event platform (D-05: "Do not implement the broader
bleeding-event platform in this stage"). Stage A's job is to specify a domain model
that keeps observation and classification separate so this expansion remains
cheap — which it now does.
