# Gekkabijin — Decision Register

**Project:** Gekkabijin (月下美人) — A private cycle journal
**Document:** docs/DECISIONS.md
**Stage:** A (WO-01, corrected by WO-01A and WO-01B)
**Status:** Stage A audit corrections and observation-lifecycle rules applied (WO-01A, WO-01B); awaiting product-owner acceptance

Every decision carries its identifier, status, and source. Decision identifiers are
stable: future documents reference them by ID. Recommendations are not approvals;
the product owner is the only acceptance authority.

---

## 1. Approved in WO-01 (owner decisions D-01 … D-12)

| ID | Decision | Status |
|---|---|---|
| **D-01** | **Domain model.** Corrected model based on distinct recorded observations, explicit menstrual-period classification, and derived calculations. Genuine observations are preserved even when the period start or end is unknown. | Approved (WO-01 §5) |
| **D-02** | **Estimate calculation method.** Most recent six eligible completed intervals; 3–4 → arithmetic mean + min–max range; 5–6 → median + Type-7 IQR; centre rounded to nearest whole day with exact half-day ties toward the later date; bounds rounded outward (floor/ceiling); at least three eligible intervals required; anchored to the most recent explicit start; no prediction window shown after expiry. Median is not substituted for mean in the 3–4 case. | Approved (WO-01 §5) |
| **D-03** | **Typical-length preferences.** Removed from the product. A manually selected typical cycle or period length is never an input to calculations. Any reintroduction is a separate owner decision. | Approved (WO-01 §5) |
| **D-04** | **Duplicate dates and invalid records.** Rejected explicitly. No silent last-write-wins, no silent discard, no silent repair of imported data. Errors are understandable and actionable. | Approved (WO-01 §5) |
| **D-05** | **Bleeding observations vs. menstrual classification.** Bleeding is an observation; menstruation is a classification; they are not interchangeable. Four record kinds (observed bleeding; classified menstrual observations; explicit start/end assertions; unclassified bleeding). Cycle calculations operate only on explicitly classified menstrual events. Unclassified or non-menstrual bleeding never creates a cycle start, anchors an interval, changes the cycle day, or enters any statistic. Partial observations are retained but not treated as complete periods. Missing journal days are never interpreted automatically. Current scope is menstrual-cycle journaling; the broader bleeding-event platform is future direction only. | Approved (WO-01 §5) |
| **D-06** | **Calendar layout and touch targets.** Preserve the visual design. Keep 36 px compact cells if usable and accessible; primary interactive targets preferably 44×44 CSS px; no horizontal overflow; redesign only the affected compact layout if necessary. No calendar-wide or visual-system redesign. | Approved (WO-01 §5) |
| **D-07** | **Browser history.** Section-level back/forward navigation. No personal dates, symptoms, notes or other sensitive records in URLs. | Approved (WO-01 §5) |
| **D-08** | **Estimate window status.** A window may be displayed while today falls within it; it is expired only after its final date has passed; a still-current window is not hidden merely because its first date has passed. | Approved (WO-01 §5) |
| **D-09** | **GitHub workflow.** The designated maintainer may initialize and maintain the repository, create commits and push approved work. Not permitted without separate approval: force-pushing, rewriting published history, deleting the repository, changing visibility or repository settings, changing the default branch, publishing releases, or creating tags implying owner acceptance. | Approved (WO-01 §5; maintainer-role wording neutralized in WO-01A) |
| **D-10** | **Project licence.** GPL-3.0-only (SPDX), authorized by the owner's publication authorization on 2026-11-30: the full GNU GPL version 3 text is in `LICENSE`, and `package.json` declares the SPDX identifier. The repository is published as **public** — the earlier keep-private requirement is superseded by the same authorization. Font and third-party asset licences are checked and documented independently and are unaffected. | Updated (owner publication authorization, 2026-11-30) |
| **D-11** | **Hosting direction.** Cloudflare Pages preferred; Netlify secondary. No public production deployment in this work order. | Approved (WO-01 §5) |
| **D-12** | **Planning estimate.** The 22–32 engineer-day estimate is a planning estimate only, not a delivery commitment; reassess when implementation stages are specified. | Approved (WO-01 §5) |

## 1b. Approved in WO-01A (Stage A audit corrections)

| ID | Decision | Status |
|---|---|---|
| **D-13** | **Explicit three-state bleeding classification.** The boolean `menstrual` field of the schema preview is replaced by `classification: 'unclassified' \| 'menstrual' \| 'non-menstrual'`. `unclassified` (no classification made) is the default state and is distinct from an explicit `non-menstrual` classification. Invalid values are rejected, never coerced. All specifications, examples, checkers and tests use these three states and their terminology. | Approved (WO-01A §3, WP1.1) |
| **D-14** | **Boundary assertions are associated with classified observations; they never establish eligibility on their own.** A start (or end) assertion is a calculation input only when the same date carries a bleeding observation classified `menstrual`. A start assertion alone never creates a menstrual-cycle anchor. Pending assertions (unclassified or observation-less) are retained and inert; assertions on explicitly non-menstrual observations are retained and flagged as conflicts. Boundary certainty is never a prerequisite for retaining an observation. | Approved (WO-01A §3, WP1.2) |

## 1c. Approved in WO-01B (observation lifecycle, eligibility and user guidance)

| ID | Decision | Status |
|---|---|---|
| **D-15** | **Observation lifecycle states and calculation-specific eligibility.** Four lifecycle states of a menstrual-classified observation are defined and derived (never stored): no start and no end; end known, start unknown; start known, end unknown (open period); and completed period (start and end known). Eligibility is defined per calculation, never by one global boolean: an open period's eligible start anchors cycle intervals (with the next eligible start), the cycle-day display and the next-period estimate (with sufficient history) but is excluded from period-duration statistics; end-only and boundary-less observations are retained, displayed as incomplete, and never anchor anything; only completed periods enter duration statistics; unclassified bleeding, non-menstrual bleeding and missing journal days are ineligible everywhere. An end assertion is never a cycle-start input. Incomplete records are never discarded, never silently completed, and never have boundaries manufactured. The terminology "completed period" replaces the earlier "confirmed period". | Approved (WO-01B §3 WP1, §5 WP5, §7 WP1.2) |
| **D-16** | **Reminder and follow-up lifecycle.** Follow-ups are optional, non-blocking, based on explicit recorded dates, and always available in-app (browser notifications are an optional enhancement, never a requirement). A boundary-less menstrual observation may receive one gentle follow-up approximately 4–7 days after the observation; an open period may receive one check-in approximately seven days after its start; an end-only observation may receive one optional question about the known start. Ignoring or dismissing a follow-up changes no record: reminders are derived presentation state whose dismissals live in the preference store, never in a `DayRecord`, and no reminder ever creates, alters or removes a boundary assertion, classification or any record. Reminder timing values are engineering defaults the owner may adjust. | Approved (WO-01B §4 WP2) |
| **D-17** | **Visual differentiation of record states.** The calendar and day views must distinguish at a glance — without relying on colour alone — completed menstrual periods, open periods (a distinctive live/open-state marker, optionally a slow pulse, recognisable without animation, reduced-motion-safe), incomplete menstrual observations, unclassified bleeding, and explicitly non-menstrual bleeding, each with an accessible text label and a legend entry. Implemented within the existing design system and preservation contract: no calendar-wide redesign, no layout overflow, readable day numbers, no cell overcrowding, light and dark themes, WCAG 2.2 AA objective. Final marker artwork requires owner review at implementation time (O-06). | Approved (WO-01B §5 WP3) |
| **D-18** | **Optional medication and health-context guidance.** After a single-day menstrual observation or an incomplete observation the application may offer one optional, non-judgmental, dismissible question about current medication or contraception that may affect the menstrual cycle; the answer may be stored in the new optional free-text journal field `medicationContext` (schema preview; ≤ 300 characters). The field and question are never required, never transmitted anywhere, never exposed in URLs or any external channel, never parsed or classified, and never used to infer a cause. Guidance for isolated or unusual observations is calm and non-diagnostic: continue recording, watch the next cycle, consider relevant context, seek professional advice if the pattern is unusual, persists, or causes concern. No diagnosis, no normal/abnormal labelling, no causal claims, no reassurance beyond evidence, no drug-interaction database or medication classifier, no medical triage. User-facing guidance wording requires an appropriate medical-language review before implementation or release. | Approved (WO-01B §6 WP4) |

## 2. Carried-forward approvals (pre-WO-01 decisions the owner has since reaffirmed)

| ID | Decision | Status |
|---|---|---|
| P-01 | No production sample data; designed, calm, empty first launch (no demo-mode records in the real store). | Approved (WO-00; reaffirmed by WO-01 §2) |
| P-02 | Future-dated records rejected; a journal records what happened. | Approved (WO-00) |
| P-03 | Browser matrix: last two major versions of Chromium, Firefox and Safari, plus current iOS Safari and Android Chrome; WCAG 2.2 AA. | Approved (WO-00) |
| P-04 | PWA-first product; separate repository; one canonical production origin. | Approved (WO-00) |
| P-05 | No personal records in URLs (also D-07). | Approved (WO-00) |
| P-06 | Browser storage is not automatically encrypted; the product states this and the user's responsibility for device security and exported files. | Approved (WO-00) |
| P-07 | Locally bundled fonts/assets with verified licences only (OFL texts in `licenses/`); no remote assets. | Approved (baseline contract) |
| P-08 | No accounts, backend, cloud sync, telemetry, analytics, tracking, advertising, or unnecessary network requests. | Approved (product principles) |

## 3. Open decisions (owner input required — not blocking Stage A acceptance, but required before the stages noted)

| ID | Question | Recommendation | Needed by |
|---|---|---|---|
| O-01 | Import default mode: merge (add only missing dates) vs. replace (after destructive confirmation) vs. forced choice each time. | Merge, with replace behind an explicit confirmation (non-destructive default). | Export/import stage |
| O-02 | Source licence for the project. | **Resolved 2026-11-30:** GPL-3.0-only (SPDX) authorized with the publication authorization; recorded in D-10 and `LICENSE`. | Resolved |
| O-03 | Completing the 15 binary baseline files on GitHub (3 app icon PNGs, 12 documentation screenshots) that the API-based connection cannot transfer (see verification evidence). Options: (a) owner pushes them locally from the delivered archive (commands and checksums provided); (b) leave GitHub text-only — icons are regenerable via `scripts/generate-icons.mjs`. | **Resolved 2026-11-30 (WO-01A §6):** the 15 assets were restored to the `progress` branch over a binary-capable connection after verifying each file's SHA-256 against the recorded baseline checksums; inventory documented in `docs/ASSETS.md`. | Resolved |
| O-04 | Repository visibility. | **Resolved 2026-11-30:** the owner's publication authorization supersedes D-10's private-repository requirement; the repository remains public. | Resolved |
| O-05 | Wire a unit-test runner, a test tsconfig, an `engines` field, and Playwright config tightening — all small code changes recommended by the production inspection (§4.4, §14.4) but outside Stage A's documentation-only scope. | Approve as the first item of the next work order. | Stage B kickoff |
| O-06 | Final calendar marker artwork and wording for the five record-state treatments (open period, completed period, incomplete observation, unclassified bleeding, non-menstrual bleeding). `docs/VISUAL-STATES.md` fixes the requirements (shape + label + legend, no colour-only distinction, reduced-motion safety) but the concrete glyphs and short labels are a visual-baseline change requiring owner review against the preservation contract before implementation. | Review the proposed marker direction in `docs/VISUAL-STATES.md` §4 and approve or amend the glyphs and label wording. | Interface stage (Stage D) |

## 4. Rejected or superseded

| Item | Status |
|---|---|
| Boolean `menstrual` field on bleeding observations (conflates "unclassified" with "explicitly non-menstrual") | **Superseded** (D-13, WO-01A): replaced by the three-state classification |
| A start or end assertion contributing to cycle calculations independently of an explicit menstrual classification | **Rejected** (D-14, WO-01A): assertions never establish menstrual eligibility on their own |
| The WO-01A-era sentence that all "partial menstrual periods" are excluded from interval anchoring | **Superseded** (D-15, WO-01B): only records without an eligible start are excluded from anchoring; open periods (start only) anchor cycle-start calculations while remaining excluded from duration statistics |
| One global `complete`/`eligible` boolean deciding a record's usability for all calculations | **Rejected** (D-15, WO-01B): eligibility is calculation-specific |
| An end-only observation's end date used as a cycle start, or to manufacture an interval or a start date | **Rejected** (D-15, WO-01B): an end assertion is never a cycle-start input |
| Duration inferred from logged-day counts, the last recorded bleeding day, missing dates, reminder timing, a default period length, or a typical-length preference | **Rejected** (D-15, WO-01B; consistent with D-03) |
| Automatically relabelling a single-day menstrual observation with unknown boundaries as `spotting` | **Rejected** (WO-01B §4 WP2.1): flow intensity and boundary certainty are different pieces of information; a neutral label is used instead |
| Reminders that create, edit or delete records or boundary assertions, or that gate application use | **Rejected** (D-16, WO-01B): reminders are optional, non-blocking, and never write records |
| Reminder functionality requiring a backend, account, cloud service or transmission of personal records | **Rejected** (WO-01B §4 WP2.4): local-first; in-app presentation is the always-available channel |
| Diagnosing, declaring cycles abnormal, inferring that medication caused a change, or building a drug-interaction database or medication classifier | **Rejected** (D-18, WO-01B §6 WP4): non-diagnostic guidance only |
| Typical cycle/period length as calculation input or "approximate N-day cycle" presentation | **Removed** (D-03); the ring shows no denominator rather than borrowing a default |
| Every bleeding observation treated as a menstrual period day | **Rejected** (D-05) |
| A separate stored cycle table (`CycleRecord`) alongside daily entries | **Superseded** (D-01): cycles become derived projections; single source of truth |
| `isRecorded: true` literal type (cannot represent non-recorded cycles) | **Superseded** (D-01) |
| Estimates from two intervals | **Rejected** (D-02: three minimum) |
| Personal data (dates) in URLs for testability or routing | **Rejected** (D-07/P-05) regardless of any other answer |
| Adding a backend to solve hosting/security-header needs | **Rejected** (WO-01 §4) |
| D-10's original form (deferred licence; repository kept private) | **Superseded** (owner publication authorization, 2026-11-30): GPL-3.0-only adopted; repository published as public |

## 5. How decisions change

Decisions are added or changed by a new owner decision in a work order (or an
explicit owner instruction recorded here with its date). Contributors may recommend
changes; they may never treat a recommendation as approval. Record every new
decision with a stable ID in this file and, where product-direction-relevant, a
line in `docs/future-plan/PROGRESS-LOG.md`.
