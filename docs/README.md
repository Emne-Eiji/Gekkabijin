# Gekkabijin — Documentation Index

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/README.md
**Maintained since:** WO-01A (2026-11-30); extended by WO-01B, WO-01C,
WO-01C-A, WO-01D, WO-01D-A, WO-02, WO-03, WO-03A, WO-03A-B, the
workspace boundary correction, WO-03C, WO-04, WO-05, WO-05A, WO-05B,
WO-05C, WO-06, WO-06A, WO-06A.1, WO-06A.2 and the WO-06 owner acceptance

This index maps the repository's documentation so a new contributor can
understand the project without knowing its development history. Start with the
[public README](../README.md) for the product overview and development commands,
then the documents below as needed.

## Product requirements and principles

| Document | Content |
|---|---|
| [README.md](../README.md) | Product overview, principles, current status, development setup, licence |
| [DECISIONS.md](DECISIONS.md) | The decision register: owner-approved decisions D-01…D-25 (D-19…D-25 accepted with Stage A under WO-01D, 2026-12-01), D-26 (permanent medical boundary, WO-03A 2026-12-19), the D-18 revision (2026-12-22: explicitly non-medical identity, no medication functionality), carried-forward approvals P-01…P-08, open decisions (O-01, O-06 and O-07 resolved), and the rejected/superseded list |
| [MEDICAL-BOUNDARY.md](MEDICAL-BOUNDARY.md) | The permanent medical boundary (D-26, D-18 revised 2026-12-22): explicitly non-medical identity, what the product must never claim or conclude, required general and forecast disclosures, where they appear, removal of medication functionality and legacy read-only handling, enforcement |
| [HANDOFF.md](HANDOFF.md) | Contributor guide: project history, repository workflow, workspace boundary, binding preservation contract, operating rules, known defects, next-stage recommendation |
| [AGENTS.md](../AGENTS.md) | Permanent workspace boundary: sole authorized working directory, path rules, temporary-file placement and `deliveries/` location |

## Architecture and domain specifications

| Document | Content |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Verified baseline state, target layering, module disposition, provenance model, deployment direction, browser targets |
| [DOMAIN-MODEL.md](DOMAIN-MODEL.md) | The production domain model: bleeding observations, the three-state classification (`unclassified` / `menstrual` / `non-menstrual`), boundary assertions and their association rules, boundary precision (exact / approximate / unknown / not yet confirmed), the observation lifecycle states, derived concepts, the twelve required scenarios |
| [CALCULATION-SPEC.md](CALCULATION-SPEC.md) | Date semantics, calculation eligibility, statistics and estimate rules, worked examples A–P (including the end-only historical estimate and the approximate-boundary promotion) |

## Product behaviour specifications (WO-01B, extended by WO-01C)

| Document | Content |
|---|---|
| [REMINDER-SPEC.md](REMINDER-SPEC.md) | The boundary-confirmation questions and the reminder and follow-up lifecycle: eligibility, event-driven pacing, dismissal, ignored and reopened follow-ups, the interaction-state model, notification independence; questions and reminders never write records (D-16, D-22) |
| [VISUAL-STATES.md](VISUAL-STATES.md) | How the existing design system communicates the five record states: markers, labels, legend, the open-period live marker, the approximate-boundary qualifier, question-surface presentation, accessibility and calendar constraints (D-17, D-19, D-21/D-22/D-25) |
| [HEALTH-GUIDANCE.md](HEALTH-GUIDANCE.md) | D-18 revised (2026-12-22): medication functionality is removed; legacy read-only `medicationContext` compatibility; non-medical identity |

## Validation and testing

| Document | Content |
|---|---|
| [VALIDATION-SPEC.md](VALIDATION-SPEC.md) | Input validation, duplicate rejection, the import pipeline, boundary-precision rules (`BOUNDARY_PRECISION_CONFLICT`, `START_AFTER_OBSERVATION`), relationship-conflict and coexistence rules, error taxonomy |
| [TEST-PLAN.md](TEST-PLAN.md) | The honesty rule for test reporting, verified baseline results, and the full planned case matrix (domain, calculation, lifecycle/reminder/guidance, boundary-confirmation, date/time, UI/a11y, privacy/PWA) |
| [LIFECYCLE-EXAMPLES.md](LIFECYCLE-EXAMPLES.md) | The twenty validated lifecycle examples (LC-01…LC-20) and the twenty-four boundary-confirmation examples (BC-01…BC-24) with full record sets, derivations, eligibility statements, interaction answers, user-visible behaviour and reminder applicability — all mirrored and asserted in `scripts/verify-spec-examples.mjs` |

## Launch readiness

| Document | Content |
|---|---|
| [LAUNCH-READINESS.md](LAUNCH-READINESS.md) | The single living register for launch-readiness items LR-01 to LR-05: Firefox compatibility, WebKit compatibility, real-device testing, manual screen-reader testing, and deployment and production security-header verification; evidence-based dispositions, residual risks, owner decisions and reopening triggers |

## Current project status

- The application in `src/` is the **implemented local-first journal on
  `progress`** (WO-03 and WO-03A): five sections on the pure domain engine,
  IndexedDB schema v3 persistence (including durable local unsaved Log drafts
  with epoch/revision/owner-token fencing, explicit startup/per-date recovery,
  and explicit Save/overwrite), export, merge-by-default import with
  conflict choices and explicit replace confirmation, atomic import apply, a
  tracked deletion lifecycle (blocked waits and completes automatically;
  failed reports failure and retries safely), the permanent medical boundary
  with required disclosures, the owner-accepted calendar markers (O-06), and a
  production service worker for offline use with a waiting-update flow. O-01,
  O-06 and O-07 are resolved; D-18 is revised (2026-12-22): the product is
  explicitly non-medical and has no medication functionality. WO-03C-F was
  accepted and closed by the owner on 2026-12-22; the D-18 / O-06 / O-07
  closure work was delivered on `progress` on 2026-12-22 and accepted by the
  owner under WO-04. **WO-05 Stage G** was delivered on `progress` on
  2026-12-22: privacy/network audit, CSP and security headers
  (`public/_headers`), input/stored-data review, automated accessibility audit
  (31 states, zero violations), nine-width responsive and visual audit,
  lifecycle/offline verification, bundle review and a reproducible evidence
  package. **WO-05A** (2026-12-23) closed the independent audit's actionable
  findings on `progress`: remaining user-text letter-case paths, the in-app
  unsaved Log draft guard (navigation, Close, date changes, browser history)
  and additional axe/responsive evidence (35 states, 94 checks). The product
  owner **accepted WO-05A on 2026-12-25** and closed IA-01 through the
  committed WO-05A.1 browser-history regression coverage
  (`docs/reports/WO-05A-OWNER-ACCEPTANCE.md`); IA-02, IA-03 and IA-04 remain
  informational findings. **WO-05B** (2026-12-25) evaluated launch-readiness
  items LR-01 to LR-05: the full E2E suite now runs in Chromium, Firefox and
  WebKit (desktop and mobile projects); WebKit exposed a first-install
  service-worker banner defect that was corrected with a regression test;
  real-device and manual screen-reader testing are unavailable in this
  environment; production-header verification is a deployment gate. **The
  product owner accepted WO-05B on 2026-12-25**
  (`docs/reports/WO-05B-OWNER-ACCEPTANCE.md`): LR-01 and LR-02 are closed as
  verified (browser-engine coverage), LR-03 and LR-04 are accepted
  preview-stage residual risk (not tested), and LR-05 remains a
  deployment-acceptance gate. See [LAUNCH-READINESS.md](LAUNCH-READINESS.md).
  **WO-05C** (2026-12-25, documentation only) reconciled the living
  documentation with this accepted state and added a verification-history
  section to [TEST-PLAN.md](TEST-PLAN.md). **WO-06** (2026-12-27, R1 design)
  implemented durable local Log drafts on `progress`: schema v3 with `drafts`
  and `draftMeta`, transactional concurrency protocol, 500 ms autosave,
  explicit startup and per-date recovery, explicit overwrite and deletion
  integration; drafts remain unencrypted, are excluded from export/import and
  are cleared by full deletion; recovery never saves a record. **WO-06A** (2026-12-28) added the pending-debounce
  races, deferred-Save barrier and fresh-record recovery classification;
  **WO-06A.1** (2026-12-28) removed the stale saved-record review fallback
  and fences asynchronous recovery handlers against date, load and operation
  changes. **WO-06A.2** (2026-12-28) makes user dismissal authoritative over
  pending recovery work: Not now, Keep editing here without autosave, Cancel,
  dialog close, Escape and backdrop cancel the pending review or load, and a
  cancelled adoption result is never installed into the editor or session.
  **The product owner accepted WO-06, WO-06A, WO-06A.1 and WO-06A.2 together on
  2026-12-30 as the Log Draft Durability and Recovery Correctness milestone on
  `progress`** (`docs/reports/WO-06-OWNER-ACCEPTANCE.md`). `BroadcastChannel`
  (Stage 5) is excluded. The acceptance does not reopen, close or otherwise
  change LR-01 to LR-05: LR-03 physical-device testing and LR-04 manual
  screen-reader testing remain unperformed and unverified, and owner testing is
  deferred until a genuinely ready-to-test prototype is available; neither is a
  current implementation task. Both remain required before broader public
  release (and LR-04 before any WCAG 2.2 AA conformity claim), and LR-05
  production security headers and HSTS remains a separate deployment-acceptance
  gate. Nothing is merged to `main`, deployed or publicly released. See
  [README.md § Current status](../README.md),
  [MEDICAL-BOUNDARY.md](MEDICAL-BOUNDARY.md) and
  [STORAGE-AND-OFFLINE.md](STORAGE-AND-OFFLINE.md).
- Stage A (with the WO-01A, WO-01B and WO-01C corrections and extensions, and
  the WO-01C-A BC-19 conflict-state correction) was **accepted by the product
  owner on 2026-12-01 (WO-01D) and published to `main`**. The WO-01D README
  refresh and repository artwork were accepted subject to the WO-01D-A
  decision-register correction and are published on `main` (WO-01D-A,
  2026-12-01); the decision register now records D-19…D-25 as Approved.
- **Stage B — the pure domain engine — was implemented under WO-02
  (2026-12-01) on the `progress` branch** and awaits the owner's delivery
  review: the O-05 engineering-readiness package and the pure TypeScript
  domain layer (`src/domain/`) with 335 unit tests over the accepted rules,
  examples and matrices. The branch is **not merged to `main`**. Persistence
  (Stage C) and later stages were then commissioned under WO-03 and
  implemented on `progress`, awaiting the owner's review and decisions.
- Live status of every plan item: [PRODUCT-ROADMAP.md](future-plan/PRODUCT-ROADMAP.md).

## Future product direction

| Document | Content |
|---|---|
| [future-plan/README.md](future-plan/README.md) | How future ideas are recorded, reviewed and promoted (never silently approved) |
| [future-plan/PRODUCT-VISION.md](future-plan/PRODUCT-VISION.md) | The longer-term vision and its boundaries |
| [future-plan/BLEEDING-EVENT-JOURNAL.md](future-plan/BLEEDING-EVENT-JOURNAL.md) | The future broader bleeding-event journal concept (not approved) |
| [future-plan/PRODUCT-ROADMAP.md](future-plan/PRODUCT-ROADMAP.md) | Roadmap with explicit status per item |
| [future-plan/IDEA-REGISTER.md](future-plan/IDEA-REGISTER.md) | Idea register F-001…F-004 with dependencies and risks |
| [future-plan/PROGRESS-LOG.md](future-plan/PROGRESS-LOG.md) | Chronological record of product-direction changes |

## Asset inventory

| Document | Content |
|---|---|
| [ASSETS.md](ASSETS.md) | Every artwork, icon, screenshot and font asset: purpose, location, class (production artwork / application icon / verification screenshot), provenance and licence |
| [STORAGE-AND-OFFLINE.md](STORAGE-AND-OFFLINE.md) | Implemented local storage (IndexedDB schema, validation, quarantine, deletion), export/import format and status, and service-worker/offline behaviour |

## Historical verification evidence

These documents are development records retained as evidence and provenance.
They describe the state of the project **at their time of writing** and are not
current requirements; where they conflict with the living specifications, the
specifications govern.

| Document | Content |
|---|---|
| [VERIFICATION.md](VERIFICATION.md) | The original baseline-archive review (evidence inventory, test-source coverage, limitations) |
| [reports/WO-01-VERIFICATION-EVIDENCE.md](reports/WO-01-VERIFICATION-EVIDENCE.md) | Stage A verification evidence: archive identity, environment, executed commands, binary-asset checksums |
| [reports/WO-01-STAGE-A-COMPLETION-REPORT.md](reports/WO-01-STAGE-A-COMPLETION-REPORT.md) | The WO-01 Stage A completion report as delivered |
| [reports/WO-01A-COMPLETION-REPORT.md](reports/WO-01A-COMPLETION-REPORT.md) | The WO-01A audit-correction report: corrections, fresh verification results, publication status |
| [reports/WO-01B-COMPLETION-REPORT.md](reports/WO-01B-COMPLETION-REPORT.md) | The WO-01B lifecycle report: lifecycle model, eligibility matrix, reminder/visual/health specifications, fresh verification results, publication status |
| [reports/WO-01C-COMPLETION-REPORT.md](reports/WO-01C-COMPLETION-REPORT.md) | The WO-01C boundary-confirmation report: precision model, question lifecycles, conflict rules, the end-only estimate rule, fresh verification results, publication status |
| [reports/WO-01C-A-COMPLETION-REPORT.md](reports/WO-01C-A-COMPLETION-REPORT.md) | The WO-01C-A corrective report: the BC-19 conflict-state consistency correction (preserved pairing while unresolved, explicit resolution as the only recalculation trigger), checker assertions, fresh verification results, publication status |
| [reports/WO-01D-COMPLETION-REPORT.md](reports/WO-01D-COMPLETION-REPORT.md) | The WO-01D acceptance-and-publication report: owner acceptance of Stage A, the fast-forward publication to `main`, the README refresh, the original repository artwork, fresh verification results, delivery archive |
| [reports/WO-02-COMPLETION-REPORT.md](reports/WO-02-COMPLETION-REPORT.md) | The WO-02 Stage B report: engineering readiness (O-05), the pure domain engine and module inventory, the traceability of decisions and specifications to implementation and tests, the full verification evidence, the independent review findings, delivery archive |
| [reports/WO-03-COMPLETION-REPORT.md](reports/WO-03-COMPLETION-REPORT.md) | The WO-03 report: Stages C–G implementation on `progress`, owner-decision and independent-review status, privacy/network audit, verification evidence, delivery archive and SHA-256 |
| [reports/WO-03A-COMPLETION-REPORT.md](reports/WO-03A-COMPLETION-REPORT.md) | The WO-03A report: O-01 import apply, honest deletion, permanent medical boundary and disclosures, accessibility and update work, fresh verification results, screenshots, independent-review status, archive and open owner items |
| [reports/WO-03A-B-COMPLETION-REPORT.md](reports/WO-03A-B-COMPLETION-REPORT.md) | The WO-03A-B correction report: confirmed IndexedDB deletion lifecycle defect, tracked request correction, state machine, lifecycle tests A–G, focused and full verification results, commit hashes and remaining limitations |
| [reports/WO-03C-REMEDIATION-REPORT.md](reports/WO-03C-REMEDIATION-REPORT.md) | The WO-03C remediation report: independent audit findings IR-01 through IR-06 corrected with regression tests, deletion result contract hardened (IR-OBS-07), documentation reconciled, verification results and remaining limitations |
| [reports/WORKSPACE-BOUNDARY-CORRECTION-REPORT.md](reports/WORKSPACE-BOUNDARY-CORRECTION-REPORT.md) | The workspace boundary correction report: authorized root, permanent policy, relocation and hash verification of six delivery artifacts, parent-directory verification, audit findings and commit information |
| [reports/WO-05-STAGE-G-REPORT.md](reports/WO-05-STAGE-G-REPORT.md) | The WO-05 Stage G report: starting state, findings with corrections and regression tests, audit results G-01 to G-09, verification matrix, limitations and open launch-readiness items |
| [reports/WO-05-EVIDENCE-INDEX.md](reports/WO-05-EVIDENCE-INDEX.md) | The WO-05 evidence index: artifacts, reproduction steps, review archive contents and cleanliness statement; updated with the WO-05A audit additions |
| [reports/WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md](reports/WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md) | The WO-05A closure report: independent audit findings AUD-01, AUD-02 and AUD-04 corrected, regression tests, verification matrix, provenance and archive reconstruction |
| [reports/WO-05A-OWNER-ACCEPTANCE.md](reports/WO-05A-OWNER-ACCEPTANCE.md) | Owner acceptance of WO-05A (2026-12-25): WO-05A accepted, IA-01 closed through WO-05A.1 browser-history regression coverage, IA-02 to IA-04 informational, LR-01 to LR-05 handled under WO-05B |
| [reports/WO-05A1-COMPLETION-REPORT.md](reports/WO-05A1-COMPLETION-REPORT.md) | The WO-05A.1 report: committed browser Back/Forward draft-guard regression tests, baseline sensitivity check, verification matrix |
| [reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md](reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md) | The WO-05B report: Firefox and WebKit full-suite verification, the WebKit compatibility correction, real-device and screen-reader limitations, HSTS deployment gate, verification matrix and dispositions for LR-01 to LR-05 |
| [reports/WO-05B-OWNER-ACCEPTANCE.md](reports/WO-05B-OWNER-ACCEPTANCE.md) | Owner acceptance of WO-05B (2026-12-25): LR-01 and LR-02 closed as verified, LR-03 and LR-04 preview-stage residual risk accepted by the owner (not tested), LR-05 deferred deployment-acceptance gate |
| [reports/WO-05B-OWNER-ACCEPTANCE-PUBLICATION-REPORT.md](reports/WO-05B-OWNER-ACCEPTANCE-PUBLICATION-REPORT.md) | Publication report for the WO-05B owner acceptance record: files, commits, verification results and publication state |
| [reports/WO-04-D18-O06-O07-CLOSURE-REPORT.md](reports/WO-04-D18-O06-O07-CLOSURE-REPORT.md) | The WO-04 closure report: D-18 non-medical identity and medication removal, O-06 acceptance, O-07 approximate-date policy, repository description and verification results |
| [reports/WO-04-AUDIT-CORRECTION-ADDENDUM.md](reports/WO-04-AUDIT-CORRECTION-ADDENDUM.md) | WO-04 correction addendum: documentation correction for WO04-LOW-01 and WO04-LOW-02; the corrected tree was not independently audited |
| [reports/WO-05A-INDEPENDENT-AUDIT-REPORT.md](reports/WO-05A-INDEPENDENT-AUDIT-REPORT.md) | Independent audit report of the WO-05 target: PASS WITH FINDINGS; findings AUD-01 to AUD-05 and informational finding IA-01 |
| [reports/WO-05A-AUDIT-EVIDENCE-PUBLICATION-REPORT.md](reports/WO-05A-AUDIT-EVIDENCE-PUBLICATION-REPORT.md) | Publication report for the WO-05A audit evidence |
| [reports/POST-WO-05B-NEXT-WORK-ORDER-ASSESSMENT.md](reports/POST-WO-05B-NEXT-WORK-ORDER-ASSESSMENT.md) | Post-WO-05B assessment: verified state, living-document drift, known unsaved Log draft limitation and the recommendation for WO-06 (a recommendation only, not an owner decision) |
| [reports/WO-05C-DOCUMENTATION-RECONCILIATION-REPORT.md](reports/WO-05C-DOCUMENTATION-RECONCILIATION-REPORT.md) | WO-05C completion report: living-document reconciliation after WO-05B, files changed, corrected statements, commands and publication state |
| [reports/WO-06-OWNER-DECISIONS.md](reports/WO-06-OWNER-DECISIONS.md) | WO-06 owner-decision record: decisions authorized in the WO-06 work order (R1 design, local unencrypted drafts, explicit recovery, no BroadcastChannel, v3 downgrade limitation) |
| [reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md](reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md) | WO-06 implementation completion report: stages and commits, schema v3, concurrency fencing, session lifecycle, recovery/deletion behaviour, test and audit results, limitations and deferred items |
| [reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md](reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md) | WO-06A follow-up report: pending-debounce Save and Discard races, deferred-Save UI barrier, authoritative-record recovery classification and long-lived-tab regression, verification results and limitations |
| [reports/WO-06A.1-IMPLEMENTATION-COMPLETION-REPORT.md](reports/WO-06A.1-IMPLEMENTATION-COMPLETION-REPORT.md) | WO-06A.1 corrective report: saved-record review read-error state (no stale fallback), async recovery fencing and operation-generation audit, deterministic race tests, verification results and limitations |
| [reports/WO-06A.2-IMPLEMENTATION-COMPLETION-REPORT.md](reports/WO-06A.2-IMPLEMENTATION-COMPLETION-REPORT.md) | WO-06A.2 corrective report: recovery dismissal and cancellation fencing (Not now, Keep editing, Cancel and generic dialog close routes), adoption-in-progress cancellation behaviour, dismissal matrix, deterministic tests, verification results and limitations |
| [reports/WO-06-OWNER-ACCEPTANCE.md](reports/WO-06-OWNER-ACCEPTANCE.md) | Owner acceptance record (2026-12-30): WO-06, WO-06A, WO-06A.1 and WO-06A.2 accepted together as the Log Draft Durability and Recovery Correctness milestone; accepted scope, limitations, LR separation and authority limits |
| [reports/WO-06-OWNER-ACCEPTANCE-PUBLICATION-REPORT.md](reports/WO-06-OWNER-ACCEPTANCE-PUBLICATION-REPORT.md) | Publication report for the WO-06 owner acceptance record: starting refs, files changed, recorded decisions, commits, validation results and publication state |
