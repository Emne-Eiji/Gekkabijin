# WO-01 Stage A — Completion Report (historical development record)

**Project:** Gekkabijin (月下美人) — The Beauty Under the Moon — A private cycle journal
**Work order:** WO-01, Stage A: Product Domain Specification, Architecture Baseline,
Future Direction Register, and GitHub Workflow
**Prepared by:** the Stage A development session (technical lead role)
**Date:** 2026-11-30
**Status at report time:** Stage A work complete; awaiting product-owner acceptance

> **Historical development record.** This report records WO-01 Stage A as it
> completed on 2026-11-30, including facts that were true at that moment only
> (for example, the repository being empty before the publication
> authorization completed in a restarted session). It is preserved as evidence
> and provenance, not as current status. The WO-01A audit corrections
> post-date it; fresh verification results are in
> `docs/reports/WO-01A-COMPLETION-REPORT.md`.

Legend used throughout: **[Verified]** = reproduced with evidence;
**[Implemented]** = actually done in this stage; **[Proposed]** = recommended, not
done; **[Owner decision]** = requires the product owner.

---

## 1. Executive summary

Stage A is complete as a specification-and-foundation stage. The baseline archive
was verified against its recorded SHA-256 and reproduced cleanly: TypeScript with
no diagnostics, an identical-size production build, and 12/12 e2e tests passing.
The GitHub repository strategy was executed locally in full: the verified baseline
was committed to `main` and all Stage A work was committed in coherent units to
`progress`. Thirteen required documents were written, including a domain model
that separates bleeding observations from menstrual classification, a calculation
specification whose every worked example is reproduced by a 44-assertion checker,
and the complete `docs/future-plan/` register.

One deliverable could not be completed: **the push to GitHub**. The authorized
GitHub connection failed on every call after the first write attempt — including
read calls that had succeeded minutes earlier — and did not recover despite
repeated retries with waits over roughly 45 minutes. The repository
(`https://github.com/Emne-Eiji/Gekkabijin`) is therefore still empty at the time
of this report. The complete project — **including the full `.git` history with
both branches** — is delivered in the Stage A archive in this conversation, so the
owner can complete the push with a single command (§2) or re-authorize the push in
a restarted session.

No application source was modified. No implementation stage was started. No
deployment occurred.

## 2. Repository and branch status

| Item | State |
|---|---|
| Repository | `https://github.com/Emne-Eiji/Gekkabijin` — **empty at report time** (verified read-only via anonymous `git ls-remote`; no refs exist) |
| Reason | The authorized GitHub plugin connection failed on every call after the first write attempt (writes and reads, e.g. `get_me`, `list_branches`); retries over ~45 minutes, including 90 s and 120 s waits, all failed |
| Local `main` | Commit `6035160` — baseline import: original Qwen UI/UX skeleton (63 text files) |
| Local `progress` | 9 commits on top of `main` (list in §12); working tree clean |
| Owner remedy (recommended) | The delivered archive contains the complete repository (`.git` with both branches). From the extracted archive root: `cd gekkabijin && git remote add origin https://github.com/Emne-Eiji/Gekkabijin.git && git push -u origin main && git push -u origin progress` — or restart the session and instruct LOKI to push; everything is prepared |
| Branch discipline | Two branches only, exactly as required; no merge into `main` has occurred or would occur before acceptance |

## 3. Baseline verification results — all [Verified]

| Check | Result |
|---|---|
| Archive SHA-256 | `293f7976…a72a9ba6` — **matches the recorded baseline exactly** |
| Archive contents | 103 entries = 78 files + 25 directories; no symlinks, no unsafe paths; note: "102 files" in earlier reports is inaccurate — actual: 78 |
| `npm ci` | Exit 0; lockfile SHA-256 identical before and after (`d8494559…b625`) |
| `npm run typecheck` | Exit 0, no diagnostics |
| `npm run build` | Exit 0; 612 KB; JS 193.84 kB (60.32 gzip); CSS 31.26 kB (6.18 gzip) — **identical to the sizes in the 29 Nov 2026 production inspection** |
| `npm run test:e2e` | 12/12 passed in 23.9 s (desktop-chromium 1440×900; mobile-chromium 390×844); includes axe checks (zero violations) and the zero-external-requests check |
| Spec arithmetic | `scripts/verify-spec-examples.mjs`: 44/44 assertions |
| Docs consistency | `scripts/verify-docs.mjs`: all checks passed, 14 documents |

Limits, stated honestly: single e2e run (retries: 0); mobile = desktop Chromium
with a mobile viewport; no real-device, screen-reader, service-worker, or
production-network verification (nothing of the kind exists in the baseline).

## 4. Documents created or updated — [Implemented]

Created (per WO-01 §8, exact names): `docs/ARCHITECTURE.md`,
`docs/DOMAIN-MODEL.md`, `docs/CALCULATION-SPEC.md`, `docs/VALIDATION-SPEC.md`,
`docs/TEST-PLAN.md`, `docs/DECISIONS.md`, `docs/future-plan/README.md`,
`docs/future-plan/PRODUCT-VISION.md`, `docs/future-plan/BLEEDING-EVENT-JOURNAL.md`,
`docs/future-plan/PRODUCT-ROADMAP.md`, `docs/future-plan/IDEA-REGISTER.md`,
`docs/future-plan/PROGRESS-LOG.md`. Updated: `docs/HANDOFF.md` (Stage A edition;
the prior GLM 5.4 handoff is preserved verbatim in the `main` history — WO-01 §8
authorizes updating it, and its binding principles are carried forward). Also
created: `scripts/verify-spec-examples.mjs` and `scripts/verify-docs.mjs
(§12 "documentation consistency checks"), plus the two report files in
`docs/reports/`. No filename changes were needed.

## 5. Decisions recorded — [Implemented]

`docs/DECISIONS.md` records, with stable identifiers: **D-01 … D-12** exactly as
approved in WO-01; carried-forward approvals (P-01…P-08: no production sample
data, future dates rejected, browser matrix + WCAG 2.2 AA, PWA-first, one
canonical origin, no personal data in URLs, storage-not-encrypted honesty,
bundled-licence policy); open decisions **O-01…O-05** (import default mode;
source licence; binary-asset completion on GitHub; repository visibility — see
§11; next-stage code-change approvals); and the rejected/superseded list
(typical-length inputs, every-bleeding-is-menstrual, the stored cycle table,
two-interval estimates, personal data in URLs, backend for headers).

## 6. Domain model explanation — [Implemented as specification]

The model separates four record kinds (D-05): a **bleeding observation** (dated,
flow, valid on its own); an explicit **menstrual classification** (user-asserted,
never inferred); explicit **start** and **end assertions** (only a start may
anchor an interval; only start+end completes a period); and **unclassified
bleeding** (the default). Derived concepts — episodes (consecutive classified
days, gaps break runs, never bridged), confirmed vs. partial periods, intervals,
cycle day — are computed from records, never stored as authority. An eligibility
matrix defines, per calculation, exactly which records may feed it. All twelve
required scenarios (mid-period start, unknown boundaries, isolated days,
corrections, gaps, forgotten first day, duplicates, invalid and future dates, …)
are specified with stored/derived/eligible/communicated outcomes. The demo-era
constructs are mapped to their replacements (`DailyEntry.periodState` evolves
naturally; the `CycleRecord` table is retired; typical-length preferences are
removed).

## 7. Menstrual versus non-menstrual bleeding distinction — [Implemented as specification]

Bleeding is an observation; menstruation is a classification. A user can record
bleeding or spotting without claiming it is menstruation. Unclassified or
non-menstrual bleeding is stored and displayed but never creates a cycle start,
anchors an interval, changes the cycle day, or enters any statistic — the rule is
stated verbatim in the domain model and demonstrated numerically in the
calculation spec's Example F. Missing days are never interpreted. No observation
is ever blocked, discarded, or completed artificially to satisfy a boundary rule.

## 8. Calculation rules and worked-example verification — [Verified]

D-02 rules are specified: most recent six eligible intervals; mean + min–max for
3–4; median + Type-7 IQR for 5–6; centre to whole day with half-day ties toward
the later date; outward floor/ceiling bounds; ≥3 intervals required; anchored to
the most recent explicit start; expiry only after the final date (D-08). All ten
worked examples (A–J) are reproduced by `scripts/verify-spec-examples.mjs`
(44/44). Key verified values: Example C intervals {26, 28, 29, 31, 33, 34} →
median 30, Q1 28.25, Q3 32.5, range 28–33 days, anchor 2026-11-02 → window
2026-11-30 to 2026-12-05, centre 2026-12-02. Earlier inconsistent renderings of
Worked Example C in previous agents' reports are superseded by these verified
values.

## 9. Future-plan documents and initial roadmap — [Implemented]

`docs/future-plan/` contains the README (promotion lifecycle: record → research →
propose → owner decision → work order), PRODUCT-VISION (broader personal
reproductive/bleeding-event journal direction; the nine example categories,
explicitly not a medical taxonomy; contextual records; health-awareness
objective), BLEEDING-EVENT-JOURNAL (with the binding principle "a bleeding event
must not automatically become a menstrual-period event"), PRODUCT-ROADMAP (status
per item; the broader journal marked `Documented / Future direction — not approved
for implementation`), IDEA-REGISTER (F-001 bleeding-event journal, F-002
contextual records, F-003 appointment-preparation summary, F-004 safety guidance —
`Research needed`), and PROGRESS-LOG (WO-00 completion, the D-05 clarification,
Stage A). No delivery dates invented; nothing future is claimed as approved.

## 10. Tests and validation actually performed — [Verified]

See §3 and `docs/reports/WO-01-VERIFICATION-EVIDENCE.md` for exact commands,
versions and outputs: archive hash; `npm ci` + lockfile integrity; typecheck;
build; Playwright browser install; 12/12 e2e (including axe and network checks);
44/44 spec arithmetic; docs consistency. The full future test matrix (domain
integrity DI-01…DI-14, calculation CC-01…CC-13, date/time DT-01…DT-09, UI/a11y
UI-01…UI-10, privacy/PWA PV-01…PV-10) is specified in `docs/TEST-PLAN.md` as
**Planned** — none of it is claimed as passing. No existing baseline test was
modified.

## 11. Known limitations and unresolved questions

1. **GitHub push not completed** (see §2) — the only WO-01 deliverable not
   achieved; remedy provided.
2. **15 binary baseline files cannot transit the API connection** (UTF-8 content
   channel): 3 icon PNGs + 12 screenshots. Delivered byte-exact in the archive
   with SHA-256 checksums; icons regenerable via `scripts/generate-icons.mjs`;
   restoration commands provided. [Owner decision O-03]
3. **Repository visibility**: D-10 requires private; the repo is currently
   **public** (anonymous `git ls-remote` succeeds). LOKI may not change repository
   settings (D-09). [Owner action recommended before Stage B]
4. Open decisions: O-01 import default mode; O-02 source licence (deferred,
   D-10); O-05 next-stage small code changes (unit-test runner, test tsconfig,
   engines field, Playwright tightening).
5. Environment limits of the verification itself: single e2e run; mobile in
   desktop Chromium; no real-device or screen-reader pass.

## 12. Commit hashes and GitHub links

Local repository (identical objects are inside the delivered archive's `.git`):

| Branch | Commit | Message |
|---|---|---|
| `main` | `6035160` (603516018e6a91c76da5da4b661fc6b627e12e31) | Baseline import: original Qwen UI/UX skeleton |
| `progress` | `4082aa0` | Stage A: documentation consistency check |
| `progress` | `b5819e1` | Stage A: future vision and directions folder |
| `progress` | `72c0401` | Stage A: decision register and handoff guide |
| `progress` | `cf54881` | Stage A: test plan |
| `progress` | `7ae206b` | Stage A: validation specification |
| `progress` | `62b51fa` | Stage A: calculation specification with verified worked examples |
| `progress` | `e42a9b6` | Stage A: domain model specification |
| `progress` | `d10aeb0` | Stage A: architecture baseline specification |
| `progress` | (tip at archive creation; a commit cannot contain its own hash) | Stage A: verification evidence and completion report (this file) |

Repository: https://github.com/Emne-Eiji/Gekkabijin — empty at report time; the
archive's included `.git` carries the exact history above and pushes with the
commands in §2. Because the push did not happen, **no GitHub commit link exists
yet**; this is stated, not glossed.

## 13. Exact next-stage recommendation — [Proposed]

1. **[Owner]** Restore the repository from the delivered archive (§2 commands) —
   or restart the session and have LOKI push.
2. **[Owner]** Set the repository to private (D-10) and decide O-03 (binary
   assets) and O-05 (small tooling changes).
3. **[Owner]** Accept Stage A and issue **WO-02 / Stage B: domain implementation**
   — the pure calculation engine and validating `LocalDate` per
   `docs/CALCULATION-SPEC.md`, with table-driven unit tests for every case in
   `docs/TEST-PLAN.md` §3–§5; no React, no storage, no UI changes; the e2e suite
   and build must remain green and byte-identical in output.
4. Then: persistence (C) → interface connection (D) → export/import/deletion (E) →
   service worker (F) → audit (G), each under its own work order with
   report-and-pause. Effort estimate 22–32 engineer-days remains a planning
   estimate (D-12), to be reassessed at Stage B.

## 14. Explicit confirmation

- **No unauthorized implementation occurred.** No file under `src/`, `public/`,
  `tests/e2e/`, or any configuration/manifest was modified; the runtime bundle is
  untouched (the 612 KB build is the baseline's own output). The only new code
  files are two standalone documentation-consistency scripts, which WO-01 §12
  explicitly authorizes ("documentation consistency checks"; "add or improve
  specification examples").
- **No deployment, no publication, no release, no tag** was made; nothing was
  pushed to GitHub at all; `main`/`progress` remain unmerged; repository settings,
  visibility, default branch and history were never touched.
- **No new dependencies** were added; `npm ci` used the existing lockfile, which
  is byte-identical after installation.
- **No accounts, backend, telemetry, analytics, remote assets or network calls**
  were introduced.
- Stage B or any subsequent stage has **not** begun; nothing proposed in the
  specifications is described as implemented.
