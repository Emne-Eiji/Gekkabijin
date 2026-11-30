# Gekkabijin — Idea Register

**Document:** `docs/future-plan/IDEA-REGISTER.md`

Concise register of meaningful future ideas. Each entry preserves the intent of
the idea so it survives contributor and stage transitions. This is not a speculative
feature catalogue: small or vague wishes are not registered until they carry
enough detail to matter.

---

## F-001 — Broader bleeding-event journal

| Field | Value |
|---|---|
| ID | F-001 |
| Name | Bleeding-event journal |
| Description | Extend recording to bleeding observations beyond menstruation: non-menstrual spotting, unknown-origin bleeding, contraceptive/medication-associated, illness-associated, pregnancy/postpartum, birth recovery, hemorrhoidal, and user-defined categories — all as explicit, optional classifications over raw observations. Binding principle: a bleeding event must not automatically become a menstrual-period event. |
| User value | One complete, private record of all bleeding experiences instead of fragments; better self-review and material for medical appointments. |
| Dependencies | Domain model D-05 (already separates observation from classification); record store schema extension; category vocabulary research. |
| Risks | Misclassification presented as fact; false causal inference between context and bleeding; scope creep into the current release. |
| Current status | Documented / Future direction — not approved for implementation |
| Owner decision required | Yes — before any proposal is scheduled |
| Related documents | `BLEEDING-EVENT-JOURNAL.md`, `PRODUCT-VISION.md`, `docs/DOMAIN-MODEL.md` |

## F-002 — Contextual records

| Field | Value |
|---|---|
| ID | F-002 |
| Name | Contextual tracking (medication, illness, milestones) |
| Description | Separate dated records for medication and contraceptive changes, illness or relevant health events, pregnancy and childbirth milestones, and user-defined notes, viewable alongside bleeding observations by date proximity. No inference, no causal claims — context and observation are stored as separate facts. |
| User value | The user's own circumstances and observations in one timeline, for personal review and appointment preparation, under the user's full control. |
| Dependencies | F-001 architecture (separate record kinds); data-minimization review. |
| Risks | Implied causation in UI presentation; over-collection pressure on users; privacy surface growth. |
| Current status | Documented |
| Owner decision required | Yes |
| Related documents | `PRODUCT-VISION.md`, `BLEEDING-EVENT-JOURNAL.md` |

## F-003 — Appointment-preparation summary

| Field | Value |
|---|---|
| ID | F-003 |
| Name | Prepare-for-appointment record |
| Description | A calm, printable/local review of the user's own observations (optionally a chosen date range) that a user may choose to bring to a healthcare professional. Descriptive only; no diagnosis, no triage, no recommendations. |
| User value | Turns a private record into something useful in a consultation, without the product interpreting it. |
| Dependencies | Sufficient recorded history; export/summary rendering; clinical-language review of any labels. |
| Risks | Drifting toward interpretation or advice; printing/privacy considerations (must remain local). |
| Current status | Documented |
| Owner decision required | Yes — and clinical-language review before any proposal |
| Related documents | `PRODUCT-VISION.md`, `PRODUCT-ROADMAP.md` §3 |

## F-004 — Safety-oriented guidance content

| Field | Value |
|---|---|
| ID | F-004 |
| Name | Carefully sourced safety guidance |
| Description | Neutral, clinically reviewed informational content about when users may wish to seek professional advice for bleeding patterns. Strictly informational; never diagnostic, never reassuring beyond evidence. |
| User value | Trustworthy, calm signposting instead of silence or alarm. |
| Dependencies | Clinical sources identified and reviewed; content governance process defined. |
| Risks | False reassurance; implied diagnosis; unmaintained content going stale. |
| Current status | Research needed |
| Owner decision required | Yes — content and sources require explicit owner approval |
| Related documents | `PRODUCT-VISION.md` (health-awareness objective and boundaries) |
