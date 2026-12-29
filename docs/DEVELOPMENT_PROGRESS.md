# ParkSync — Development Progress

## Roadmap

| Phase | Description | Status |
| --- | --- | --- |
| **6A** | Project foundation | ✅ Complete |
| **6A.1** | Visual design refinement (Vibrant Transit execution) | ✅ Complete |
| **6A.2a** | Claude visual redesign — design system & landing page (Soft Cloud Mobility) | ✅ Approved |
| **6A.2b** | Claude visual redesign — parking application screens | ✅ Approved |
| **6A.2c** | Claude visual redesign — Interactive Campus & Director Mode | 🟡 Built, awaiting design approval |
| **6A.2d** | Claude visual redesign — responsive layouts, system states & polish | ⬜ Upcoming (Claude handover) |
| 6B | Core simulation engine | ⬜ Not started |
| 6C | Application interface | ⬜ Not started |
| 6D | Advanced application features | ⬜ Not started |
| 7A | Campus geographical foundation | ⬜ Not started |
| 7B | 3D environment | ⬜ Not started |
| 7C | Interactive campus | ⬜ Not started |
| 8A | IoT simulation | ⬜ Not started |
| 8B | Cinematic showcase | ⬜ Not started |
| 8C | Visual polish | ⬜ Not started |
| 9A | Testing and audit | ⬜ Not started |
| 9B | Deployment | ⬜ Not started |
| 10 | Presentation production | ⬜ Not started |

> **Design direction change (design v2.0):** The Vibrant Transit visual direction has been **superseded** by the **Soft Cloud Mobility** direction. The approved specification now lives in `DESIGN.md` (project root), with reference images in `docs/design-references/`. The stages 6A.2a–6A.2d above will be executed by Claude as part of the visual handover; functional development (6B onwards) resumes in ILMUcode afterwards.

---

## Part 6A.2c — Interactive Campus and Director Mode 🟡

Built on `design-refinement`, awaiting design approval:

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

### Connecting the later phases

- **Geography and 3D (Phase 7).** Provide a `CampusScene` (`src/campus/types.ts`) with real positions, roads, areas and routes. Replace `ShotLayer` with a live camera that supplies the same 3 × 4 camera matrix. Markers, routes, cars and sensors are projected through that matrix and stay as they are.
- **Simulation (6B, 8A).** `useScenarioAreas` (`src/showcase/useDirector.ts`) is the only place that stages figures. Replace it with the engine's output. The active scenario, playback state and speed already live in the shared `useParkSyncStore`.
- **Application overlay.** `ParkingScenarioContext` passes the staged figures to `useParkingData`. Remove it when the engine writes to the shared store, because the phone will then read the same state as `/app`.
- **Cinematics (8B, 8C).** Scenes are plain data in `src/showcase/data/scenarios.ts`. Each names a camera preset, a target, changes, an event and a phone screen.

### Assets still needed for Phase 7

| Asset | Needed |
| --- | --- |
| Campus boundary, roads and footpaths | GeoJSON or OSM extract in WGS84, with one-way streets and entrances |
| Building footprints and heights | GeoJSON polygons, with a height or number of floors |
| Nine landmark models | glTF (`.glb`), metres, Y up, origin at ground centre, about 50,000 triangles and one 2048 px texture set each. Reference photographs from four sides if no model exists |
| Terrain | Height map or contour lines at 5 m or better |
| Parking areas | Verified outline, entrance, bay count, bay positions where they exist, and who may park |
| Permission | Confirmation that UM names, building likenesses and photographs may be used |

### Known limits

1. The campus is conceptual. Positions and distances do not describe Universiti Malaya.
2. Vehicle movement shows only in the two wide views, because the close-up stills already contain parked cars.
3. The landscaping layer can be switched off only in the campus overview.
4. Some walking lines cross a building or the pond, as in 6A.2b.
5. Below 1024 px, Director Mode keeps scenarios, playback and recording, and recommends a larger screen for the other controls.
6. The number of parked cars in a still is not the number in the data. Only Faculty zone A has a second still that shows it full.
7. iPhone Safari does not allow a page to go fullscreen, so that button is hidden there. Recording mode still works.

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
| Map picture, marker positions and routes | `src/data/demo/conceptMap.ts`, `geometry/` | 7A to 7C |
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

1. The 404 page keeps its layout. It picks up the new colours through legacy token names in `tokens.css`, to be removed when it is redesigned.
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

1. **Temporary brand mark.** The approved logo image was available only as a screenshot; no clean transparent SVG asset was provided. `BrandLogo.tsx` renders a clearly identified temporary typographic mark and `public/branding/README.md` documents how to swap in the official `logo.svg`.
2. **Tailwind CSS v4** is used (installed via `@tailwindcss/vite`), the current stable major version at time of setup; configuration is CSS-first rather than a `tailwind.config.js` file.
3. **Selection ids persisted.** Destination/zone/bay selections are persisted (ids only) so the three experiences share context after refresh; the spec asked to persist "appropriate user preferences" — this was judged appropriate. Simulation status/speed/scenario remain transient.
4. **Placeholder hero graphic.** No official campus imagery is used; an abstract SVG composition (`public/images/placeholder-hero.svg`) exists as a replaceable asset (not currently rendered on the landing page, which uses a typographic hero).
5. **Browser testing** — see Part 6A final report; automated browser interaction was not available, so console-error checks are limited to build-time verification.

### Limitations

- All parking data is placeholder; no real UM capacities, layouts, permissions or coordinates are encoded.
- No vercel.json yet (deployment is Phase 9B); a SPA rewrite will be required then.
