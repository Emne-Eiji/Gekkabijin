# WO-06 — Consolidated Product Owner Acceptance Record

**Project:** Gekkabijin (月下美人) — a private cycle journal
**Document:** docs/reports/WO-06-OWNER-ACCEPTANCE.md
**Branch:** `progress`
**Accepted milestone:** Log Draft Durability and Recovery Correctness
**Recorded:** 2026-12-30

This is the authoritative owner acceptance record for WO-06 and its three
follow-ups. It is a later record: it does not change or rewrite earlier
reports. Statements in earlier reports that owner review or acceptance was
pending were accurate when those reports were written.

## Owner decision (2026-12-30)

The product owner formally accepts all four work orders together as one
completed implementation milestone on `progress`:

- **WO-06** — Log Draft Durability
- **WO-06A** — Draft Race Verification and Recovery Freshness
- **WO-06A.1** — Recovery Async Fencing and Read-Failure Handling
- **WO-06A.2** — Recovery Dismissal and Cancellation Fencing

**Accepted milestone:** Log Draft Durability and Recovery Correctness on
`progress`, accepted 2026-12-30.

## Accepted implementation scope

The owner accepts the following implementation scope:

- IndexedDB schema v3 draft stores (`drafts`, `draftMeta`) and database epoch.
- Transactional epoch/revision/owner-token fencing.
- 500 ms autosave and the serialized session lifecycle.
- Explicit Save, overwrite, discard and recovery.
- Deletion and import/replace integration.
- Secure random-ID injection.
- Local-only draft storage with the documented privacy and downgrade
  properties (unencrypted, no automatic expiry, excluded from export/import,
  cleared by full deletion; a v2 build cannot open a v3 database — fix
  forward).
- **WO-06A:** pending-debounce Save/Discard races, deferred-Save busy-state
  coverage and authoritative saved-record refresh.
- **WO-06A.1:** authoritative read-failure handling and async action fencing.
- **WO-06A.2:** dismissal/cancellation fencing, protected busy phases and
  adoption-result handling.

## Owner-accepted limitations

### A. Adoption transaction boundary

UI cancellation cannot undo an IndexedDB adoption transaction that has
already committed. The stored draft content and base snapshot remain intact,
but the revision and owner token may advance. The cancelled result is not
installed into the editor or session. The prior local session may
subsequently receive `DRAFT_CONFLICT`; normal recovery remains available. The
committed transaction is **not** rolled back.

### B. WO-06A.2 `Not now` test substitution

The literal deferred-prompt sequence is unreachable in the current UI because
that prompt is not open while its classification read is pending. The
reachable pending recovery-classification refresh while the prompt is open is
tested, together with the shared cancellation handler and the relevant
dismissal routes. The unreachable sequence was **not** run.

### C. Validation evidence

The owner accepts the local validation evidence as reported in the four
completion reports. These were local results run by the coding agent; no CI
workflow or CI result is claimed. The R0 sensitivity baseline was not run.
These omissions do not block owner acceptance.

### D. Explicitly excluded

WO-06 Stage 5 `BroadcastChannel` cross-tab notification remains excluded. It
was not implemented.

### E. LR series are separate

This acceptance applies only to WO-06 and its follow-ups. It does not reopen,
close or otherwise change LR-01 through LR-05.

## LR-series clarification

- **LR-03** physical-device testing and **LR-04** manual screen-reader testing
  are not current implementation tasks or blockers for this acceptance. Revisit
  them when a genuinely ready-to-test prototype is available for the owner to
  test. Until then, they are not immediate work items. They remain unperformed
  and unverified. Their existing requirements are preserved: physical-device
  testing before broader public release, and manual screen-reader testing
  before broader public release and before any WCAG 2.2 AA conformity claim.
- **LR-05** production security headers and HSTS remains a separate
  deployment-acceptance gate.

The living register `docs/LAUNCH-READINESS.md` remains authoritative for the
LR series and is not changed by this acceptance.

## Authority limits

- This acceptance does **not** authorize merge to `main`, deployment, release,
  tagging, DNS, hosting or production security-configuration changes.
- This acceptance does not create a new `D-xx` decision.
- The owner remains the sole acceptance authority.

## References

| Item | Reference | Commit |
|---|---|---|
| WO-06 implementation and completion report | `docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md` | `bc29203208640ab498fa45e4497e608594601522` |
| WO-06A implementation | `docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md` | `46fa3bc6fc6c5ffb10ef81d719f2715ffdbf3e31` |
| WO-06A completion report | `docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md` | `2fbbde6a93e9a56f58be2ad6986b3d50f9a21e6f` |
| WO-06A.1 implementation | `docs/reports/WO-06A.1-IMPLEMENTATION-COMPLETION-REPORT.md` | `81ca81de046b041378ec81c07f66d1c8ca740224` |
| WO-06A.1 completion report | `docs/reports/WO-06A.1-IMPLEMENTATION-COMPLETION-REPORT.md` | `9d9cb5d86817edb6549e97d86903cde4ec179a63` |
| WO-06A.2 implementation | `docs/reports/WO-06A.2-IMPLEMENTATION-COMPLETION-REPORT.md` | `39008615788539480a09499c9440a79b9cdb0906` |
| WO-06A.2 completion report | `docs/reports/WO-06A.2-IMPLEMENTATION-COMPLETION-REPORT.md` | `e2aa67bb9f415059e72a1b67085ee839f9b84502` |

Related records: `docs/reports/WO-06-OWNER-DECISIONS.md` (owner decisions
authorized in the WO-06 work order) and `docs/LAUNCH-READINESS.md` (the
separate LR register).
