# Gekkabijin — Development Guide and Implementation Handoff

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/HANDOFF.md (WO-03A edition)
**Current state:** Stage A specification work (with the WO-01A audit
corrections, the WO-01B observation-lifecycle rules, the WO-01C
boundary-confirmation rules and the WO-01C-A BC-19 conflict-state correction)
has been **accepted by the product owner and published to `main`**
(WO-01D, 2026-12-01); the WO-01D-A decision-register correction is published
(WO-01D-A, 2026-12-01); D-01…D-26 are approved. **Stage B — the pure domain
engine — was implemented under WO-02 (2026-12-01) on the `progress` branch.**
**WO-03 (2026-12-18/19) implemented Stages C–G on `progress`:** an IndexedDB
repository with schema migrations, validation at every write, quarantine and
full deletion (`src/storage/`); the application state and all five sections
wired to the domain engine with demo data removed; local JSON export, import
preview with a rejected-record list, merge/replace planning, and full
deletion; a production app-shell service worker with offline startup and an
update banner. **WO-03A (2026-12-19) completed O-01 (merge by default;
replacement only after explicit destructive confirmation), implemented atomic
import apply with conflict resolution and rejected-record blocking, schema v2
with `onboardingAcknowledged`, honest deletion outcomes, the permanent medical
boundary (D-26) with required general and forecast disclosures, portal-based
dialog accessibility, content-hash service-worker versioning, browser tests
for updates and merge/replace flows, and fresh verification screenshots.**
**WO-03C (2026-12-20) remediated the six Low findings of the independent WO-03
audit (IR-01…IR-06) and hardened the deletion result contract (IR-OBS-07) on
`progress`. **WO-03C-F was accepted and closed by the owner on 2026-12-22.**
**WO-04 (2026-12-22) closed the remaining owner items on `progress`:** D-18
revised (explicitly non-medical identity; medication functionality removed;
legacy values read-only), O-06 accepted and closed (existing markers reused and
mechanically verified), O-07 approved, implemented and verified, and the GitHub
repository description set and verified; WO-04 was accepted by the owner.
**WO-05 (2026-12-22) ran the Stage G production audit and hardening on
`progress`:** privacy/network audit, CSP and security headers configuration
(`public/_headers`), input/stored-data review, automated accessibility audit
(31 states, zero violations), nine-width responsive and visual audit,
data-lifecycle and offline verification, bundle review and evidence package.
Five low/medium/high findings were corrected (security headers, update over an
unsaved draft, dark-theme contrast, an unsupported header token, letter case
of user notes). Owner review and independent review are pending. Nothing is
merged to `main`.
**WO-05A (2026-12-23) closed the actionable findings of the independent WO-05
audit on `progress`:** corrected the remaining user-text letter-case paths
(Today Recent activity custom symptoms, Calendar date detail notes and custom
symptoms, Insights symptom patterns, Log custom-symptom chips); added a
centralized in-app draft guard for section navigation, Close, date changes and
browser history (Keep editing / Discard draft and continue) alongside the
existing service-worker update confirmation; extended automated accessibility
coverage with four calendar date-detail states (35 states total) and added
320 px update-confirmation dialog checks in light and dark (94 responsive
checks total). **The product owner accepted WO-05A on 2026-12-25** and closed
IA-01 through the committed WO-05A.1 browser-history regression coverage;
IA-02, IA-03 and IA-04 remain informational findings
(`docs/reports/WO-05A-OWNER-ACCEPTANCE.md`).
**WO-05B (2026-12-25) evaluated launch-readiness items LR-01 to LR-05 on
`progress`:** the full committed E2E suite now runs in Chromium, Firefox and
WebKit (desktop and mobile projects); Firefox passed the full suite with no
defect; WebKit passed after correcting a first-install service-worker update
banner defect with a regression test; real-device and manual screen-reader
testing are unavailable in this environment; production security-header
verification remains a deployment gate (HSTS includeSubDomains scope decision
recorded). **The product owner accepted WO-05B on 2026-12-25**
(`docs/reports/WO-05B-OWNER-ACCEPTANCE.md`): LR-01 and LR-02 are closed as
verified (browser-engine coverage), LR-03 and LR-04 are preview-stage residual
risk accepted by the owner (not tested; still required before broader public
release), and LR-05 remains a deployment-acceptance gate. See
[LAUNCH-READINESS.md](LAUNCH-READINESS.md).
**WO-05C (2026-12-25)** reconciled the living documentation with this accepted
state (documentation only;
`docs/reports/WO-05C-DOCUMENTATION-RECONCILIATION-REPORT.md`).
**WO-06 (2026-12-27, R1 design)** implemented durable local Log drafts on
`progress`: schema v3 (`drafts`, `draftMeta` with database epoch), transactional
revision/owner-token fencing, the session controller with 500 ms autosave and
finalization, startup and per-date recovery, explicit overwrite and
deletion/import integration, and living-document reconciliation. Drafts are
unencrypted, excluded from export/import, have no automatic expiry and are
cleared by full deletion; recovery never saves a record; Stage 5
(`BroadcastChannel`) is excluded. Implementation and report are accepted by the
owner as part of the 2026-12-30 milestone
(`docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md`; decisions recorded in
`docs/reports/WO-06-OWNER-DECISIONS.md`; acceptance recorded in
`docs/reports/WO-06-OWNER-ACCEPTANCE.md`).
**WO-06A (2026-12-28)** is a narrow follow-up on `progress` that closes the
independent-review verification and recovery-freshness gaps without changing
the R1 protocol, schema, epoch/revision/owner-token rules or autosave debounce:
two-window pending-debounce Save and Discard race tests, a deterministic
deferred-Save busy-state test using a development-build-only barrier (absent
from production builds), and authoritative saved-record refresh before
recovery classification (with an honest error state on read failure and a
long-lived-tab regression test). Accepted by the owner as part of the
2026-12-30 milestone (`docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md`;
`docs/reports/WO-06-OWNER-ACCEPTANCE.md`).
**WO-06A.1 (2026-12-28)** is a corrective follow-up on `progress`: Review
saved record no longer falls back to cached in-memory records when its
authoritative read fails (it shows an explicit error inside the open conflict
dialog and keeps the draft and its base snapshot unchanged), and every
asynchronous recovery/Log handler fences its result against the captured
date, load generation and operation generation after each await. Four new
deterministic browser tests cover the read-error path and stale recovery
completion after a date change or component unmount; accepted by the owner as
part of the 2026-12-30 milestone
(`docs/reports/WO-06A.1-IMPLEMENTATION-COMPLETION-REPORT.md`;
`docs/reports/WO-06-OWNER-ACCEPTANCE.md`).
**WO-06A.2 (2026-12-28)** is a corrective follow-up on `progress`: user
dismissal is authoritative over pending recovery actions. `Not now`, `Keep
editing here without autosave`, `Cancel`, dialog header close, Escape and
backdrop advance the operation generation before closing, so pending recovery
reviews and draft loads cannot reopen prompts, replace the editor, alter the
baseline or install a session after cancellation. The protected
Restore/Discard busy phase disables all dismissal routes consistently. A
cancelled adoption result is discarded even if its transaction committed; the
stored draft content and base remain recoverable. Accepted by the owner as part
of the 2026-12-30 milestone
(`docs/reports/WO-06A.2-IMPLEMENTATION-COMPLETION-REPORT.md`).
**Owner acceptance (2026-12-30):** the product owner formally accepted WO-06,
WO-06A, WO-06A.1 and WO-06A.2 together as the Log Draft Durability and Recovery
Correctness milestone on `progress` (`docs/reports/WO-06-OWNER-ACCEPTANCE.md`).
The record includes the owner-accepted limitations (committed adoption
transactions are not rolled back; the literal deferred-prompt `Not now`
sequence is unreachable and the reachable pending recovery-classification
refresh is tested instead; validation evidence is local with no CI result and
no R0 sensitivity baseline; Stage 5 `BroadcastChannel` remains excluded). The
acceptance does not change the LR series, does not authorize merge to `main`,
deployment, release, tagging, DNS, hosting or production security-configuration
changes, and creates no new `D-xx` decision.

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
   reminder and follow-up lifecycle, visual-state differentiation,
   medication-context guidance (withdrawn by the D-18 revision of 2026-12-22),
   twenty validated lifecycle examples, and the checker extensions that assert
   all of them.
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
13. **WO-03 (2026-12-18/19)** implemented Stages C–G on `progress`: IndexedDB
    schema v1, repository-backed app state, all five sections on the domain
    engine, export, import preview, full deletion, provisional markers,
    service worker/offline and verification. Import apply was left paused
    pending O-01. **WO-03A (2026-12-19)** completed O-01: merge by default,
    conflict choices, atomic apply, rejected records blocking apply, replace
    behind explicit destructive confirmation; schema v2 and honest deletion
    outcomes; permanent medical boundary D-26 with the required disclosures;
    portal dialog with inert background; content-hash service-worker version;
    update/offline/import e2e coverage; fresh screenshots and completion report.
    The owner retains acceptance; nothing is merged to `main`.
14. **WO-03C (2026-12-20)** remediated the independent WO-03 audit Low findings:
    import file-size limit enforced before reading or parsing (IR-02; 10 MB =
    10,485,760 bytes); unreviewed Insights signposting sentence removed pending
    D-18 (IR-03); first-use acknowledgement dismissed only after the IndexedDB
    preference write succeeds, with saving, error and retry states (IR-01);
    local-midnight refresh of today with DST-safe scheduling and deterministic
    tests (IR-04); newly quarantined records reported by normal reads and shown
    in Settings in the current session (IR-05); explicit same-date confirmation
    for recovery answers (IR-06); and the deletion result hardened to a
    discriminated union where terminal failure is never success (IR-OBS-07).
    Living documentation reconciled; historical WO-03A report got a dated
    correction note. Owner review pending; nothing merged to `main`.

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

### Workspace boundary (permanent)

The only authorized working directory for Gekkabijin is
`D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`. All Gekkabijin source
files, documentation, tests, reports, screenshots, temporary files, generated
assets, archives, checksums, manifests and delivery artifacts must stay inside
this directory. Never create Gekkabijin files in the parent directory, sibling
projects, user home, Desktop, Downloads, system temporary directories or
another workspace. Never use `..` or paths that escape the root, and never
extract archives outside it. Verify that a destination resolves inside the
root before writing. Use ignored subdirectories inside the workspace for
temporary files and delivery artifacts; final delivery files belong in
`deliveries/` inside this repository. If a tool cannot work inside the root,
stop and ask the owner. The complete permanent rule is in
[`AGENTS.md`](../AGENTS.md) at the repository root and applies to all future
Gekkabijin tasks and successor sessions.

## 3. How to run the prototype

```bash
npm ci                      # lockfile is the contract (Node >= 22; verified on v24)
npx playwright install chromium firefox webkit   # once; Chromium is ~126 MiB
npm run typecheck           # tsc -b (application sources)
npm run typecheck:tests     # tsc -p tsconfig.test.json (unit-test sources)
npm run test:unit           # Vitest unit suite (domain engine, storage, transfer, calendar states)
npm run build               # tsc -b && vite build (fills the precache list in dist/sw.js)
npm run preview             # serve the production build at http://localhost:4173
npm run test:e2e            # Playwright: app on 5173 and offline tests on the 4173 preview (CI=1 for verification runs)
npm run audit:stage-g       # WO-05 Stage G audit against dist/ with the shipped headers (run npm run build first)
node scripts/verify-spec-examples.mjs   # spec arithmetic + schema + eligibility checks
node scripts/verify-docs.mjs            # documentation consistency checks

# WO-03A verification screenshots (requires `npm run build` then a preview on 127.0.0.1:4173)
SCREENSHOT_URL=http://127.0.0.1:4173 npm run screenshots
```

The app keeps records in IndexedDB in this browser on this device; the
production service worker precaches the app shell for offline use and never
stores records. Browser storage is not automatically encrypted. Export,
merge-by-default import with conflict choices and atomic apply, explicit
replace confirmation and honest deletion outcomes are implemented. The
permanent medical boundary and required disclosures are recorded in
`docs/MEDICAL-BOUNDARY.md`. Security headers and CSP for the hosting layer are
in `public/_headers` (verified locally against the production build; not
active on any deployed origin until a deployment verifies the response).
Exact Stage G verification results and the evidence index are in
`docs/reports/WO-05-STAGE-G-REPORT.md` and
`docs/reports/WO-05-EVIDENCE-INDEX.md`; storage and offline behaviour are
described in `docs/STORAGE-AND-OFFLINE.md`.

## 4. Document map

See `docs/README.md` for the full documentation index. Summary:

| Path | Content |
|---|---|
| `README.md` | Public project overview and run instructions |
| `docs/ARCHITECTURE.md` | Verified baseline state, target layering, module disposition, policies |
| `docs/DOMAIN-MODEL.md` | Observations, classifications, boundary assertions, boundary precision, lifecycle states, eligibility matrix; the twelve scenarios |
| `docs/CALCULATION-SPEC.md` | Date semantics, eligibility, statistics, estimate rules, worked examples A–P |
| `docs/REMINDER-SPEC.md` | Boundary-confirmation questions, interaction-state model, reminder and follow-up lifecycle (timing, pacing, dismissal, notification independence; never writes records) |
| `docs/VISUAL-STATES.md` | Calendar visual states for the five record kinds, question surfaces, approximate-boundary display, accessibility requirements, accepted and implemented marker direction (O-06 resolved 2026-12-22) |
| `docs/HEALTH-GUIDANCE.md` | D-18 revised (2026-12-22): medication functionality removed; legacy read-only compatibility; non-medical identity |
| `docs/MEDICAL-BOUNDARY.md` | Permanent medical boundary (D-26, D-18 revised 2026-12-22), required general and forecast disclosures, removal of medication functionality, enforcement |
| `docs/LIFECYCLE-EXAMPLES.md` | The twenty validated lifecycle examples (LC-01…LC-20) and the twenty-four boundary-confirmation examples (BC-01…BC-24) with record sets, interaction answers and reminder eligibility |
| `docs/VALIDATION-SPEC.md` | Input boundaries, precision rules, duplicate rejection, import pipeline, conflict rules, error taxonomy |
| `docs/TEST-PLAN.md` | Status convention, verified baseline results, full planned case matrix |
| `docs/DECISIONS.md` | D-01…D-25 approved (D-19…D-25 accepted with Stage A under WO-01D, 2026-12-01), D-26 approved (WO-03A, 2026-12-19), D-18 revised (2026-12-22), carried-forward approvals, open decisions (O-01, O-06 and O-07 resolved) |
| `docs/ASSETS.md` | Asset inventory: artwork, icons, screenshots, fonts, licences |
| `docs/STORAGE-AND-OFFLINE.md` | Implemented local storage, export/import format and status, service-worker and offline behaviour, security headers and CSP |
| `public/_headers` | Hosting security headers (CSP without `unsafe-eval`/`unsafe-inline`/wildcards, `nosniff`, `no-referrer`, `Permissions-Policy`, frame restriction, HSTS); verified locally only until deployment |
| `docs/reports/WO-05-STAGE-G-REPORT.md` | WO-05 Stage G production audit report: findings, audit results, verification matrix, limitations |
| `docs/reports/WO-05-EVIDENCE-INDEX.md` | WO-05 evidence artifacts, reproduction steps and review package contents |
| `docs/reports/WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md` | WO-05A corrective report: independent audit findings AUD-01, AUD-02 and AUD-04 closed, tests, verification matrix, archive provenance and remaining limitations |
| `docs/reports/WO-05A-OWNER-ACCEPTANCE.md` | Owner acceptance of WO-05A (2026-12-25): WO-05A accepted, IA-01 closed through WO-05A.1, IA-02 to IA-04 informational, LR-01 to LR-05 handled under WO-05B |
| `docs/LAUNCH-READINESS.md` | The living register for LR-01 to LR-05: evidence, dispositions, residual risks, owner decisions, reopening triggers and the deployment-time header verification procedure |
| `docs/reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md` | WO-05B report: Firefox/WebKit full-suite results, WebKit compatibility correction, device/screen-reader limitations, HSTS gate and verification matrix |
| `docs/reports/WO-05B-OWNER-ACCEPTANCE.md` | Owner acceptance of WO-05B (2026-12-25): LR-01 and LR-02 closed as verified, LR-03 and LR-04 preview-stage residual risk accepted (not tested), LR-05 deferred deployment-acceptance gate |
| `docs/reports/WO-05B-OWNER-ACCEPTANCE-PUBLICATION-REPORT.md` | Publication report for the WO-05B owner acceptance record: files, commits, verification commands and publication state |
| `docs/reports/POST-WO-05B-NEXT-WORK-ORDER-ASSESSMENT.md` | Post-WO-05B assessment: state, drift and recommendation for WO-06 (recommendation only) |
| `docs/reports/WO-05C-DOCUMENTATION-RECONCILIATION-REPORT.md` | WO-05C report: living-document reconciliation after WO-05B |
| `docs/reports/WO-06-OWNER-DECISIONS.md` | WO-06 owner-decision record: the decisions authorized in the WO-06 work order (R1 design, local unencrypted drafts, explicit recovery, no BroadcastChannel, v3 downgrade limitation) |
| `docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md` | WO-06 implementation completion report: stages, commits, schema v3, protocol, session lifecycle, verification results, limitations and deferred items |
| `docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md` | WO-06A follow-up report: pending-debounce races, deferred-Save UI barrier, fresh-record recovery classification and long-lived-tab regression, verification results and limitations |
| `docs/reports/WO-06A.1-IMPLEMENTATION-COMPLETION-REPORT.md` | WO-06A.1 corrective report: saved-record review read-error state (no stale fallback), async recovery fencing and operation-generation audit, deterministic race tests, verification results and limitations |
| `docs/reports/WO-06A.2-IMPLEMENTATION-COMPLETION-REPORT.md` | WO-06A.2 corrective report: recovery dismissal and cancellation fencing, dismissal-path matrix, adoption-in-progress transaction behaviour, deterministic route/newer-action tests, verification results and limitations |
| `docs/reports/WO-06-OWNER-ACCEPTANCE.md` | Authoritative owner acceptance record (2026-12-30): WO-06, WO-06A, WO-06A.1 and WO-06A.2 accepted together as the Log Draft Durability and Recovery Correctness milestone; accepted scope, limitations, LR separation and authority limits |
| `docs/reports/WO-06-OWNER-ACCEPTANCE-PUBLICATION-REPORT.md` | Publication report for the WO-06 owner acceptance record: starting refs, files, commits, validation results and publication state |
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
11. There is no medication functionality (D-18 revised 2026-12-22,
    `docs/HEALTH-GUIDANCE.md` §1). Do not add medication fields, prompts or
    guidance back; no replacement field captures medication information. A
    legacy stored value is read-only and never displayed or used.
12. Keep the permanent medical boundary (D-26, `docs/MEDICAL-BOUNDARY.md`):
    Gekkabijin is a private personal journal, not a medical app or
    medical-advisory service. Never add medical advice,
    diagnosis, treatment recommendations, clinical interpretation, health or
    risk assessments, fertility guarantees, pregnancy detection, reassurance,
    warnings or clinically validated claims. Never state or imply that the
    product is medically reviewed or medically validated. Keep the required
    general and forecast disclosures beside the relevant surfaces.

## 7. Current known defects and open items to carry

- Two sources of truth: resolved — `AppState` reads from the repository and
  the demo data, demo selectors and demo notice were removed in WO-03.
- Estimate anchoring, duration including the open period, typical-length
  preference: resolved by the domain engine and the real interface; no
  typical-length control exists.
- Invalid date parsing: the UI and repository use the validating `LocalDate`;
  `src/lib/dateUtils.ts` is presentation formatting only.
- Calendar overflow at 320 px and dialog focus handling: addressed in the
  WO-03 interface (`Dialog` traps focus and marks the background inert); the
  e2e suite checks 320 px overflow on all five sections.
- Import apply (O-01): resolved 2026-12-19 under WO-03A — merge by default,
  explicit conflict choices, atomic apply, rejected records block apply,
  replacement behind explicit destructive confirmation; covered by unit and
  e2e tests. WO-03A-B corrected the IndexedDB deletion lifecycle: a blocked
  deletion keeps the same request pending and finishes automatically when
  other open connections close; a failed request reports failure and offers a
  working retry without relying on the closed original connection. The status
  and retry flows are covered by unit and e2e tests.
- WO-03A closed the WO-03 dialog gaps: `Dialog` now renders in a portal,
  marks other body children inert, uses unique `useId` ids and restores focus.
- Previously open owner items are closed (2026-12-22, WO-04): **O-06** marker
  artwork and wording accepted (existing work reused, mechanically verified);
  **O-07** approved decision implemented and verified (approximate dates are
  retained and calculation-inert); **D-18** revised (explicitly non-medical
  identity, medication functionality removed, legacy values read-only).
- WO-05 Stage G (2026-12-22) corrected five findings: missing hosting
  security-header configuration (`public/_headers` added); a service-worker
  update reloading over an unsaved daily-log draft (draft tracking and a
  confirmation dialog added); dark-theme text contrast on the active nav
  description and future calendar day numbers; an unsupported
  `Permissions-Policy` feature token; and CSS title-casing of user notes and
  reminder sentences. All have regression coverage except the header token,
  which is covered by the zero-warning audit result. Automated axe now reports
  zero violations across 31 states; responsive checks report zero horizontal
  overflow at nine widths in light and dark.
- WO-05A (2026-12-23) closed the independent audit's actionable findings:
  remaining user-text letter-case paths (Today Recent activity custom symptoms,
  Calendar date detail, Insights symptom patterns, Log custom-symptom chips);
  silent loss of an unsaved Log draft on section navigation, Close and date
  changes (central in-app confirmation with Keep editing / Discard draft and
  continue, plus browser history); and the accessibility/responsive evidence
  gaps (four calendar date-detail axe states and 320 px update-dialog checks in
  both themes). The draft guard covers in-app transitions only: refresh, tab
  closure, browser crash and process termination can still discard an unsaved
  in-memory draft; WO-06 later added durable local drafts (schema v3), so the
  last committed draft survives refresh, tab closure and crash, while edits in
  the debounce window, storage eviction, cleared data and private windows can
  still lose drafts.
- Launch-readiness items LR-01 to LR-05 are tracked in
  [LAUNCH-READINESS.md](LAUNCH-READINESS.md) (WO-05B, 2026-12-25; owner
  acceptance recorded in `docs/reports/WO-05B-OWNER-ACCEPTANCE.md`): LR-01
  Firefox and LR-02 WebKit are **CLOSED — VERIFIED** by full-suite runs
  (WebKit engine verification only, not physical iOS Safari); LR-03
  real-device testing and LR-04 manual screen-reader testing were not
  performed and are **PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY OWNER** for the
  preview stage only (still required before broader public release); LR-05
  production security-header verification is **DEFERRED —
  DEPLOYMENT-ACCEPTANCE GATE**. Automated accessibility checks do not establish
  complete WCAG 2.2 AA conformity. The production headers are configured and
  verified locally only. WO-05 verification screenshots are in
  `docs/screenshots/wo05/`; the older baseline and WO-03A screenshots are
  retained as historical evidence.

## 8. Recommended next stage (requires a new work order)

WO-05 Stage G, WO-05A and WO-05B are delivered on `progress`. The product owner
accepted WO-05A on 2026-12-25 and accepted WO-05B (with all five
launch-readiness dispositions) on 2026-12-25
(`docs/reports/WO-05B-OWNER-ACCEPTANCE.md`); see
[LAUNCH-READINESS.md](LAUNCH-READINESS.md): LR-01 Firefox and LR-02 WebKit are
**CLOSED — VERIFIED**; LR-03 real-device testing and LR-04 manual screen-reader
testing are **PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY OWNER** (not tested;
still required before broader public release); LR-05 deployment and production
security-header verification is **DEFERRED — DEPLOYMENT-ACCEPTANCE GATE** that
reopens when a production origin is selected and deployment preparation is
authorized (D-11 hosting direction). WO-06 Log draft durability (R1 design) and
the WO-06A, WO-06A.1 and WO-06A.2 follow-ups were implemented on `progress`
under issued work orders and accepted by the product owner on 2026-12-30 as the
Log Draft Durability and Recovery Correctness milestone
(`docs/reports/WO-06-OWNER-ACCEPTANCE.md`). Stage 5 (`BroadcastChannel`) is
excluded. LR-03 and LR-04 owner testing is deferred until a genuinely
ready-to-test prototype is available and is not a current implementation task;
they remain unperformed and unverified, required before broader public release
(and LR-04 before any WCAG 2.2 AA conformity claim). LR-05 remains a separate
deployment-acceptance gate. The milestone acceptance does not authorize merge
to `main`, deployment, release, tagging, DNS, hosting or production
security-configuration changes. Future stages begin only with an explicit work
order. Nothing is merged to `main`.
