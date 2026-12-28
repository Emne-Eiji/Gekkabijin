# WO-06 — Log Draft Durability: Implementation Completion Report

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-06 — Log Draft Durability Implementation (authorized 2026-12-27)
**Design authority:** `docs/reports/WO-06D-LOG-DRAFT-DURABILITY-DESIGN.md`, Revision R1, commit `e5ee41eb1fb7093d85548228166b6a8884868846`
**Branch:** `progress` (published by ordinary fast-forward to `origin/progress`)
**Stable branch:** `main`, unchanged at `f798030b98231e469da8209d4882f5f701f78a28`
**Owner decisions authorized:** `docs/reports/WO-06-OWNER-DECISIONS.md`
**Status:** Implementation complete and agent-verified; **awaits owner review and acceptance**. Owner acceptance is not claimed.

> **Follow-up (WO-06A, 2026-12-28):** a narrow owner-authorized follow-up closes
> the verification and recovery-freshness gaps identified in the independent
> review (pending-debounce Save and Discard races, deferred-Save UI barrier,
> authoritative saved-record refresh before recovery classification). It is
> recorded in `docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md`. This
> original WO-06 report is preserved as historical record; the R1 protocol,
> schema and debounce are unchanged by the follow-up.

---

## 1. Baseline and governance

- Verified baseline: `progress` = `e5ee41eb1fb7093d85548228166b6a8884868846`; `main` = `f798030b98231e469da8209d4882f5f701f78a28`; working tree clean.
- All work is on `progress`. No force push, rebase, history rewrite, reset, merge into `main`, tag, release, deployment, hosting, DNS or security-header change occurred.
- No new dependency, domain-rule change, export/import format change, CSP change, service-worker change, backend, account, analytics, telemetry, encryption, automatic expiry, persistent-storage request or `BroadcastChannel` was added.
- Stage 5 (optional `BroadcastChannel` cross-tab notification) is excluded by the work order.

## 2. Stages and commits

| Stage | Content | Commit |
|---|---|---|
| Baseline | R1 design on `progress` | `e5ee41eb1fb7093d85548228166b6a8884868846` |
| Stage 1 | Draft contract, validation and signature helpers | `8e32643` |
| Stage 2 | Schema v3 and transactional repository protocol | `e0cde7c` |
| Stage 3 | Session controller, autosave, finalization and successor generation | `d2e9f66` |
| Stage 4 | Recovery, conflict, deletion and privacy UX, audit additions and E2E tests | `f450519` |
| Stage 4 follow-up | E2E per-test wall-clock budget (60 s) for multi-window WebKit under parallel load; no assertion change | `2479f29` |
| Stage 6 | Living documentation, owner-decision record and this completion report | The commit that adds this report (the WO-06 documentation commit; its SHA is reported in the final response and is the `progress` remote head after publication) |

## 3. Files changed

**Stage 1 (`8e32643`):** `src/storage/draftContract.ts` (new), `src/data/recordDraft.ts`, `src/features/log/LogScreen.tsx` (local signature alias), `tests/unit/draftContract.test.ts` (new).

**Stage 2 (`e0cde7c`):** `src/storage/schema.ts`, `src/storage/contract.ts`, `src/storage/draftContract.ts`, `src/storage/indexedDbRepository.ts`, `src/app/initialLoad.ts`, `src/app/AppState.tsx` (draft state and wrappers), `tests/unit/draftProtocol.test.ts` (new), `tests/unit/storage.test.ts` (expectations adjusted for schema v3 and `draftsCleared`).

**Stage 3 (`d2e9f66`):** `src/app/logDraftSession.ts` (new), `tests/unit/logDraftSession.test.ts` (new).

**Stage 4 (`f450519`):** `src/app/AppState.tsx`, `src/app/logDraftSession.ts` (pre-known conflict still lets the repository decide `DRAFT_CONFLICT` versus `RECORD_CONFLICT`), `src/components/layout/AppShell.tsx`, `src/features/log/LogScreen.tsx`, `src/features/log/LogRecoveryDialog.tsx` (new), `src/features/settings/DataManagementPanel.tsx`, `src/features/settings/PrivacyPanel.tsx`, `src/styles/components.css`, `scripts/audit-wo05.mjs`, `tests/e2e/draft-durability.spec.ts` (new). Follow-up `2479f29`: `tests/e2e/draft-durability.spec.ts`.

**Stage 6:** `README.md`, `PROGRESS.md`, `docs/README.md`, `docs/ARCHITECTURE.md`, `docs/STORAGE-AND-OFFLINE.md`, `docs/TEST-PLAN.md`, `docs/HANDOFF.md`, `docs/future-plan/PRODUCT-ROADMAP.md`, `docs/future-plan/PROGRESS-LOG.md`, `docs/reports/WO-06-OWNER-DECISIONS.md` (new), `docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md` (new). `docs/DECISIONS.md` was not changed: no new formal `D-xx` decision is created; the authorized decisions are recorded in the owner-decision record.

## 4. Schema and migration details

- Database `gekkabijin`, `SCHEMA_VERSION = 3`.
- New stores: `drafts` (keyPath `date`) and `draftMeta` (keyPath `key`).
- `drafts` rows: active row (`state: 'active'`, date, draft content, base snapshot `{recordExists, recordUpdatedAt, recordSignature}`, monotonic `revision`, random `ownerToken`, diagnostic `ownerSessionId`, `updatedAt`) or cleared tombstone (`state: 'cleared'`, date, `revision`, `clearedAt` only, no draft content).
- `draftMeta`: one row key `meta` with `formatVersion` and the random database `epoch`.
- Migration 1 and 2 are unchanged. Migration 3 creates both stores and seeds the epoch inside the active versionchange transaction using the injected `randomId` generator. A migration failure aborts the versionchange transaction, leaving the prior version and data unchanged (`onError` maps it to `STORAGE_MIGRATION_FAILED`). Missing or corrupt meta rows fail closed; ordinary operations never silently mint an epoch.
- Existing records, preferences and quarantine behaviour remain unchanged.
- Absent-record base representation is explicit: `DraftBaseSnapshot` uses `recordExists: false` with `recordUpdatedAt: null` and `recordSignature: null`; it never equals an existing blank record.

## 5. Final concurrency and fencing implementation

- `DraftFence = {date, epoch, expectedRevision, ownerToken}`.
- All conditional repository operations run in one IndexedDB `readwrite` transaction that includes every store they read or write: `loadDrafts`, `getDraft`, `putDraft`, `adoptDraft`, `discardDraft`, `discardInvalidDraft`, `saveRecordAndClearDraft`, `overwriteRecordAndClearDraft`.
- Checks compare database epoch, per-date monotonic revision and exact owner token. Any failed check leaves every participating store unchanged. No timestamp decides a winner.
- `DRAFT_CONFLICT` (slot changed) and `RECORD_CONFLICT` (saved record changed measured by content signature) are distinct. Explicit overwrite uses the observed saved-record content signature and exact draft fence in one transaction. `saveRecordAndClearDraft` checks the record base and the fence before writing the record and the cleared tombstone atomically.
- `deleteRecord` includes records, drafts and draftMeta in one transaction and writes a cleared tombstone that fences stale writers, including writers whose first debounce has not committed; other dates are preserved.
- `replaceAll` and import replace clear all draft slots and regenerate the epoch in one transaction; import merge preserves draft slots and the epoch. `deleteEverything` clears records, preferences, drafts and tombstones, writes a new epoch in the clear transaction, reports `draftsCleared`, and keeps the existing tracked deletion lifecycle (blocked/failed/deleted truthfully reported).

## 6. Save, Discard, recovery and deletion behaviour

- **Autosave:** trailing 500 ms debounce, one timer, one serialized queue, no write when clean, no overlapping writes per controller; successful write advances the fence; `DRAFT_CONFLICT` suspends autosave without a retry loop; storage failure keeps in-memory text and dirty state; `visibilitychange` flush is best effort; `beforeunload` warns only.
- **Save:** explicit Save record validates as a `DayRecord`, enters finalizing, cancels the timer, drains the queue, uses the latest valid fence in one atomic record + cleared tombstone transaction. Failure preserves in-memory content and shows the error/conflict without performing a requested transition.
- **Discard / clean reversion / transitions / update confirmation:** all use the session finalization sequence and conditional discard. The update confirmation ("Discard draft and update") awaits successful finalization before applying the update; failure is reported and the update does not run.
- **Startup recovery:** startup list shows dates only (no content hints), only when drafts exist; unreadable rows are listed separately with a plain-word reason and are discard-only; "Not now" closes the list; "Review draft" opens the Log for that date. When startup drafts exist, section content mounts only after the startup list is resolved, preventing stacked dialogs.
- **Per-date recovery:** freshly reads the slot; an active slot blocks editing until resolved. Restore adopts ownership transactionally; Discard adopts then conditionally discards; Not now leaves the slot untouched and the date read-only with a "Review draft" action; an adoption conflict re-reads and refreshes the prompt, never silently adopts. Recovery never writes a `DayRecord`.
- **Saved-record conflict:** the prompt distinguishes a changed saved record ("Saved record changed"); the overwrite dialog ("This day was changed in another window") states what will happen and offers Cancel, Review saved record and Overwrite with my draft.
- **Draft conflict:** autosave stops, in-memory text is kept, status states that edits are in this window only and not stored, and offers Review latest draft / Reload this date; replacing local edits requires an explicit user action.
- **Invalid draft:** date and plain-word reason shown; never loaded, deleted or repaired silently; discard only when the observed invalid fingerprint still matches.
- **Privacy:** drafts are local, unencrypted, have no automatic expiry, are excluded from export and import, and full deletion clears all draft content and slots. Privacy panel and Data management wording updated.

## 7. Successor-session lifecycle after Save (work order §3A)

Option 1 was chosen and documented in code comments and tests: an explicit new-generation reset inside `LogDraftSession` (`beginSuccessor`) after successful Save or clean-reversion discard.

- The old generation number is incremented, permanently fencing it from UI callbacks and persistence.
- A new random `sessionId` is issued; the fence becomes `{expectedRevision: returnedTombstoneRevision, ownerToken: null}` with the current epoch; status becomes `ready`.
- Callbacks capture the generation and ignore mismatches; delayed completions from the old generation cannot update React state or the new controller; the ended controller never schedules writes.
- A subsequent edit creates a new active draft at `revision + 1` with a fresh owner token.
- Covered by unit tests L-01…L-12 (including save → continue editing → new draft, old generation cannot write, old completion ignored, exact tombstone revision/epoch) and E2E tests (e.g. D-02, D-12, D-13, D-16).

## 8. Deterministic random-ID injection (work order §3B)

- One generator interface is used by production and tests: repository option `randomId?: () => string` defaulting to `secureRandomId` (`crypto.randomUUID`, then `crypto.getRandomValues` UUID v4; otherwise throws). No `Math.random()` fallback exists.
- Migrations receive `context.randomId`; `runMigrations(db, from, to, randomId)` uses the same generator in production and tests. Migration 3 seeds the epoch with it inside the versionchange transaction; bulk epoch regeneration uses the same generator; owner tokens for create/adoption come from the same default or injected generator.
- Tests cover deterministic fresh install epoch, v1 → v3 and v2 → v3 epoch seeding, atomic migration failure leaving prior version/data unchanged, fail-closed missing/corrupt meta (no silent epoch minting), and bulk epoch regeneration using the injected generator.

## 9. Verification results (all agent-run locally on Windows, Git Bash; Node v26.15.1)

| Command | Result |
|---|---|
| `npm run typecheck` | Passed, exit 0 |
| `npm run typecheck:tests` | Passed, exit 0 |
| `npm run test:unit` | Passed: 25 test files, 488 tests (includes contract tests, C-01…C-30, L-01…L-12) |
| `npm run build` | Passed, exit 0 (dist built) |
| `CI=1 npm run test:e2e` | Final full run after the 60 s per-test budget fix: **348 passed, 0 failed** (58 tests × 6 projects: desktop/mobile Chromium, Firefox, WebKit), including unchanged `app.spec.ts`, `draft-guard.spec.ts`, `update.spec.ts`, `offline.spec.ts`, `security-headers.spec.ts` and the new `draft-durability.spec.ts` D-01…D-21 |
| `npm run audit:stage-g` (`scripts/audit-wo05.mjs`) | Passed, exit 0: 46 axe states, 0 violations (0 serious/critical); 94 responsive checks, 0 horizontal overflow; 4/4 dialogs fit at 320 px; update dialog at 320 px 2/2 checks passed; 0 external requests; 0 personal-data URLs; Cache Storage 1 cache, 23 entries, 0 personal-data entries, 0 non-same-origin; offline record visible=true |
| `node scripts/verify-docs.mjs` | Passed, exit 0: `Documentation consistency: ALL CHECKS PASSED` — 36 required documents, 31 asset files and 21 living documents verified (content, links, terminology, placeholders) |
| `node scripts/verify-spec-examples.mjs` | Passed, exit 0: `ALL CHECKS PASSED (1111 checks)` |

New axe states added by WO-06: `desktop-light-recovery-dialog`, `desktop-dark-recovery-dialog`, `desktop-dark-recovery-prompt`, `desktop-dark-recovered-editor`, `desktop-light-saved-record-conflict-prompt`, `desktop-light-record-conflict-dialog`, `desktop-light-draft-conflict`, `desktop-light-log-finalizing-busy`, `desktop-dark-log-finalizing-busy`, `mobile-320-light-recovery-dialog` (plus a 320 px fit check), `mobile-320-light-log-finalizing-busy`. Existing states were not removed.

Additional confirmations from tests and audit:

- No external requests were introduced (audit: 40 requests, 0 external, 0 personal-data URLs, 0 console errors; D-18 request listener).
- Cache Storage contains no personal data or draft content (audit and D-18).
- Drafts and tombstones are excluded from exports; import does not introduce draft content (D-11, D-18, unit transfer/repository tests).
- Full deletion removes all draft content and slots and reports `draftsCleared` (D-10, D-20, unit deletion tests).
- Recovery and "Not now" never change records or calculations before explicit Save (D-01, D-02, D-04).
- No domain calculation or non-medical product semantics changed (diff inspection; existing domain/unit and E2E suites remain green).

## 10. GitHub Actions status (separate from agent-run tests)

No GitHub Actions workflow is configured in this repository (no `.github/` directory or workflow file exists at the verified baseline or after WO-06), and no GitHub Actions runs are attached to the commits. **All results above are agent-run locally, not GitHub CI.** No remote CI result exists to report.

## 11. Not-run checks and known limitations

- **R0 sensitivity run not performed as a separate baseline build:** the new unit contract/protocol/session tests target APIs introduced in this work (they cannot load against the R0 baseline), and the new E2E tests target UI that does not exist at R0. A separate R0 build/worktree sensitivity execution was not run; this is recorded as a not-run check for owner review.
- **Stage 5 (`BroadcastChannel`)** excluded by work order; the transactional protocol works without it.
- **Durability limits:** the last committed draft survives refresh, tab closure and crash, but edits inside the 500 ms debounce window, a crash before a transaction commits, browser storage eviction, cleared site data and private-window limits can still lose recent or all drafts. `beforeunload` is a warning only, not a save.
- **Privacy limits:** drafts are stored locally unencrypted, have no automatic expiry, and no persistent-storage request is made. Cleared tombstones and the epoch row remain until full deletion as fencing state.
- **Downgrade limitation:** a v2 build cannot open a v3 database; fix forward, do not silently downgrade.
- **Previously accepted residual risks unchanged:** manual screen-reader testing (LR-04) and physical-device testing (LR-03) were not performed and remain preview-stage residual risk accepted by the owner; production security-header verification (LR-05) remains a deferred deployment-acceptance gate. Automated axe checks do not establish WCAG 2.2 AA conformity.
- **No production deployment, tag, release or merge** occurred; nothing was pushed to `main`.

## 12. Publication

- Implementation stages and this report are committed on `progress` and published by ordinary fast-forward push to `origin/progress`.
- Reports:
  - `https://github.com/Emne-Eiji/Gekkabijin/blob/progress/docs/reports/WO-06-OWNER-DECISIONS.md`
  - `https://github.com/Emne-Eiji/Gekkabijin/blob/progress/docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md`
- Follow-up report (WO-06A): `https://github.com/Emne-Eiji/Gekkabijin/blob/progress/docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md`
- Final `progress` head, ancestry, file scope and clean-tree verification are recorded in the final response after publication.
