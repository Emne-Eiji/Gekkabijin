# Gekkabijin — Storage, Export/Import and Offline Operation

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/STORAGE-AND-OFFLINE.md
**Status:** Implemented under WO-03 (Stages C–F) on `progress`. Import **apply** is
paused pending owner decision O-01; calendar marker artwork and wording are
provisional pending O-06.

This document describes how the implemented application keeps data on the
device, how backup files are shaped, and how offline operation works. It does
not change any approved specification; the governing rules remain
`docs/ARCHITECTURE.md` §5, `docs/VALIDATION-SPEC.md` and `docs/DECISIONS.md`.

---

## 1. Local storage

- **Engine:** IndexedDB, database name `gekkabijin`, schema version `1`
  (`src/storage/schema.ts`).
- **Object stores:**
  - `records` — one `DayRecord` per local calendar date, keyed by `date`.
  - `preferences` — one row, key `app`, holding the `StoredPreferences`
    (theme, estimate visibility, boundary-question answers, question
    presentations, reminder dismissals).
- **Nothing derived is stored.** Episodes, completed periods, intervals,
  statistics, estimates and calendar markers are recomputed from the records
  on every load.
- **Migrations:** ordered steps in `MIGRATIONS`. The upgrade transaction is
  all-or-nothing. A database written by a newer schema is never downgraded
  (`STORAGE_VERSION_TOO_NEW`).
- **Validation at the boundary:** every write passes `validateDayRecord`
  (`src/domain/validation.ts`) before a transaction starts. A create on an
  existing date is rejected (`DUPLICATE_DATE`); an update to a missing date is
  rejected (`RECORD_NOT_FOUND`); `updatedAt` is stamped by the repository.
- **Atomic writes:** a single write, a `replaceAll` and a full deletion each
  run in one transaction. A failure (including `QuotaExceededError` →
  `STORAGE_QUOTA`) aborts the transaction and leaves the previous state in
  place.
- **Quarantine:** a stored record that fails validation on read is reported,
  kept in place unchanged, and excluded from trusted reads. It is never
  dropped or repaired. The Settings screen lists quarantined records.
- **Full deletion:** clears both stores and deletes the database itself
  (`deleteEverything`). The database is then reopened empty so the app stays
  usable. The Settings screen asks for confirmation first.
- **Failure states:** storage errors are typed (`src/storage/contract.ts`).
  When no storage can be opened, the app shows an explanation and a retry
  action; it does not fall back to memory-only records.
- **Encryption:** none. Browser storage is not automatically encrypted; see
  the Privacy panel and the public README.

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

## 3. Import

- **Parsing and validation (`parseImportFile`):** the file is read as text,
  parsed as JSON, and the format tag and version are checked. A structurally
  invalid file, wrong format or unsupported version is rejected with a
  message. Within a valid file, each record is validated individually;
  valid records are kept and invalid or duplicate entries are listed with
  their position, date and reason (`rejected`). Nothing is written during
  preview.
- **Plan (`planMergeImport`):** merge mode keeps existing records for the same
  date and reports the skipped dates; replace mode replaces the whole record
  set. Both plans are pure functions and are unit-tested.
- **Apply — paused (open decision O-01):** the owner has not yet chosen the
  default import mode. Until O-01 is decided, the Settings screen shows the
  preview, the rejected list and a note that applying is paused. The
  repository functions needed for apply (`replaceAllRecords`,
  `updatePreferences`) are implemented and tested.

## 4. Service worker and offline operation

- **Service worker (`public/sw.js`):** registered in production builds only
  (`import.meta.env.PROD`). During development no service worker is
  registered, so the dev server is never cached.
- **Precache list:** the Vite plugin in `vite.config.ts` writes the hashed
  build files, the manifest, the icons and `index.html` into `dist/sw.js`, and
  replaces a build version constant. The cache name is
  `gekkabijin-shell-<build version>`.
- **Cache contents:** application shell files only. Service-worker requests to
  other origins are not intercepted and not cached. Journal records stay in
  IndexedDB only and never enter Cache Storage.
- **Fetch strategy:** navigation requests are answered with the cached
  `index.html` (section hash only, D-07). Same-origin static files are served
  from the cache first, otherwise from the network.
- **Updates:** a new build installs a new worker in the waiting state. The app
  shows a non-blocking banner offering to reload when convenient; the new
  worker activates only after the user chooses (or when all tabs are closed).
  Old caches are removed on activation.
- **Manifest:** `public/manifest.webmanifest` (name, short name, description,
  theme colours, display `standalone`, icons including a maskable icon).

## 5. What is not present

- No backend, account, cloud sync, analytics, telemetry or remote asset.
- No push notification, badge or notification permission request (D-25).
- No background sync and no storage of personal data in URLs, logs or caches.
