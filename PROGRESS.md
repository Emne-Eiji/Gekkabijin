# Gekkabijin — Release Completion Progress

**Latest work order:** WO-06 — Log draft durability (R1 design, 2026-12-27).
**Goal:** implement durable local Log drafts on `progress`: schema v3 (`drafts`, `draftMeta`), transactional epoch/revision/owner-token fencing, the session controller with autosave and finalization, startup and per-date recovery, conflict handling, deletion/import integration and living-documentation reconciliation. Stage 5 (BroadcastChannel) is excluded. Implementation complete; awaits owner review and acceptance.

**Branches:** work happens on `progress`. `main` is untouched (`f798030`). Nothing is merged or deployed.

---

## 1. Prior work (WO-01 to WO-04)

See the stage and work-order reports in `docs/reports/` and the summary in
`docs/README.md`. WO-03C-F was accepted and closed by the owner on 2026-12-22;
WO-04 (D-18 / O-06 / O-07 / repository description) was accepted by the owner
(`docs/reports/WO-04-D18-O06-O07-CLOSURE-REPORT.md`).

## 2. Work-order history after WO-04

| Work order | Date | Status |
|---|---|---|
| WO-05 Stage G production audit, hardening and release-readiness evidence | 2026-12-22 | Delivered on `progress`; independent audit returned PASS WITH FINDINGS; actionable findings closed under WO-05A |
| WO-05A independent audit finding closure | 2026-12-23 | Accepted by the product owner on 2026-12-25; IA-01 closed through WO-05A.1; IA-02 to IA-04 informational |
| WO-05A.1 browser-history draft-guard regression coverage | 2026-12-24 | Completed; committed Playwright tests; IA-01 closed by the owner under WO-05A acceptance |
| WO-05B cross-browser verification and launch-readiness disposition | 2026-12-25 | Accepted by the product owner on 2026-12-25; dispositions for LR-01 to LR-05 recorded |
| WO-05C living-documentation reconciliation after WO-05B | 2026-12-25 | Completed; awaits owner review |
| WO-06 Log draft durability (R1 design) | 2026-12-27 | Implemented on `progress`; awaits owner review; not owner-accepted |
| WO-06A Draft race verification and recovery freshness | 2026-12-28 | Implemented on `progress`; awaits owner review; not owner-accepted |

Reports: `docs/reports/WO-05-STAGE-G-REPORT.md`,
`docs/reports/WO-05-EVIDENCE-INDEX.md`,
`docs/reports/WO-05A-AUDIT-FINDING-CLOSURE-REPORT.md`,
`docs/reports/WO-05A-OWNER-ACCEPTANCE.md`,
`docs/reports/WO-05A1-COMPLETION-REPORT.md`,
`docs/reports/WO-05B-LAUNCH-READINESS-DISPOSITION-REPORT.md`,
`docs/reports/WO-05B-OWNER-ACCEPTANCE.md` and
`docs/reports/WO-05C-DOCUMENTATION-RECONCILIATION-REPORT.md`,
`docs/reports/WO-06-OWNER-DECISIONS.md`,
`docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md` and
`docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md`.

## 3. Launch-readiness dispositions (owner-accepted, 2026-12-25)

| Item | Disposition |
|---|---|
| LR-01 Firefox | CLOSED — VERIFIED |
| LR-02 WebKit | CLOSED — VERIFIED (Playwright WebKit engine coverage, not physical iOS Safari) |
| LR-03 real-device testing | PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY OWNER (not tested; still required before broader public release) |
| LR-04 manual screen-reader testing | PREVIEW-STAGE RESIDUAL RISK ACCEPTED BY OWNER (not tested; still required before broader public release or any WCAG 2.2 AA conformity claim) |
| LR-05 production security headers and HSTS | DEFERRED — DEPLOYMENT-ACCEPTANCE GATE (no production origin selected or verified) |

The single living register is `docs/LAUNCH-READINESS.md`.

## 4. Open items and limitations

- **Not done:** deployment, production-origin header verification, physical-device testing and manual screen-reader testing; nothing is merged to `main`.
- **Unsaved Log draft (WO-06):** drafts are stored locally in IndexedDB schema v3 (unencrypted, no automatic expiry, excluded from export/import). The last committed draft survives refresh, tab closure and crash. Edits inside the 500 ms debounce window, a crash before a transaction commits, storage eviction, cleared browser data and private windows can still lose recent or all drafts. Recovery and `Not now` never save a record; an explicit Save is always required. A v2 build cannot open a v3 database (fix forward).
- **Next step:** WO-06 and the narrow WO-06A follow-up await owner review. `docs/reports/WO-06-OWNER-DECISIONS.md` records the owner decisions authorized in the WO-06 work order; owner acceptance remains outstanding for both. WO-06A adds the two missing D-20 pending-debounce races, a deterministic deferred-Save UI test, and authoritative saved-record refresh before recovery classification (with a long-lived-tab regression test); the R1 protocol, schema and debounce are unchanged.
- Legacy `medicationContext` values in old records/exports are preserved read-only and are never displayed or used.

The living-document reconciliation is recorded in `docs/reports/WO-05C-DOCUMENTATION-RECONCILIATION-REPORT.md`,
`docs/reports/WO-06-OWNER-DECISIONS.md`,
`docs/reports/WO-06-IMPLEMENTATION-COMPLETION-REPORT.md` and
`docs/reports/WO-06A-IMPLEMENTATION-COMPLETION-REPORT.md`.
