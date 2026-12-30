# ParkSync — Development Progress

## Roadmap

| Phase | Description | Status |
| --- | --- | --- |
| **6A** | Project foundation | ✅ Complete |
| **6A.1** | Visual design refinement (Vibrant Transit execution) | ✅ Complete |
| **6A.2a** | Claude visual redesign — design system & landing page (Soft Cloud Mobility) | ✅ Approved |
| **6A.2b** | Claude visual redesign — parking application screens | ✅ Approved |
| **6A.2c** | Claude visual redesign — Interactive Campus & Director Mode | ✅ Approved |
| **6A.2d** | Final visual polish and Claude handover | 🟡 Built, awaiting approval |
| — | GitHub review and merge | ⬜ Next, needs approval |
| 6B | Core simulation engine | ⬜ Not started |
| 6C | Functional parking application integration | ⬜ Not started |
| 6D | Recommendations and predictions | ⬜ Not started |
| 7A | Accurate UM geographical foundation | ⬜ Not started |
| 7B | Recognisable UM 3D modelling | ⬜ Not started |
| 7C | Interactive campus and navigation | ⬜ Not started |
| 8A | IoT sensor simulations | ⬜ Not started |
| 8B | Extravagant cinematic simulations | ⬜ Not started |
| 8C | Accurate campus asset replacement | ⬜ Not started |
| 9 | Testing and deployment | ⬜ Not started |
| 10 | Presentation production | ⬜ Not started |

> **Design direction change (design v2.0):** The Vibrant Transit visual direction has been **superseded** by the **Soft Cloud Mobility** direction. The approved specification now lives in `DESIGN.md` (project root), with reference images in `docs/design-references/`. The stages 6A.2a–6A.2d above were built by Claude; functional development (6B onwards) resumes in ILMUcode afterwards.

---

## Part 6A.2d — Final visual polish and Claude handover 🟡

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
- No vercel.json yet (deployment is Phase 9); a SPA rewrite will be required then.
