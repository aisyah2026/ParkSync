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
| Charts | Recharts (installed; used from Part 6D) |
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
| `/` | Landing page introducing ParkSync and the three experiences | ✅ Implemented (Part 6A) |
| `/app` | Driver-facing parking assistant | Placeholder (Part 6C–6D) |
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
│   │   └── components/   # Reusable UI library & AppShell
│   ├── campus/           # 3D campus modules (Part 7)
│   ├── showcase/         # Cinematic showcase modules (Part 8)
│   ├── simulation/       # Occupancy/sensor simulation engine (Part 6B)
│   ├── stores/           # Zustand shared state
│   ├── data/             # Geographical & placeholder data
│   ├── hooks/
│   ├── types/            # Shared TypeScript domain types
│   ├── theme/            # Design tokens (CSS vars + TS config)
│   ├── utils/
│   ├── App.tsx           # Router
│   └── main.tsx
├── docs/
│   ├── PROJECT_SPEC.md
│   └── DEVELOPMENT_PROGRESS.md
└── tests/
```

## Current implementation status

**Part 6A — Project foundation (complete).** See `docs/DEVELOPMENT_PROGRESS.md` for the full roadmap.

- Project scaffolded with Vite + React + TypeScript + Tailwind CSS v4.
- Approved "Vibrant Transit" palette centralised in `src/theme/tokens.css` and `src/theme/index.ts`.
- Typography: Manrope (headings) and Inter (body) with system fallbacks.
- Four routes configured with React Router + 404 fallback.
- Reusable UI components: BrandLogo, Button, Card, Badge, StatusIndicator, PageHeader, AppShell, LoadingState, EmptyState, ErrorState.
- Shared domain types in `src/types/index.ts`.
- Zustand store with LocalStorage persistence of user preferences (`parksync-preferences` key).
- Branding: temporary typographic logo mark + placeholder favicon in `public/branding/` — replace with the official logo asset.

**Not yet implemented:** occupancy simulation engine, application interface, 3D campus, IoT simulations, cinematic showcase, recommendations, predictions, navigation.

## Simulation & data limitations

- All parking data is **placeholder/simulated**. No real UM parking capacities, layouts or permissions are encoded.
- No real geographical coordinates are used yet; the types accept real coordinates later.
- Sensor readings can be marked `unverified` — these are never treated as vacant, but no sensor logic exists yet (Part 8A).
- The occupancy simulation engine, prediction and recommendation algorithms arrive in Parts 6B and 6D.
