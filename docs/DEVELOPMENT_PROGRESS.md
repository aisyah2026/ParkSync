# ParkSync — Development Progress

## Roadmap

| Phase | Description | Status |
| --- | --- | --- |
| **6A** | Project foundation | ✅ Complete |
| **6A.1** | Visual design refinement (Vibrant Transit execution) | ✅ Complete |
| **6A.2a** | Claude visual redesign — design system & landing page (Soft Cloud Mobility) | 🟡 Built, awaiting design approval |
| **6A.2b** | Claude visual redesign — parking application screens | ⬜ Upcoming (Claude handover) |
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

## Part 6A.2a — Design system and landing page 🟡

Built on `design-refinement`, awaiting design approval:

- [x] Design tokens, surfaces, motion and breakpoints centralised for Soft Cloud Mobility.
- [x] Approved logo in place of the temporary mark.
- [x] Floating glass navigation and light footer in the shared `AppShell`.
- [x] Landing page: hero, simulated availability, Interactive Campus, Director Mode, three steps, closing skyline.
- [x] 3D artwork modelled and rendered for the project (`tools/illustrations/`).
- [x] Reduced-motion support, keyboard focus styles, and layouts checked from 360 to 1920 px.

Notes:

1. `/app`, `/campus`, `/showcase` and the 404 page keep their layouts. They pick up the new colours through legacy token names in `tokens.css`, to be removed as those pages are redesigned.
2. The demo zones in `src/data/demoZones.ts` are placeholders until the simulation engine (6B).
3. The navigation search control opens `/app`, because destination search arrives in 6C.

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
