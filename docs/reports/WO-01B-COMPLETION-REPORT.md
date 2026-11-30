# WO-01B — Completion Report: Menstrual Observation Lifecycle, Eligibility and User Guidance

**Project:** Gekkabijin (月下美人) — The Beauty Under the Moon — A private cycle journal
**Work order:** WO-01B — Menstrual Observation Lifecycle, Eligibility and User Guidance
**Prepared by:** the WO-01B development session (technical lead role)
**Date:** 2026-11-30
**Status:** WO-01B work complete on `progress`; awaiting product-owner acceptance

---

## A. Execution summary

| Item | Value |
|---|---|
| Starting commit (`progress`) | `8fb5ab8` — WO-01A WP6-7 (verified identical to the published remote tip before work began; working tree clean) |
| Final commit | The tip commit of this work order (this report is part of it; a commit cannot contain its own hash). The SHA is recorded in the delivery summary and is the published `progress` tip |
| Files added | `docs/REMINDER-SPEC.md`, `docs/VISUAL-STATES.md`, `docs/HEALTH-GUIDANCE.md`, `docs/LIFECYCLE-EXAMPLES.md`, `docs/reports/WO-01B-COMPLETION-REPORT.md` (this file) |
| Files modified | `README.md`; `docs/DOMAIN-MODEL.md`, `docs/CALCULATION-SPEC.md`, `docs/VALIDATION-SPEC.md`, `docs/TEST-PLAN.md`, `docs/DECISIONS.md`, `docs/ARCHITECTURE.md`, `docs/HANDOFF.md`, `docs/README.md`; `docs/future-plan/PRODUCT-VISION.md`, `docs/future-plan/BLEEDING-EVENT-JOURNAL.md`, `docs/future-plan/PRODUCT-ROADMAP.md`, `docs/future-plan/PROGRESS-LOG.md`; `scripts/verify-spec-examples.mjs`, `scripts/verify-docs.mjs` |
| Files removed | None |
| Application source touched | **None.** No file under `src/`, `tests/`, `public/`, and no `package.json`, `package-lock.json`, `LICENSE`, `index.html` or build/test configuration file was modified (verified by the git scope review in §G) |
| Branches changed | **`progress` only.** `main` was not modified, not pushed to, and `progress` was not merged into it |

Commits (coherent reviewable units, in order): (1) observation lifecycle
states and calculation-specific eligibility; (2) reminder, visual-state and
health-context specifications; (3) twenty lifecycle examples with the
schema-aware checker extension; (4) documentation index, test plan and
cross-document consistency; (5) documentation checker extension, fresh
verification results and this report.

Conflicts identified between the WO-01A state and this work order (per §2.3 of
the work order), and their resolutions:

1. **Partial-period anchoring (resolved).** WO-01A's `docs/DOMAIN-MODEL.md`
   §4.3 excluded "partial menstrual periods" from duration statistics *and*
   from interval anchoring. WO-01B requires start-only records to anchor. The
   section now distinguishes incomplete observations (no start: anchor
   nothing) from open periods (start only: anchor cycle-start calculations,
   excluded only from durations), and the superseded sentence is recorded in
   `docs/DECISIONS.md` §4.
2. **Terminology (unified).** "Confirmed period" (WO-01/01A) is renamed
   "completed period" everywhere, per D-15.
3. **End-to-start pairing (made explicit).** WO-01A left the pairing order
   unspecified (the checker's comment used an earliest-end rule, which would
   mis-pair WO-01B case 10 — a start-only period followed by a completed
   period — into an artificial 32-day duration). D-15 now fixes the rule: an
   eligible end closes the **most recent unconsumed eligible start** on or
   before it; the checker implements exactly this rule
   (`docs/DOMAIN-MODEL.md` §4.2, LC-10).
4. **Eligibility matrix (replaced).** The WO-01A input-based table is replaced
   by the WO-01B required state-based baseline (five columns), with the
   input-level collection rules kept in `docs/CALCULATION-SPEC.md` §3–4 and
   qualifications documented explicitly under the matrix rather than weakening
   any rule.
5. **No conflicts with D-13/D-14.** The three-state classification and
   assertion-association rules are preserved verbatim in effect and
   strengthened by the lifecycle states (§3.6) and the state-families section
   (§5.2).
6. **Progress-log chronology (corrected).** The publication-authorization entry
   (which predates WO-01A) had been listed after the WO-01A entry and still
   described the binaries as excluded; the entries are now in chronological
   order with a clarifying note.

## B. Lifecycle model

A menstrual-classified observation moves through four **derived** lifecycle
states (never stored; `docs/DOMAIN-MODEL.md` §3.6, D-15):

- **A — no start and no end:** retained and displayed as an incomplete
  menstrual observation ("start and end unknown"); never auto-called a period;
  eligible for nothing; never discarded. A single-day event with unknown
  boundaries is not automatically relabelled `spotting` (flow intensity and
  boundary certainty are different information).
- **B — end known, start unknown:** the end is retained and displayed as
  recorded; no start is manufactured; never a completed period; never an
  anchor. Its end may complete a previously started period, and it may be
  shown for context, but it can never create a cycle interval or a start.
- **C — start known, end unknown (open period):** the eligible start is a
  valid cycle-start anchor — intervals (with a subsequent eligible start),
  cycle day, and the estimate (with sufficient history). Excluded from
  duration statistics. No end is ever inferred from elapsed time, journal
  gaps, logged-day counts, reminder timing, or default lengths. The record
  stays open until the user supplies an eligible end or corrects it.
- **D — completed period:** start and end known; the full record is retained
  with its provenance; the start anchors as in C; the start-and-end pair
  enters duration statistics and approved descriptive analysis.

Unclassified bleeding, explicitly non-menstrual bleeding and missing journal
days remain separate record kinds that are ineligible everywhere (D-05,
D-13, D-14). A start or end assertion without the required menstrual
classification remains pending or conflicted and cannot enter calculations
(§1.3 of the work order, preserved).

The five state families (cycle-start eligibility, completed-period
eligibility, period-duration eligibility, reminder state, visual presentation
state) each have exactly one source of truth, none of them stored in a
`DayRecord` (`docs/DOMAIN-MODEL.md` §5.2).

## C. Calculation eligibility

The final matrix (`docs/DOMAIN-MODEL.md` §5.1, D-15) — the required baseline:

| Record state | Cycle-start anchor | Cycle interval | Cycle-day display | Next-period estimate | Period-duration statistics |
|---|---:|---:|---:|---:|---:|
| Menstrual observation, no start or end (A) | No | No | No | No | No |
| Menstrual observation, end only (B) | No | No | No | No | No |
| Menstrual observation, start only — open period (C) | Yes | Yes, with the next eligible start | Yes | Yes, if sufficient history | No |
| Completed menstrual period (D) | Yes | Yes, with the next eligible start | Yes | Yes, if sufficient history | Yes |
| Unclassified bleeding | No | No | No | No | No |
| Explicitly non-menstrual bleeding | No | No | No | No | No |
| Missing journal day | No | No | No | No | No |

**Why start-only records can anchor cycles while remaining excluded from
duration statistics:** a period's start date is an explicit, self-contained
user assertion — its usefulness for measuring *when cycles begin* does not
depend on knowing when that period ended. The interval between two starts is
fully determined by the two start assertions; including open periods would
add no information and exclude no information (CALCULATION-SPEC §4 steps 1–2
collect eligible starts regardless of ends). A period's *duration*, by
contrast, is literally undefined without an end; inferring one (from logged
days, gaps, the last recorded day, a default, or reminder timing) would
manufacture data the user never asserted and would bias duration statistics.
The two eligibilities therefore differ by construction, not by policy
convenience — verified numerically by Examples L–N and LC-03/LC-09/LC-10.

An end-only observation's end date is never a cycle-start input; it may close
a previously started period (which then follows row D) but can never
substitute for a start (Examples M, LC-02, LC-11, LC-12).

## D. Reminder behaviour

`docs/REMINDER-SPEC.md` (D-16) specifies:

- **Timing:** a gentle follow-up for boundary-less menstrual observations
  opens four local calendar days after the episode's last recorded day
  (window closes at +7); an open-period check-in opens seven days after the
  start; an optional "when did it begin" question for end-only observations
  opens four days after the end. All values are engineering defaults the
  owner may adjust. Timing uses pure local calendar arithmetic; travel and
  DST never shift a basis.
- **Dismissal:** an explicit action recorded only in the preference store,
  keyed per observation, follow-up type and epoch; never alters any record,
  classification or boundary assertion (LC-13, LC-14, LC-17 prove
  bit-identical records after dismissal).
- **Ignored reminders:** change nothing; not re-presented for the same
  unedited record (one follow-up per observation per epoch; at most one
  active follow-up per observation; a three-follow-up lifetime cap —
  engineering default). The open-period start remains a valid anchor; no end
  is assumed, created or inferred from the reminder date (LC-14).
- **Reopening after the due date:** follow-ups that became due while the app
  was closed are presented once, in chronological order, as a calm in-app
  list at the next open — no backfilled notification queue, no inference
  about the missed days (LC-19).
- **Editing and deletion:** eligibility recomputes from the new records; a
  completion supersedes its check-in; a deleted observation leaves no orphan
  (derived state).
- **Notification independence:** reminder derivation is a pure function of
  (records, dismissals, today) — it takes no notification-permission input,
  so a user who never enables browser notifications receives identical
  in-app behaviour, and no permission prompt is ever required (LC-18).
  Browser notifications are an optional on-device enhancement; any
  implementation-time platform limitation is documented for an owner
  decision, never silently changing the user-facing requirement.
- **Boundaries:** reminders never write records (domain rule §8); no
  backend, account, cloud service or transmission; reminder content never in
  URLs or logs; no intrusive notification design.

## E. Visual states

`docs/VISUAL-STATES.md` (D-17) defines, within the existing design system and
preservation contract (no redesign, no implementation authorized):

- **Five distinguishable states:** completed period (filled petal-family
  marker, start day emphasised); **open period** — a distinctive
  live/open-state marker (an open-ring or open-bud glyph, visually
  "unfinished"); incomplete observations (hollow/dashed outline, end-tick
  variant for state B); unclassified bleeding (small neutral outline
  dot/teardrop); non-menstrual bleeding (distinct slashed/asterisk outline
  glyph). Meaning: "a menstrual period was explicitly started here and its
  end has not yet been recorded" — used only for open periods, never for
  every bleeding observation.
- **Active-start marker details:** optional slow, subtle pulse (a
  multi-second opacity/brightness drift — never flashing or strobing);
  fully recognisable without animation (the static glyph conveys the
  meaning); disabled under `prefers-reduced-motion`; legible in light and
  dark themes; never obscures the date number or other indicators.
- **Not colour alone:** every state is conveyed by shape plus an accessible
  text label; colour is reinforcement. A calendar legend lists every marker
  meaning. At most one primary marker per day cell (density and D-06
  constraints preserved: 36 px cells if usable, 44×44 px targets, no
  horizontal overflow, readable day numbers).
- **Accessibility:** programmatic state labels (`aria-label` or equivalent)
  on day cells; concise screen-reader announcements (date + state, stable
  order — the open-period meaning is perceivable non-visually); keyboard
  focus with state conveyed on focus; non-text contrast ≥ 3:1 objective;
  WCAG 2.2 AA remains the target (a target, not a verified result).
- **Proposed marker direction** (§4 of the document) maps states to existing
  token families (`--color-recorded`, `--color-rose`, `--color-sage`,
  `--color-lavender`); the final glyphs and short label wording are open
  decision **O-06** for owner review before implementation.

## F. Medication and user guidance

`docs/HEALTH-GUIDANCE.md` (D-18) specifies the optional question, offered
after a single-day menstrual observation or an incomplete observation:

> "Are you currently taking any medication or using contraception that you
> think may affect your menstrual cycle?"

- Optional, non-judgmental, easy to dismiss, clearly separate from the
  bleeding classification, never required to save an observation, never used
  to infer a cause. Answers: Yes (opens the optional field), No, Prefer not
  to say, or dismissal — all equally valid; the latter two store nothing.
- The optional `medicationContext` journal field (`docs/DOMAIN-MODEL.md`
  §3.5, §6; `docs/VALIDATION-SPEC.md` §3): free text, ≤ 300 characters,
  validated structurally by the checker (non-string and over-limit values
  are rejected — never truncated or coerced), stored like any other journal
  fact. **Privacy is preserved structurally:** the field never leaves the
  device — no transmission, no URLs, no analytics (none exist in the
  approved architecture), export only as part of the user's own local
  export, deletion with the record. It is never parsed, classified,
  correlated or rendered as a cause; the broader contextual-records platform
  (F-002) remains future direction, unimplemented.
- Guidance for isolated or unusual observations is calm and non-diagnostic:
  continue recording; watch the next cycle; consider relevant context; seek
  advice from an appropriately qualified professional if the pattern is
  unusual, persists, or causes concern. Explicitly excluded: diagnosis,
  abnormal labelling, medication causation, reassurance that a single-day
  event is harmless, delaying or discouraging care, medication-specific
  instructions, drug databases, medication classifiers, causal analysis and
  triage.
- **Medical wording review** is a recorded acceptance precondition (HG-04)
  before any of this copy reaches implementation or release; the wording in
  the specification defines required behaviour and boundaries, not reviewed
  product copy.

## G. Verification

All commands were run in the repository after the WO-01B work was applied
(2026-11-30; Node v24.22.3, npm 11.19.1, git 2.47.3, Linux; Playwright 1.65.1
with Chromium headless shell 159.0.8154.6, build v1255):

| # | Command | Result |
|---|---|---|
| 1 | `npm ci` | Exit 0; lockfile SHA-256 unchanged (`d8494559…b625`) |
| 2 | `npm run typecheck` | Exit 0, no diagnostics |
| 3 | `npm run build` | Exit 0 (clean `dist/`); 612 KB; JS 193.84 kB (60.32 gzip); CSS 31.26 kB (6.18 gzip) — identical to the recorded baseline sizes |
| 4 | `npx playwright install chromium` | Exit 0 (125.7 MiB, build v1255) |
| 5 | `npm run test:e2e` | **12 / 12 passed** in 24.1 s (6 cases × desktop/mobile Chromium; includes axe zero-violation checks and the zero-external-request check) |
| 6 | `node scripts/verify-spec-examples.mjs` | **535 / 535 checks passed** — specification checks: worked examples A–N arithmetic, domain-schema validation (including `medicationContext`), the eight WO-01A eligibility rules, the eligibility-matrix conformance section, the twenty lifecycle examples with reminder and medication-question eligibility, calendar sanity |
| 7 | `node scripts/verify-docs.mjs` | All checks passed — 25 required documents, 18 asset files and 20 living documents verified (required content, decision IDs D-01…D-18, open item O-06, twelve scenarios, examples A–N, twenty LC examples, classification/lifecycle/reminder/visual/health terminology, licence declarations, internal links, backticked paths, no obsolete model references, no placeholders) |
| 8 | Documentation link check | Included in check 7 (every relative link and backticked repository path in living documents resolves) |
| 9 | Git scope review | `git diff --name-only 8fb5ab8 <tip>` lists only `docs/**` and `scripts/verify-spec-examples.mjs`, `scripts/verify-docs.mjs`; working tree clean apart from gitignored artefacts. **No application source or package/configuration file changed** |

Specification checks versus application regression tests (distinguished as
required): checks 6–7 verify the **specifications** — the domain schema, the
eligibility matrix, the lifecycle examples, the reminder derivation and the
documentation consistency — using the checkers' executable mirror of the
specifications. Checks 1–5 are **application regression evidence**: they
confirm the prototype still builds and passes its suite unchanged; they are
not evidence that reminders, visual states or health guidance are implemented
(WO-01B authorizes no implementation). Not performed, stated honestly:
real-device, screen-reader and cross-browser testing; the e2e suite ran once
(retries: 0); mobile projects ran in desktop Chromium with a mobile viewport.

## H. GitHub publication

| Item | Value |
|---|---|
| Branch | `progress` (fast-forward push of the five WO-01B commits) |
| `main` | **Not modified, not pushed to; no merge of `progress` into `main`** |
| History | No force-push, no rewrite, no deletion of existing commits; the five WO-01B commits extend the published history |
| Push verification | After pushing, the remote `progress` tip was fetched and compared with the local branch (identical commit and tree) |
| Credentials | No token or secret appears in any source file, document, report, commit or archive; the push used the existing authorized connection |

## I. Archive

The complete project archive — full source and documentation, the Git
repository with both `main` and `progress` branches, and all binary assets,
excluding `node_modules`, build output, caches and temporary files — is
delivered as `Gekkabijin-WO-01B-Delivery.tar.gz` alongside this report. The
archive's SHA-256 checksum and its integrity-verification result (fresh
extraction; both branch tips verified; clean working tree) are supplied with
the delivery (a checksum cannot be embedded in a file the archive itself
contains).

## J. Outstanding decisions and interpretation notes

Open decisions requiring the owner (recorded in `docs/DECISIONS.md` §3):

- **O-01** — import default mode (unchanged; needed by the export/import
  stage).
- **O-05** — small tooling changes (unit-test runner, test tsconfig,
  `engines` field, Playwright tightening) for the Stage B kickoff
  (unchanged).
- **O-06** (new) — final calendar marker artwork and short label wording for
  the five record-state treatments; `docs/VISUAL-STATES.md` §4 proposes a
  direction, the concrete glyphs require owner review against the
  preservation contract before the interface stage.

Interpretation notes (documented, not silently assumed):

- **HG-04** — the medical-wording review precondition for all user-facing
  guidance copy, per release (see §F above).
- **Pairing rule** — the most-recent-unconsumed-start rule was derived from
  WO-01B's required case-10 behaviour and is recorded as part of D-15
  (§A item 3 above). It changes no WO-01A-verified result; all previously
  documented examples (I, F, K) produce identical values under it.
- **Engineering defaults adjustable by the owner without a new product
  decision:** reminder timing values and frequency caps
  (`docs/REMINDER-SPEC.md`), the `medicationContext` length limit (300
  characters, `docs/VALIDATION-SPEC.md` §3).
- No unresolved audit concerns remain from the WO-01B work packages; every
  condition of the §15 completion gate is met and verified (see
  `docs/LIFECYCLE-EXAMPLES.md` §4 for the per-gate coverage map).

Stage B remains unauthorized: no implementation, persistence, service
worker, reminder, notification or UI work was started, and none may begin
until the owner accepts Stage A (with the WO-01A and WO-01B corrections) and
issues a new work order.
