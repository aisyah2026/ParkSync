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

```bash
npm install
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
| `/app` | Introduction to the parking assistant | Designed (Part 6A.2b), awaiting design approval |
| `/app/start` | Role and vehicle selection | Designed, saves preferences |
| `/app/map` | Campus map and destination search | Designed, demonstration data |
| `/app/parking/:destinationId` | Parking results | Designed, demonstration data |
| `/app/parking/:destinationId/:areaId` | Parking details and predictions | Designed, demonstration data |
| `…/bays`, `…/drive`, `…/parked`, `…/walk`, `…/arrived` | Bay choice, navigation and arrival | Designed, demonstration data |
| `/campus` | Interactive 3D campus | Placeholder (Part 7) |
| `/showcase` | Director Mode — cinematic scenes & controls | Placeholder (Part 8) |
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
│   ├── campus/           # 3D campus modules (Part 7)
│   ├── showcase/         # Cinematic showcase modules (Part 8)
│   ├── simulation/       # Occupancy/sensor simulation engine (Part 6B)
│   ├── stores/           # Zustand shared state
│   ├── data/             # Placeholder data (demo/ holds the parking application data)
│   ├── hooks/
│   ├── types/            # Shared TypeScript domain types
│   ├── theme/            # Design tokens (CSS vars + TS config)
│   ├── utils/
│   ├── App.tsx           # Router
│   └── main.tsx
├── docs/
│   ├── PROJECT_SPEC.md
│   └── DEVELOPMENT_PROGRESS.md
├── tools/illustrations/  # Blender source for the 3D artwork
└── tests/
```

## Current implementation status

**Part 6A.2b — Parking application interface (awaiting design approval).** The foundation (6A) and the landing page (6A.2a) are complete. See `docs/DEVELOPMENT_PROGRESS.md` for the full roadmap.

- Project scaffolded with Vite + React + TypeScript + Tailwind CSS v4.
- Soft Cloud Mobility design system in `src/theme/`: `tokens.css` (colour, type, gradients, shadows, radii, spacing, glass, timings), `effects.css` (surfaces), `motion.css` (animation) and `index.ts` (TypeScript mirror). `src/index.css` exposes the tokens to Tailwind and sets the breakpoints.
- Typography: Manrope (headings) and Inter (body) with system fallbacks.
- Four routes configured with React Router + 404 fallback.
- Reusable UI components: BrandLogo, LogoMark, Button, ButtonLink, GlassPanel, IconTile, ParkingBadge, MapPin, Cloud, Reveal, Card, Badge, StatusIndicator, PageHeader, AppShell, LoadingState, EmptyState, ErrorState.
- Shared domain types in `src/types/index.ts`.
- Zustand store with LocalStorage persistence of user preferences (`parksync-preferences` key).
- Branding: approved ParkSync logo in `public/branding/`.
- Parking application under `/app`: a complete, clickable journey on demonstration data, read through `src/hooks/useParkingData.ts`.
- Landing page artwork in `public/images/landing/`, rendered from the Blender scenes in `tools/illustrations/`.

**Not yet implemented:** occupancy simulation engine, 3D campus, IoT simulations, cinematic showcase, and the real recommendation, prediction and routing logic behind the application screens.

## Simulation & data limitations

- All parking data is **placeholder/simulated**. No real UM parking capacities, layouts or permissions are encoded.
- No real geographical coordinates are used yet; the types accept real coordinates later.
- Sensor readings can be marked `unverified` — these are never treated as vacant, but no sensor logic exists yet (Part 8A).
- The occupancy simulation engine, prediction and recommendation algorithms arrive in Parts 6B and 6D.
