# Gekkabijin — Development Guide and Implementation Handoff

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/HANDOFF.md (WO-02 edition)
**Current state:** Stage A specification work (with the WO-01A audit
corrections, the WO-01B observation-lifecycle rules, the WO-01C
boundary-confirmation rules and the WO-01C-A BC-19 conflict-state correction)
has been **accepted by the product owner and published to `main`**
(WO-01D, 2026-12-01); the WO-01D-A decision-register correction is published
(WO-01D-A, 2026-12-01); D-01…D-25 are approved. **Stage B — the pure domain
engine — was implemented under WO-02 (2026-12-01) on the `progress` branch:**
the O-05 engineering-readiness package (Vitest, test tsconfig, engines field,
Playwright tightening) plus the pure TypeScript domain layer
(`src/domain/`: LocalDate and validation, episodes and lifecycle states,
pairing and conflict handling, the D-02 calculation engine, boundary-question
and reminder derivation), 335 unit tests, and a byte-identical application
bundle. The delivery awaits the owner's review; nothing has been merged to
`main` for it, and no later stage is authorized.

This document is the contributor guide: how the project is run, how to work in
the repository, and what rules bind every change. It supersedes the earlier
development handoff editions; the binding product principles, medical
boundaries and UX preservation contract are carried forward into the Stage A
specifications and remain in force.

---

## 1. Project history in one page

1. An earlier development phase produced the UI/UX skeleton (five sections,
   design system, demonstration data, Playwright suite). It was delivered as a
   verified archive whose SHA-256 is recorded in the baseline commit and in the
   verification evidence; this archive is the design baseline.
2. A later reported production phase never delivered a complete project; none
   of that reported code is accepted as baseline.
3. An independent **production inspection** (29 Nov 2026) verified the skeleton,
   measured its defects (two sources of truth, biased estimates, a preference
   presented as a model value, calendar overflow at 320 px, and others) and
   proposed the staged plan this project follows.
4. **WO-00** performed the clean-restart baseline verification: the archive hash
   was checked, the domain lesson (observations vs. complete periods) and the
   estimate rules were settled.
5. **WO-01 / Stage A** established the GitHub repository from the verified
   baseline, recorded the approved decisions, and wrote the domain, calculation,
   validation, architecture and test specifications plus the future-direction
   register. Specification only — no implementation.
6. **WO-01A** applied the Stage A audit corrections: the explicit
   three-state classification model, the eligibility gating of boundary
   assertions, corrected examples, a schema-aware checker, the public README,
   restored binary assets, and the removal of obsolete development-prompt
   documents from the repository.
7. **WO-01B** specified the observation lifecycle: four
   menstrual-observation states with calculation-specific eligibility
   (start-only open periods anchor cycle calculations; end-only and
   boundary-less observations never anchor; only completed periods enter
   duration statistics), the explicit completed-period pairing rule, the
   reminder and follow-up lifecycle, visual-state differentiation, optional
   medication-context guidance, twenty validated lifecycle examples, and the
   checker extensions that assert all of them.
8. **WO-01C** specified boundary confirmation and precision:
   the four boundary knowledge states (exact, approximate, unknown,
   not-yet-confirmed) with approximate values never entering arithmetic
   (D-19); the creation paths for start and end assertions through the
   confirmation and recovery questions (D-20/D-21); the interaction-state
   model in which answers live in the preference store and never write records
   (D-22); the end-only historical-estimate rule (D-23); the
   relationship-conflict rules — flagged, never silently repaired (D-24);
   notification independence and non-intrusion (D-25); twenty-four validated
   boundary-confirmation examples and the checker extensions that assert them
   all.
9. **WO-01C-A** corrected the one material contradiction an independent
   review of WO-01C found: lifecycle example BC-19 described the existing
   end as already re-paired to a recovered start before the user resolved the
   conflict. The correction states one consistent lifecycle: while the
   conflict is unresolved the original pairing is preserved (the end keeps
   closing the original start; the recovered start pairs with nothing and
   anchors nothing); the user's explicit resolution (correct, remove or
   reclassify) is the only transition that permits reassociation and
   recalculation; the domain, validation and calculation specifications and
   the checker (`scripts/verify-spec-examples.mjs`, CC-21 invariants) now
   agree on the unresolved and resolved states.
10. **WO-01D** recorded the owner's formal acceptance of Stage A (including
    the WO-01A, WO-01B, WO-01C and WO-01C-A corrections and decisions
    D-19…D-25), fast-forwarded the accepted 20-commit `progress` history to
    `main` (publication only — no implementation, no behaviour change),
    refreshed the public README with real screenshots, and added the original
    repository presentation artwork (`docs/assets/`: hero, emblem, social
    preview) drawn from the preserved visual identity. At the close of WO-01D
    the README and artwork were left on `progress` pending owner review, and
    the decision register still recorded D-19…D-25 as proposed pending an
    owner-directed register update (see the WO-01D completion report).
11. **WO-01D-A** corrected the decision register to match the owner's
    acceptance: D-19…D-25 are recorded as **Approved** (owner acceptance of
    Stage A under WO-01D, 2026-12-01; register corrected under WO-01D-A), the
    specification status headers and the living documentation were aligned
    (specifications accepted and published on `main`; implementation not yet
    begun), and the accepted WO-01D README/artwork work was fast-forwarded
    into `main`. Documentation and publication only — no implementation, no
    behaviour change, no open item closed.
12. **WO-02** implemented Stage B: the pure domain engine of the accepted
    specifications. Engineering readiness (O-05) first — the Vitest unit
    runner, `tsconfig.test.json`, the `engines` field and the Playwright
    `reuseExistingServer: !CI` correction with before/after stale-server
    evidence — then the domain layer: the validating `LocalDate`, record
    validation with typed errors, episodes and the D-15 lifecycle states, the
    D-15 most-recent-unconsumed-start pairing with the D-24 conflict rules
    (preserved pairing, explicit resolution only), the D-02 estimate engine
    (mean/min–max for 3–4, median/Type-7 IQR for 5–6, outward rounding), the
    D-20/D-21 answer creation paths, and the question/reminder derivations
    with the P1–P4 pacing rules. 335 unit tests cover LC-01…LC-20,
    BC-01…BC-24, Examples A–P, the eligibility matrix and the date/time cases.
    The application bundle is byte-identical to the baseline (the domain layer
    is not imported by the UI). Delivered on `progress`; the merge to `main`
    awaits the owner's review of the WO-02 delivery report.

## 2. Repository and workflow (D-09)

- Repository: https://github.com/Emne-Eiji/Gekkabijin (public)
- Two branches only: **`main`** — accepted, stable work; **`progress`** —
  approved work in progress. No other long-lived branches without owner
  approval.
- Stage work lives on `progress` and is merged to `main` **only** after the
  owner accepts the stage. Never merge unapproved work.
- The maintainer may commit and push approved work. Never: force-push, rewrite
  published history, delete the repository, change visibility/settings/default
  branch, publish releases, or create tags implying acceptance.
- Asset transfer note (historical): the original text-only publication channel
  could not carry binary files; the 15 binary baseline assets were restored to
  the repository in WO-01A after checksum verification (`docs/ASSETS.md`).

## 3. How to run the prototype

```bash
npm ci                      # lockfile is the contract (Node >= 22; verified on v24)
npx playwright install chromium   # once, ~126 MiB
npm run typecheck           # tsc -b (application sources)
npm run typecheck:tests     # tsc -p tsconfig.test.json (unit-test sources)
npm run test:unit           # Vitest unit suite: the pure domain engine (335 tests)
npm run build               # tsc -b && vite build
npm run test:e2e            # 12 cases, desktop + mobile chromium (CI=1 for verification runs)
node scripts/verify-spec-examples.mjs   # spec arithmetic + schema + eligibility checks
node scripts/verify-docs.mjs            # documentation consistency checks
```

The app is a demonstration skeleton: in-memory state, fictional data, fixed
`DEMO_TODAY`. Do not enter real personal health information until the
persistence stage ships. The pure domain engine (`src/domain/`) is fully
implemented and unit-tested but not yet wired into the interface — that
integration is the interface stage (Stage D), which remains unauthorized.

## 4. Document map

See `docs/README.md` for the full documentation index. Summary:

| Path | Content |
|---|---|
| `README.md` | Public project overview and run instructions |
| `docs/ARCHITECTURE.md` | Verified baseline state, target layering, module disposition, policies |
| `docs/DOMAIN-MODEL.md` | Observations, classifications, boundary assertions, boundary precision, lifecycle states, eligibility matrix; the twelve scenarios |
| `docs/CALCULATION-SPEC.md` | Date semantics, eligibility, statistics, estimate rules, worked examples A–P |
| `docs/REMINDER-SPEC.md` | Boundary-confirmation questions, interaction-state model, reminder and follow-up lifecycle (timing, pacing, dismissal, notification independence; never writes records) |
| `docs/VISUAL-STATES.md` | Calendar visual states for the five record kinds, question surfaces, approximate-boundary display, accessibility requirements, proposed marker direction (O-06) |
| `docs/HEALTH-GUIDANCE.md` | Optional medication question, private medicationContext field, non-diagnostic guidance wording |
| `docs/LIFECYCLE-EXAMPLES.md` | The twenty validated lifecycle examples (LC-01…LC-20) and the twenty-four boundary-confirmation examples (BC-01…BC-24) with record sets, interaction answers and reminder eligibility |
| `docs/VALIDATION-SPEC.md` | Input boundaries, precision rules, duplicate rejection, import pipeline, conflict rules, error taxonomy |
| `docs/TEST-PLAN.md` | Status convention, verified baseline results, full planned case matrix |
| `docs/DECISIONS.md` | D-01…D-25 approved (D-19…D-25 accepted with Stage A under WO-01D, 2026-12-01), carried-forward approvals, open decisions O-01…O-07 |
| `docs/ASSETS.md` | Asset inventory: artwork, icons, screenshots, fonts, licences |
| `docs/HANDOFF.md` | This guide |
| `docs/future-plan/` | Vision, roadmap, bleeding-event journal, idea register, progress log |
| `docs/reports/` | Historical verification evidence and stage reports |
| `docs/VERIFICATION.md` | Historical record: the baseline archive review |

## 5. Preservation contract (binding)

Preserve the verified UI/UX baseline as the design baseline: warm moonlit
ivory/cream surfaces; plum/aubergine hierarchy; muted sakura, dusty rose, sage,
lavender and restrained gold; Cormorant Garamond display + Source Sans 3 UI;
night-blooming cereus motif with subtle sakura/ume/kiku/asanoha patterning;
five primary sections with mobile bottom navigation and adaptive desktop
navigation; light theme primary. No redesign, no component library, no
reorganization of the information architecture as a side effect of implementing
storage or calculations. Material visible changes require prior owner approval;
the only sanctioned corrections are the accessibility fixes under D-06 (see
`docs/ARCHITECTURE.md` §7).

## 6. Operating rules for contributors

1. The product owner is the only acceptance authority. Recommendations are not
   approvals.
2. Report and pause between stages. Never begin the next stage without an
   issued work order.
3. Never claim a check passed unless it was run and its result is available;
   report environment limits honestly.
4. Never present an estimate as a recorded fact; never let an estimate become a
   record.
5. Never put personal records in URLs, logs, caches, crash reports or test
   artifacts.
6. Never add a backend, account, analytics or remote asset to solve a local
   problem.
7. Never interpret a missing day, a missing boundary, or an unknown cause on the
   user's behalf. Never infer a bleeding classification from anything other
   than the user's explicit statement (D-13, D-14). Never manufacture a
   boundary: no reminder, follow-up or question may create, edit or remove a
   record, classification or boundary assertion (D-16, D-22). Never silently
   convert between boundary knowledge states (D-19); never silently repair a
   relationship conflict (D-24).
8. Keep the domain layer pure, the repository boundary intact, and the UI
   unchanged.
9. Update `docs/future-plan/PROGRESS-LOG.md` when a future-direction item
   changes status; update `docs/DECISIONS.md` when a decision is made or
   changed.
10. When you discover a small code change is needed to make a specification
    testable, document the reason and request approval before making it.
11. Any user-facing health guidance wording must pass an appropriate
    medical-language review before implementation or release (D-18,
    `docs/HEALTH-GUIDANCE.md` §5). Medication or health context is never
    required, never transmitted, and never presented as a cause.

## 7. Current known defects to carry (all scheduled for later stages)

- Two sources of truth (entries vs. cycle table) — resolved by the domain model
  at integration time (the pure engine is implemented and tested; the UI still
  reads the demo selectors until Stage D).
- Estimate anchoring by array order; duration including the open period;
  typical-length preference presented as a model value — all resolved inside
  `src/domain/` (implemented and tested); the UI still displays the demo
  values until Stage D.
- `parseISODate` accepts invalid input (`NaN-NaN-NaN` keys possible) — the
  validating `LocalDate` constructor is implemented in `src/domain/`; the
  demo `src/lib/dateUtils.ts` remains in use by the UI until Stage D.
- Calendar overflow at 320 px; "View calendar" touch target under 44 px; verbose
  live region; dialog background not inert / duplicate dialog ids — interface
  stage.
- The four engineering-readiness gaps of the production inspection (unit-test
  runner, test tsconfig, engines field, Playwright server reuse) were closed
  by WO-02 WP0 (O-05, 2026-12-01).

## 8. Recommended next stage (requires a new work order)

Stage B (the pure domain engine) was implemented under WO-02 and delivered on
`progress`; it awaits the owner's review and the decision to publish it to
`main`. **Stage C — persistence** is the recommended next stage once the owner
accepts the WO-02 delivery: the IndexedDB repository with the versioned schema
(`docs/DOMAIN-MODEL.md` §6), migrations and failure handling, built on the
validated `DayRecord` contract and the validation rules now implemented in
`src/domain/`. The interface integration (Stage D: wiring `AppState` to the
domain selectors via the repository, the O-06 marker artwork, the O-07
approximate-display question, the HG-04 medical-language review of question
wording), export/import/deletion, the service worker and the release audit
each remain separate work orders with report-and-pause. Stage C and every
later stage remain unauthorized until then.
