# ParkSync — Development Progress

## Roadmap

| Phase | Description | Status |
| --- | --- | --- |
| **6A** | Project foundation | ✅ Complete |
| **6A.1** | Visual design refinement (Vibrant Transit execution) | ✅ Complete |
| **6A.2a** | Claude visual redesign — design system & landing page (Soft Cloud Mobility) | ✅ Approved |
| **6A.2b** | Claude visual redesign — parking application screens | ✅ Approved |
| **6A.2c** | Claude visual redesign — Interactive Campus & Director Mode | ✅ Approved |
| **6A.2d** | Final visual polish and Claude handover | ✅ Approved (merged via PR #1) |
| — | GitHub review and merge | ✅ Merged to main (PR #1, a0854cf) |
| **6B.0** | Technical verification (ILMUcode) | ✅ Approved |
| **6B.1** | Simulation foundation (engine module, store, clock, RNG, tests) | ✅ Complete |
| **6B.1a** | Corrective review (physical occupancy semantics, Node 22 verification) | ✅ Approved |
| **6B.1a-audit** | Independent audit corrections (7 bugs fixed, 66 tests) | ✅ Approved |
| **6B.2** | Dynamic simulation engine and scheduling (events, reducer, demand profiles, deterministic scheduler, runtime, invariants, demonstration trace) | ✅ Approved |
| **6B.2a** | Independent dynamic-engine audit corrections (fractional advancement, runtime atomic commits, event identity, cross-area/compatibility validation, outage physics, restricted departures, runtime demand/lifecycle, playback ownership; 158 tests) | ✅ Approved |
| **6B.2b** | Final targeted corrections (reset lifecycle, single runtime ownership, immediate-vs-future events, reconnection semantics, subdivision-independent sensor timing, automatic restricted departures, selector isolation, invariant expansion; 184 tests) | ✅ Approved |
| **6B.3** | Shared simulation data and live interface integration (gateway on simulation projection, useSimulationClock, landing featured zones, preview/Director isolation, dev-only harness, browser-verified) | ✅ Complete, awaiting review |
| **6B.3a** | Evidence correction (rebuilt ZIP + SHA-256 manifest, exhaustive-deps fix, landing label, two-tier landmark strategy approved) | ✅ Approved |
| **6B.4** | Functional Director Mode and deterministic scenario integration (scenario controller, compiled events, deterministic timeline, manual controls to engine events, phone overlay canonical, landing verification semantics; 220 tests) | ✅ Approved |
| **6B.4a** | Targeted Director corrections (manual event history persisting through playback/seek, preview reactivity fix, landing verification labels, two-tier landmark docs, lint fixes; 232 tests) | ✅ Complete, awaiting review |
| 6B | Core simulation engine | 🟡 6B.2 complete; 6B.3 next |
| 6C | Functional parking application integration | ⬜ Not started |
| 6D | Recommendations and predictions | ⬜ Not started |
| 7A | Accurate UM geographical foundation | ⬜ Not started |
| 7B | Recognisable UM 3D modelling | ⬜ Not started — two-tier strategy: Tier 1 primary (Chancellery, DTC, UM Central, FSKTM, KK10) detailed; Tier 2 secondary (KK2, PPUM, Sports, Law) simplified |
| 7C | Interactive campus and navigation | ⬜ Not started |
| 8A | IoT sensor simulations | ⬜ Not started |
| 8B | Extravagant cinematic simulations | ⬜ Not started |
| 8C | Accurate campus asset replacement | ⬜ Not started |
| 9 | Testing and deployment | ⬜ Not started |
| 10 | Presentation production | ⬜ Not started |

> **Design direction change (design v2.0):** The Vibrant Transit visual direction has been **superseded** by the **Soft Cloud Mobility** direction. The approved specification now lives in `DESIGN.md` (project root), with reference images in `docs/design-references/`. The stages 6A.2a–6A.2d above were built by Claude; functional development (6B onwards) resumes in ILMUcode afterwards.

---

## Part 6B.1 — Simulation foundation ✅ (awaiting review)

Implemented in ILMUcode on top of the approved baseline `a0854cf`. Nothing is connected to the live interfaces yet; the scheduler arrives in 6B.2.

- [x] Vitest added (`npm test`, `npm run test:watch`); tests in `src/simulation/__tests__/`. 32 tests pass.
- [x] Node 22 LTS standardised via `.nvmrc` and `engines`. Local machine has Node 26.13 only (no version manager); all checks run on Node 26 — see the 6B.1 report limitation.
- [x] Three type-contract conflicts resolved in `src/types/index.ts`: `OccupancyEvent.timestamp` documented as simulated millis after the campus-midnight origin; `ParkingPrediction` reshaped as a forecast-series point (`predictedFree`, `low`, `high`, optional `confidence`); duplicate `SimulationState` removed (ownership documented in the type file).
- [x] `src/simulation/` foundation: `clock.ts`, `random.ts` (mulberry32), `config.ts`, `types.ts`, `initialise.ts`, `selectors.ts`, `useSimulationStore.ts`, `index.ts`.
- [x] Separate non-persisted Zustand simulation store; user preferences and selections untouched; reset restores the approved baseline.
- [x] Initial state derived from the demo dataset: 13 areas, bay-level and count-only facilities, sensor states, 10:20 AM clock, empty event history. Projection reproduces the baseline exactly (campus totals 286 of 814).
- [x] Visual and functional regression: lint 0/0, build passed, browser smoke tests of all four experiences passed, scripted Director Mode scenarios still work.

## Part 6B.2 — Dynamic simulation engine and scheduling ✅ (awaiting review)

Implemented in ILMUcode on top of the 6B.1/6B.1a foundation, still unconnected to the live interfaces:

- [x] Four remaining audit corrections (Lakeside recovery aggregation, missing bay records conservative, complete nested-array state isolation, count-only verification consistency) with regression tests.
- [x] Typed event contract (`events.ts`) with deterministic ids, rejection reasons and outcomes; reducer (`reducer.ts`) as the single pure processor.
- [x] Vehicle arrivals/departures for bay-level and count-only facilities with capacity, restriction, vehicle-compatibility and chronology safeguards.
- [x] Synthetic demand profiles per facility category (`demand.ts`) with intensity, enable/disable and optional (default-off) random sensor failures; documented as assumptions, not UM data.
- [x] Deterministic scheduler (`scheduler.ts`): fixed one-minute steps, seeded draws in fixed order, tick-subdivision independence, manual event support, capped event history (2000).
- [x] Runtime adapter (`runtime.ts`): injectable timers, single active scheduler, no import-time timers, delayed-tick clamp, clean disposal.
- [x] Store playback operations (play/pause/speed/demand/sensor controls); simulation paused by default; preferences untouched; nothing persisted.
- [x] Invariants utility (`invariants.ts`) used by stress tests asserting bounds mid-run across all 13 areas (multi-day, high intensity, outages, multiple seeds).
- [x] Deterministic demonstration trace (`scripts/generate-trace.ts` → JSON, repeat identical).
- [x] 120 tests passing on Node 22; lint 0/0; build byte-identical bundles (no live integration).

## Part 6B.2a — Independent audit corrections (awaiting review)

Implemented after an independent source review of 6B.2. All findings reproduced before correction:

- [x] CRITICAL: millisecond-precision `advanceTime()` with absolutely-derived minute boundaries — one simulated second advances exactly one second; fractional time never discarded; no event beyond the target; subdivision-independent (60x1s equals 1x60s compared on full canonical fingerprints); unaligned start timestamps and midnight rollover exact; pause/resume preserve the position.
- [x] CRITICAL: runtime ticks and manual events flow through the store's atomic commit (state + projection + clock); derived values verified, not just the clock.
- [x] CRITICAL: monotonic `eventSeq` counter — ids unique beyond 2,000 applied events across separate calls; reset/scenario-init/replay deterministic.
- [x] HIGH: stable automatic request ids (boundary + attempt based, never per-call totals); full event equality across subdivisions.
- [x] HIGH: cross-area bay validation (record-layout ownership, layout membership, bay ids at count-only facilities rejected).
- [x] HIGH: vehicle compatibility enforced at count-only facilities; automatic events carry deterministic vehicle types; background traffic never inherits the user role.
- [x] HIGH: physical activity continues during sensor outages (eligibility from physical truth, snapshots frozen, nothing advertised).
- [x] Restricted-but-occupied bays: documented physical departure rule (system/automatic allowed, manual rejected, bay stays restricted and non-selectable).
- [x] Runtime demand read live (setDemand effective at the next boundary; invalid intensity rejected); delayed-tick clamp on simulated time after speed; single active runtime per store with disposal/reinit guards.
- [x] Playback ownership documented: simulation store is the runtime authority; legacy useParkSyncStore fields delegate during 6B.3 (no bidirectional sync).
- [x] 158 tests passing on Node 22; lint 0/0; build byte-identical; trace regenerated repeat-identical.

Next: **Part 6B.3** — shared data integration (first connection of `useParkingData.ts` to the engine), then **Part 6B.4** Director Mode integration. (Sequence: 6B.1 → 6B.1a → 6B.2 → 6B.3 → 6B.4.)

---

## Part 6A.2d — Final visual polish and Claude handover ✅

Built on `design-refinement`, awaiting approval:

- [x] Smallest interface text raised to 13 px on every screen.
- [x] One switch for each Director Mode overlay, including landmark labels, scenario title and captions, in both the Overlays panel and the Record menu.
- [x] The simulated-data notice cannot be hidden while simulated information is on screen.
- [x] Switching scenario clears manual staging, camera, zoom and Industry 5.0 choices from the scenario before. The `/app` design preview no longer reaches Director Mode.
- [x] 404 page redesigned. Loading and error screens for the pages that download on demand.
- [x] Heading order, landmarks, list markup, focus and labels corrected. A tab title for every route.
- [x] `AppShell.tsx` lint warning resolved at its cause. Unused components, files and old token names removed.
- [x] Fixed: after leaving recording mode, the caption and the simulated-data notice could sit behind the timeline (`useElementSize.ts`).
- [x] Playback no longer redraws the whole Director page for every tick.
- [x] Regression tests in Chromium. Results are in `CLAUDE_HANDOVER.md`.
- [x] Handover documents: `CLAUDE_HANDOVER.md`, `SIMULATION_INTEGRATION.md`, `CAMPUS_3D_INTEGRATION.md`, `DIRECTOR_MODE_INTEGRATION.md`, `KNOWN_LIMITATIONS.md`.

---

## Part 6A.2c — Interactive Campus and Director Mode ✅

Built on `design-refinement` and approved on 29 December 2026:

- [x] Interactive Campus at `/campus`: seven views, nine landmarks, thirteen parking areas, nine layers, search, campus-wide count, key, camera controls and fullscreen. The view is kept in the address, so it can be shared.
- [x] Director Mode at `/showcase` (its existing route): seven scenarios, nine camera presets, scene and overlay controls, playback, timeline, presenting and clean recording mode.
- [x] Phone overlay that runs the real application components on the scenario's figures.
- [x] Before and after comparison, with distances labelled as illustrative.
- [x] Campus stills modelled and rendered for the project (`tools/illustrations/campus_views.py`).
- [x] Production build clicked through in Chromium: controls, seven scenarios, nine presets, fullscreen, presenting, recording mode, keyboard and reduced motion. Layouts checked at 390, 820, 1024, 1280, 1440 and 1920 px. Other browsers and real phones were not tested.
- [x] Landing page and parking application compared with Part 6A.2b, screen by screen. No visible change.

### What works now and what is a preview

| Part | State today | Becomes final in |
| --- | --- | --- |
| Campus views and camera presets | Preview. Each is a still picture you can pan and zoom, with a blend between them. No camera moves through a 3D scene | 7B, 7C, 8B |
| Pan, zoom, recenter, fullscreen, search, panels, layer switches | Working | Kept |
| Moving cars | Preview. Sprites that follow the drawn roads | 8B |
| Driving and walking routes | Preview. Drawn by hand on the conceptual campus | 7A, 7C |
| Sensor waves, network lines, data flow | Preview animation. No sensor exists | 8A |
| Scenario selection, play, pause, restart, scenes, speed, scrubbing, keyboard | Working. They drive a fixed script, not a simulation | 8B |
| Parking figures in a scenario | Staged changes on top of the shared parking data | 6B |
| Traffic density, time of day, occupancy, arrivals, departures, sensor connection | Preview. They change the picture and the staged figures of this page only | 6B, 8A |
| Zoom, camera speed, focus target, transition length | Preview, applied to the stills | 8B |
| Camera angle | Stored only. Labelled "From Phase 8" on screen | 8B |
| Overlays, presenting, recording mode | Working. ParkSync hides its controls and does not record video | Kept |

Connecting the later phases, the Phase 7 asset list and the known limits now have their own documents: `SIMULATION_INTEGRATION.md`, `CAMPUS_3D_INTEGRATION.md`, `DIRECTOR_MODE_INTEGRATION.md` and `KNOWN_LIMITATIONS.md`.

---

## Part 6A.2b — Parking application UI/UX ✅

Built on `design-refinement` and approved on 29 December 2026:

- [x] Introduction at `/app`, then role and vehicle selection at `/app/start`. The landing page's main buttons open `/app/start` directly.
- [x] Map home with search, nine destinations, type filters, legend, zoom, recenter and preferences.
- [x] Results: recommended, all suitable, alternatives, full and unverified.
- [x] Parking details with a typical-day chart and an arrival-time prediction.
- [x] Bay selection for lots, kerbside and motorcycle bays, plus a total-only view for areas that do not report bays.
- [x] Driving and walking navigation previews, parked and arrival screens.
- [x] Parking-full and unverified notices with alternatives.
- [x] Loading, empty search, no suitable parking, location unavailable and error states.
- [x] Conceptual campus map, navigation scenes and illustrations modelled for the project (`tools/illustrations/`).
- [x] Full journey clicked through in Chromium at 1440 × 900 and 390 × 844. Layouts also checked at 360, 820, 1024 and 1920 px wide.

Temporary behaviour, to be replaced later:

| Temporary part | Where | Replaced in |
| --- | --- | --- |
| 13 invented areas, capacities, permissions and counts | `src/data/demo/areas.ts` | 6B, 7A |
| Results order, set by hand. Only role and vehicle filtering is real | `src/data/demo/nearby.ts` | 6D |
| Prediction figures, fixed for each area | `src/data/demo/predictions.ts` | 6D |
| Bay layouts | `src/data/demo/bayLayouts.ts` | 7A |
| Map picture, marker positions and routes | `src/data/demo/campusMap.ts`, `geometry/` | 7A to 7C |
| Navigation steps, moved with a "Next step" button | `src/data/demo/navigation.ts` | 6D, 7C |
| Demo clock, fixed at 10:20 AM | `DEMO_NOW` in `src/hooks/useParkingData.ts` | 6B |
| Design preview menu (flask button) | `src/stores/useDesignPreviewStore.ts`, `PreviewMenu.tsx` | 6B, 8A |

Every screen reads its data through `src/hooks/useParkingData.ts`, so the simulation engine and the real geography can be connected there. A new map needs an object of type `CampusMapSource`.

---

## Part 6A.2a — Design system and landing page ✅

Built on `design-refinement` and approved on 29 December 2026:

- [x] Design tokens, surfaces, motion and breakpoints centralised for Soft Cloud Mobility.
- [x] Approved logo in place of the temporary mark.
- [x] Floating glass navigation and light footer in the shared `AppShell`.
- [x] Landing page: hero, simulated availability, Interactive Campus, Director Mode, three steps, closing skyline.
- [x] 3D artwork modelled and rendered for the project (`tools/illustrations/`).
- [x] Reduced-motion support, keyboard focus styles, and layouts checked from 360 to 1920 px.

Notes:

1. The 404 page kept its old layout at this stage. Part 6A.2d redesigned it and removed the old token names.
2. The demo zones in `src/data/demoZones.ts` are placeholders until the simulation engine (6B). The application reuses them.
3. The navigation search control opens the campus map at `/app/map`.

---

## Part 6A — Project foundation ✅

Completed:

- [x] Vite + React + TypeScript project scaffolded with strict TypeScript.
- [x] Dependencies installed: React Router, Zustand, Tailwind CSS v4, Lucide React; plus Three.js / React Three Fiber / Drei / GSAP / Recharts for later phases.
- [x] "Vibrant Transit" palette centralised in `src/theme/tokens.css` (CSS custom properties) and `src/theme/index.ts` (TS config).
- [x] Typography configured: Manrope (headings), Inter (body), with system fallbacks.
- [x] Routes: `/`, `/app`, `/campus`, `/showcase`, `*` fallback (React Router, `BrowserRouter`).
- [x] Landing page (hero, tagline, three-experience entry points, simulated-prototype notice).
- [x] Polished placeholder pages for `/app`, `/campus`, `/showcase`.
- [x] Reusable UI library: BrandLogo, Button, Card, Badge, StatusIndicator, PageHeader, AppShell, LoadingState, EmptyState, ErrorState.
- [x] Shared domain types in `src/types/index.ts` (parking kinds, permissions, bay + aggregate occupancy, unverified sensor status).
- [x] Zustand store with LocalStorage persistence of preferences (`parksync-preferences`); simulation state transient.
- [x] Documentation: README, `docs/PROJECT_SPEC.md`, this roadmap.
- [x] TypeScript compilation and production build verified.

Deferred (by design, later parts):

- Occupancy simulation engine (6B), application UI (6C–6D), geography (7A), 3D campus (7B–7C), IoT sims (8A), cinematic showcase (8B–8C).

### Assumptions & deviations

Recorded at the time of Part 6A. The temporary mark and the placeholder graphic below have since been replaced and removed.

1. **Temporary brand mark.** The approved logo image was available only as a screenshot; no clean transparent SVG asset was provided. `BrandLogo.tsx` renders a clearly identified temporary typographic mark and `public/branding/README.md` documents how to swap in the official `logo.svg`.
2. **Tailwind CSS v4** is used (installed via `@tailwindcss/vite`), the current stable major version at time of setup; configuration is CSS-first rather than a `tailwind.config.js` file.
3. **Selection ids persisted.** Destination/zone/bay selections are persisted (ids only) so the three experiences share context after refresh; the spec asked to persist "appropriate user preferences" — this was judged appropriate. Simulation status/speed/scenario remain transient.
4. **Placeholder hero graphic.** No official campus imagery is used; an abstract SVG composition (`public/images/placeholder-hero.svg`) exists as a replaceable asset (not currently rendered on the landing page, which uses a typographic hero).
5. **Browser testing** — see Part 6A final report; automated browser interaction was not available, so console-error checks are limited to build-time verification.

### Limitations

- All parking data is placeholder; no real UM capacities, layouts, permissions or coordinates are encoded.
- `vercel.json` was added in Sprint 3; nothing is deployed.

## Part 6C — complete driver experience and application integration (2026-12-31)

- [x] Remaining 6B corrections: fresh reading after reconnection (recovery stays unverified until a valid reading), Director restart as a real scenario reset (clears manual history + id sequence, distinct from seeking), manual activity during sensor outages validated on physical occupancy, occupancy slider driven by the applied manual history, one consistent requestId ordering for same-timestamp events during compile and replay.
- [x] Journey notifications: watcher over the canonical projection raises bay-taken / facility-full / facility-unverified / verified-again notices with verified alternatives, explicit driver actions and no auto-redirect; identical notices are not repeated.
- [x] Parking confirmation applies exactly one arrival event per journey selection (guard store); walking stage and journey completion follow.
- [x] Role/vehicle changes invalidate an incompatible existing parking selection.
- [x] Design-preview occupancy overrides removed — app, landing, campus and Director read one canonical projection.
- [x] Journeys A–F verified through the running app with screenshots and machine-readable traces (reports/6c-evidence).
- [x] 18 new mounted integration tests (src/hooks/__tests__/phase6c.test.tsx) + 3 correction regression tests.

## Part 6D — intelligent recommendations and predictive analytics (2026-12-31)

- [x] Remaining 6C corrections: confirmation validation at the final boundary (success / already-confirmed / rejected with reason and actions; full/bay-taken/unverified/incompatible all rejected honestly), journey lifecycle (cancel and new-destination reset the arrival guard and notifications), notification accuracy (verified-only full notices, watcher-owned episodes, recovery wording that never claims space it cannot confirm), clean 285/285 full-suite log under dedicated CPU conditions.
- [x] Recommendation engine (`src/simulation/recommendation.ts`): eligibility filtering (role, vehicle, verified status, eligible bays for bay-level facilities), 50/50 normalised distance/availability scoring, deterministic tie-breaking, human-readable explanations. Wired into the results screen and the Director phone overlay (one engine, no duplication).
- [x] Bay recommendation (`recommendBay`): eligible verified bay nearest the entrance in reading order, keeps an explicit driver choice when valid, never silently substitutes, recomputes when the choice becomes unavailable, null for count-only facilities.
- [x] Synthetic historical dataset (`src/simulation/syntheticHistory.ts`): deterministic seeded hourly history per area from documented demand assumptions (morning arrivals, lecture peaks, midday churn, afternoon departures, kind-specific patterns), explicitly labelled as invented demonstration data.
- [x] Prediction engine (`src/simulation/prediction.ts`): transparent extrapolation from the current verified count over the synthetic demand trend, blended with recent canonical activity; capacity-bounded, never negative, uncertainty band widening with the horizon, read-only, withheld entirely for unverified facilities.
- [x] Prediction UI: arrival-time forecast ("About N spaces free at …, likely L to H. Not a guarantee.") and future-time horizons (15/30/60/120 min) on the existing details screen chart with the approved Soft Cloud styling.
- [x] Demos A–H executed interactively with screenshots and machine traces (reports/6d-evidence).


## Part 7A — geographical foundation and campus mapping (2026-12-31)

- [x] OpenStreetMap data acquired via Overpass (2 extracts, ODbL 1.0, attribution displayed in the geographical preview).
- [x] Local coordinate system: origin at the Chancellery, equirectangular metres, Three.js mapping (north = -Z), round-trip tolerance 1e-9 degrees (test-asserted).
- [x] Nine landmarks geographically positioned (8 class A from OSM, KK2 class B estimate), four with real footprints.
- [x] Thirteen parking facilities mapped (2 class A with OSM boundaries, 7 B, 4 C); synthetic capacities/permissions untouched and separated (test-asserted).
- [x] Road/pathway network: 5,797 nodes, 1,344 OSM edges with categories, modes, distances, directionality.
- [x] src/geography/ layer: coordinateTransforms, networkTypes, geographicSelectors, validation, dev-only GeographyPreview route (/dev/geography).
- [x] Validation passes 0 errors/0 warnings; 26 approximate features listed openly.
- [x] Phase 6 follow-ups: Director ineligible-recommendation fallback removed; absolute recommendation scales; forecast model documented as demand-curve-based.

## Part Sprint 1 — recognisable 3D campus (accelerated, 2026-12-31)

- [x] Interactive 3D campus (React Three Fiber) over the corrected geography: hero-landmark architecture styles per landmark (FSKTM purple/white/red roofs, UM Central shelters, DTC brutalist, Chancellery turquoise arch, sports/hospital, residential, law brick), massing blocks for all buildings, tropical trees, lake, category-driven roads.
- [x] Parking environments: bay markings, cross-hatch areas, kerbs, landscaped islands (decorative only — markings never carry sensor state).
- [x] 3D/2D toggle on the Interactive Campus page with WebGL fallback; live availability labels from the canonical projection.
- [x] Angled/top-down/reset view controls; camera focus transitions per landmark/parking selection.

## Part Sprint 2 — intelligent simulation and cinematic experience (accelerated, 2026-12-31)

- [x] Guided demo vehicle (`src/geography/demoVehicle.ts`): BFS road routing with documented corridor fallback, once-only canonical arrival, navigation route reveal, walking leg.
- [x] IoT visualisation: sensor detection ring, cloud node, arcing data packets (facility-level, illustrative).
- [x] Cinematic camera attachments; connectivity-fix script validated in isolation (not applied to committed data).
- [x] 413 tests; pushed to development-accelerated (b25f9c3).

## Part Sprint 3 — final integration, verification and Claude handover (2026-12-31)

- [x] Checkpoint 3A: branch/commit/remote verified; the 412/413 log re-characterised as the known intermittent audit6b2b worker-timing flake (clean reruns 413/413, no test changes); full verification green.
- [x] Checkpoint 3B/3C: the **cinema scenario** (`src/showcase/data/journeyCinema.ts`, 8 scenes / 84 s, FSKTM primary) integrated into the approved Director Mode via `CinematicViewport` + the real `CampusScene3D` renderer, driven by the Director playhead. All ten demonstration beats verified live in the browser through the canonical store: 36 → 37 (sensor), full (alternatives), 76 aggregate at UM Central, 234/814 campus total, restart restores baseline exactly. Play/pause/seek/restart/replay idempotence regression-tested (`director-sprint3-cinema.test.tsx`, real controls mounted).
- [x] Deep link `/showcase?scenario=cinema` for direct presentation access.
- [x] Chase camera for the drive scenes (`CinematicCamera`); walking pedestrian figure for the final leg.
- [x] Checkpoint 3E audit: 12 items verified in code and browser; fix applied for item 12 (campus page disclosure now distinguishes 2D concept illustration vs 3D view).
- [x] Checkpoint 3F: 421/421 tests, tsc 0 errors, oxlint 0/0, production build ✓, dev harness confirmed absent from dist.
- [x] Checkpoint 3G: `vercel.json` (Vite, dist, SPA rewrites) — deployment instructions in CLAUDE_HANDOVER.md.
- [x] Checkpoint 3H: `CLAUDE_HANDOVER.md` created; this file and `docs/KNOWN_LIMITATIONS.md` updated.
- [x] Final state: branch `development-accelerated`, 8 new tests (6 engine-level + 2 UI), evidence in ParkSync-Part-Sprint3-Evidence.zip (outside the repository).

## C1.1 — technical stabilisation (approved start 2027-01-01, approved 2027-01-01)

- [x] Continuous routes on connected roads. The old corridor joined 408 separate road pieces into 54 km of line; the drive is now 1.37 km.
- [x] The redirect goes to KK10 with its own drive (460 m) and walk (about 530 m). KK10 gains exactly one arrival; UM Central no longer changes.
- [x] Vehicle direction, arrival in a space, and a camera that follows the car and the walker.
- [x] All thirteen facilities drawn, with flat asphalt and marked spaces. No building block on the KK10 car park.
- [x] Recovery from a wrong canvas size and a lost graphics context. One WebGL check for the whole session, and geometry is released when replaced.

## C1.2 — story order, occupancy events and camera framing (approved 2027-01-01)

- [x] The recommended area fills while the driver is still on the way. The driver is told on the road, and the new route starts at the car.
- [x] 45 changes in the counts, 45 arrival events, each at its own moment. Event lines are checked against the replay by a test.
- [x] Each scene names the place it shows. The camera picks a side where no building hides the parking area.
- [x] The cloud and sensor effects appear only after the car is in its space, inside the picture.

## C2 — architecture and environment (2027-01-01, under the standing authorisation for C1 to C3)

- [x] C2.1: parked cars that follow the simulated count, kerbs, centre lines, crossings, about 5,000 trees clear of roads, parking and buildings, daylight, haze and soft shadows.
- [x] C2.2: detailed models on the mapped footprints (`architecture.ts`, `solidMesh.ts`): windows, sills, ledges, roofs, canopies and columns. FSKTM has a curved red roof and purple stair towers, Chancellery turquoise glazing and pointed arches, UM Central blue-roofed bus shelters.
- [x] Checks in `src/geography/__tests__/c2-environment.test.ts`.
- [x] C2.3: all nine landmarks redrawn after the owner's reference photos: FSKTM purple fascias and glazed bays, the Chancellery arch with its blue frame and lattice, DTC concrete towers, PPUM ward block and red-winged tower, brown KK10 roofs, blue KK2 roofs, brick Law porch, leaning blue and yellow struts at UM Central. Yellow bay lines, raised crossings, black and white kerbs. The photos themselves are not in the repository, because several are third-party images and show number plates.

## C3 — cinematic production (2027-01-01, conditionally approved 2027-01-01)

- [x] C3.1: every scene has a camera move worked out from the playhead (`cinematicCamera.ts`, `shot.move`), a glide between nearby scenes and a cloud veil on cuts to far places.
- [x] C3.2: detection rings, data points and cloud at the detected vehicle, step by step (`SceneEffects.tsx`); a notice at the guided car; background traffic (`traffic.ts`); a walking figure.
- [x] Checks in `src/showcase/__tests__/c3-cinema.test.ts`.

## C4 — final refinement and production readiness (2027-01-01, conditionally approved 2027-01-01)

- [x] C4.1: baseline verified on `0ddaf64` (452 tests, types, lint, build) and kept as the branch `claude/project-thread-bt2vev-c3-backup`.
- [x] C4.2: 2,767 surrounding buildings, 20 water areas, 75 sports pitches and 106 woods from mapped outlines (`surroundings.json`, `Surroundings.tsx`), about 12,000 trees of five kinds with a near and a far version, shrubs, hedges, lamps and pavements, ground and façade textures, contact shadows. FSKTM, KK10 and UM Central remodelled. The UM Central shelters now stand on their three mapped outlines.
- [x] C4.3: 118 seconds in 12 scenes, with chase, bay and overview shots. Slim route line with moving arrows, dots for walking, rounded corners, and cars that keep left.
- [x] C4.4: one detection shown step by step (bay sensor, gateway, cloud, count, app), each with its own effect and colour. The count changes in the simulation store at the moment the effects announce it. The phone shows a live map, and its distance follows the car.
- [x] Mapped driveways of KK10 and FSKTM and the footpath between them added to the road network (`tools/geography/add_driveways.py`), so no route crosses grass.
- [x] Scenario 4 ends with the sensors reconnecting.
- [x] C4.5: checks in `src/showcase/__tests__/c4-journey.test.ts`, and browser checks of the app, the campus and all eight scenarios. Results are in the completion report, which is kept outside the repository.

## C4.1a — final corrections and release readiness (2027-01-01, tested by the owner on Windows)

- [x] Baseline `b3ced0b` kept as the branch `claude/project-thread-bt2vev-c4-backup`.
- [x] Campus page: the view switch fits the room beside the panel in four sizes (`ViewDock`), so no button is covered at 1920, 1440, 1280, 1024, 820 and 390 pixels. On phones the 3D buttons no longer lie under the view switch.
- [x] Demo journey: drive, sensor story and walk never overlap (`demoJourney.ts`). Reset and a second run start clean.
- [x] The zoom and recentre buttons work in 3D. "3D campus" and a browser without WebGL lead back to the 2D campus, where they used to leave an empty view.
- [x] Driver app: directions and distances are marked as simulated or illustrative, and the metres of each step agree with the trip summary.
- [x] Map credit with links on the campus page at every screen size.
- [x] Node.js pinned to 22.x in `package.json`, because the earlier range let Vercel choose a newer version.
- [x] Checks in `c41a-demo-journey.test.ts`, `c41a-navigation.test.ts` and `c41a-campus-controls.test.tsx`.

## C4.2a — one UM campus everywhere (2027-01-02, awaiting acceptance)

- [x] Baseline `eabcb02` kept as the branch `claude/project-thread-bt2vev-c41a-backup`.
- [x] Windows fix: `Surroundings.tsx` renamed `CampusSurroundings.tsx`, with a check for such pairs (`src/__tests__/module-names.test.ts`).
- [x] One source: `campusAtlas.ts` derives places, outlines, routes and distances for every light screen from the 3D campus. The fictional campus (`conceptMap.ts`, hand-drawn routes, Blender stills) is gone.
- [x] About 110 pictures rendered from the 3D campus, each with its camera, so markers and routes fit (`tools/campus/`).
- [x] Driver app: UM map, pictures of each area and landmark, directions with a picture of every turn of the chosen route, and the same distances on every screen. A link opens the chosen area on the Interactive Campus.
- [x] Parking without a chosen bay now takes the first free suitable bay and names it. Before, it failed with "no simulation record for bay (none)". A chosen bay is never swapped.
- [x] Interactive Campus opens in 3D with a graphics card, with a "Light view" button. Bay, Route, Street and Aerial have their own 3D views, and parking areas can be selected in the scene.
- [x] Landing page artwork rendered from the UM campus, with the same layout and copy.
- [x] All eight Director scenarios on the UM campus. Cinematic 3D journey opens first. Parking full, Sensor failure and Before and after now use KK10 as the other area.
- [x] Checks in `c42a-unified-campus.test.ts`, `c42a-journey.test.tsx` and `module-names.test.ts`.
