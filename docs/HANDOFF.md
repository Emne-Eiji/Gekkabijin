# Gekkabijin — GLM 5.4 Production Engineering Handoff

**Source phase:** WO-01 UI/UX skeleton by Qwen 4 Max  
**Target phase:** Production functionality by GLM 5.4  
**Product owner / acceptance authority:** User  
**Handoff status:** UI/UX implementation supplied; documentation completed in handoff preparation. Production work is not authorized by this document alone.

## 1. Product definition

**Name:** Gekkabijin (月下美人) — The Beauty Under the Moon  
**Descriptor:** A private cycle journal.

Gekkabijin is a personal period-monitoring and journaling PWA concept. It should be useful, beautiful, private, calm, inclusive and nonjudgmental. It is intended for people who menstruate across the menstrual age range; do not target one age segment or assume regular cycles, fertility intent, sexual activity, pregnancy intent or any particular life stage.

The central botanical motif is the night-blooming cereus. Secondary visual references include sakura, ume, kiku and restrained asanoha-inspired geometry. The moon is purely metaphorical and must never be used to imply lunar synchronization with menstruation.

## 2. Binding product principles

1. **Local-first personal data:** menstrual dates, symptoms, mood, notes, preferences and all other personal records remain on the user's device.
2. **No telemetry:** no analytics, telemetry, tracking pixels, advertising SDKs, behavioral tracking, user accounts, cloud storage or cloud synchronization.
3. **No remote assets:** do not load fonts, illustrations, scripts or other application assets from third-party services. Bundle assets locally and preserve their licences.
4. **Hosting boundary:** a hosting provider may deliver application code and updates. Personal records must never be sent to the hosting provider or any remote endpoint.
5. **User control:** provide user-controlled local export/import and complete deletion in production. Do not silently upload backups.
6. **Medical boundary:** this is a journal and monitoring aid, not a diagnostic or treatment system. No diagnosis, treatment recommendations, pregnancy detection, fertility guarantees or guaranteed ovulation predictions.
7. **Epistemic clarity:** recorded facts, user-entered observations and modelled estimates must be visibly and semantically distinct. Never present a prediction as a recorded event or certainty.
8. **Irregularity neutrality:** do not imply that irregular cycles are inherently abnormal or that one average is an ideal target.
9. **Inclusive language:** avoid assumptions about gender identity, age, relationship status, sexual activity, fertility goals or reproductive plans.
10. **Owner authority:** this handoff records requirements and technical direction; it does not authorize public release or override the product owner's review and acceptance.

## 3. Current implementation inventory

### Stack and build

- React 18 + TypeScript 5 + Vite 6.
- Plain CSS custom properties and modular components; no UI component library.
- Cormorant Garamond display typography and Source Sans 3 UI typography are locally bundled through Fontsource packages. Licence texts are in `licenses/`.
- Playwright + axe-core are development dependencies.

### Application architecture

- `src/main.tsx`: application entry point and provider composition.
- `src/app/App.tsx`: primary application composition and section rendering.
- `src/app/AppState.tsx`: React context, temporary in-memory state, navigation, theme, selected date and demo actions.
- `src/app/navigation.ts`: section/navigation definitions.
- `src/components/layout/`: app shell, section heading and loading skeleton.
- `src/components/ui/`: buttons, cards, chips, dialogs, toggles, status and demo notices.
- `src/components/botanical/`: CereusMark, MoonBotanicalHeader, AsanohaPattern and CycleRing.
- `src/features/today/`: Today screen.
- `src/features/calendar/`: calendar, grid and date detail panel.
- `src/features/log/`: daily log and flow/symptom/mood-energy selectors.
- `src/features/insights/`: insight screen, comparison chart and symptom pattern list.
- `src/features/settings/`: settings, appearance, privacy and data-management panels.
- `src/data/types.ts`: current demo domain types.
- `src/data/mockData.ts`: fictional records, options and fixed demonstration date.
- `src/data/mockSelectors.ts`: explicitly non-production demo selectors and simple estimates.
- `src/lib/dateUtils.ts`: date-only helper functions.
- `src/styles/`: tokens, global styles and component styles.
- `public/manifest.webmanifest`, `public/icons/` and `index.html`: metadata and icon foundation only.

### Five user-facing sections

1. **Today:** cycle day/status when available, estimate when mock history permits, overview, recent activity and Record today action; should have a calm insufficient-data state.
2. **Calendar:** monthly grid, selected date, journal indicators and distinct recorded versus estimated period days; date detail can open the Log section.
3. **Log:** period state, flow, pain, mood, energy, physical symptoms, custom symptoms and optional notes. No fields should be mandatory merely to save an entry.
4. **Insights:** average cycle length, average period duration, variability/range and recorded symptom patterns. Descriptive only, with insufficient-data states and no diagnosis.
5. **Settings:** cycle preferences, appearance, privacy, local export/import entry points, complete deletion and app information.

### Demonstration-only behavior

The current `AppStateProvider` stores entries, cycles and preferences in React state only. It does not persist them. The UI can navigate, select dates, edit a temporary entry, change appearance, open planned data-management explanations and reset/restore fictional demo records. A page refresh resets temporary state.

The mock dataset uses `DEMO_TODAY = '2026-11-29'`, with example dates and cycle records in November 2026. This is intentionally fixed for repeatable screenshots and tests. It is not production date behavior.

## 4. Existing data shapes — reference only

The current types are in `src/data/types.ts`:

- `Section`: `today | calendar | log | insights | settings`.
- `ThemePreference`: `light | dark | system`.
- `PeriodState`: `none | start | ongoing | end`.
- `FlowIntensity`: `spotting | light | medium | heavy`.
- `PainLevel`: numeric scale `0 | 1 | 2 | 3`.
- `EnergyLevel`: `low | steady | high`.
- `DailyEntry`: date (`YYYY-MM-DD`), period state, optional flow/pain/energy, mood and symptom arrays, custom symptom array, notes and update timestamp.
- `CycleRecord`: id, start date, optional end date, nullable length in days, period duration and `isRecorded: true`.
- `Preferences`: theme, showPredictions, typicalCycleLength and typicalPeriodLength.
- `InsightSummary` and `NextPeriodEstimate`: UI-facing demo summary/estimate structures.

These are not a finalized production schema. GLM should assess and propose a normalized, versioned schema before implementing persistence. Preserve the semantic intent and UI integration, but do not blindly treat the demo types as a medical-grade or migration-ready database design.

## 5. Production workstream A — domain model and date correctness

Before implementing the cycle engine:

1. Define a versioned local data schema and migration strategy.
2. Define date-only values as calendar dates (`YYYY-MM-DD`) and timestamps as explicit instants. Avoid parsing date-only strings through UTC conversions that can shift a date across time zones.
3. Use the device's actual local date at runtime. Remove the fixed `DEMO_TODAY` from production paths.
4. Handle daylight-saving transitions, leap years, month boundaries, timezone changes and travel between time zones.
5. Validate date ranges, duplicate period starts, overlapping period episodes, missing end dates and corrections without silently discarding user input.
6. Keep raw user-entered observations distinct from derived cycle summaries and estimates. Derived values should be reproducible from source records.
7. Support insufficient history and uncertain/variable cycle patterns without fabricating precision.
8. Make prediction logic explainable: show which recorded cycles contributed, the count of observations and an appropriately broad uncertainty representation. Never imply certainty.
9. Do not infer ovulation, fertility, pregnancy or medical conditions unless a separately approved product scope and evidence base authorize a carefully bounded feature. Current scope does not authorize those features.
10. Add unit tests for date arithmetic, cycle boundaries, missing/partial data, duplicate/corrected records and variability.

`src/data/mockSelectors.ts` is explicitly a UI demonstration module. Its average and next-period estimate functions are simplistic. Replace or isolate it; do not ship it as the production calculation engine.

## 6. Production workstream B — local persistence

Use IndexedDB (or another explicitly justified browser-native local database) for structured records. Keep persistence behind a small repository/data-access boundary so UI components do not directly manipulate database transactions.

Required characteristics:

- Explicit schema version and upgrade/migration path.
- Transactional writes for related records.
- Safe handling of quota errors, unavailable storage, private-browsing restrictions and corrupted/incompatible data.
- Clear loading, saving, failure and recovery states.
- No silent fallback to remote storage.
- No localStorage/sessionStorage for personal health records.
- Avoid persisting sensitive content in logs, console output, URLs, crash reports or test artifacts.
- Decide whether any cache or derived index contains sensitive information and include it in deletion/export semantics.
- Do not claim browser storage is automatically encrypted. Explain that local device security depends on OS account protection, device encryption and browser profile access.

Keep the current React component hierarchy and visual system. Introduce a repository/service layer and connect the existing UI to it rather than redesigning the product.

## 7. Production workstream C — local export, import and deletion

Implement user-initiated local data management:

### Export

- Generate a documented, versioned file format locally in the browser.
- Include all user-owned records and preferences needed for restoration.
- Include schema version and export timestamp; avoid unnecessary metadata.
- Do not transmit the file or its contents.
- Explain that an exported file may contain highly sensitive personal information and should be stored securely.

### Import

- Validate file type, schema version, required fields, date formats, size limits and malformed content before modifying stored data.
- Preview the import and explain merge/replace behavior before confirmation.
- Make import atomic or recoverable; never leave a half-imported dataset.
- Handle duplicate IDs/records and incompatible future schema versions safely.
- Never execute imported content or treat it as trusted instructions.

### Complete deletion

- Provide an explicit, understandable confirmation step.
- Delete all user records, preferences, derived summaries, local caches and app-owned data stores that fall within the product's deletion promise.
- Confirm completion only after storage deletion succeeds; report failures honestly.
- Do not describe clearing in-memory UI state as complete data deletion.

## 8. Production workstream D — PWA and offline behavior

The current manifest/icons are only a visual PWA foundation. There is no production service worker in the supplied source tree.

Implement and test:

- A service worker with a deliberate cache strategy for the app shell and static, locally bundled assets.
- No caching of personal records in Cache Storage unless explicitly justified and covered by deletion/export/security design. IndexedDB remains the authoritative record store.
- Offline first launch limitations: explain that a first successful online load may be required before the app shell is available offline.
- Versioned cache names, safe activation and old-cache cleanup.
- Update detection and a user-safe update flow that does not unexpectedly discard an unsaved entry.
- Offline behavior for all core screens, including empty states and database errors.
- Installability checks across target browsers/platforms; PWA installation support differs by browser and OS.
- Tests for offline launch after prior install/cache, update activation, stale cache removal and data survival across app updates.
- Clear distinction between cached app code and locally stored user records.

Do not claim universal offline/install behavior without a tested browser/platform matrix.

## 9. Production workstream E — privacy and network audit

The privacy promise is a product requirement, not merely a UI statement.

- Audit every runtime dependency and transitive dependency.
- Audit all network-capable code paths, service worker routes, fonts, icons, update checks and hosting integration.
- Verify no personal record, symptom, mood, note, cycle date or identifier appears in outbound requests.
- No analytics or telemetry, including “anonymous” usage analytics.
- No third-party embeds or externally hosted assets.
- Use a restrictive Content Security Policy compatible with the deployment architecture; document any necessary exceptions.
- Avoid putting personal records in query strings, URL fragments, referrers or browser history.
- Do not log personal record content.
- Test network behavior with a clean browser profile and inspect requests during navigation, entry, editing, export, import, deletion and offline operation.
- Document the narrow network activity that is expected (application delivery and deliberate app updates only).

The existing Playwright test watches for requests to non-localhost origins during a subset of navigation. Extend it to cover production build/preview, service worker, all interactions and data-management flows. A passing prototype test does not establish a complete privacy audit.

## 10. UX and design preservation contract

Preserve the Qwen implementation as the design baseline:

- Warm moonlit ivory and cream surfaces.
- Plum/aubergine primary action and text hierarchy.
- Muted sakura/dusty rose, sage, lavender and restrained gold accents.
- Cormorant Garamond for selective display moments; Source Sans 3 for functional UI.
- Night-blooming cereus as central botanical motif; subtle sakura, ume, kiku and asanoha-inspired patterning.
- Refined, calm, contemporary and mature; not childish, overly pink, clinical or template-like.
- Light theme is the primary quality target. Dark mode is secondary.
- Keep five clearly labeled primary destinations; mobile bottom navigation and adaptive desktop navigation.
- Keep touch targets comfortable, keyboard navigation and visible focus, screen-reader labels, reduced-motion support and sufficient contrast.
- Do not communicate status by color alone.
- Keep visual ornament away from data, controls and touch targets.

Do not redesign the app, replace its visual language or reorganize the information architecture as a side effect of implementing storage/calculations. If a genuine usability or accessibility defect requires a change, document it and seek product-owner approval for material design changes.

## 11. Medical and content safety requirements

- Present the product as a journal/monitoring aid, not a clinician or diagnostic system.
- No diagnosis, treatment recommendations or clinical triage based on symptom combinations.
- No pregnancy detection, fertility guarantees or guaranteed ovulation predictions.
- Estimates must be labeled as estimates wherever shown, including calendar, dashboard and insights.
- Never silently convert estimates into records.
- User corrections must be possible and must update derived summaries transparently.
- Do not imply irregularity is inherently abnormal, shameful or a failure.
- Avoid normative claims about a “normal” or ideal cycle without carefully sourced, approved context; current product scope does not require medical reference ranges.
- Avoid alarmist or overly reassuring statements.
- Include a clear product disclaimer and direct users to qualified healthcare professionals for medical concerns, without attempting to diagnose those concerns.

## 12. Accessibility, quality and test requirements

Retain and expand the current Playwright tests. Add:

- Unit tests for date utilities, schema validation, repository operations and cycle calculations.
- Integration tests for create/edit/delete, import/export and migration.
- Persistence tests across reloads and browser restarts.
- Tests for timezone and daylight-saving edge cases.
- Offline/service-worker and update tests.
- Network/privacy tests covering every application workflow.
- Keyboard-only and screen-reader-oriented checks.
- axe checks on all sections and important dialogs/states.
- Responsive tests for 320–375px, 390–430px, 768–1024px and 1280–1440px.
- Visual regression/screenshot comparison to the approved WO-01 baseline.

Do not report a test as passing unless it was run and its result is available. Report environment limitations and flaky tests explicitly.

## 13. Deployment direction

Product strategy is PWA-first. GitHub is the source-control authority. The preferred hosting direction is Cloudflare Pages primary and Netlify secondary, subject to the product owner's later deployment approval and a current review of plan limits, domain setup, headers and privacy configuration. A second hosting URL does not create automatic high availability, shared state or backup. Use one canonical origin for users because browser storage, service workers and installation are origin-scoped.

Do not deploy, register domains, publish publicly or configure a live production service without separate approval.

## 14. Suggested implementation sequence

1. Inspect and run the existing prototype; preserve baseline screenshots and architecture.
2. Produce a production technical design for the versioned data model, date semantics, repository boundary and cycle-calculation requirements.
3. Implement and unit-test date/domain logic independently of React.
4. Implement IndexedDB repository, schema migration and failure states.
5. Connect existing screens to real local data while preserving UI.
6. Implement local export/import/deletion with robust validation and recovery.
7. Implement service worker, app-shell caching, offline and update behavior.
8. Conduct dependency, network, privacy and security audit.
9. Run browser, accessibility, responsive, data-integrity and offline tests.
10. Produce evidence, screenshots and a detailed implementation report.
11. Submit to independent DeepSeek V4.1 Flash audit.
12. Wait for product-owner review and final acceptance before public release.

## 15. Definition of done for GLM 5.4

Production work is not complete until all of the following are demonstrated:

- Existing five-section UX is preserved and all core flows work with real local data.
- IndexedDB schema is versioned, migrated and tested.
- Correct local-date behavior is implemented and tested across timezones/DST cases.
- Cycle calculations are transparent, tested, conservative and clearly identified as estimates where applicable.
- User data remains local; network audit finds no personal-data transmission or telemetry.
- Export/import are user-controlled, validated and recoverable.
- Complete deletion covers all app-owned personal data stores and reports success/failure accurately.
- Service worker/offline/update behavior is tested on a documented browser/platform matrix.
- Accessibility, responsive and regression tests pass, with evidence.
- README, architecture notes, data schema, privacy/network audit, verification report and known limitations are current.
- No public deployment or release occurs without product-owner approval.

## 16. Explicit non-goals unless separately approved

- Backend, accounts, cloud sync or remote backup.
- Analytics, telemetry, advertising or tracking.
- AI interpretation or symptom-based medical inference.
- Pregnancy detection, fertility guarantees or guaranteed ovulation predictions.
- Social/community features or sharing personal records.
- Redesign of the Qwen interface.
- Public deployment or app-store packaging.
