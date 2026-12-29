# Gekkabijin — Storage, Export/Import and Offline Operation

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/STORAGE-AND-OFFLINE.md
**Status:** Implemented under WO-03 (Stages C–F) and completed under WO-03A
(2026-12-19) on `progress`; security headers and the dirty-draft update
confirmation were added under WO-05 (2026-12-22); the WebKit first-install
update-banner defect was corrected under WO-05B (2026-12-25); WO-06
(2026-12-27) added schema v3 with durable local Log drafts (database epoch,
per-date revision, owner-token fencing, transactional adoption, startup and
per-date recovery, and explicit Save/overwrite/delete integration). Import apply
follows the approved O-01 rule (merge by default, replacement only after
explicit destructive confirmation). Calendar marker artwork and wording are
accepted and implemented under O-06 (owner decision, 2026-12-22): the existing
markers, labels, legend and calendar integration are reused.

This document describes how the implemented application keeps data on the
device, how backup files are shaped, and how offline operation works. It does
not change any approved specification; the governing rules remain
`docs/ARCHITECTURE.md` §5, `docs/VALIDATION-SPEC.md` and `docs/DECISIONS.md`.

---

## 1. Local storage

- **Engine:** IndexedDB, database name `gekkabijin`, schema version `3`
  (`src/storage/schema.ts`).
- **Object stores:**
  - `records` — one `DayRecord` per local calendar date, keyed by `date`.
  - `preferences` — one row, key `app`, holding the `StoredPreferences`
    (theme, estimate visibility, first-use acknowledgement, boundary-question
    answers, question presentations, reminder dismissals).
  - `drafts` — one Log draft slot per local calendar date, keyed by `date`.
    An active row holds the draft content, its base snapshot (whether a record
    existed, its content signature and timestamp), a monotonic per-date
    revision, a random owner token and a diagnostic session id. A discarded
    or saved slot becomes a cleared tombstone that keeps the date and the
    revision and holds no draft content.
  - `draftMeta` — one row, key `meta`, holding `formatVersion` and the random
    database epoch. A missing or corrupt meta row fails closed; ordinary
    operations never silently mint a new epoch.
- **Nothing derived is stored.** Episodes, completed periods, intervals,
  statistics, estimates and calendar markers are recomputed from the records
  on every load.
- **Migrations:** ordered steps in `MIGRATIONS`. Version 1 created the stores;
  version 2 adds `onboardingAcknowledged: false` to an existing version 1
  preferences row while preserving all other values. Version 3 creates the
  `drafts` and `draftMeta` stores and seeds the initial epoch inside the same
  versionchange transaction. The epoch and owner tokens use the injected
  random-ID generator (`randomId`, default `crypto.randomUUID` with a
  `crypto.getRandomValues` UUID v4 fallback; no `Math.random()`). A malformed
  preference row is left unchanged and reported as corrupt; it is never
  repaired into different meaning. The upgrade transaction is all-or-nothing,
  so a migration failure leaves the previous version and data unchanged.
  A database written by a newer schema is never downgraded
  (`STORAGE_VERSION_TOO_NEW`). **Downgrade limitation:** a v2 build cannot open
  a v3 database; fix forward rather than silently downgrading.
- **Validation at the boundary:** every write passes `validateDayRecord`
  (`src/domain/validation.ts`) before a transaction starts. A create on an
  existing date is rejected (`DUPLICATE_DATE`); an update to a missing date is
  rejected (`RECORD_NOT_FOUND`); `updatedAt` is stamped by the repository.
- **Atomic writes:** a single write, a `replaceAll`, an import apply and a
  full deletion each run in one transaction. A failure (including
  `QuotaExceededError` → `STORAGE_QUOTA`) aborts the transaction and leaves
  the previous state in place.
- **Quarantine:** a stored record that fails validation on read is reported,
  kept in place unchanged, and excluded from trusted reads. It is never
  dropped or repaired. The Settings screen lists quarantined records. Under
  WO-03C (IR-05) the repository exposes the quarantined list through typed
  `getQuarantined()` and `subscribeQuarantine()` members; a corrupt record
  first seen during a normal read such as `loadAll()` (for example one
  written by another connection after the app opened) is reported immediately,
  duplicates are never added, and the Settings card updates in the current
  session without a reload. No polling or background monitor is used, no raw
  corrupt content is shown, and the safe exclusion from calculations is
  unchanged.
- **First-use acknowledgement (WO-03C, IR-01):** acknowledging the notice
  awaits the authoritative IndexedDB preference write. While the write is
  pending the button is disabled and shows a saving state, and duplicate
  activation is ignored. The notice is dismissed only after the write
  succeeds; on failure it stays visible with a calm error and a retry action.
  There is no synchronous fallback, no localStorage/sessionStorage copy and no
  reliance on `beforeunload`. Limitation: if the page is closed or reloaded
  during the brief pending write, the write can be aborted and the notice is
  shown again on the next launch; persistence is never claimed before the
  write completes.
- **Failure states:** storage errors are typed (`src/storage/contract.ts`).
  When no storage can be opened, the app shows an explanation and a retry
  action; it does not fall back to memory-only records.
- **Encryption:** none. Browser storage is not automatically encrypted; see
  the Privacy panel and the public README.

### 1.1 Unsaved Log drafts (WO-06)

- **Local and unencrypted:** unsaved Log drafts live in the same browser
  database as records, are not encrypted, have no automatic expiry and are
  excluded from export and import. Only **Save record** turns a draft into a
  record. Recovery, restore and `Not now` never write a `DayRecord`.
- **Autosave:** while the Log editor is dirty, a trailing 500 ms debounce
  writes the draft through a serialized promise queue. Clean content writes
  nothing. A `DRAFT_CONFLICT` suspends autosave without a retry loop; a
  storage failure keeps the in-memory text and dirty state. `visibilitychange`
  flush is best effort, and `beforeunload` only warns — it is not a save.
- **Concurrency:** every conditional operation runs in one IndexedDB
  `readwrite` transaction that compares the database epoch, the per-date
  revision and the random owner token (`DraftFence`) before writing. There is
  no timestamp-based conflict resolution and a failed check changes nothing.
  `DRAFT_CONFLICT` (slot changed) and `RECORD_CONFLICT` (saved record changed)
  are distinct outcomes. No `BroadcastChannel` is used.
- **Recovery:** startup lists unsaved drafts by date only (no content hints);
  unreadable draft rows are listed separately with a plain-word reason and are
  discard-only. Per-date opening blocks editing until the slot is resolved:
  Restore adopts ownership transactionally, Discard adopts then conditionally
  discards, and `Not now` leaves the date read-only with a **Review draft**
  action. An adoption conflict refreshes the prompt; it is never silent.
  Before classifying a stored draft (ordinary recovery or "Saved record
  changed"), the Log reads the authoritative saved record through the
  repository and refreshes the in-memory records, so an already-open tab with
  stale records still sees a later change; reopening the prompt from the
  deferred state re-reads as well. A failed record read shows an honest error,
  keeps the stored draft untouched and allows no recovery decision. **Review
  saved record** (the saved-record conflict dialog) likewise relies on a
  successful authoritative read: if the read fails, the dialog stays open with
  an explicit read error, the draft and its base snapshot are unchanged, and no
  in-memory record is used as a fallback; a later successful review works
  normally. The stored draft's original base snapshot is never replaced by the
  fresh read. Asynchronous recovery and review handlers capture the active
  date, load generation and operation generation before their first await and
  check them after every await, so a completion from an earlier date, load or
  obsolete component instance cannot update another date's UI, prompt,
  conflict state, session or stored draft. **WO-06A.2:** user dismissal is
  authoritative over pending work. `Not now` advances the operation generation
  before closing the prompt, so a pending recovery review cannot reopen it;
  `Keep editing here without autosave` and `Cancel` do the same for the pending
  Load latest draft and Review saved record actions. Dialog header close, Escape
  and backdrop use the same cancellation handlers. During the prompt's protected
  Restore/Discard mutation phase, all dismissal routes are consistently
  unavailable (Not now and close are disabled; Escape and backdrop are ignored).
  If cancellation happens during a draft adoption call, its returned result is
  not installed into the editor, local draft or session; an adoption transaction
  that already committed may have advanced the stored draft's revision and owner
  token, but keeps the draft content and base recoverable through the normal
  recovery prompt or Review latest draft path.
- **Save, overwrite and successor session:** Save writes the record and the
  cleared tombstone in one transaction. After success the old session
  generation is ended permanently and a new generation starts with
  `ownerToken: null` at the returned tombstone revision, so a later edit
  creates a new active draft at `revision + 1`. A saved-record conflict shows
  an explicit dialog; **Overwrite with my draft** uses the observed record
  content signature and the exact fence in one transaction.
- **Deletion, replace and import:** deleting a record writes a cleared
  tombstone in the same transaction as the record delete, fencing stale draft
  writers. Import replace and `replaceAll` clear all draft slots and
  regenerate the epoch in the same transaction; merge preserves slots and the
  epoch. Full deletion clears records, preferences, drafts and tombstones and
  writes a new epoch in the clear transaction, reports `draftsCleared` and
  truthfully reports blocked, failed and successful states.
- **Durability guarantee and limits:** the last committed draft survives
  refresh, tab closure and crash. Edits in the debounce window, a crash before
  the transaction commits, browser storage eviction, cleared site data and
  private-window storage limits can still lose the latest or all drafts.

## 2. Export file

`src/data/transfer.ts` defines the single local backup format:

```json
{
  "format": "gekkabijin-export",
  "formatVersion": 1,
  "exportedAt": "ISO-8601 timestamp",
  "recordCount": 0,
  "records": [],
  "preferences": {}
}
```

- File name: `gekkabijin-backup-YYYY-MM-DD.json` (local date).
- Records are sorted by date. The file holds only user-owned data: no caches,
  diagnostics, derived values or secrets.
- The export is created in the browser as a Blob download. Nothing is
  uploaded.

## 3. Import (O-01 implemented)

**File-size limit (WO-03C, IR-02):** an import file larger than 10 MB
(10 × 1024 × 1024 = 10,485,760 bytes) is rejected with an actionable message
before `file.text()` is called and before JSON parsing. The parser enforces the
same byte limit itself, so an oversized malformed file is rejected for its size
only. A file exactly at the limit is accepted; no file is truncated and no
partial import is attempted.

**Parsing and validation (`parseImportFile`):** the file is read as text,
parsed as JSON, and the format tag and version are checked. A structurally
invalid file, wrong format or unsupported version is rejected with a
message. Within a valid file, each record is validated individually. Valid
records are kept; invalid or duplicate entries are listed with their position,
date and reason (`rejected`). Nothing is written during preview.

**Rejected records block apply.** If the preview contains any rejected record,
the apply control is disabled and the interface says that the file must be
corrected and exported again. The journal is not changed. This follows the
validation pipeline rule that a record failing validation fails the import.
A legacy preference object without `onboardingAcknowledged` is accepted and
normalized to `false`; malformed preferences reject the file.

**Preview and plans (`planImport`, `planMergeImport`, `planReplaceImport`):**
both plans are pure functions and are unit-tested.

- **Merge (default, O-01):**
  - a missing date is listed as a record to add;
  - an existing record with identical user content (ignoring `updatedAt`) is
    listed as unchanged and left untouched;
  - an existing date with different content is a **conflict**. The user sees
    each conflict date with an explicit choice: *Keep my existing record*
    (default) or *Use the imported record for this date*. The plan is
    deterministic and idempotent; existing records are never overwritten
    silently;
  - the preview shows separate counts and lists for records to add, existing
    records unchanged, conflicts and rejected records.
- **Replace (explicit destructive action):**
  - the user must select Replace all records, read the consequences (records
    removed, replaced, unchanged, preferences), and confirm in a destructive
    confirmation dialog;
  - the complete valid incoming set replaces the journal.

**Preferences:** when the file contains preferences, the preview offers an
optional restore checkbox (default on). When chosen, the file's preferences
replace current preferences in the same transaction; otherwise current
preferences are kept.

**Apply (`applyImport` → repository `applyImport`):** validates every record
and the preferences before starting a transaction, then writes the records
(and optional preferences) in one transaction. A failure aborts the whole
transaction, so the import is atomic: no partial application. On success the
app reloads records and preferences from the repository and clears the
preview.

## 4. Full deletion (tracked lifecycle)

Full deletion has an explicit lifecycle: `idle`, `deleting`, `blocked`,
`deleted` and `failed`. `blocked` is not terminal. The contract exposes
`DeletionStatus`, `getDeletionStatus()` and `subscribeDeletion()` so the
application can mirror the real state.

When a connection is open, `deleteEverything` first clears the `records` and
`preferences` stores in one transaction. It then closes that connection and
asks IndexedDB to delete the database. `blocked` keeps the same deletion
request pending; a later `success` or `error` on that request drives the
terminal state. A call made while `deleting` or `blocked` returns the same
pending promise and never starts a second competing request. The operation
does not require an open connection, so a retry after failure works without
the connection that the failed attempt closed. `open()` refuses while deletion
is `deleting` or `blocked` so the repository cannot block itself.

| State | Meaning | Interface behaviour |
|---|---|---|
| `idle` | No deletion operation is tracked | Ordinary Settings controls |
| `deleting` | Stores are being cleared or the database removal request is in progress | Shows `Deleting your journal data…`; delete control disabled |
| `blocked` | Stores were cleared when a connection was open, and the same pending request is waiting for another connection to close | Says deletion is waiting for another open Gekkabijin window or connection to close; no success or failure claim; no retry click is needed. A later `success` changes the UI to deleted automatically; a later `error` changes it to failed |
| `deleted` | The database itself was removed | Reports `Your Gekkabijin journal database has been deleted.` and that browser/operating-system backups and export files are not removed; opens a fresh empty database connection |
| `failed` | The request errored or the store-clearing transaction failed | Reports failure with the actual error message; preserves the typed error and cause for diagnosis; keeps the failed status visible even after reopening the cleared database; offers a functional Try again action |

`deleteEverything()` resolves to a discriminated `DeleteOutcome` (WO-03C,
IR-OBS-07). Its primary discriminator is `status`: `deleted` means the stores
were cleared and the database was removed; `failed` carries an `error` and is
never presented as success, whether the store-clearing transaction failed
(`databaseDeletion: 'not-attempted'`, nothing cleared) or the database removal
failed (`databaseDeletion: 'failed'`, stores cleared as reported by
`recordsCleared`/`preferencesCleared`). The result has no `ok` flag that could
read a terminal failure as success. If a deletion request reports `blocked` and
later errors, only failure is reported; if it later succeeds, only success is
reported. If the store-clearing transaction fails, no success is reported, no
data is cleared, and the previous journal stays in place. The confirmation dialog explains that the app cannot
guarantee deletion of copies outside its control: browser or device backups,
filesystem remnants, and export files saved earlier. The interface never
claims complete deletion when the underlying operation did not succeed.

## 5. Service worker and offline operation

- **Service worker (`public/sw.js`):** registered in production builds only
  (`import.meta.env.PROD`). During development no service worker is
  registered, so the dev server is never cached.
- **Precache list and version:** the Vite plugin in `vite.config.ts` writes the
  hashed build files, the manifest, the icons and `index.html` into
  `dist/sw.js`. The build version is a SHA-256 over the relative path and full
  content of every precached file plus the worker source, so any content
  change produces a new cache name `gekkabijin-shell-<build version>`.
- **Cache contents:** application shell files only. Service-worker requests to
  other origins are not intercepted and not cached. Journal records stay in
  IndexedDB only and never enter Cache Storage. Hosting configuration files
  such as `_headers` are excluded from the precache list by the build plugin.
- **Fetch strategy:** navigation requests are answered with the cached
  `index.html` (section hash only, D-07). Same-origin static files are served
  from the cache first, otherwise from the network. Cache matching uses
  `ignoreVary: true` so cached files work offline.
- **Updates:** a new build installs a new worker in the waiting state. The app
  shows a non-blocking banner offering to reload when convenient; the new
  worker activates only after the user chooses (or when all tabs are closed).
  Old caches are removed on activation. A failed or interrupted update leaves
  the old active worker serving the shell. When the daily-log editor holds an
  unsaved draft, choosing Update now opens a confirmation dialog first; the
  draft is kept unless the user explicitly chooses to discard it and update
  (WO-05, G-07).
- **Unsaved daily-log draft protection (WO-05A, AUD-02):** saved records live in
  IndexedDB; the Log editor also keeps an in-memory draft that is not stored
  until Save record succeeds. If the draft differs from the saved record, an
  in-app transition that would replace the editor opens a confirmation dialog
  before anything changes. Protected transitions: navigation to Today,
  Calendar, Insights or Settings; Close; previous-day and next-day actions;
  opening another day; and browser back/forward to another section. The two
  choices are **Keep editing** (cancel the pending transition; keep the current
  date and every draft value) and **Discard draft and continue** (discard the
  unsaved draft and perform the originally requested transition once). A clean
  draft does not prompt. The confirmation reuses the shared modal dialog:
  accessible name and description, focus inside the dialog, focus trap, inert
  background, Escape and backdrop dismissal as cancel, and focus restored on
  cancel. It is separate from the update confirmation; the two dialogs do not
  open together. The draft is cleared only after a successful save or
  successful deletion; a failed save or deletion keeps the draft and its
  unsaved state. A pending transition is cleared when the choice is made, so
  no stale transition survives.
- **Manifest:** `public/manifest.webmanifest` (name, short name, description,
  theme colours, display `standalone`, icons including a maskable icon).

## 6. Security headers and Content Security Policy (WO-05)

- **`public/_headers`:** a Cloudflare Pages / Netlify header file copied by the
  Vite build to `dist/_headers`. It sets a restrictive Content Security
  Policy (`default-src 'self'`; `script-src 'self'`; `style-src 'self'`;
  `img-src 'self'`; `font-src 'self'`; `connect-src 'self'`; `manifest-src
  'self'`; `worker-src 'self'`; `media-src 'none'`; `object-src 'none'`;
  `base-uri 'self'`; `form-action 'self'`; `frame-ancestors 'none'`), with no
  `unsafe-eval`, no `unsafe-inline` and no wildcard. It also sets
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, a
  restrictive `Permissions-Policy`, `X-Frame-Options: DENY`,
  `Cross-Origin-Opener-Policy: same-origin`, HSTS, and `Cache-Control:
  no-cache` for `/sw.js`.
- **Compatibility:** the production build (including the service worker,
  offline reload and update flow) is verified under these headers by
  `tests/e2e/security-headers.spec.ts` and `scripts/audit-wo05.mjs`, with zero
  CSP violations and zero external requests. The service-worker precache uses
  only same-origin shell files.
- **Deployment limitation:** these headers are effective only when the host
  serves the built output. They are verified locally against a static server
  that applies `dist/_headers`; they are not active on any deployed origin
  until a separate deployment work order verifies the actual HTTP response
  (LR-05 is **DEFERRED — DEPLOYMENT-ACCEPTANCE GATE**, owner decision
  2026-12-25; see `docs/LAUNCH-READINESS.md`).

## 7. What is not present

- No encryption, automatic draft expiry, persistent-storage request,
  `BroadcastChannel` notification or backend/telemetry. **Limits of draft
  durability:** the last committed draft survives refresh, tab closure and
  crash, but edits inside the 500 ms debounce window, a crash before a
  transaction commits, storage eviction, cleared browser data and private
  windows can still lose recent or all drafts. A `beforeunload` warning is
  best effort only, not a save. Saved records are not affected and remain in
  IndexedDB. A v2 build cannot open a v3 database (fix forward).
- No backend, account, cloud sync, analytics, telemetry or remote asset.
- No push notification, badge or notification permission request (D-25).
- No background sync and no storage of personal data in URLs, logs or caches.
