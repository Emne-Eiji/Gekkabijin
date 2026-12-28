# WO-06 — Log Draft Durability: Owner Decisions

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Work order:** WO-06 — Log Draft Durability Implementation (2026-12-27)
**Implementation branch:** `progress`
**Stable branch:** `main` (unchanged, `f798030b98231e469da8209d4882f5f701f78a28`)
**Design authority:** `docs/reports/WO-06D-LOG-DRAFT-DURABILITY-DESIGN.md`,
Revision R1, commit `e5ee41eb1fb7093d85548228166b6a8884868846`
**Status:** Implementation complete; **owner acceptance is outstanding**. This
record transcribes the decisions the owner authorized in the WO-06 work order.
It does not grant or claim owner acceptance, and it does not create new
`D-xx` entries in `docs/DECISIONS.md`.

---

## 1. Authorization

The WO-06 work order states that the product owner reviewed and agreed to the
R1 design recommendations and authorized implementation of WO-06 within the
scope below. The owner remains the sole acceptance authority. Completion,
passing tests or publication of reports is not owner acceptance.

Baseline verified before implementation:

- `progress`: `e5ee41eb1fb7093d85548228166b6a8884868846`
- `main`: `f798030b98231e469da8209d4882f5f701f78a28`

## 2. Approved R1 design decisions (work order §2)

| R1 decision | Topic | Authorized decision |
|---|---|---|
| OWD-06D-01 | Storage architecture | Keep the existing IndexedDB database `gekkabijin`; schema version 3; add `drafts` (keyPath `date`) and `draftMeta` (keyPath `key`); one active draft slot per date; cleared tombstones retain date and monotonic revision; one database epoch row in `draftMeta`; all repository operations use IndexedDB transactions; the UI never accesses IndexedDB transactions directly |
| OWD-06D-02 | Downgrade | Accept that a v2 build cannot open a v3 database; fix forward rather than silently downgrade; document the rollback limitation |
| OWD-06D-03 | Recovery UX | Startup list of unsaved drafts; per-date recovery prompt; Restore draft / Discard draft / Not now; saved-record conflict variant; invalid draft rows are discard-only; recovery never saves a DayRecord |
| OWD-06D-04 | Deferral behaviour | `Not now` leaves the date read-only with a `Review draft` action until the stored draft is resolved |
| OWD-06D-05 | Multi-tab concurrency | Implement the exact R1 protocol: database epoch, per-date monotonic revision, random `ownerToken`, diagnostic `ownerSessionId` never used as authorization, exact `DraftFence` compare-and-swap, transactional adoption, conditional discard, atomic Save and draft tombstone, explicit checked overwrite, distinct `DRAFT_CONFLICT` and `RECORD_CONFLICT` outcomes; no timestamp-based conflict resolution |
| OWD-06D-06 | Cross-tab notification | Do **not** implement `BroadcastChannel` in WO-06 (R1 Stage 5 excluded); the transactional protocol must work without it; live cross-tab notification may be considered separately later |
| OWD-06D-07 | Privacy | No encryption; no automatic expiry; drafts excluded from export and import; full deletion clears draft content and all draft slots; tombstones and the epoch may remain until full deletion; no persistent-storage request; no backend, account, analytics, telemetry, remote synchronization or new third-party dependency |
| OWD-06D-08 | Persistent storage request | Do not call `navigator.storage.persist()` in WO-06 |
| OWD-06D-09 | Tombstone retention | Accept that cleared tombstones (date and revision only) and the epoch row remain until full deletion as fencing state; no compaction in WO-06 |
| OWD-06D-10 | Work-order scope | Implement R1 Stages 1–4 and 6; Stage 5 is excluded |

Additional owner authorizations in the work order:

- Domain rules, export/import format, CSP, service worker and dependencies are
  not changed.
- Draft saves are excluded from export/import; full deletion clears drafts and
  reports `draftsCleared`; Save is always explicit; recovery never saves a
  DayRecord; no timestamp conflict resolution.

## 3. Mandatory implementation requirements from independent review (work order §3)

These two requirements are authorized as mandatory parts of the implementation.

- **§3A — Session lifecycle after successful Save.** Implement a clear
  successor-session lifecycle. After a successful Save, the old generation is
  permanently fenced from UI updates and further persistence; the editor gets
  the returned tombstone revision and current epoch; a new editing
  generation/session starts with `ownerToken: null`; a later edit creates a new
  active draft at the observed tombstone revision + 1; the ended controller
  never schedules writes again; delayed completions from the old generation do
  not update React state or the new controller. Choose and document either an
  explicit controller reset/new-generation operation or a newly instantiated
  controller using the returned fence.
  - **Implementation choice (option 1):** explicit new-generation reset inside
    `LogDraftSession` (`beginSuccessor`) that increments the generation, issues
    a new random session id, sets the fence to
    `{ expectedRevision: returnedTombstoneRevision, ownerToken: null }` and
    status `ready`. Callbacks capture the generation and ignore mismatches.
    Documented in code comments and covered by unit and E2E tests.
- **§3B — Deterministic random ID injection during migration.** Use one
  generator interface for production and tests: production default is
  cryptographically secure random UUID generation (`crypto.randomUUID`, with a
  `crypto.getRandomValues` UUID v4 fallback); no `Math.random()` fallback;
  deterministic test generator; migration 3 seeds the initial epoch inside the
  active versionchange transaction; epoch regeneration during bulk invalidation
  and owner-token generation during create/adoption use the same generator.
  Missing or corrupt meta rows fail closed and never silently mint an epoch
  during ordinary operations. Migration failure leaves the prior database
  version and data unchanged.

## 4. Governance constraints confirmed

- All work on `progress`; `main` untouched.
- Ordinary commits and fast-forward publication only.
- No force push, rebase, history rewriting, reset, merge into `main`, tag,
  release, deployment, hosting, DNS or security-header change.
- No out-of-scope work.
- Baseline and final refs, stage commits, changed-file scope and verification
  results are recorded in `docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md`.
