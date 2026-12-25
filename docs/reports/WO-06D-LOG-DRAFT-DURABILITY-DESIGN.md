# WO-06D — Log Draft Durability Design and Architecture Decision

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** `docs/reports/WO-06D-LOG-DRAFT-DURABILITY-DESIGN.md`
**Date:** 2026-12-25
**Branch:** `progress`
**Baseline:** `2e7a33359b4874ec8411f6eaf73fd0546b512cfe`
**Task type:** Design and architecture assessment only. **Implementation authorization: NOT GRANTED.** WO-06 has not been started.
**Status of this document:** design proposal for owner decision. It is not an approval, and it does not change any accepted product decision.

This report uses five labels for every statement:

- **Verified:** observed directly in the repository at the baseline commit, or by a command run in this task.
- **Documented:** stated in an existing committed specification or report; not re-tested here.
- **Proposed:** part of the future WO-06 design. Not implemented.
- **Assumption:** a working premise that the owner or the implementation must confirm.
- **Owner decision:** an open choice that the product owner must settle before implementation.

The product owner is the sole acceptance authority. A recommendation in this report is not an approval.

---

## 1. Executive summary

Gekkabijin keeps the Log editor draft only in React component state (`src/features/log/LogScreen.tsx` lines 82–83, **verified**). The draft guard added under WO-05A protects in-app transitions and browser history only. An unsaved Log draft is lost on refresh, tab closure, browser crash, process termination or power loss (`docs/STORAGE-AND-OFFLINE.md` §7, **documented**).

This report designs the smallest robust change that removes that loss path without changing the domain model, without writing a record without explicit user action, and without adding any network activity or dependency.

**Recommended architecture (proposed):**

1. Add **one new object store, `drafts`, in the existing `gekkabijin` IndexedDB database** through an additive schema migration to **version 3** (`src/storage/schema.ts`). One row per date, keyed by `date`. No indexes are needed.
2. Each row stores the full editor `RecordDraft`, a **base snapshot** of the saved record the draft was started from, a **monotonic `revision`**, a per-editor-session **`clientId`**, and a **draft format version**.
3. The draft is written **during normal editing**, with a short debounce, through a new repository method. It is not written on unload.
4. A successful Save uses one new repository method, `saveRecordAndClearDraft`, that writes the record and deletes the draft **in one IndexedDB transaction** over `records` and `drafts`. A failed Save leaves the draft untouched.
5. Record deletion, import replacement and full deletion clear drafts **in the same transaction** as the record change.
6. A `beforeunload` prompt is added only while the draft is dirty. It is a last-resort warning, **not** a durability mechanism.
7. Recovery is **explicit and per date**. A startup recovery dialog lists stored drafts. Opening Log for a date with a stored draft always shows the same explicit choice. A restored draft loads into the editor as **unsaved**, never into the authoritative `DayRecord` and never into cycle calculations until the user saves it.
8. Multi-tab safety uses **optimistic concurrency** (revision check for drafts, base check for record save). Timestamps are metadata only and never resolve conflicts.

**Trade-off that the owner must accept:** IndexedDB cannot create a new object store without a version change. After a version 3 database exists, a build that still expects version 2 cannot open it (`VersionError` → `STORAGE_VERSION_TOO_NEW`). The design recommends one database because only one database gives atomic Save-and-clear-draft. The cost is a documented downgrade limit. A separate database avoids the version bump but loses Save/draft atomicity.

**Readiness:** the design is **READY FOR OWNER DECISIONS**. No blocking technical unknown was found. The required owner decisions are consolidated in §21.

---

## 2. Verified baseline and repository state

**Verified on 2026-12-25** in `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`:

| Item | Value |
|---|---|
| Repository | `https://github.com/Emne-Eiji/Gekkabijin` |
| Working branch | `progress` |
| Baseline commit (`progress`, local and `origin/progress`) | `2e7a33359b4874ec8411f6eaf73fd0546b512cfe` |
| `main` (local and `origin/main`) | `f798030b98231e469da8209d4882f5f701f78a28` |
| Working tree | Clean (`## progress...origin/progress`, no changes) |
| Baseline parent | `834fac5a8422c91481d1c6615f57d8d77125fb83` |
| Last commit | `2e7a333 docs: reconcile living documentation with post-WO-05B state (WO-05C)` |

The expected historical baseline matches the live state. No fetch, reset or checkout was needed; `git ls-remote origin` reported the same two SHAs. `main` was not modified.

Existing accepted context (**documented**): WO-05C closed; post-WO-05B assessment (`docs/reports/POST-WO-05B-NEXT-WORK-ORDER-ASSESSMENT.md`) recommends WO-06 Log draft durability as the next substantive work order; LR-01 and LR-02 closed — verified; LR-03 and LR-04 accepted preview-stage residual risk; LR-05 deferred deployment-acceptance gate; no WO-06 implementation work order was issued before this design task.

**Scope confirmation for this task (verified at the end of the task):** only this report file was added. No source, test, fixture, dependency or configuration file was changed. No prototype code was written.

---

## 3. Current implementation analysis

### 3.1 Draft state and dirty tracking (verified)

`src/features/log/LogScreen.tsx` (384 lines):

| Symbol / lines | Behaviour |
|---|---|
| `draftSignature` (line 58) | Canonical JSON signature of a `RecordDraft`, ignoring key order and array order. Used to compare draft content. |
| `LogScreen` (line 66) | Reads `logDate`, `records`, `interaction`, `openLog`, `closeLog`, `saveRecord`, `deleteRecord`, `noteQuestionPresented`, `setDraftDirty` from `useAppState()`. |
| `draft`, `savedDraft` (lines 82–83) | Both are `useState<RecordDraft>` initialised from `draftFromRecord(existing, logDate)`. **This is the only copy of an unsaved draft.** |
| Reset effect (lines 90–99) | On `logDate` change, resets `draft`, `savedDraft`, error, status, question and calls `setDraftDirty(false)`. |
| `draftDirty` (line 103) | `draftSignature(draft) !== draftSignature(savedDraft)`. |
| Dirty reporting effect (lines 104–106) | Calls `setDraftDirty(draftDirty)` to mirror the boolean into `AppState`. |
| Cleanup effect (line 107) | On unmount, calls `setDraftDirty(false)`. |
| `patch` (line 109) | Builds the next draft, sets state and dirty flag, clears error and status. |
| `handleSave` (line 117) | Rejects empty content (`draftHasContent`), validates through `validateDayRecord(recordFromDraft(draft), { today: todayISO })`, then calls `saveRecord(validated.value, existing ? 'update' : 'create')`. On success: sets `savedDraft` from the returned record, recomputes dirty, derives boundary question. On failure: shows the error and returns; **the draft stays in memory**. |
| `handleDelete` (line 151) | Calls `deleteRecord(logDate)`. On success: resets to `blankDraft`, clears dirty and question. On failure: shows the error; draft stays. |
| `existing` | `records.find((record) => record.date === logDate)` from the in-memory records snapshot. |

`src/data/recordDraft.ts` holds the pure conversions and rules: `blankDraft`, `draftFromRecord`, `draftHasContent`, `recordFromDraft`, `toggleBoundary`. `RecordDraft` is defined in `src/data/types.ts` and is explicitly a presentation shape that is "never stored".

### 3.2 Application state and in-app guard (verified)

`src/app/AppState.tsx` (632 lines):

- `draftDirty` state (line 152), `draftDirtyRef` (line 162), `pendingTransition` state and `pendingTransitionRef` (line 163).
- `PendingLogTransition` union: `{ kind: 'section', section }` or `{ kind: 'log-date', date, returnTo }`.
- `requestTransition` (line 301): when `draftDirtyRef.current` is true, stores the intent and opens the confirmation dialog; otherwise applies it immediately.
- `resolvePendingTransition` (line 314): `discard = false` cancels; `discard = true` clears the dirty flag and applies the intent once.
- `onPop` (line 247): `popstate` and `hashchange` handler. When the current section is `log` and the draft is dirty, it restores `#log` and opens the section confirmation.
- `load` (line 165): calls `loadInitialState(repo)` from `src/app/initialLoad.ts` (open → `loadAll` + `loadPreferences` → final quarantine snapshot).
- `saveRecord` (line 386), `deleteRecord` (line 403), `replaceAllRecords` (line 415), `applyImport` (line 427), `deleteAllData` (line 440): thin wrappers over the repository.
- Local-day refresh (line 226): `createLocalDayRefresh` with `focus` and `visibilitychange` listeners. This is the only `visibilitychange` use and it refreshes `todayISO` only.
- No `beforeunload`, `pagehide`, `localStorage`, `sessionStorage`, `BroadcastChannel` or `navigator.storage` use exists anywhere in `src/`, `public/`, `tests/` or `scripts/` (**verified by repository-wide search**; the only match was an unrelated test description).

`src/components/layout/AppShell.tsx`:

- Renders the section-change confirmation (`Discard unsaved draft?`, buttons **Keep editing** / **Discard draft and continue**).
- Renders the update confirmation (`Update Gekkabijin now?`, buttons **Keep editing** / **Discard draft and update**), shown only when `draftDirty` is true and no section transition is pending.
- The update banner (`Update now` / `Later`) calls `applyUpdate()` directly when the draft is clean.

### 3.3 Dialog primitive (verified)

`src/components/ui/Dialog.tsx` is the shared modal dialog: portal to `document.body`, `role="dialog"`, `aria-modal="true"`, labelled by the title, optional description, focus moves to the panel, all other body children are made `inert`, Tab is trapped, Escape and backdrop close, body scroll is locked, and focus is restored to the previously focused element on close. WO-06D assumes every recovery and conflict prompt reuses this component (**proposed**).

### 3.4 Recovery and startup (verified)

On startup the app opens the repository, loads records and preferences, and derives the cycle view. There is no step that looks for unsaved drafts. `sectionFromLocation()` reads `#section` from the URL hash; if the hash is `#log`, `App` renders `LogScreen` for today. A draft persisted in an earlier session would therefore not be noticed unless a new startup read and prompt exist (**proposed**).

---

## 4. Current draft lifecycle and failure points

### 4.1 Current lifecycle (verified)

| Event | Current behaviour | Draft survives? |
|---|---|---|
| Edit a field | `patch` updates component state; `draftDirty` becomes true; `AppState.draftDirty` mirrors it | In memory only |
| Revert to saved values | `draftSignature` equal → dirty false | No draft needed |
| In-app navigation with dirty draft | `requestTransition` opens confirmation | Yes, if **Keep editing**; no, if **Discard draft and continue** |
| Close button / date change with dirty draft | Same confirmation via `closeLog` / `openLog` | Same |
| Browser Back/Forward with dirty draft | `onPop` restores `#log`, opens confirmation | Same |
| Update banner with dirty draft | Confirmation dialog before reload | Same |
| Save succeeds | Record written; `savedDraft` replaced; dirty false | Not relevant; record saved |
| Save fails (validation or storage) | Error shown; draft kept; dirty stays | In memory only |
| Delete record succeeds | Draft reset to blank; dirty false | Not relevant; record deleted |
| Delete record fails | Error shown; draft kept | In memory only |
| Log unmounts | Cleanup effect clears the dirty flag | **Lost** |
| Refresh / tab close / crash / process end / power loss | No handler; component state is gone | **Lost** |

### 4.2 Failure points (verified, and the gaps this design closes)

| ID | Failure point | Consequence | Addressed by |
|---|---|---|---|
| F-01 | Draft exists only in `useState` | Any page unload loses it | Durable draft store (§7) |
| F-02 | No write during editing | A crash before any save loses everything | Debounced autosave during editing (§7.5) |
| F-03 | No startup read of drafts | Nothing to recover even if stored | Startup recovery flow (§10) |
| F-04 | Successful Save and draft cleanup are separate actions | A crash between them leaves a stale draft that could re-prompt after a save | Atomic `saveRecordAndClearDraft` (§11) |
| F-05 | Record deletion does not consider a stored draft | A stale draft could restore deleted information | Same-transaction draft clear on delete (§11) |
| F-06 | Full deletion clears only `records` and `preferences` | Drafts would remain in the application database | Draft store included in the clear transaction (§11) |
| F-07 | Import replace does not consider drafts | A stored draft could conflict with a replaced journal | Clear all drafts on replace; keep and flag on merge (§11) |
| F-08 | `saveRecord` decides `create` or `update` from a local snapshot; `update` overwrites without a base check | Two tabs can silently overwrite each other's record | Base check with explicit conflict outcome (§9) |
| F-09 | A second tab's saves are invisible until reload | Editor can be stale; save can silently win | Base check plus conflict dialog; optional BroadcastChannel note (§9) |
| F-10 | Dirty flag is cleared when Log unmounts | Stale in-memory state assumptions | Replaced by persisted-draft lifecycle (§11) |

---

## 5. Existing IndexedDB architecture and migration constraints

### 5.1 Verified schema (`src/storage/schema.ts`)

| Constant | Value | Line |
|---|---|---|
| `DATABASE_NAME` | `'gekkabijin'` | 17 |
| `SCHEMA_VERSION` | `2` | 20 |
| `RECORDS_STORE` | `'records'`, `keyPath: 'date'` | 23, 43 |
| `PREFERENCES_STORE` | `'preferences'`, `keyPath: 'key'` | 26, 46 |
| `PREFERENCES_KEY` | `'app'` | 29 |
| `MIGRATIONS` | `Map<number, Migration>` keyed by the version the step produces | 38 |
| `runMigrations` | Applies every step from `oldVersion + 1` to `newVersion`; a missing or throwing step fails the upgrade | 86 |

Migration 1 creates both stores. Migration 2 adds `onboardingAcknowledged: false` to an existing preferences row and leaves malformed rows untouched. Both steps are published and must not be edited. **The next proposed schema version is 3** (`SCHEMA_VERSION = 3` plus one new entry in `MIGRATIONS`).

### 5.2 Verified repository guarantees (`src/storage/contract.ts`, `src/storage/indexedDbRepository.ts`)

The `Repository` interface exposes `open`, `loadAll`, `getRecord`, `putRecord`, `deleteRecord`, `replaceAll`, `applyImport`, `loadPreferences`, `savePreferences`, `deleteEverything`, `getDeletionStatus`, `subscribeDeletion`, `getQuarantined`, `subscribeQuarantine`, `close`. Implementation functions in `indexedDbRepository.ts` start at: `open` 230, `loadAll` 334, `getRecord` 354, `putRecord` 378, `deleteRecord` 412, `replaceAll` 431, `applyImport` 474, `loadPreferences` 533, `savePreferences` 556, `runDeletion` 574, `deleteEverything` 692.

Relevant behaviour (**verified**):

- Every method returns `StorageResult<T>`; failures are typed `StorageError` codes. `QuotaExceededError` maps to `STORAGE_QUOTA`.
- `putRecord` validates with `validateDayRecord`, stamps `updatedAt = clock().toISOString()`, checks `create`/`update` against the stored row in the same transaction, and writes atomically.
- `replaceAll` clears and re-inserts `records` in one transaction.
- `applyImport` writes `records` and optional `preferences` in one transaction over `[RECORDS_STORE, PREFERENCES_STORE]`; `replace` clears records first.
- `runDeletion` clears `records` and `preferences` in one transaction, closes the connection, then calls `factory.deleteDatabase(name)`. `DeletionStatus` and `DeleteOutcome` currently report only `recordsCleared` and `preferencesCleared` (plus `databaseDeletion`).
- `open()` refuses while deletion is `deleting` or `blocked`. `onupgradeneeded` runs the migration steps and aborts the upgrade transaction on error (`STORAGE_MIGRATION_FAILED`). A database with a newer version than the build is never opened (`STORAGE_VERSION_TOO_NEW`).
- Stored records that fail validation on read are quarantined: reported, left in place, excluded from trusted reads (`getQuarantined`, `subscribeQuarantine`).
- `updatedAt` is documented as "used for ordering and multi-tab last-write resolution" (`src/domain/types.ts`), but no multi-tab check exists in the implementation: `putRecord(..., 'update')` overwrites unconditionally (**verified**).

### 5.3 Migration constraints for the design

1. Only additive changes are safe for existing data: a new object store does not touch `records` or `preferences`.
2. The upgrade transaction is all-or-nothing. A failure keeps version 2 and the existing data (**verified** by the open/migration logic).
3. Migration 3 must be synchronous in its schema work (`db.createObjectStore` in `onupgradeneeded`), with no data rewriting. It needs no request callbacks.
4. A version 3 database cannot be opened by a build whose `SCHEMA_VERSION` is 2; IndexedDB reports `VersionError`, which the existing code maps to `STORAGE_VERSION_TOO_NEW`. This is a **downgrade limit** (see §13 and §20).
5. `getAll()` on `drafts` returns all draft rows in key order; the expected row count is small (one per date the user edited without saving).

---

## 6. Storage alternatives comparison

Evaluated against the actual architecture (IndexedDB repository, atomic writes, full deletion by `deleteDatabase`, no backend, offline PWA).

| Criterion | A. Separate `drafts` store in the existing database (**recommended**) | B. Draft data inside the `records` store or in `DayRecord` | C. `localStorage` | D. `sessionStorage` | E. Cache Storage / OPFS |
|---|---|---|---|---|---|
| Durability | Same as IndexedDB records; committed transactions survive refresh, tab close, crash, process end in normal conditions | Same | Synchronous; survives refresh and tab close; subject to the same site-data clearing | **Lost on tab close** | Durable, but the service worker and audit treat Cache Storage as app-shell only; OPFS is a filesystem API with no schema, no transactions shared with IndexedDB |
| Offline | Yes | Yes | Yes | Yes | Yes |
| Limits and failure modes | Same quota as records; `QuotaExceededError` → typed error; private windows may clear all site data at session end | Same | About 5 MB per origin, string only, can throw `QuotaExceededError`; writes block the main thread | Same | Cache eviction; the WO-05 audit asserts no personal data in caches |
| Atomicity with record write | **Yes — one transaction over `records` and `drafts`** | Yes, if embedded | **No** — two storage engines cannot share a transaction; a crash between record save and draft delete leaves a stale draft | No | **No** |
| Migration complexity | One additive schema step (version 3); existing data untouched | Requires changing `DayRecord`, `validateDayRecord`, the export/import format and every calculation input; a draft would look like a record | None | None | None |
| Multi-tab | Transactions serialize; revision check in one transaction works | Same | Race-prone read-modify-write with no transaction; `storage` events only | Per-tab only | Possible but complex |
| Full deletion | Cleared in the same clear transaction; database deletion removes it | Same | Must add a separate `removeItem` call; no atomicity with database deletion | Per-tab | Must add cache cleanup |
| Privacy | Same local IndexedDB threat model as records; no network; not encrypted (same as records) | Same, but drafts would leak into exports and calculations unless every path excludes them | Plain text in devtools; separate storage area not covered by existing deletion code | Plain text; transient | Violates the documented "records never enter Cache Storage" rule |
| Recovery reliability | High: reads at startup through `loadDrafts`; structural validation; corrupt rows reported | High, but high risk of treating a draft as a record | Medium: parsing and validation must be duplicated; no transactional consistency | Low: nothing to recover after tab close | Medium; wrong layer |
| Compatibility with architecture | Fits the `Repository` boundary and `StorageResult` pattern | **Contradicts** the documented rule that a draft is not a record and `RecordDraft` is "never stored" | Adds a second storage engine and a second deletion path | Does not meet the requirement | Contradicts the WO-05 privacy assertions |

**Decision (proposed): option A.** It is the only option that gives atomic Save-plus-clear, same-transaction deletion integration, one storage engine, one privacy model and one validation boundary. It preserves `DayRecord`, `RecordDraft`, validation, calculations and the export format unchanged.

Rejected options: B (drafts are not records, D-04 and `docs/DOMAIN-MODEL.md` §6), C (cannot share a transaction with the record write; separate deletion path; blocking synchronous writes), D (does not survive tab closure), E (wrong layer, contradicts the cache-content rule).

---

## 7. Recommended storage architecture

### 7.1 Database and schema version

- Database: existing `gekkabijin` (`DATABASE_NAME`).
- `SCHEMA_VERSION`: `3`.
- New constants in `src/storage/schema.ts`: `DRAFTS_STORE = 'drafts'`.
- New migration step `MIGRATIONS.set(3, (db) => { if (!db.objectStoreNames.contains(DRAFTS_STORE)) db.createObjectStore(DRAFTS_STORE, { keyPath: 'date' }); })`. No indexes. Steps 1 and 2 stay byte-identical.
- All reads and writes go through the repository; the UI never opens a transaction (**existing rule**, kept).

### 7.2 Proposed draft row shape (proposed)

Defined in a new module `src/storage/draftContract.ts` (pure types and validation, no React, no IndexedDB):

```ts
/** Format version of the stored draft row. Bump only with a new migration/validator. */
export const DRAFT_FORMAT_VERSION = 1;

export interface DraftBaseSnapshot {
  /** Whether a saved record existed on this date when the draft was based on it. */
  readonly recordExists: boolean;
  /** updatedAt of that saved record, or null when none existed. Metadata only. */
  readonly recordUpdatedAt: string | null;
  /** Canonical content signature of the saved record (ignores updatedAt). */
  readonly recordSignature: string;
}

export interface DraftRow {
  /** Key. Local calendar date YYYY-MM-DD (LocalDate). */
  readonly date: string;
  /** Structure version of this row. Rows with an unknown value are reported, not trusted. */
  readonly formatVersion: number;
  /** The full editor working shape. Structurally validated, never domain-validated on write. */
  readonly draft: RecordDraft;
  /** The saved record the draft was started from. */
  readonly base: DraftBaseSnapshot;
  /** Monotonic per-row revision, starting at 1. Used for optimistic concurrency. */
  readonly revision: number;
  /** Random identifier of the editor session that wrote this revision. */
  readonly clientId: string;
  /** RFC 3339 UTC instants. Metadata only; never used to resolve a conflict. */
  readonly createdAt: string;
  readonly updatedAt: string;
}
```

Key structure: primary key `date` (string). No secondary indexes: every access is by date or a full `getAll`.

### 7.3 Structural validation (proposed)

A pure function `normalizeDraftRow(raw: unknown): { ok: true; value: DraftRow } | { ok: false; reason: string }` in `src/storage/draftContract.ts`. It checks:

- `date` parses through the existing `LocalDate` validating constructor (`src/domain/localDate.ts`);
- `formatVersion === DRAFT_FORMAT_VERSION` (an unknown version is reported as incompatible, not upgraded or dropped);
- every `RecordDraft` field has a valid type and domain value from `src/domain/types.ts`; `customSymptoms` respects `CONTENT_LIMITS`; notes respect `notesMaxCharacters`;
- exact and approximate flags of the same boundary are never both true (D-19 shape rule);
- `revision` is a positive integer, `clientId` is a non-empty string, `base` has the declared shape;
- `createdAt`/`updatedAt` are strings (no clock comparison).

Drafts are **not** passed to `validateDayRecord` on write. A draft may legitimately be temporarily incomplete (for example no observation yet, or a boundary marked before bleeding). Domain validity is enforced only when the user chooses **Save record** (existing `handleSave` path). A row that fails structural validation is reported as invalid with its date and reason, is never loaded into the editor, and can only be discarded by the user.

### 7.4 Proposed repository additions (`src/storage/contract.ts`, `src/storage/indexedDbRepository.ts`)

```ts
/** Result of reading drafts at startup. Invalid rows are reported, never trusted. */
export interface DraftLoadResult {
  readonly drafts: readonly DraftRow[];
  readonly invalid: readonly { readonly date: string; readonly reason: string }[];
}

/** Outcome of a draft write. */
export type DraftWriteOutcome =
  | { readonly status: 'written'; readonly row: DraftRow }
  | { readonly status: 'conflict'; readonly current: DraftRow };

// Added to Repository:
loadDrafts(): Promise<StorageResult<DraftLoadResult>>;
/** Optimistic create/update. `expectedRevision` is null for a first write by this session. */
putDraft(
  draft: RecordDraft,
  base: DraftBaseSnapshot,
  expectedRevision: number | null,
  clientId: string,
): Promise<StorageResult<DraftWriteOutcome>>;
/** Delete one draft. Resolves false when no draft existed. */
deleteDraft(date: string): Promise<StorageResult<boolean>>;
/**
 * Save the record and clear its draft in ONE transaction over ['records', 'drafts'].
 * `baseSignature` is the saved-record signature the editor was based on
 * (null = no record existed when editing started).
 */
saveRecordAndClearDraft(
  record: DayRecord,
  mode: 'create' | 'update',
  baseSignature: string | null,
): Promise<StorageResult<DayRecord>>;
```

New `StorageErrorCode` members: `DRAFT_CONFLICT` (stored draft changed in another window), `RECORD_CONFLICT` (the saved record for this date changed in another window). Existing codes and result shapes are unchanged.

### 7.5 Write timing (proposed)

- Autosave runs **during normal editing**: after the draft becomes dirty, a trailing debounce of **500 ms** (engineering default, adjustable) writes the draft through `putDraft`. No write is scheduled when the draft is clean.
- When the draft returns to clean (user reverted to the saved values), the stored draft for this date is deleted if this session owns the current revision.
- A `visibilitychange` handler to `hidden` triggers an immediate best-effort flush of a pending debounced draft. This is a safety improvement only; the guarantee comes from writes during editing, not from lifecycle events.
- No synchronous storage call and no unload-time write is used as the primary mechanism.

### 7.6 Transaction boundaries (proposed)

| Operation | Stores in the transaction | Mode | Rule |
|---|---|---|---|
| `putDraft` | `drafts` | readwrite | Read row; if it exists, `row.clientId !== clientId && row.revision !== expectedRevision` → return `{ status: 'conflict', current }` without writing; else put with `revision = (row?.revision ?? 0) + 1` |
| `deleteDraft` | `drafts` | readwrite | Delete by date |
| `saveRecordAndClearDraft` | `records`, `drafts` | readwrite | Validate; check `create`/`update`; when `mode === 'update'`, compare the stored record signature with `baseSignature` — mismatch → abort → `RECORD_CONFLICT`; put record; delete draft; commit |
| `deleteRecord` | `records`, `drafts` | readwrite | Delete record and any draft for the same date (existing method extended) |
| `replaceAll` | `records`, `drafts` | readwrite | Clear records and clear all drafts; put records |
| `applyImport` (`mode: 'replace'`) | `records`, `preferences`, `drafts` | readwrite | Clear records and drafts; write incoming records and preferences |
| `applyImport` (`mode: 'merge'`) | `records`, `preferences` | readwrite | Unchanged; stored drafts stay and are checked against the saved record at recovery |
| Full deletion | `records`, `preferences`, `drafts` | readwrite | Clear all three; report `draftsCleared`; then delete database |

`deleteRecord`, `replaceAll`, `applyImport` and deletion currently list their stores explicitly in `db.transaction([...])`; each list must add `DRAFTS_STORE`.

### 7.7 Deletion contract update (proposed)

Extend `DeletionStatus` and the `DeleteOutcome` failure/deleted variants with `draftsCleared: boolean`, and include drafts in the Settings deletion dialog wording ("all day records, preferences and any unsaved drafts"). This is a contract extension; existing tests that construct `DeletionStatus` or `DeleteOutcome` literals must add the new field. This is required for an honest deletion report.

---

## 8. Draft identity and data model

### 8.1 Identity

- **Key: the local calendar date (`date`). One draft per date.** A second concurrent draft for the same date is not supported; the editor is single-instance per date, and the WO-06 scope is "do not lose an unsaved draft", not "multiple draft versions".
- Multiple dates can each hold one draft. Switching dates never deletes another date's draft automatically.
- A draft is **never** a `DayRecord`, never appears in `records`, `loadAll`, derived views, reminders, cycle calculations, export files or import previews.
- The date is **not** a concurrency identifier. Concurrency is identified by `revision` + `clientId` for the draft row and by `base.recordSignature` for the saved record.

### 8.2 Relationship to the saved record

`base` snapshots the saved record the editor was initialised from (the same `draftFromRecord(existing, logDate)` inputs):

- `recordExists`: whether a saved record existed.
- `recordUpdatedAt`: its `updatedAt`, or `null`.
- `recordSignature`: a canonical signature of the saved record content, computed by the existing `draftSignature(draftFromRecord(record, date))` logic (a shared helper can move to `src/data/recordDraft.ts` so `LogScreen` and the repository use one definition).

`updatedAt` is metadata only. When `saveRecordAndClearDraft` runs `mode: 'update'`, it reads the stored record in the transaction and compares `draftSignature(draftFromRecord(stored, date))` with `baseSignature`. Same content → save proceeds. Different content → `RECORD_CONFLICT`, no write. When `mode: 'create'` and a record now exists → existing `DUPLICATE_DATE`, no write.

### 8.3 When the saved record changes after the draft was created

At recovery (and at opening Log for that date), the current saved record's signature is compared with `base.recordSignature`:

| Case | Detected by | Presentation |
|---|---|---|
| Saved record unchanged since draft start | signatures equal, `recordExists` matches | Ordinary recovery prompt (Restore draft / Discard draft) |
| Saved record changed since draft start (another tab, import merge, earlier session) | signatures differ | **Conflict recovery prompt**: says the saved record changed after the draft was started; choices: **Restore draft (unsaved)**, **Keep saved record and discard draft**, **Not now** |
| Saved record deleted since draft start | current record absent, `base.recordExists` true | Recovery prompt says there is no saved record for this date now; choices: Restore draft (unsaved) / Discard draft / Not now |
| No saved record existed at draft start, but one exists now | `base.recordExists` false, current record present | Same as changed: conflict prompt |

A restored draft is loaded into the editor with `savedDraft` set from the **current** saved record (or `blankDraft`), so the editor is dirty relative to the current record and a later Save is explicit. If the current record appears while saving (`DUPLICATE_DATE`), the draft is kept and the conflict prompt is offered.

### 8.4 Approximate and uncertain dates

The draft stores the four boundary flags exactly as the editor holds them (`startExact`, `startApproximate`, `endExact`, `endApproximate`). Recovery restores them unchanged; no precision state is converted. Approximate flags remain calculation-inert until the user explicitly saves a valid record (existing domain rule, D-19/O-07).

---

## 9. Multi-tab concurrency contract

**Current state (verified):** there is no cross-tab notification and no base check. Two tabs each keep their own React state. Each writes through the same IndexedDB database. A second tab's saves are not reflected in the first tab until reload. `putRecord(..., 'update')` overwrites whatever is stored.

**Proposed mechanism:** optimistic concurrency with explicit conflict outcomes, inside existing readwrite transactions. No locks, no leader election, no timestamp-based resolution. IndexedDB serializes overlapping readwrite transactions on the same store, so the read-check-write inside one transaction is safe against interleaving.

### 9.1 Scenario table (proposed behaviour)

| Scenario | Behaviour |
|---|---|
| Two tabs edit different dates | Independent rows and records; no interaction. Each tab writes its own `date` key. |
| Two tabs edit the same date, no saved record existed | Each tab creates its own draft row first (revision 1, own `clientId`). The second tab's next write sees a row owned by another `clientId` at a different revision → `DRAFT_CONFLICT`; it stops autosaving and shows the stale-draft notice (§9.2). Neither draft overwrites the other silently. |
| Two tabs edit the same date, saved record exists, tab A autosaves first | Tab B's next autosave gets `DRAFT_CONFLICT` and stops writing. Tab A holds the stored draft. |
| Tab A recovers a stored draft while tab B modifies that draft | Tab A's recovery is read-only until it starts autosaving. Tab B's write bumps `revision`; tab A's first autosave uses `expectedRevision = null` and receives `DRAFT_CONFLICT`. |
| Tab A saves while tab B has an unsaved in-memory draft | A's `saveRecordAndClearDraft` writes the record and deletes the draft row atomically. B's next autosave creates a new draft row whose `base.recordSignature` is the old saved signature. On B's save, `saveRecordAndClearDraft` sees the changed stored record → `RECORD_CONFLICT`; B's draft stays stored and is shown as a conflict. |
| Tab A deletes the record while tab B has the draft open | Deletion removes record and draft row in one transaction. B holds its in-memory draft and its next autosave creates a new row with `base.recordExists = true`; when B tries to save, `mode` derived from B's stale `existing` is `update` → `RECORD_NOT_FOUND`; B keeps the draft and is told the record no longer exists (offer **Save as new record** = explicit `create`, or discard). |
| Tab A recovers a draft after tab B saved the record | Recovery compares the current saved record signature with the stored `base.recordSignature`; mismatch → conflict recovery prompt (§8.3, §10). |
| Tab A changes the saved record, tab B's editor was opened from the old record | B's Save returns `RECORD_CONFLICT`; B keeps its draft in the editor and in storage; dialog offers **Review saved record** and **Overwrite with my draft**. |
| Tab B is stale after Tab A changed the record, and B has not started editing | B shows no prompt. B's `savedDraft` and `base` are refreshed when B opens or reloads that date (or when B's recovery prompt runs). |

### 9.2 Stale drafts and conflict presentation

- **Draft-level conflict (`DRAFT_CONFLICT`):** this editor session is not the owner of the stored draft row. Autosave stops (no retry loop). A non-modal status line in Log says the unsaved draft for this date was changed in another window, with one action: **Reload this date's draft** (re-read the stored draft; if the user has local changes, a confirmation says they will be replaced). No silent overwrite in either direction.
- **Record-level conflict (`RECORD_CONFLICT`):** a modal `Dialog` titled **This day was changed in another window** says the saved record for the date changed after editing started. Choices: **Review saved record** (loads the saved record into the editor view; the draft stays stored and is flagged), **Overwrite with my draft** (repeats the save with the current stored `updatedAt` as the new base; deliberate, one action), **Cancel** (keeps editing). Overwrite never happens as a side effect of another action.
- **Timestamp rule:** `updatedAt` and `base.recordUpdatedAt` are stored for display and debugging only. No rule compares timestamps to decide a winner. Content signatures and revisions decide.

### 9.3 Cross-tab notification (proposed, optional stage)

A `BroadcastChannel('gekkabijin')` could tell other tabs that records or drafts changed, so stale editors refresh earlier. It adds no network activity. It is **not required** for the guarantees above, and is listed as a separate optional stage (Stage 5 in §16) so it can be deferred without weakening the concurrency contract. **Owner decision** on whether it is in scope for WO-06.

---

## 10. Recovery state machine and user flows

### 10.1 Data loaded at startup (proposed)

`loadInitialState` (`src/app/initialLoad.ts`) is extended to call `repo.loadDrafts()` after `open()`. `AppState` holds `drafts: readonly DraftRow[]` and `invalidDrafts: readonly { date, reason }[]`. No draft is applied to any screen automatically.

### 10.2 Recovery states (proposed)

```text
                    app starts
                        |
                loadDrafts() returns
             no drafts ----+---- drafts exist
                  |                 |
             normal app      RECOVERY_OFFERED (startup dialog, lists dates)
                                    |          |             |
                              Review(date)   Discard(date)  Not now
                                    |          |             |
                                    v          v             v
                         open Log(date)   deleteDraft   close dialog
                                    |      then report    (drafts stay;
                                    |                     no prompt until
                                    |                     Log is opened
                                    |                     for that date)
                                    v
                     PER_DATE_CHECK (when Log opens a date with a draft)
                        |                 |                   |
                 no saved record    saved record        saved record changed
                        |           matches draft base   since draft base
                        v                 |                   |
                 RECOVERY_PROMPT    RECOVERY_PROMPT     CONFLICT_PROMPT
                        \                 |                 /
                         Restore / Discard / Not now  (and conflict choices)
                                    |
                              Restore
                                    v
                    EDITING_RECOVERED (draft loaded in editor, dirty=true,
                    visible "Recovered unsaved draft" state, no record written)
                        |              |                 |
                    explicit Save   Discard          leave (guard applies)
                        v              v
                 SAVE (atomic)     deleteDraft then transition
```

### 10.3 Startup dialog (proposed)

- Shown after the app is `ready`, only when `drafts.length > 0` (and not while another modal is open; if a dialog is already open, it waits).
- Title: **Unsaved drafts found**. Description: "Gekkabijin found unsaved Log drafts on this device. They are not saved records. Nothing has been changed."
- A list, newest `updatedAt` first. Each row: the full local date, a short content hint that contains no sensitive values (for example state only "has notes", or simply omit the hint — **recommended: date only**), and two buttons with date-specific accessible names: **Review draft for {full date}**, **Discard draft for {full date}**.
- Footer: **Not now** (closes; drafts stay). Escape and backdrop act as **Not now**.
- **Review** opens the Log section for that date (`openLog(date, 'today')` equivalent), where the per-date flow decides between recovery and conflict prompt. Inline discard asks no second confirmation if the row already says **Discard draft for {date}**? — **recommended: second confirmation inside the same dialog** is unnecessary when the action names the exact draft and is not the default action; the destructive button is styled `danger` and focus initially rests on the dialog panel, not on the discard button.
- Invalid drafts are listed separately with the date and reason and only a **Discard** action. They are never loaded.

### 10.4 Per-date flow when Log opens a date with a stored draft (proposed)

1. The editor starts from the saved record or `blankDraft` (never from the draft). Any inline editing is blocked until the user resolves the prompt.
2. `RECOVERY_PROMPT` (base matches current record, or no record before and none now): title **Recover unsaved draft?** — "You have an unsaved draft for {date}. It is not a saved record and is not used in your cycle information." Choices: **Restore draft**, **Discard draft**, **Not now**.
3. `CONFLICT_PROMPT` (record changed or appeared): title **Saved record changed** — "The saved record for {date} changed after this draft was started. Choose which one to work with." Choices: **Restore draft (unsaved)** (loads the draft; the saved record is not changed; Save later asks again through normal validation and the base check), **Keep saved record** (deletes the draft), **Not now**.
4. `Record deleted since draft start`: title **Recover unsaved draft?** — "The saved record for {date} was deleted. An unsaved draft for this date is still on this device." Choices: **Restore draft**, **Discard draft**, **Not now**.
5. **Not now / Escape / backdrop:** closes the prompt, leaves the editor read-only for draft editing on this date? — **recommended:** the editor is shown with the saved record or blank draft and remains editable; editing creates a new draft that may trigger `DRAFT_CONFLICT` against the stored one, so the prompt is the simple path. To avoid two live drafts for one date, **recommended:** **Not now** shows the saved record read-only with a persistent status line **An unsaved draft is waiting for this date** and a **Review draft** button. This keeps one stored draft per date and makes deferral explicit.
6. **Restore draft:** sets `draft` to the stored row's draft, `savedDraft` to the current saved record (or `blankDraft`), records the draft's `revision` and `clientId` (new `clientId` for this editor session, adopting the stored revision), marks the editor **Recovered unsaved draft — not saved**, and keeps the draft row in storage until the next autosave, a save, or a discard. No record is created or changed. Derived cycle views do not change.
7. **Discard draft:** awaits `deleteDraft(date)`; on failure shows an error and keeps the prompt (no false claim); on success shows the saved record or blank draft and clears the prompt.

### 10.5 After browser restart or unexpected crash (proposed)

The same startup flow runs. A draft written before the crash is present if its transaction committed. The debounce window means the last few hundred milliseconds of typing before a hard crash may not be in storage; this is stated in the documentation and cannot be eliminated.

### 10.6 Invalid, corrupt or incompatible draft rows (proposed)

- Row fails `normalizeDraftRow` or has an unknown `formatVersion`: reported in `invalidDrafts` with date and reason; listed in the startup dialog and in a Log status when that date is opened; only **Discard** is offered. Never loaded, never repaired, never silently deleted.
- If a stored draft disappears between `loadDrafts()` and opening Log (another tab saved it): open Log treats the date as having no draft. If its row changed, the per-date check re-reads the current row by date through `getDraft(date)` (add this small repository read) before showing the prompt, so the prompt always reflects the latest row.

### 10.7 Storage quota or IndexedDB failure (proposed)

- **Startup `loadDrafts` failure:** the app still shows records (existing error handling for records/preferences is unchanged); draft recovery is unavailable and a status line says drafts could not be read from this device. If the whole database cannot open, the existing storage-error screen applies.
- **Autosave failure (`STORAGE_QUOTA` or `STORAGE_WRITE_FAILED`):** editing continues in memory; dirty state stays true; `beforeunload` stays active; a visible `role="status"` line in Log says **This draft is not yet stored on this device.** with the typed message. The next successful autosave clears it. A failed write never clears the stored row from a previous successful autosave.
- **Save failure:** the existing behaviour is kept: error shown, draft stays in memory, stored draft stays.
- **Discard/delete failure:** error shown; the draft stays; the pending transition is not completed (consistent with failed save/delete in WO-05A).

---

## 11. Save, discard, delete and full-deletion semantics

| Action | Record effect | Draft effect | Atomicity / failure rule |
|---|---|---|---|
| Explicit **Save record** succeeds | Written or updated through `saveRecordAndClearDraft`; `updatedAt` stamped by repository | Draft row for the date deleted in the **same transaction** | One transaction over `records` + `drafts`: either both happen or neither. No separate cleanup step, no crash window that leaves a stale draft after a save |
| Save fails (empty content, validation) | None | Unchanged (memory and stored row kept) | Existing `handleSave` validation return; nothing written |
| Save fails (storage error, quota, `RECORD_CONFLICT`, `DUPLICATE_DATE`, `RECORD_NOT_FOUND`) | None | In-memory draft kept; stored draft kept; dirty state kept | The transaction aborts, so the draft row is untouched. **A failed save never destroys the only recoverable copy** |
| Explicit **Discard draft and continue** (dialog) | None; the originally requested transition runs after cleanup | `deleteDraft(date)` awaited | If deletion fails: error shown, editor stays, draft stays, transition not performed |
| Explicit **Discard draft** (recovery prompt or startup list) | None | `deleteDraft(date)` | Same failure rule; prompt stays open on failure |
| Draft returns to clean values (user reverts edits) | None | Own draft row deleted (if this session owns the current revision) | If deletion fails, the row stays; on next Log open it is compared with the saved record, matches the base, and the recovery prompt can offer it (never auto-applied) |
| Date change (previous/next day, calendar openLog) with dirty draft | Guard opens existing confirmation | **Keep editing** keeps draft; **Discard** deletes this date's draft then changes date | Persisted draft for other dates is not touched |
| In-app navigation with dirty draft | Guard confirmation | Same | A draft returned to storage is still present if the user closes via **Keep editing** |
| Browser Back/Forward with dirty draft | Existing `onPop` + confirmation | Same | Unchanged from WO-05A/WO-05A.1 |
| Update banner **Update now**, clean draft | Reload to new version | Stored drafts survive the upgrade and are offered at next startup | Version 3 schema is unchanged by the reload |
| Update banner **Update now**, dirty draft | Existing confirmation | **Keep editing** keeps; **Discard draft and update** deletes the draft row, awaits it, then calls `applyUpdate()` | If deletion fails, updater is not triggered; error shown |
| **Delete record** succeeds | Record deleted | Any draft for the date deleted **in the same transaction** (`deleteRecord` extended) | Prevents a stale draft from restoring deleted information |
| **Delete record** fails | None | Memory and stored draft kept | Existing failure behaviour |
| **Full deletion** succeeds / blocked / failed | Existing lifecycle | `drafts` store cleared in the same clear transaction; `draftsCleared` reported | If the clear transaction fails, nothing is cleared and failure is reported; database deletion removes the database including drafts. Blocked state waits as today |
| **Import replace** succeeds | Records replaced | All drafts cleared in the same transaction | A draft based on an old journal cannot resurface against a replaced one |
| **Import replace** fails | Nothing changed | Drafts unchanged | Transaction abort |
| **Import merge** (additions, explicit overrides) | Selected records written | Drafts kept; a draft whose base record changed is flagged by the base comparison at recovery/save | Never silently overwritten |
| **Export** | Existing format v1 unchanged | **Drafts excluded** | Export stays records + preferences only; export is not changed |
| **Import** | Existing format v1 unchanged | Drafts are **not** read from import files | A backup file cannot inject drafts |
| Application upgrade / migration | Existing data preserved | Drafts preserved across v2 → v3 and future upgrades | Unknown future draft `formatVersion` is reported, not deleted |

**Failure window removed:** because Save and draft deletion share one transaction, there is no state where the record is saved but the old draft remains recoverable. If the transaction aborts (quota, conflict, crash), neither the record nor the draft changes.

---

## 12. Browser lifecycle guarantees and limitations

Which scenarios the proposed design protects, and which remain outside any application guarantee:

| Scenario | Protected? | Mechanism and honest limit |
|---|---|---|
| Refresh (F5, reload button) | **Yes, mostly** | A committed autosave survives. Edits in the last debounce window (about 500 ms) before the reload may be lost. The `beforeunload` prompt warns if the draft is dirty. `pagehide`/`visibilitychange` flush is best effort |
| Tab closure | **Yes, mostly** | Same as refresh. The `beforeunload` prompt appears where the browser allows it |
| Browser crash | **Yes, mostly** | IndexedDB transactions committed before the crash persist under normal browser conditions. Unflushed debounce edits are lost. No application code runs during a crash |
| Process termination (task manager, OS kill) | **Yes, mostly** | Same as crash. No unload event runs |
| Operating-system shutdown | **Partly** | The last committed transaction survives if the browser finished it and the OS flushed storage. Uncommitted writes and the debounce window can be lost |
| Power loss | **Partly** | Same as OS shutdown. IndexedDB durability depends on the browser and the filesystem |
| Device storage pressure / browser eviction | **Not guaranteed** | Browsers may evict site data under pressure unless storage is persistent. No `navigator.storage.persist()` request is proposed by default (see §21). Clearing site data deletes records, preferences and drafts together |
| Private / restricted browsing window | **Not guaranteed** | Site data is typically deleted when the private session ends; no application change alters this |
| Browser profile deletion / storage corruption | **No** | Outside application control; documented in the privacy text as for records |

**`beforeunload` accuracy:** the design registers `beforeunload` only while `draftDirty` is true, using the standard `event.preventDefault()` + `event.returnValue = ''` pattern with **no custom text and no data**. This is a last-resort prompt, not a save path. Browser behaviour differs: it requires prior user interaction in some engines, mobile browsers often ignore or suppress it, and it never runs on a crash or process kill. The application does not depend on it for durability. Asynchronous writes during `pagehide`/`unload` are **not** used as the primary durability mechanism; the design persists during editing.

**No claim is made** that any browser guarantees survival under all conditions. This table is the boundary that WO-06 documentation must restate.

---

## 13. Privacy and security assessment

- **Local-only:** drafts live only in the `gekkabijin` IndexedDB database on the device. No network call, no telemetry, no remote copy. The CSP (`connect-src 'self'`) is unchanged.
- **Encryption at rest:** none for drafts, matching records. The architecture has no key management, no password and no account. Introducing encryption for drafts alone would need a key source, would not protect against someone using the unlocked device/profile, and would create a false sense of security. **Recommendation:** do not encrypt; state clearly in `PrivacyPanel.tsx`, README and `docs/STORAGE-AND-OFFLINE.md` that unsaved drafts are stored locally in the same unencrypted browser storage as records. **Owner decision:** confirm no encryption.
- **Exposure via developer tools or local apps:** the same as records — anyone with access to this device and browser profile, or its files and backups, may read drafts. Drafts contain the same kinds of content as records (notes, symptoms, boundaries).
- **URLs, logs, Cache Storage:** no draft content in URLs (D-07, P-05), no draft logging, no draft in Cache Storage (the audit asserts cache entries contain no personal data; drafts live only in IndexedDB).
- **Retention:** drafts stay until save, discard, full deletion or the user's own browser-data clearing. **No automatic expiry is proposed.** A silent timer deletion would itself be unsaved-data loss. **Owner decision:** confirm no automatic expiry.
- **Full deletion:** drafts cleared in the same transaction; honest report via `draftsCleared`; the existing deletion dialog text must name unsaved drafts. Browser/device backups and earlier exports cannot be removed by the app (existing limitation text).
- **Export:** drafts are **not** included. An export file is a backup of saved records and preferences; including incomplete, unvalidated draft content would blur the record boundary and could export data the user never saved. **Owner decision:** confirm exclusion.
- **Import:** drafts are **not** included in imports, and an import never creates a draft. A merge import can make a stored draft stale; the base comparison handles that without overwriting.
- **Application upgrade:** drafts survive upgrades in the same database. Unknown future draft formats are reported and discardable, not silently deleted.
- **Quarantine behaviour:** invalid draft rows are reported and excluded like invalid records, but they are not mixed into the record quarantine list. The repository exposes them through `loadDrafts()`; Settings may optionally show a count (see §14 and §21).
- **No new third-party service or dependency:** no password, no account, no backend, no key management.

---

## 14. Accessibility and UX requirements

All prompts reuse `src/components/ui/Dialog.tsx` (portal, `role="dialog"`, `aria-modal="true"`, labelled title and description, focus on the panel, background inert, focus trap, Escape and backdrop close, focus restore). No new dialog primitive is proposed.

### 14.1 Recovery prompt semantics

- Title and description state plainly that the draft is **not a saved record** and that nothing has been changed yet.
- Each draft row's buttons include the date in the accessible name so repeated actions are distinguishable (for example **Restore draft for Saturday, 14 December 2026**? — dates use the existing `formatLongDate` output, no new format). Visible label may be shorter; `aria-label` carries the date.
- Default focus: the dialog panel. The destructive action is never the initial focus.
- Destructive actions use the existing `variant="danger"` Button and say **Discard**, never "OK" or "Yes".
- Escape and backdrop mean **Not now** (defer), never discard.

### 14.2 Recovered draft state in the editor

- While a recovered draft is loaded, Log shows a persistent, visually distinct status line inside the existing `log-actions__hint` status region: **Recovered unsaved draft — not saved** (text to be finalised with the owner-visible wording review). The standard dirty state and the existing draft guard apply to it.
- The distinction between draft and saved record is carried by text, not colour alone (existing visual-state rule).
- The **Save record** button remains the only way to turn the draft into a record. No button labelled "Restore" or "Recover" may itself save.

### 14.3 Screen-reader announcements and focus

- Autosave success is silent: it must not announce on each keystroke or add noise to the default status line.
- Autosave failure uses `role="status"` with a calm message; save/delete/discard failures keep the existing `role="alert"` error card.
- Opening the startup recovery dialog moves focus to the dialog panel as the existing `Dialog` does. On close, focus returns to the previously focused element. If the startup dialog appears over the Today screen, the previous element is restored on **Not now**.
- After **Restore draft**, focus stays with the editor as usual; after **Discard draft**, focus returns to the trigger or the editor heading.
- `aria-describedby` on every dialog carries the date and the consequence.
- The recovery prompt blocks the editor behind it through the existing `inert` behaviour, so background controls cannot be reached by keyboard or screen reader while the choice is open.

### 14.4 Stale and conflict communication

- Stale-draft notice (`DRAFT_CONFLICT`) is a normal status line plus one button; it is not a modal. It names the date and says the draft changed in another window.
- Record-conflict modal names the date, says the saved record changed after editing started, and names each choice's consequence in plain words (**Overwrite with my draft** says it replaces the saved record for this date).
- Invalid drafts are listed with the reason in plain words; no raw stored JSON is shown (same rule as quarantined records).

### 14.5 Testing and claims

Accessibility is verified by extending the existing axe states in `scripts/audit-wo05.mjs` (recovery dialog, conflict dialog, recovered-draft editor state; light and dark; 320 px) and by keyboard/focus assertions in Playwright. This design does **not** claim WCAG 2.2 AA conformity; manual screen-reader testing remains LR-04 (preview-stage residual risk accepted, not tested).

---

## 15. Proposed migration and backward compatibility

### 15.1 Migration to schema version 3 (proposed)

In `src/storage/schema.ts`: `SCHEMA_VERSION = 3`; add `DRAFTS_STORE = 'drafts'`; append to `MIGRATIONS`:

```ts
[
  3,
  (db) => {
    if (!db.objectStoreNames.contains(DRAFTS_STORE)) {
      db.createObjectStore(DRAFTS_STORE, { keyPath: 'date' });
    }
  },
],
```

- Steps 1 and 2 are unchanged.
- No existing row is read, rewritten or deleted.
- The upgrade transaction is all-or-nothing: a failure reports `STORAGE_MIGRATION_FAILED` and leaves version 2 with all existing data.
- A fresh install creates all three stores through steps 1–3.
- A version 1 database upgrades through steps 2 and 3 in order (existing preference migration still runs).
- A version 4+ database is still refused with `STORAGE_VERSION_TOO_NEW`.
- `indexedDbRepository.inspect` and `open` keep their meaning; `RepositoryInfo` may add a draft count only if needed (not required).

### 15.2 Backward compatibility and downgrade

| Situation | Result |
|---|---|
| Current build (v3) opens a v2 database | Upgrades to v3, existing records and preferences intact; no drafts exist yet |
| Current build opens a v3 database | Normal open |
| An older v2 build opens a v3 database | `VersionError` → `STORAGE_VERSION_TOO_NEW`; the app shows its storage-error screen and **does not change the database**. Records are not lost, but the old build cannot read them until the current build is used again |
| Rollback of the WO-06 commit | A revert restores the v2 build, but a browser that already upgraded its database holds v3. Rolling back is therefore **only safe for browsers that never opened the v3 build, or with an explicit downgrade migration the owner authorises**. The forward path is preferred: fix forward with the current build |

The downgrade limit is the cost of transactional Save-plus-clear-draft. The alternative (a separate `gekkabijin-drafts` database) would keep v2 compatible for records but loses atomicity and adds a second database deletion path; it is **not recommended**.

### 15.3 Draft format version

`DRAFT_FORMAT_VERSION = 1` is separate from the IndexedDB schema version. A future change to the draft row shape bumps the draft format version and defines an explicit conversion or a report-and-discard path in the same migration step. Rows with an unknown format version are reported and never loaded or overwritten.

---

## 16. Detailed implementation sequence

Each stage is independently reviewable. **No stage begins without the owner's WO-06 implementation work order.**

### Stage 0 — Owner decision gate

- **Objective:** settle §21 decisions.
- **Subsystems:** none (governance).
- **Files:** none. This report is the input.
- **Tests:** none.
- **Acceptance:** written owner decisions recorded in the WO-06 work order (and in `docs/DECISIONS.md` only if a new decision ID is created).

### Stage 1 — Draft contract, validation and pure helpers

- **Objective:** define `DraftRow`, `DRAFT_FORMAT_VERSION`, `DraftBaseSnapshot`, `normalizeDraftRow`, and the shared saved-record signature helper without touching storage.
- **Subsystems:** `src/storage/draftContract.ts` (new), `src/data/recordDraft.ts` (export a shared signature helper that `LogScreen.draftSignature` also uses).
- **Migration:** none.
- **Expected tests:** new `tests/unit/draftStorage.test.ts` — valid row accepted; missing fields, bad date, wrong enum, both exact and approximate set, notes over limit, unknown format version, wrong `revision`/`clientId` rejected with a reason; saved-record signature ignores `updatedAt` and selection order; signature matches `draftSignature` for every `RecordDraft` fixture in existing tests.
- **Dependencies:** none.
- **Acceptance:** typecheck, tests typecheck, new unit file green; existing tests unchanged and green.
- **Rollback:** revert the commit; no data effect.

### Stage 2 — Schema version 3 and repository draft methods

- **Objective:** add the `drafts` store and the repository methods with transactional guarantees.
- **Subsystems:** `src/storage/schema.ts`, `src/storage/contract.ts`, `src/storage/indexedDbRepository.ts`, `src/app/initialLoad.ts` (call `loadDrafts`).
- **Migration:** version 3 as §15.1.
- **Expected tests:** extend `tests/unit/storage.test.ts` (or new `tests/unit/draftRepository.test.ts`): fresh v3 open; v1 → v3 and v2 → v3 upgrade preserving records and preferences; failed migration 3 keeps v2 data; `putDraft` create/revision bump/concurrent conflict; `deleteDraft` true/false; `saveRecordAndClearDraft` success both written and draft gone; quota failure on record or draft put leaves both stores unchanged; `RECORD_CONFLICT` leaves record and draft unchanged; `DUPLICATE_DATE`/`RECORD_NOT_FOUND` leave draft; `deleteRecord` clears same-date draft and leaves other dates; `replaceAll` and `applyImport('replace')` clear all drafts; `applyImport('merge')` keeps drafts; full deletion clears drafts and reports `draftsCleared` in deleted, blocked and failed outcomes; update of the fake-indexeddb tests that construct `DeletionStatus`/`DeleteOutcome`; `initialLoad` includes drafts.
- **Dependencies:** Stage 1.
- **Acceptance:** all unit tests green; no UI change yet.
- **Rollback:** revert; note the v3 downgrade limit for browsers that already opened the schema.

### Stage 3 — Autosave and unload guard in the editor

- **Objective:** persist the draft during editing and warn on unload.
- **Subsystems:** `src/app/AppState.tsx` (new `draft*` actions and per-date draft state), `src/features/log/LogScreen.tsx` (autosave hook-up, `clientId`, revision, `base` snapshot, flush on `visibilitychange`), new `src/app/useLogDraftAutosave.ts` (debounce, conflict outcome handling) or equivalent small module.
- **Migration:** none beyond Stage 2.
- **Expected tests:** unit test for debounce/pure scheduling logic; E2E in a new `tests/e2e/draft-durability.spec.ts`: edit → wait for autosave → reload → startup recovery dialog appears; **Restore** loads the draft as unsaved and the record is unchanged in IndexedDB; **Save record** then writes the record and removes the draft row; clean draft triggers no `beforeunload` and no draft row; dirty draft registers `beforeunload` (assert the event contract, not the prompt appearance); autosave failure status with injected quota error keeps the draft in memory and dirty.
- **Dependencies:** Stage 2.
- **Acceptance:** existing `draft-guard.spec.ts` and `update.spec.ts` pass unchanged in six projects; new tests pass in six projects.
- **Rollback:** revert; existing in-memory behaviour remains.

### Stage 4 — Recovery flows, conflicts and deletion integration

- **Objective:** complete the startup dialog, per-date recovery/conflict prompts, discard cleanup, same-transaction delete/import/full deletion wiring and Settings deletion wording.
- **Subsystems:** new `src/features/log/LogRecoveryDialog.tsx` (or `src/components/...`), `src/components/layout/AppShell.tsx` or `src/app/App.tsx` (startup dialog mount), `src/features/log/LogScreen.tsx`, `src/app/AppState.tsx`, `src/features/settings/DataManagementPanel.tsx` (dialog text naming drafts), `src/features/settings/PrivacyPanel.tsx` (draft local-storage statement).
- **Migration:** none.
- **Expected tests:** E2E recovery/discard/conflict/delete/import/full-deletion flows (§17); multi-tab scenarios in one browser context (§9); axe states added to `scripts/audit-wo05.mjs`; existing full suite green.
- **Dependencies:** Stage 3.
- **Acceptance:** acceptance criteria in §19 all demonstrated; all six Playwright projects green.
- **Rollback:** revert; note the downgrade limit.

### Stage 5 — Optional cross-tab notification (owner decision)

- **Objective:** optional `BroadcastChannel('gekkabijin')` notices to refresh stale editors earlier; no network.
- **Subsystems:** `src/app/AppState.tsx`, `src/storage/indexedDbRepository.ts` or a small `src/app/crossTab.ts`.
- **Tests:** two-tab E2E where a clean editor refreshes after another tab saves; existing tests unchanged.
- **Acceptance:** only if the owner includes it; the concurrency contract of §9 holds without it.

### Stage 6 — Documentation, evidence and completion report

- **Objective:** reconcile living docs with the implemented behaviour and record verification.
- **Subsystems/docs:** `docs/STORAGE-AND-OFFLINE.md` (§1 storage, §4 deletion, §7 "what is not present"), `README.md` (status table and privacy limits), `docs/ARCHITECTURE.md` (schema line), `docs/HANDOFF.md`, `docs/TEST-PLAN.md` (verification record), `docs/reports/` (WO-06 completion report), `PROGRESS.md` if in scope, `docs/README.md` index row.
- **Acceptance:** `node scripts/verify-docs.mjs` and `node scripts/verify-spec-examples.mjs` pass; documentation names the remaining limits accurately (debounce window, eviction, private windows, LR-03/LR-04 not tested, LR-05 still deferred).
- **Rollback:** documentation revert.

---

## 17. Required unit, integration and E2E tests

Locations follow the existing structure: Vitest unit tests in `tests/unit/`, Playwright E2E in `tests/e2e/` run across the six configured projects (`playwright.config.ts`). All existing assertions stay unchanged unless a contract extension requires it (the `DeletionStatus`/`DeleteOutcome` field).

### 17.1 Unit tests

| Area | Required cases |
|---|---|
| Draft validation | Valid row; each malformed field; both boundary precision flags; notes limit; custom-symptom limits; unknown `formatVersion`; non-object; wrong key types |
| Signatures | Saved-record signature ignores `updatedAt` and list order; stable across serialisation |
| Schema | Fresh v3; v1 → v3; v2 → v3 preserves records, preferences and quarantine behaviour; migration failure leaves v2; newer schema refused |
| Draft writes | Create (revision 1); update by owner; stale revision from another `clientId` → `conflict` with current row; same revision after owner re-adopts; quota failure leaves row unchanged |
| Atomic save | Success: record present, draft gone, in one transaction; record validation failure: both unchanged; conflict: both unchanged; `create` when record exists and `update` when missing leave draft intact; quota failure in either store put leaves both unchanged |
| Delete | Record and same-date draft removed together; other drafts intact; failure keeps both |
| Import | Replace clears drafts; merge keeps drafts; failed apply keeps drafts and records |
| Full deletion | Drafts cleared and `draftsCleared` true; store-clear failure reports nothing cleared; blocked state reports drafts not yet cleared then cleared on success; database deletion removes drafts |
| Startup load | `loadInitialState` returns drafts and invalid rows; `loadDrafts` failure path |

### 17.2 E2E tests (all six projects)

| ID | Flow |
|---|---|
| D-01 | Edit notes → wait for autosave commit → reload → startup **Unsaved drafts found** dialog lists the date → **Review** opens Log with the recovery prompt; the stored record in IndexedDB is still the old value or absent |
| D-02 | Recovery prompt **Restore draft** loads all fields (bleeding, flow, classification, exact/approximate flags, moods, energy, pain, symptoms, custom symptoms, notes) as unsaved; derived views (cycle day, forecast) match the saved records, not the draft; **Save record** persists and clears the draft row |
| D-03 | Startup dialog **Discard draft for {date}** removes the draft row; no prompt on next Log open |
| D-04 | **Not now** closes the dialog; drafts remain; opening Log for that date shows the waiting-draft status and **Review draft** |
| D-05 | Browser refresh with the dirty draft shows the browser unload prompt contract where the engine supports it (dirty → handler active; clean → no handler) |
| D-06 | Close the page after autosave (simulated tab close) and open a new page in the same context → recovery prompt appears with the last committed draft |
| D-07 | Failed save (injected quota as in existing `draft-guard.spec.ts` pattern) keeps the in-memory draft and the stored draft; recovery after reload still offers it |
| D-08 | Explicit discard through the existing in-app dialog deletes the stored draft and continues; after reload no recovery prompt appears |
| D-09 | Successful **Delete record** removes the record and the draft row; reload shows no recovery prompt |
| D-10 | **Delete all data** from Settings clears records, preferences and drafts; after reload no recovery prompt; success message names drafts; full-deletion confirmation dialog text matches |
| D-11 | Import **replace** with a stored draft clears it; import **merge** keeps it and the recovery prompt shows the conflict variant when the base record changed |
| D-12 | Record changed after draft start (second tab or direct DB write): recovery shows **Saved record changed**; **Keep saved record** deletes the draft; **Restore draft (unsaved)** loads the draft and Save then updates only after the explicit base-check path |
| D-13 | Record deleted after draft start: recovery prompt says the record was deleted; Restore + Save creates a new record explicitly |
| D-14 | Corrupt/incompatible draft row: startup lists it as unreadable with a reason and only **Discard**; opening that date never loads it |
| D-15 | Keyboard and focus: Tab stays inside recovery dialog, background `#root` is inert, Escape = **Not now**, focus restored; accessible names include the date |
| D-16 | Multi-tab same date: tab A and tab B both edit; B gets the stale-draft notice after A's autosave and does not overwrite stored draft; moving B's next save returns `RECORD_CONFLICT` and no silent overwrite occurs |
| D-17 | Update banner while a recovered draft is dirty still uses the existing update confirmation; **Discard draft and update** deletes the draft row before reload; **Keep editing** keeps it |
| D-18 | Privacy: no draft content in URLs, Cache Storage or external requests; an existing no-external-request assertion stays green; export file contains no draft |
| D-19 | Existing `draft-guard.spec.ts` and `update.spec.ts` behaviour unchanged (regression, no edits to those tests) |

---

## 18. Failure-injection and recovery tests

| Injection | Method | Expected result |
|---|---|---|
| Quota error on draft put | Patch `IDBObjectStore.prototype.put` for `drafts` (same pattern as the existing save-failure test in `tests/e2e/draft-guard.spec.ts`) | Autosave status error visible; in-memory draft and dirty state kept; earlier stored draft unchanged; `beforeunload` active |
| Quota or unknown error on record put inside `saveRecordAndClearDraft` | Patch `put` for `records` | Save fails with typed error; draft row and draft in memory kept; no partial write |
| Error on draft delete inside `saveRecordAndClearDraft` | Patch `delete` for `drafts` | Transaction aborts; record not changed; draft remains; failure reported |
| Error on draft delete during discard | Patch `delete` for `drafts` | Prompt/editor stays; transition does not run; error shown |
| Failed migration 3 | Unit: call `runMigrations` with a throwing step 3 in a fake factory, or abort the upgrade transaction | `STORAGE_MIGRATION_FAILED`; reopened database is still version 2 with all records and preferences |
| Corrupt draft row | Raw `put` into `drafts` with missing/bad fields or `formatVersion: 99` | Listed as invalid; never loaded; discardable; records unaffected |
| Two tabs, one deletes all data | Open two pages in one context; delete in page A | Page B sees the existing blocked/auto-complete deletion behaviour; drafts gone in both after completion |
| Tab crash simulation | Close the page context after autosave, open a new page | Draft present; recovery offered; no record written until explicit Save |
| Save/close race | Edit, choose Save, immediately close | If the transaction committed, record saved and draft gone; if not, record unchanged and draft still present (one of the two, never a mismatch) |
| Full-deletion failure (existing simulation pattern in `storage.test.ts`) | Existing deletion failure fakes | Failure is never reported as success; `draftsCleared` reflects the actual state |

Each recovery test must also assert that the authoritative `records` store and derived views are unchanged before the explicit save step.

---

## 19. Acceptance criteria for a future WO-06

1. Only in-scope files change: storage contract/schema/repository, `initialLoad`, `AppState`, Log editor/recovery components, Settings deletion wording, tests, audit states and documentation. No domain, calculation, export format, service worker, `public/_headers`, dependency or hosting change.
2. A draft is written during editing; refresh, tab close and crash in normal conditions leave a recoverable draft. The last debounce window and browser/OS eviction remain stated limits.
3. No draft is ever written to `records` without an explicit **Save record** action. Recovery never changes the authoritative record, cycle calculations or forecasts.
4. Save success and draft removal happen in one transaction; Save failure (validation, quota, conflict, missing record) preserves both the in-memory draft and the stored draft.
5. Explicit discard removes the draft; if removal fails, the user sees the failure and the draft remains.
6. Record deletion, full deletion and import replacement clear the relevant drafts in the same transaction; full deletion honestly reports `draftsCleared`.
7. Multi-tab edits and saves never silently overwrite a newer draft or record; conflicts are surfaced with explicit choices.
8. Invalid, corrupt or incompatible draft rows are reported and never loaded, repaired or silently deleted.
9. A successful save or delete never leaves a draft that would later re-prompt or restore deleted information.
10. Recovery, conflict and discard flows work by keyboard with the existing `Dialog` accessibility behaviour; new axe states report zero violations; manual screen-reader testing is still not claimed.
11. Existing unit and E2E suites pass unchanged except for the documented `DeletionStatus`/`DeleteOutcome` field; new tests cover §17 and §18; tests fail on the baseline where the new behaviour is absent.
12. `npm run typecheck`, `npm run typecheck:tests`, `npm run test:unit`, `npm run build`, the full `CI=1 npm run test:e2e` in six projects, `node scripts/verify-docs.mjs` and `node scripts/verify-spec-examples.mjs` pass, with exact results recorded.
13. Living documentation describes the implemented draft behaviour and its limits; the "no automatic draft persistence" statement is removed only when verified and replaced by the accurate new limit list.
14. `main` unchanged; ordinary commit; fast-forward push to `progress` only; no tag, release or deployment.

---

## 20. Risks, trade-offs and unresolved decisions

### 20.1 Risks and trade-offs

| ID | Risk / trade-off | Assessment and mitigation |
|---|---|---|
| R-01 | Schema version bump: an older build cannot open a v3 database | Accepted trade-off for atomic Save-plus-clear. Documented in the completion report; rollback requires an owner decision. Alternative separate database rejected (§6, §15.2) |
| R-02 | Last debounce window can still be lost on a hard crash | Inherent to asynchronous storage. Keep the debounce short (500 ms); flush on `hidden`; state the limit honestly; the `beforeunload` prompt covers graceful exits where supported |
| R-03 | Private windows and eviction can remove drafts | Same as records; no application guarantee; document and keep privacy wording accurate. Optional `navigator.storage.persist()` request is an owner decision |
| R-04 | Drafts hold personal data in browser storage | Same threat model as records; unencrypted; cleared on full deletion; excluded from export and Cache Storage; stated in the Privacy panel and README |
| R-05 | Stale draft could reappear a long time later | Base comparison and explicit conflict prompt; no auto-apply; discard is one explicit action |
| R-06 | More dialogs could interrupt the core flow | Prompts appear only when a draft actually exists for that date; **Not now** defers; no prompt after clean save or discard |
| R-07 | Cross-tab behaviour adds complexity | Optimistic concurrency is small and lives in one transaction per operation; no locks, no leader election; optional notification is a separate stage |
| R-08 | Existing deletion contract changes | `draftsCleared` is an additive field but changes literal shapes in tests; all affected tests are updated in Stage 2 |
| R-09 | E2E timing of autosave | Tests wait for a deterministic observable (status or stored row via `page.evaluate`), not a fixed sleep; debounce is short and configurable in tests |
| R-10 | WebKit/Firefox differences in IndexedDB and unload prompts | Six-project E2E coverage; unload prompt asserted by handler contract, not appearance; no guarantee claimed |
| R-11 | Autosave write volume | One small row per debounce burst (under roughly 16 KB); acceptable for personal journaling; no history of drafts kept |

### 20.2 Unresolved decisions

The following remain the owner's. They do not block the technical design; they block the start of an implementation work order.

1. Approve the storage choice: new `drafts` object store in the existing database, schema version 3, one draft per date (§7).
2. Accept the downgrade limit: a v3 database cannot be opened by a v2 build (§15.2).
3. Approve the recovery UX: startup list dialog plus per-date prompt with **Restore draft / Discard draft / Not now**, and the conflict prompt with **Restore draft (unsaved) / Keep saved record / Not now** (§10).
4. Approve the **Not now** behaviour: editor read-only for that date until the draft is reviewed or discarded (§10.4).
5. Approve the multi-tab contract: optimistic revision check for drafts, base-check `RECORD_CONFLICT` for record saves, explicit **Overwrite with my draft** (§9). This extends the record-save behaviour beyond drafts.
6. Approve or decline the optional `BroadcastChannel` cross-tab notification (Stage 5, §9.3).
7. Confirm no encryption for drafts, no automatic expiry, exclusion from export and import, and clearance on full deletion (§13).
8. Decide whether to request persistent storage (`navigator.storage.persist()`) — **recommendation: no**.

### 20.3 Fitness against the design quality requirements

| Requirement | Satisfied by |
|---|---|
| No draft silently overwrites an authoritative DayRecord | Explicit Save only; base check; no automatic write |
| Failed save preserves recoverable input | One transaction aborts; memory and stored draft kept |
| Recovery never implicitly saves | Recovery loads the editor only; dirty relative to saved record |
| Successful save has a clear draft-cleanup contract | `saveRecordAndClearDraft` one transaction |
| Deletion leaves no stale draft that restores deleted information | Same-transaction draft clear on record delete, replace and full deletion |
| Full deletion includes drafts | `drafts` cleared and `draftsCleared` reported; database deleted |
| Multi-tab edits do not silently overwrite | Revision and base checks with explicit conflict UI |
| Approximate/uncertain date semantics preserved | Four boundary flags stored and restored unchanged; domain rules untouched |
| Recovery does not alter cycle calculations until explicit save | Draft never enters `records`; cycle view derives from `records` only |
| Offline supported | IndexedDB only; no network |
| No network or telemetry | No new external request; CSP unchanged |
| Migration preserves existing data | Additive step 3; atomic upgrade; v2 data untouched |
| Smallest robust design | One store, one key, no indexes, no locks, no new dependency, no new storage engine |

**Known limitation of the current architecture that the design does not remove:** cross-tab visibility of changes made by another tab in a clean editor (without Stage 5) still requires a reload or reopening the date; the design guarantees no silent overwrite, not live synchronisation. Browser storage eviction and session clearing are also outside application control.

---

## 21. Explicit owner decisions required

| ID | Decision | Recommendation |
|---|---|---|
| OWD-06D-01 | Storage architecture for drafts | Separate `drafts` object store in the existing `gekkabijin` IndexedDB database, schema version 3, keyed by `date` |
| OWD-06D-02 | Downgrade limit | Accept that a version 3 database cannot be opened by a version 2 build; fix forward rather than downgrade |
| OWD-06D-03 | Recovery UX | Startup list of stored drafts plus per-date recovery prompt; **Restore draft / Discard draft / Not now**; conflict variant **Restore draft (unsaved) / Keep saved record / Not now** |
| OWD-06D-04 | Deferral behaviour | **Not now** keeps the draft and shows that date read-only with a **Review draft** action until the draft is resolved |
| OWD-06D-05 | Multi-tab concurrency | Optimistic revision check for drafts and base-check conflict outcome for record saves; no silent overwrite; explicit **Overwrite with my draft** |
| OWD-06D-06 | Cross-tab notification | Optional Stage 5 `BroadcastChannel`; recommendation: defer unless desired |
| OWD-06D-07 | Privacy settings for drafts | No encryption; no automatic expiry; excluded from export and import; cleared on full deletion; Local storage notice updated |
| OWD-06D-08 | Persistent storage request | Do not call `navigator.storage.persist()` in WO-06 |
| OWD-06D-09 | WO-06 scope and sequence | Approve Stages 1–4 and 6 (and 5 if chosen) as the basis of a separate WO-06 implementation work order |

No decision ID (D-xx) is changed by this report. If the owner wants the multi-tab record conflict rule recorded as a formal decision, that is a separate decision-register entry to be agreed at acceptance; it is not proposed here as already decided.

---

## 22. Final recommendation

**Status: READY FOR OWNER DECISIONS.**

The current unsaved-draft loss path is fully understood: the draft lives only in `LogScreen` component state, and the WO-05A guard protects in-app transitions only. No blocking technical unknown was found in the schema, repository, deletion lifecycle, test infrastructure or browser constraints. The recommended design adds one object store and one additive migration, keeps the domain, validation, calculations and export format unchanged, makes Save and draft cleanup atomic, makes deletion complete, makes recovery explicit, and defines multi-tab conflicts without locks or timestamp guesses.

The design is not ready for implementation until the owner settles the decisions in §21, in particular the storage architecture, the downgrade limit and the multi-tab record-conflict rule, and issues a separate WO-06 implementation work order.

**WO-06 has NOT been started or authorized.** No implementation code, test, fixture, dependency or configuration was changed by this design task. Only this report was added on `progress`.

---

## 23. References examined

**Governance and living documents (read in this task)**

- `AGENTS.md`
- `docs/HANDOFF.md`
- `docs/ARCHITECTURE.md` (sections on storage, service worker and offline behaviour)
- `docs/STORAGE-AND-OFFLINE.md` (full)
- `docs/DECISIONS.md` (decision tables, open items and status header)
- `docs/DOMAIN-MODEL.md` (record shape and multi-tab reference, `updatedAt` section)
- `docs/VALIDATION-SPEC.md` (duplicate dates and storage error family)
- `docs/LAUNCH-READINESS.md` (dispositions referenced)
- `docs/TEST-PLAN.md` (verification history and test inventory)
- `docs/future-plan/PRODUCT-ROADMAP.md` (WO-06 direction row)
- `docs/reports/WO-05C-DOCUMENTATION-RECONCILIATION-REPORT.md`
- `docs/reports/POST-WO-05B-NEXT-WORK-ORDER-ASSESSMENT.md`
- `docs/reports/WO-05B-OWNER-ACCEPTANCE.md`, `docs/reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md` (summary level)
- `docs/README.md`, `README.md`

**Source and tests inspected (read in this task)**

- `src/features/log/LogScreen.tsx` (full)
- `src/app/AppState.tsx` (full)
- `src/app/App.tsx`, `src/app/initialLoad.ts`, `src/app/useServiceWorkerUpdate.ts`
- `src/storage/schema.ts`, `src/storage/contract.ts`, `src/storage/indexedDbRepository.ts` (full)
- `src/data/recordDraft.ts`, `src/data/types.ts`, `src/domain/types.ts`
- `src/components/ui/Dialog.tsx`, `src/components/layout/AppShell.tsx`, `src/features/settings/DataManagementPanel.tsx`, `src/features/settings/PrivacyPanel.tsx`
- `package.json`, `playwright.config.ts`
- `scripts/verify-docs.mjs` (full structure)
- `tests/e2e/draft-guard.spec.ts` (full), `tests/e2e/offline.spec.ts` and `tests/e2e/update.spec.ts` (test names), `tests/unit/storage.test.ts` (header and helpers)

**Repository-wide searches (verified results)**

- Search for `BroadcastChannel`, `beforeunload`, `pagehide`, `localStorage`, `sessionStorage`, `navigator.storage`, `indexedDB.databases`: no matches in `src/`, `public/`, `tests/` or `scripts/` except an unrelated test description string.

**Commands run in this task**

- `git status --short --branch`, `git log -3 --oneline`, `git rev-parse HEAD`, `git rev-parse main`, `git ls-remote origin refs/heads/progress refs/heads/main`
- `git ls-files src tests scripts public`
- `node scripts/verify-docs.mjs` and `node scripts/verify-spec-examples.mjs` (exact results recorded in the final response and in the commit record)

**Not run in this task:** application build, typecheck, unit tests and Playwright suites. This is a design-only task and no application code changed; running those suites would not test the proposed design.

