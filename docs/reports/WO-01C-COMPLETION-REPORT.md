# WO-01C — Completion Report: Boundary Confirmation, Precision and Conflict Rules

**Project:** Gekkabijin (月下美人) — The Beauty Under the Moon — A private cycle journal
**Work order:** WO-01C — boundary-confirmation questions, boundary precision, relationship conflicts and the end-only historical estimate
**Prepared by:** the WO-01C development session (technical lead role)
**Date:** 2026-12-01
**Status:** WO-01C work complete on `progress`; awaiting product-owner acceptance (decisions D-19…D-25 are proposed, not yet approved)

---

## A. Execution summary

| Item | Value |
|---|---|
| Starting commit (`progress`) | `8b855d0` — WO-01C WP4 (verified identical to the published remote tip before work resumed; working tree clean) |
| Final commit | The tip commit of this work order (this report is part of it; a commit cannot contain its own hash). The SHA is recorded in the delivery summary and is the published `progress` tip |
| Files added | `docs/reports/WO-01C-COMPLETION-REPORT.md` (this file) |
| Files modified (this continuation) | `README.md`; `docs/DOMAIN-MODEL.md`, `docs/CALCULATION-SPEC.md`, `docs/VALIDATION-SPEC.md`, `docs/REMINDER-SPEC.md`, `docs/VISUAL-STATES.md` (the five specification documents of work packages 1–4); `docs/LIFECYCLE-EXAMPLES.md`, `docs/TEST-PLAN.md`, `docs/DECISIONS.md`, `docs/README.md`, `docs/HANDOFF.md`, `docs/ARCHITECTURE.md`; `docs/future-plan/PRODUCT-ROADMAP.md`, `docs/future-plan/PROGRESS-LOG.md`; `scripts/verify-spec-examples.mjs`, `scripts/verify-docs.mjs` |
| Files removed | None |
| Application source touched | **None.** No file under `src/`, `tests/`, `public/`, and no `package.json`, `package-lock.json`, `LICENSE`, `index.html` or build/test configuration file was modified (verified by the git scope review in §G; the lockfile SHA-256 is unchanged) |
| Branches changed | **`progress` only.** `main` was not modified, not pushed to, and `progress` was not merged into it |

Commits (coherent reviewable units, in order across the whole work order):
(1) boundary precision, confirmation entry points and association rules in the
domain model; (2) exact-only eligibility, the end-only historical-estimate rule
and conflict validation; (3) confirmation questions, event-driven follow-up and
the notification specification; (4) question-surface and approximate-boundary
display specification; (5) the twenty-four validated boundary-confirmation
examples with the schema-aware checker extension (boundary-precision fields,
question derivation, interaction state, conflict rules, Examples O and P,
BASE6); (6) documentation index, test plan and cross-document consistency;
(7) the documentation checker extension, fresh verification results and this
report.

Conflicts identified between the WO-01B state and this work order (per the
work order's inspection gate), and their resolutions:

1. **Closure semantics under approximate boundaries (resolved).** The WO-01B
   lifecycle states are defined by *exact* boundaries; an episode with only an
   approximate start is displayed as an incomplete observation carrying
   approximate start information (state A/B presentation plus the qualifier)
   and anchors nothing until the user confirms an exact start
   (`docs/DOMAIN-MODEL.md` §3.7, Example P). No WO-01B example changes value.
2. **Interaction-state placement (resolved).** Answers, presentations and
   dismissals live in the preference/interaction store — the same non-record
   store WO-01B created for dismissals, extended with answers and presentation
   counters (§5.2, §6). No reminder state ever enters a `DayRecord`.
3. **End-question pacing for boundary-less episodes (resolved).** WO-01B's
   §4.2 check-in (start + 7) is retained as the calendar backstop; WO-01C's
   event-driven pacing (first enquiry ≥ start + 3; from the episode's first
   recorded day when no start is known, requiring two recorded days) is the
   preferred, earlier opportunity. Both share one presentation counter, so no
   double-asking is possible.
4. **Statistics under relationship conflicts (resolved).** WO-01B's
   "engineering default: preserve first, compute only from consistent data"
   is made concrete: overlapping or recovered-inside boundaries flag the
   affected periods and exclude them from duration statistics and their
   affected intervals from the estimate window (`docs/VALIDATION-SPEC.md` §6,
   D-24). No previously documented example value changes; the exclusions
   apply only to the new conflict cases (BC-18, BC-19).

## B. The boundary-precision model (D-19 — proposed)

A boundary is not merely present or absent. The model distinguishes four
knowledge states, never interchangeable (`docs/DOMAIN-MODEL.md` §3.7):

| Knowledge state | Meaning | Representation |
|---|---|---|
| Exact | The user asserts this date precisely | `menstrualStart: true` / `menstrualEnd: true` |
| Approximate | A date flagged "around this date" | `menstrualStartApprox: true` / `menstrualEndApprox: true` |
| Unknown | An answer: the question is permanently suppressed for that period | No assertion |
| Not yet confirmed | An open question (which the pacing rules may present) | No assertion |

Rules, all mirrored in the checker: an approximate boundary is retained and
displayed with an explicit qualifier ("start recorded as approximate — around
2026-09-15"; `docs/VISUAL-STATES.md` §2) and is **never a numeric calculation
input** — never an eligible start, never a completing end, never a duration,
never an influence on any estimate (Examples O/P, BC-03, BC-15). Exact and
approximate assertions of the same boundary on one record are rejected
`BOUNDARY_PRECISION_CONFLICT`; assertions of different boundaries coexist. The
only path between states is an explicit user correction, which recomputes every
derived value. "Unknown" and "not yet confirmed" stay distinct facts. The
possible future use of approximate data to widen displayed ranges is open item
**O-07**, not a rule.

## C. The boundary-confirmation questions (D-20, D-21, D-22 — proposed)

`docs/REMINDER-SPEC.md` §3 specifies the three questions and their lifecycle:

- **Start confirmation** — presented at the journal event that records a
  menstrual-classified bleeding observation, provided the date carries no start
  assertion and does not continue a known-open period. "Yes, it started today"
  creates an exact start assertion (the only write); "No, it started earlier"
  opens the recovery question immediately in the same interaction; "I'm not
  sure" retains exactly one later retry, then suppresses.
- **Start recovery** — "Do you remember when your period started?" An exact
  date creates an exact (initially pending, D-14) start assertion on the
  entered date; an approximate date creates an approximate assertion; "I don't
  remember" creates nothing and permanently suppresses the question. A date
  after the recording date is rejected `START_AFTER_OBSERVATION`; the same date
  resolves to the started-today path after an explicit confirmation.
- **End confirmation** — for open periods (and boundary-less episodes with at
  least two recorded menstrual days). "Yes, today is the last day" creates an
  exact end assertion and closes the period when the association is
  unambiguous; "No, my period is continuing" and "I'm not sure" create **no
  assertion** — they are interaction state, stored distinctly.

**Pacing (all engineering defaults, owner-adjustable):** P1 — the first end
enquiry no earlier than three full days after the confirmed start (or after the
episode's first recorded day when no start is known, with ≥ 2 recorded
menstrual days: a measure of recording history, never a period-length claim);
P2 — after a non-terminal answer or unanswered presentation on date D, no
enquiry before D + 2 and only at a new event; P3 — at most three presentations
per period per epoch and per lifetime; P4 — suppressed while a relationship
conflict is unresolved. At most one question is presented per journal event, in
the fixed priority order: conflict resolution > start question > end question >
catch-up. Presentation counting is shared across every surface, so caps cannot
be evaded by switching channels.

**Interaction state (D-22):** answers, presentations and dismissals live in
the preference/interaction store keyed by (period, question, epoch) — never in
a `DayRecord`. BC-05, BC-10, BC-11 and BC-04 assert bit-identical records after
every answer. The checker's interaction-state mirror implements the eight
interaction situations required by the work order, one stored state each.

## D. Relationship conflicts (D-24 — proposed)

Validation errors are rejected at the input boundary; **unresolved
relationships** are retained and flagged (`docs/VALIDATION-SPEC.md` §6):

| Case | Handling (all mirrored in the checker) |
|---|---|
| A recovered end that creates overlapping completed periods | Both periods flagged `conflicted`; both excluded from duration statistics; the intervals anchored at the flagged starts excluded from the estimate window; the estimate recomputes from unflagged starts (BC-18) |
| A recovered start strictly inside an existing completed period | Retained; the affected periods flagged and excluded; the original start never moved or deleted (BC-19) |
| An end whose deterministic pairing target differs from the user's answer context | Flagged `ASSOCIATION_AMBIGUOUS`, held calculation-inert, clarified by the user; never auto-paired away from the context (BC-21) |
| A new confirmed start while an earlier period remains open | Valid: two open periods coexist, never auto-closed; one resolution opportunity (BC-20, as LC-09) |

Nothing is silently re-paired, moved or discarded; resolution is always the
user's explicit act, and while a conflict is open the generic questions are
suppressed (P4) in favour of the conflict-resolution prompt.

## E. The end-only historical estimate (D-23 — proposed)

`docs/CALCULATION-SPEC.md` §5.8: a user with six to eight previous full cycles
may record a menstrual event whose end is confirmed but whose start cannot be
identified. The rule: while the D-02 threshold is met, the historical estimate
remains available and **bit-identical** — still anchored at the most recent
eligible start — and the end-only observation contributes no anchor, no
interval, no duration and no numeric adjustment (Example O over BASE6; BC-22).
The basis statement names the contributing intervals and their start dates,
never the end-only event. End dates (approximate or exact), interaction
answers, reminder timing and journal gaps are never cycle-estimation evidence;
any proposal to use additional evidence requires a separate specification,
justification, testing and owner approval (open item O-07 for approximate
data).

## F. Notifications and channels (D-25 — proposed)

`docs/REMINDER-SPEC.md` §7: the in-app follow-up is the contract; notification
permission is never a precondition for any journaling flow, question or save
action; a browser notification may only mirror an in-app follow-up, never act,
never count as an answer; default notification content is the application name
alone — never dates, cycle days, bleeding words or question text; no badges, no
sounds, no urgency patterns. The question derivations take exactly (records,
event, interaction state) — no permission parameter exists, which BC-23 asserts
mechanically — so a user who never enables notifications receives identical
in-app behaviour.

## G. Verification

All commands were run in the repository after the WO-01C work was applied
(2026-12-01; Node v24.22.3, npm 11.19.1, git 2.47.3, Linux; Playwright 1.65.1
with the Chromium headless shell, build v1255):

| # | Command | Result |
|---|---|---|
| 1 | `npm ci` | Exit 0; lockfile SHA-256 unchanged (`d8494559…b625`) |
| 2 | `npm run typecheck` | Exit 0, no diagnostics |
| 3 | `npm run build` | Exit 0 (clean `dist/`); 612 KB; JS 193.84 kB (60.32 gzip); CSS 31.26 kB (6.18 gzip) — identical to the recorded baseline sizes |
| 4 | `npx playwright install chromium` | Exit 0 (build v1255) |
| 5 | `npm run test:e2e` | **12 / 12 passed** in 23.0 s (6 cases × desktop/mobile Chromium; includes axe zero-violation checks and the zero-external-request check) |
| 6 | `node scripts/verify-spec-examples.mjs` | **1091 / 1091 checks passed** — worked examples A–P, domain-schema validation (including `medicationContext` and the boundary-precision fields with `BOUNDARY_PRECISION_CONFLICT` and the approximate-flag type rule), recovery-date validation (`START_AFTER_OBSERVATION`, the same-date resolution), the eight WO-01A eligibility rules, the eligibility-matrix baseline, the twenty lifecycle examples, the eight interaction situations, the twenty-four boundary-confirmation examples with the question pacing rules P1–P4, the priority order, the conflict rules with their statistical exclusions, the end-only historical estimate asserted bit-identically, the notification-independence assertions, calendar sanity |
| 7 | `node scripts/verify-docs.mjs` | All checks passed — 26 required documents (including this report), 18 asset files and 20 living documents verified (required content, decision IDs D-01…D-25, open items O-06 and O-07, twelve scenarios, examples A–P, twenty LC and twenty-four BC example headers, classification/lifecycle/reminder/visual/health/precision terminology, licence declarations, internal links, backticked paths, no obsolete model references, no placeholders) |
| 8 | Git scope review | `git diff --name-only 8b855d0 <tip>` lists only `docs/**` and `scripts/verify-spec-examples.mjs`, `scripts/verify-docs.mjs`; working tree clean apart from gitignored artefacts. **No application source or package/configuration file changed** |

Specification checks versus application regression tests (distinguished as
required): checks 6–7 verify the **specifications** — the domain schema, the
boundary-precision rules, the question derivation and interaction state, the
conflict rules, the examples — using the checkers' executable mirror of the
specifications. Checks 1–5 are **application regression evidence**: they
confirm the prototype still builds and passes its suite unchanged; they are
not evidence that questions, precision fields, conflict handling or
notification behaviour are implemented (WO-01C authorizes no implementation).
Not performed, stated honestly: real-device, screen-reader, cross-browser and
notification-channel testing; the e2e suite ran once (retries: 0); mobile
projects ran in desktop Chromium with a mobile viewport.

## H. GitHub publication

| Item | Value |
|---|---|
| Branch | `progress` (fast-forward push of the WO-01C commits) |
| `main` | **Not modified, not pushed to; no merge of `progress` into `main`** |
| History | No force-push, no rewrite, no deletion of existing commits; the WO-01C commits extend the published history |
| Push verification | After pushing, the remote `progress` tip was fetched and compared with the local branch (identical commit and tree) |
| Credentials | No token or secret appears in any source file, document, report, commit or archive; the push used the owner-supplied credentials over HTTPS without echoing them |

## I. Archive

The complete project archive — full source and documentation, the Git
repository with both `main` and `progress` branches, and all binary assets,
excluding `node_modules`, build output, caches and temporary files — is
delivered as `Gekkabijin-WO-01C-Delivery.tar.gz` alongside this report. The
archive's SHA-256 checksum and its integrity-verification result (fresh
extraction; both branch tips verified; clean working tree; the remote URL
sanitized to the public HTTPS address, containing no credentials) are supplied
with the delivery (a checksum cannot be embedded in a file the archive itself
contains).

## J. Outstanding decisions and interpretation notes

Open decisions requiring the owner (recorded in `docs/DECISIONS.md` §3):

- **O-01** — import default mode (unchanged; needed by the export/import
  stage).
- **O-05** — small tooling changes (unit-test runner, test tsconfig,
  `engines` field, Playwright tightening) for the Stage B kickoff (unchanged).
- **O-06** — final calendar marker artwork and short label wording for the
  five record-state treatments (unchanged).
- **O-07** (new) — whether approximate boundary data may ever influence
  displayed information beyond the explicit qualifier (for example, widening a
  displayed estimate range for context). The current rule is strict: never.
  Recommendation: keep it strict for the first implementation and revisit only
  with a concrete usability justification, a specification and tests.

Interpretation notes (documented, not silently assumed):

- **D-19…D-25 are proposals** recorded in the specifications and the decision
  register as *proposed in WO-01C, awaiting owner acceptance*; they take
  effect as product rules only with the work order's acceptance. Every
  specification header states this.
- **End-question pacing for approximately-started periods** — measured from
  the approximate start date as the user's stated boundary (BC-03): this is
  interaction timing only; an approximate date remains excluded from every
  cycle calculation (D-19). Documented explicitly in BC-03 so the distinction
  cannot be lost.
- **Engineering defaults adjustable by the owner without a new product
  decision:** the three-day initial threshold, the two-day spacing, the
  three-presentation cap, the start-question retry budget, the catch-up
  windows (`docs/REMINDER-SPEC.md` §3.3), the `medicationContext` length limit
  (300 characters, `docs/VALIDATION-SPEC.md` §3).
- **HG-04** — the medical-wording review precondition applies to the question
  wording specified here exactly as it does to all user-facing guidance copy.
- No unresolved audit concerns remain from the WO-01C work packages; every
  required scenario of the work order is covered by a mirrored, asserted
  example (see `docs/LIFECYCLE-EXAMPLES.md` §5 for the per-gate coverage map).

Stage B remains unauthorized: no implementation, persistence, service worker,
question, notification or UI work was started, and none may begin until the
owner accepts Stage A (with the WO-01A, WO-01B and WO-01C corrections) and
issues a new work order.
