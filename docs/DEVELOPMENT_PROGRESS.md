# ParkSync — Development Progress

## Roadmap

| Phase | Description | Status |
| --- | --- | --- |
| **6A** | Project foundation | ✅ Complete |
| **6A.1** | Visual design refinement (Vibrant Transit execution) | ✅ Complete |
| **6A.2a** | Claude visual redesign — design system & landing page (Soft Cloud Mobility) | ✅ Approved |
| **6A.2b** | Claude visual redesign — parking application screens | 🟡 Built, awaiting design approval |
| **6A.2c** | Claude visual redesign — Interactive Campus & Director Mode | ⬜ Upcoming (Claude handover) |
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

## Part 6A.2b — Parking application UI/UX 🟡

Built on `design-refinement`, awaiting design approval:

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

1. `/campus`, `/showcase` and the 404 page keep their layouts. They pick up the new colours through legacy token names in `tokens.css`, to be removed as those pages are redesigned.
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
