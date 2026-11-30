# Gekkabijin — Future-Plan Progress Log

**Document:** `docs/future-plan/PROGRESS-LOG.md`

Chronological record of significant product-direction changes and progress.
Maintainers add an entry whenever a future-plan item is researched, approved,
started, completed, deferred or rejected, and when a decision changes the
product direction.

This log records direction, not technical implementation detail — implementation
evidence lives in stage reports under `docs/reports/`.

---

## 2026-11-29 — WO-00 completed (baseline verification and clean restart)

- The original UI/UX baseline archive was verified against its recorded
  SHA-256; the repository direction shifted from continuing the previously
  reported but undelivered Stage B work to a clean restart on the verified
  baseline.
- The central domain lesson was settled and carried forward: menstrual-period
  **observations** are not the same thing as **complete periods**; partial records
  are valid and must be preserved; boundaries are only ever explicit user
  assertions; missing days are never interpreted.
- Estimate rules settled: ≥3 eligible intervals; mean for 3–4 with min–max range;
  median for 5–6 with Type-7 IQR; outward rounding; half-day ties toward the later
  date; anchor = most recent explicit start; expired windows are not shown.
- Decision that the previously reported production code is not accepted as
  baseline (no complete deliverable was ever received).

## 2026-11-30 — WO-01 D-05 clarification: bleeding is an observation; menstruation is a classification

- The owner approved the foundational distinction between bleeding observations
  and menstrual-period classifications (D-05): a user can record bleeding or
  spotting without claiming it is menstruation; cycle calculations operate only on
  explicitly classified menstrual events; unclassified or non-menstrual bleeding
  never enters any cycle calculation.
- The broader bleeding-event platform was explicitly deferred: current scope is
  menstrual-cycle journaling; future expansion is documented, not implemented.
- Related decisions recorded: D-03 (typical-length preferences removed), D-04
  (explicit duplicate/invalid rejection), D-06 (calendar/touch-target
  corrections), D-07 (section-level history, no personal data in URLs), D-08
  (estimate window status semantics).

## 2026-11-30 — WO-01 Stage A: foundation established

- GitHub repository initialized from the verified baseline (`main`); Stage A work
  on `progress` (see `docs/reports/WO-01-STAGE-A-COMPLETION-REPORT.md`).
- Stage A specifications written: architecture baseline, domain model
  (observations vs. classifications vs. boundary assertions; the twelve required
  scenarios), calculation specification (all worked examples verified by
  `scripts/verify-spec-examples.mjs`), validation specification, comprehensive
  test plan, decision register (D-01…D-12 plus open items), and this future-plan
  folder.
- Future direction registered: F-001 bleeding-event journal (Documented, not
  approved), F-002 contextual records, F-003 appointment-preparation summary,
  F-004 safety-oriented guidance (Research needed).
- Next direction decision: owner acceptance of Stage A, then a Stage B work order
  for the pure domain implementation.

## 2026-11-30 — WO-01A: Stage A audit corrections applied

- The independent Stage A audit was addressed on the `progress` branch
  (WO-01A). The domain model now carries an explicit three-state bleeding
  classification — unclassified / menstrual / non-menstrual (D-13) — replacing
  the boolean sketch that conflated "not classified" with "classified
  non-menstrual".
- Boundary assertions are gated by association (D-14): a start assertion alone
  can never anchor a cycle interval, the cycle day, or an estimate; only
  start assertions on explicitly menstrual-classified observations are
  calculation inputs. The audited Example F encoding was corrected; the
  specification checker now validates example records against the domain
  schema and demonstrates the eight mandatory eligibility rules.
- The public README was rewritten as a product introduction; the obsolete
  development-prompt document was removed from the repository; historical
  reports were labelled as development records; a documentation index was
  added (`docs/README.md`).
- The 15 binary baseline assets (3 icons, 12 screenshots) were restored to
  the repository after checksum verification; `docs/ASSETS.md` inventories
  them (O-03 resolved).
- Direction unchanged: menstrual-cycle journaling is the current scope; the
  broader bleeding-event platform remains future direction, not approved
  implementation; Stage B remains unauthorized until the owner accepts
  Stage A.

## 2026-11-30 — Publication authorization: repository public, GPL-3.0-only

- The owner authorized publishing the completed Stage A work to GitHub and
  superseded D-10's private-repository requirement: the repository remains
  public.
- Project licence fixed as GPL-3.0-only (SPDX): full GNU GPL version 3 text
  added as `LICENSE`, `package.json` declares the SPDX identifier, and the
  README licence section was updated. No prior project licence existed;
  O-02 (licence) and O-04 (visibility) are resolved.
- `main` and `progress` published to GitHub. `progress` was not merged into
  `main`: Stage A remains subject to independent review and formal owner
  acceptance.
- Because the only available GitHub connection is API-based, publication
  transfers text sources only; the 15 binary baseline files remain excluded
  from the repository (O-03 unchanged) and the local single baseline commit is
  published as a short sequence of size-bounded commits with a
  byte-identical final tree.
