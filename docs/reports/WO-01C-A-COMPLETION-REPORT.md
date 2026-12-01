# WO-01C-A — Completion Report: BC-19 Conflict-State Consistency Correction

**Project:** Gekkabijin (月下美人) — The Beauty Under the Moon — A private cycle journal
**Work order:** WO-01C-A — resolve the BC-19 contradiction identified during the independent review of WO-01C (a recovered start inside an already completed period must not be re-paired before the user resolves the conflict)
**Prepared by:** the WO-01C-A correction session (technical lead role)
**Date:** 2026-12-01
**Status:** WO-01C-A work complete on `progress`; documentation/specification/checker correction only. Decisions D-19…D-25 remain **proposed, not accepted**; WO-01 acceptance is not implied; Stage B remains locked.

---

## A. Execution summary

| Item | Value |
|---|---|
| Work order and scope | WO-01C-A: correct lifecycle example BC-19 and any affected normative wording, machine-checkable example and checker so the domain model, validation rules, calculation rules, interaction states, examples and automated specification checks describe one consistent lifecycle. Documentation, domain specifications, machine-checkable examples and verification only — no application implementation, no new policy, no new resolution option |
| Starting commit (`progress`) | `3787052` — WO-01C WP7 (verified identical to the published remote tip before work began: remote `progress` = `378705291807c4eb6a111b1fc86cabf6a2144383`, remote `main` = `cf8435d0159c8b0ad77649bfc01f4e48ba9b3602`, working tree clean) |
| Final commit | The tip commit of this work order (this report is part of it; a commit cannot contain its own hash). The SHA is the published `progress` tip after the push and is recorded in the delivery summary |
| Files modified | `docs/LIFECYCLE-EXAMPLES.md`, `docs/VALIDATION-SPEC.md`, `docs/DOMAIN-MODEL.md`, `docs/CALCULATION-SPEC.md`, `docs/TEST-PLAN.md`, `docs/DECISIONS.md` (D-24 wording clarification only), `docs/HANDOFF.md`, `docs/README.md`, `docs/future-plan/PROGRESS-LOG.md`, `scripts/verify-spec-examples.mjs`, `scripts/verify-docs.mjs` |
| Files added | `docs/reports/WO-01C-A-COMPLETION-REPORT.md` (this file); `docs/evidence/wo01ca-spec-checker-last-run.txt` (the full 1119-check output of this run) |
| Files removed | None |
| Application source touched | **None.** No file under `src/`, `tests/`, `public/`, and no `package.json`, `package-lock.json`, `LICENSE`, `index.html`, `tsconfig.json`, `vite.config.ts` or `playwright.config.ts` was modified (verified by the git scope review in §G; the lockfile SHA-256 is unchanged) |
| Branches changed | **`progress` only.** `main` was not modified, not pushed to, and `progress` was not merged into it. No force-push, no history rewrite, no branch creation or deletion |

## B. The contradiction identified (WP-1)

The independent review of WO-01C found that BC-19's derived-state description
re-paired an existing end with a recovered start **before** the conflict had
been resolved, contradicting the published conflict-handling rules.

**The offending wording** — `docs/LIFECYCLE-EXAMPLES.md` BC-19, "Derived
(step 2)" (WO-01C edition):

> "the affected periods are flagged `conflicted`: the original period (now
> re-paired so that the end 2026-09-24 closes the recovered start 2026-09-23,
> forming 2026-09-23 → 2026-09-24) and the start 2026-09-21 (now open)."

**The machine-checkable mirror** — `scripts/verify-spec-examples.mjs`, BC-19:

> `check('the re-paired periods: the end closes the recovered start; the
> original start is left open', …)` asserting the completed period
> `{2026-09-23 → 2026-09-24, 2 days}` and the open start `2026-09-21` as the
> derived unresolved state.

**The normative rules both contradicted:**

- `docs/DOMAIN-MODEL.md` §4.2: relationship conflicts are "flagged … **never
  silently re-paired, moved or discarded** (D-24, proposed)".
- `docs/VALIDATION-SPEC.md` §6 (recovered-start rule): "the original start is
  **never silently moved or deleted**".
- `docs/DECISIONS.md` D-24 and the rejected-alternatives register: silent
  re-pairing to resolve a conflicting relationship is **rejected**.
- `docs/CALCULATION-SPEC.md` §5.5: the estimate anchor is "never a pending or
  **conflicted** one".
- BC-19's own "Excluded" line: "the recovered start anchors nothing while
  flagged" — while the "Derived" line had the existing end re-paired to it.

The pre-resolution state, precisely: a completed period 2026-09-21 →
2026-09-24 (start and end assertions on menstrual-classified observations)
exists; the user answers a recovery question with the exact start date
2026-09-23, strictly inside that period; the assertion is written to the
2026-09-23 record. The expected post-resolution transition: the user
explicitly resolves (correct the recovered date, remove the assertion, or
reclassify — the three options already documented in `docs/VALIDATION-SPEC.md`
§6), after which the affected records may be reassociated and every derived
value recomputes.

The published statistical values of the unresolved state were already correct
(durations [4, 4, 3, 4]; intervals [28, 28, 28]; estimate window and centre
2026-09-21, anchor 2026-08-24); only the **pairing semantics** and their
machine-checkable mirror were wrong. No example value changes as a result of
this correction.

## C. The corrected unresolved-conflict semantics (WP-2, WP-3)

BC-19 now describes, and the specifications now state, one consistent
lifecycle:

**Before resolution** (conflict detected, unresolved):

- The original start and end observations are retained; the recovered start
  assertion is retained with its provenance (`menstrualStart: true` on the
  2026-09-23 record).
- The original pairing is **preserved** (`docs/DOMAIN-MODEL.md` §4.2): the end
  2026-09-24 continues to close the original start 2026-09-21. Detection never
  re-pairs the end to the recovered start, never leaves 2026-09-21 open, and
  never forms 2026-09-23 → 2026-09-24.
- The affected completed-period association and the recovered assertion are
  flagged `conflicted`.
- The affected pairing is excluded from duration statistics (durations remain
  [4, 4, 3, 4]); the intervals anchored at the flagged starts (2026-09-21,
  2026-09-23) are excluded from the estimate window; the estimate is computed
  from BASE's four starts (intervals [28, 28, 28]; window 2026-09-21 to
  2026-09-21, centre 2026-09-21, anchor 2026-08-24).
- The recovered start anchors nothing: no interval, no cycle-day change (on
  2026-09-25 the cycle day is 5, anchored at 2026-09-21 exactly as before the
  recovery — not day 3 from the recovered date), no estimate influence
  (`docs/CALCULATION-SPEC.md` §4 step 1).
- Detection, flagging, user resolution and recalculation are distinct
  operations: no validation or calculation routine resolves the conflict as a
  side effect, and the stored records are unchanged by any derivation.
- While unresolved, the conflict-resolution prompt takes precedence at every
  relevant event (§3.4 priority 1) and no generic boundary question is
  presented for the affected periods (P4).

**After explicit resolution** (step 3 of the example): the user selects one of
the three existing options; the example demonstrates "remove the recovered
assertion" (an explicit correction per `docs/DOMAIN-MODEL.md` §8; the
2026-09-23 observation and its journal content are kept — provenance and
observations preserved). The conflict clears and every derived value recomputes
from the resolved records: the completed period 2026-09-21 → 2026-09-24
(4 days) re-enters duration statistics (durations [4, 4, 3, 4, 4]); eligible
starts are BASE's four plus 2026-09-21 (intervals [28, 28, 28, 28]; mean 28,
range 28–28 per `docs/CALCULATION-SPEC.md` §5.2); the estimate recomputes
anchored at 2026-09-21 (window 2026-10-19 to 2026-10-19, centre 2026-10-19).
The other two options recalculate likewise from whichever records they leave in
force; none is selected for the user.

No new resolution option, data structure, user interaction or product policy
was introduced; the existing specification could express the required state
once the contradictory wording and assertion were corrected.

## D. Checker changes and assertions (WP-4)

`scripts/verify-spec-examples.mjs`:

- **New helper** `pairingWithoutStarts(records, excludedStarts)` — the
  unresolved-conflict derivation view, symmetric to the existing
  `pairingWithoutEnds` (the `ASSOCIATION_AMBIGUOUS` mirror): the recovered
  start assertion is held calculation-inert for the pairing, so the original
  completed-period pairing is preserved. The view never mutates records and
  disappears when the user resolves the conflict.
- **BC-19 rewritten** as a three-step example (detection → unresolved state →
  explicit resolution). New or revised assertions enforce:

| # | Invariant asserted (work order WP-4 list) |
|---|---|
| 1 | A recovered start strictly inside an existing completed period triggers conflict detection (`recoveredStartInsidePeriod`) |
| 2 | Conflict detection preserves the original associations: the end still closes the original start (`endPairingTarget` = 2026-09-21; completed period 2026-09-21 → 2026-09-24, 4 days) |
| 3 | Conflict detection does not re-pair: no period 2026-09-23 → 2026-09-24 forms and no start is left open |
| 4 | The recovered start is not an eligible cycle anchor while unresolved (intervals [28, 28, 28]; cycle day 5 on 2026-09-25 — unchanged, not day 3) |
| 5 | The unresolved affected pairing is excluded from duration statistics (durations [4, 4, 3, 4]) |
| 6 | Unresolved conflict detection changes no cycle interval or estimate through the conflicted assertions (estimate from BASE's four starts; window/centre 2026-09-21; anchor 2026-08-24) |
| 7 | No routine resolves the conflict as a side effect: the derivation is read-only; the recovered assertion is still stored after every derivation |
| 8 | While unresolved, no generic boundary question is presented (no relevant open period; the conflict-resolution prompt takes the event — §3.4 priority 1) |
| 9 | An explicit valid user resolution permits recalculation: after removing the assertion, durations [4, 4, 3, 4, 4], intervals [28, 28, 28, 28], estimate mean-and-min-max anchored at 2026-09-21 (window/centre 2026-10-19) |
| 10 | The resolved result follows the existing domain and calculation rules (schema-valid records; the §4.2 pairing; §5.2 mean + min–max for four intervals) |
| 11 | Existing observations and provenance are preserved: the 2026-09-23 observation and journal content are kept; only the assertion is removed; the original start/end assertions are retained at every step |

The removed assertion `the re-paired periods: the end closes the recovered
start; the original start is left open` is replaced by assertions 2 and 3
(its exact negation). `docs/TEST-PLAN.md` gains case **CC-21** (the
unresolved-conflict pairing invariants) and the BC-19 boundary-case row now
describes the preserved pairing and the explicit-resolution transition.

`scripts/verify-docs.mjs`: the required-deliverables list gains this report;
the TEST-PLAN expectations gain `CC-21` and the `§2e` verification record.

## E. Verification (work order §7)

All commands were run in the repository after the correction was applied
(2026-12-01; Node v24.22.3, npm 11.19.1, git 2.47.3, Linux; Playwright 1.65.1
with the Chromium headless shell, build v1255 / Chrome 159.0.8154.6). Full
checker output preserved as
`docs/evidence/wo01ca-spec-checker-last-run.txt`:

| # | Command | Result and exit code |
|---|---|---|
| 1 | `npm ci` | **Exit 0**; lockfile SHA-256 unchanged (`d8494559…b625`) |
| 2 | `npm run typecheck` | **Exit 0**, no diagnostics |
| 3 | `npm run build` | **Exit 0** (clean `dist/`); 612 KB; JS 193.84 kB (60.32 gzip); CSS 31.26 kB (6.18 gzip) — identical to the recorded baseline sizes |
| 4 | `npx playwright install chromium` | **Exit 0** (headless shell build v1255) |
| 5 | `npm run test:e2e` | **12 / 12 passed** in 24.3 s (6 cases × desktop/mobile Chromium; includes axe zero-violation checks and the zero-external-request check) |
| 6 | `node scripts/verify-spec-examples.mjs` | **1119 / 1119 checks passed** (up from 1091), exit 0 — all previously passing material unchanged plus the rewritten BC-19 section and the `pairingWithoutStarts` helper; zero FAIL lines |
| 7 | `node scripts/verify-docs.mjs` | **All checks passed, exit 0** — 27 required documents (including this report), 18 asset files and 20 living documents verified (content, links, terminology, decision IDs D-01…D-25, open item O-07, twenty LC and twenty-four BC example headers, placeholder scan) |
| 8 | Git scope review | `git diff --name-only 3787052 <tip>` lists only files under `docs/` and the two documentation checkers under `scripts/`; **no application source or package/configuration file changed**; working tree clean after the commit |
| 9 | Lockfile | SHA-256 `d8494559…b625` before and after — unchanged |
| 10 | Secrets scan | No token, credential or secret appears in any changed file, commit, report, log or archive (the push used the owner-supplied credential over HTTPS without echoing it) |

Specification checks versus application regression tests (distinguished as
required): checks 6–7 verify the **specifications** — the domain schema, the
pairing and conflict rules, the question derivation and interaction state, the
examples — using the checkers' executable mirror. Checks 1–5 are **application
regression evidence**: they confirm the prototype still builds and passes its
suite unchanged; they are not evidence that conflict handling is implemented
(WO-01C-A authorizes no implementation). Not performed, stated honestly:
real-device, screen-reader, cross-browser and notification-channel testing;
the e2e suite ran once (retries: 0); mobile projects ran in desktop Chromium
with a mobile viewport.

## F. GitHub publication (work order §8)

| Item | Value |
|---|---|
| Branch | `progress` (normal fast-forward push of the WO-01C-A commit; no force-push) |
| `main` | **Not modified, not pushed to; no merge of `progress` into `main`**; remote `main` re-verified at `cf8435d0159c8b0ad77649bfc01f4e48ba9b3602` after the push |
| History | No rewrite, no deletion, no branch creation; the commit extends the published history |
| Push verification | After pushing, the remote refs were re-fetched; the remote `progress` tip matches the intended commit (identical SHA and tree); the local branch tracks it and the worktree is clean |
| Credentials | No token or secret appears in any source file, document, report, commit or archive; the push authenticated over HTTPS with the owner-supplied credential, which is not stored in the repository, its remote URL, or the delivered archive |

## G. Scope confirmation

- No React, TypeScript, CSS, HTML or application-source change (`src/`
  untouched; `git diff --name-only 3787052 <tip>` proves it).
- No persistence, import/export, service-worker, UI or visual work.
- No change to the start/end confirmation interaction policy, reminder timing
  or notification behaviour, the minimum cycle-history requirement, the
  estimation formula, exact-versus-approximate semantics, or the
  menstrual/non-menstrual classification.
- **D-19 through D-25 remain proposed and unaccepted**; their statuses in
  `docs/DECISIONS.md` are unchanged ("Proposed", now annotated "clarified by
  WO-01C-A" for D-24 — a wording clarification consistent with the published
  "never silently repaired" rule, not an acceptance or policy change).
- No unrelated refactoring, cleanup or redesign; no new product feature or
  roadmap expansion; no Stage B work; no WO-01 acceptance; no merge, release
  or publication to `main`.

## H. Outstanding limitations and open issues

- The two alternative resolution paths of BC-19 (correct the recovered date,
  reclassify the observation) are specified and referenced but not exercised
  as full step-3 walkthroughs; they recalculate by the same rules, and adding
  walkthroughs would expand the example set beyond the corrective scope (left
  as an option for a future work order).
- BC-18 (a recovered end creating overlapping periods) retains its published
  presentation — both resulting periods flagged and excluded — and was
  intentionally not restructured: the WO-01C-A authorization is the BC-19
  correction only; the interaction between its wording and the
  preserved-pairing rule is recorded here as an observation, not a defect: in
  BC-18 the pairing change arises from the *new end assertion* the user
  supplied, and the conflict flagging (both periods excluded) is what the
  published rule requires. No change was needed; none was made.
- The cycle-day anchor while a conflict is open is specified conservatively
  (the anchor that preceded the conflict is preserved; the conflicted
  recovered assertion never anchors) — exactly the work order's baseline; any
  broader rule for *all* flagged starts and the cycle day remains an owner
  decision if ever needed, documented here rather than silently assumed.
- O-01, O-05, O-06 and O-07 remain the open items carried from WO-01C; nothing
  in this correction changes them.

Stage B remains unauthorized: no implementation, persistence, service worker,
question, notification or UI work was started, and none may begin until the
owner accepts Stage A (with the WO-01A, WO-01B, WO-01C and WO-01C-A
corrections) and issues a new work order.
