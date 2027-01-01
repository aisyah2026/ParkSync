# ParkSync — Universiti Malaya

**Find. Park. Navigate.**

ParkSync is a high-fidelity smart parking information system **prototype** for Universiti Malaya (UM). It helps students, staff and visitors find suitable parking through real-time parking availability, intelligent recommendations and navigation to campus destinations.

> ⚠️ **Academic prototype.** All parking occupancy, sensor events and predictions are simulated. This is not connected to any official UM parking system, and no official UM capacities, layouts or permissions are represented.

## Technology stack

| Layer | Choice |
| --- | --- |
| Framework | React 19 + TypeScript (strict) |
| Build tool | Vite |
| Styling | Tailwind CSS v4 + CSS custom properties (design tokens) |
| Routing | React Router v7 |
| 3D | Three.js, React Three Fiber, Drei (installed; used from Part 7) |
| Animation | GSAP (installed; used from Part 8) |
| State | Zustand (with LocalStorage persistence for preferences) |
| Charts | Recharts (used by the parking detail charts) |
| Icons | Lucide React |

No backend server, authentication service, external AI API, paid mapping service or external database is used.

## Installation

Node.js 22 is required (tested with 22.24).

```bash
npm ci            # installs exactly what package-lock.json lists
```

## Development commands

```bash
npm run dev       # Start dev server (http://localhost:5173)
npm run build     # Type-check + production build
npm run preview   # Preview the production build locally
npm run lint      # Lint with oxlint
```

## Website routes

| Route | Purpose | Status |
| --- | --- | --- |
| `/` | Landing page introducing ParkSync and the three experiences | ✅ Redesigned and approved (Part 6A.2a) |
| `/app` | Introduction to the parking assistant | ✅ Designed and approved (Part 6A.2b), demonstration data |
| `/app/start` | Role and vehicle selection | ✅ Approved, saves preferences |
| `/app/map` | Campus map and destination search | ✅ Approved, demonstration data |
| `/app/parking/:destinationId` | Parking results | ✅ Approved, demonstration data |
| `/app/parking/:destinationId/:areaId` | Parking details and predictions | ✅ Approved, demonstration data |
| `…/bays`, `…/drive`, `…/parked`, `…/walk`, `…/arrived` | Bay choice, navigation and arrival | ✅ Approved, demonstration data |
| `/campus` | Interactive Campus: views, landmarks, parking and layers | ✅ Approved (Part 6A.2c). Live 3D campus, with a light view of the same campus |
| `/showcase` | Director Mode — scenarios, camera, timeline and recording mode | ✅ Approved (Part 6A.2c). Preview playback until Part 8 |
| `*` | 404 fallback | ✅ Implemented |

Routing uses `BrowserRouter` and will need a Vercel rewrite (`/.*` → `/index.html`) at deployment so direct navigation and refreshes work.

## Project structure

```text
parksync/
├── public/
│   ├── branding/     # Logo & favicon (replaceable assets)
│   ├── models/       # buildings/ vehicles/ environment/ (future 3D assets)
│   ├── textures/
│   └── images/
├── src/
│   ├── app/
│   │   ├── pages/        # Route pages
│   │   │   └── parking/  # Parking application screens
│   │   └── components/   # Reusable UI library & AppShell
│   │       ├── landing/  # Landing page sections
│   │       └── map/ overlay/ navigation/ parking/  # Parking application components
│   ├── campus/           # Interactive Campus: scene data, viewport, layers, panels
│   ├── showcase/         # Director Mode: scenarios, playback, overlays, phone
│   ├── stores/           # Zustand shared state
│   ├── data/             # Placeholder data (demo/ holds the parking application data)
│   ├── hooks/
│   ├── types/            # Shared TypeScript domain types
│   ├── theme/            # Design tokens (CSS vars + TS config)
│   ├── utils/
│   ├── App.tsx           # Router
│   └── main.tsx
├── docs/
│   ├── CLAUDE_HANDOVER.md           # Start here when taking over
│   ├── SIMULATION_INTEGRATION.md    # Parts 6B to 6D
│   ├── CAMPUS_3D_INTEGRATION.md     # Phase 7
│   ├── DIRECTOR_MODE_INTEGRATION.md # Phase 8
│   ├── KNOWN_LIMITATIONS.md
│   ├── DEVELOPMENT_PROGRESS.md
│   ├── PROJECT_SPEC.md
│   └── design-references/           # Approved reference images
└── tools/illustrations/  # Blender source for the 3D artwork
```

Part 6B adds `src/simulation/` for the engine. There is no `tests/` folder and no test runner yet.

## Current implementation status

**Part 6A.2d — final visual polish and handover (built, awaiting approval).** The foundation (6A), landing page (6A.2a), parking application (6A.2b), and Interactive Campus and Director Mode (6A.2c) are approved. Development continues in ILMUcode with Part 6B. Read `docs/CLAUDE_HANDOVER.md` first, and see `docs/DEVELOPMENT_PROGRESS.md` for the roadmap.

- Project scaffolded with Vite + React + TypeScript + Tailwind CSS v4.
- Soft Cloud Mobility design system in `src/theme/`: `tokens.css` (colour, type, gradients, shadows, radii, spacing, glass, timings), `effects.css` (surfaces), `motion.css` (animation) and `index.ts` (TypeScript mirror). `src/index.css` exposes the tokens to Tailwind and sets the breakpoints.
- Typography: Manrope (headings) and Inter (body) with system fallbacks.
- Four routes configured with React Router + 404 fallback.
- Reusable UI components: BrandLogo, LogoMark, Button, ButtonLink, GlassPanel, IconTile, ParkingBadge, MapPin, Cloud, Reveal, Badge, FloatingBar, AppShell, LoadingState, PageLoading, EmptyState, ErrorState, ErrorBoundary.
- Shared domain types in `src/types/index.ts`.
- Zustand store with LocalStorage persistence of user preferences (`parksync-preferences` key).
- Branding: approved ParkSync logo in `public/branding/`.
- Parking application under `/app`: a complete, clickable journey on demonstration data, read through `src/hooks/useParkingData.ts`.
- Interactive Campus at `/campus` and Director Mode at `/showcase`, on the geographically informed UM campus. `docs/DEVELOPMENT_PROGRESS.md` lists which controls work and which are previews.
- Landing page artwork in `public/images/landing/`, rendered from the 3D campus with `tools/campus/`. Phones, pins and clouds come from `tools/illustrations/`.

**Not yet implemented:** occupancy simulation engine, live 3D campus and camera movement, IoT simulations, and the real recommendation, prediction and routing logic behind the application screens.

## Simulation & data limitations

- All parking data is **placeholder/simulated**. No real UM parking capacities, layouts or permissions are encoded.
- No real geographical coordinates are used yet; the types accept real coordinates later.
- Sensor readings can be marked `unverified` — these are never treated as vacant, but no sensor logic exists yet (Part 8A).
- The occupancy simulation engine, prediction and recommendation algorithms arrive in Parts 6B and 6D.
