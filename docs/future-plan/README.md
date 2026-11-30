# Gekkabijin — Future Plan Folder

**Path:** `docs/future-plan/`
**Created:** Stage A (WO-01), 2026-11-30

## Purpose

This folder is the project's durable record of product vision, possible future
capabilities, priorities, decisions, dependencies and progress. It is part of the
project documentation and is committed to GitHub alongside the code.

It is **not** a miscellaneous ideas dump. Every entry is structured, reviewed and
tracked. Nothing recorded here is an implementation commitment.

## Documents

| Document | Content |
|---|---|
| `PRODUCT-VISION.md` | The longer-term product vision, potential future event categories, contextual records, health-awareness objective and its boundaries |
| `BLEEDING-EVENT-JOURNAL.md` | The future concept of a broader bleeding-event journal: value, model, privacy requirements, risks, and why it is not current scope |
| `PRODUCT-ROADMAP.md` | High-level roadmap: current foundation, approved implementation stages, future directions, research, unevaluated ideas — each with an explicit status |
| `IDEA-REGISTER.md` | Concise register of future ideas with IDs, dependencies, risks, status and owner-decision flags |
| `PROGRESS-LOG.md` | Chronological record of significant product-direction changes and progress |

## How ideas are recorded, reviewed and promoted

1. **Record.** A new idea is added to `IDEA-REGISTER.md` with a unique ID, a short
   description, user value, dependencies, risks and status `Documented` (or
   `Research needed`).
2. **Research.** If the owner asks for evaluation, the idea moves to `Research
   needed`; findings are written into the idea's entry or a linked document, and
   the register is updated.
3. **Propose.** A researched idea becomes `Proposed` with a defined scope,
   rationale, dependencies, risks and acceptance criteria.
4. **Owner decision.** The proposal is marked `Awaiting owner approval`. **The
   product owner controls prioritization and scope.** Nothing moves forward
   without an explicit owner decision.
5. **Promote.** On approval (recorded in `docs/DECISIONS.md` with a decision ID),
   the idea enters a work order and the roadmap shows `Approved` → `In progress` →
   `Completed`.

## Rules

- Future ideas are **not automatically approved implementation requirements**.
- Future directions must **not silently expand the current release**. Any scope
  change goes through the promotion path above and a work order.
- Every promoted idea has a defined scope, rationale, dependencies, risks and
   acceptance criteria before implementation begins.
- Statuses used throughout: `Documented`, `Research needed`, `Proposed`,
  `Awaiting owner approval`, `Approved`, `In progress`, `Completed`, `Deferred`,
  `Rejected`.
- Update `PROGRESS-LOG.md` whenever a future-plan item is researched, approved,
  started, completed, deferred or rejected. The progress log is a direction record,
  not a substitute for technical implementation reports.
