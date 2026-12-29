# ParkSync — Project Specification (Approved)

This document records the approved requirements and architectural decisions for the ParkSync prototype. It is the reference against which all development phases are built.

## 1. Overview

ParkSync is a high-fidelity smart parking information system prototype designed exclusively for Universiti Malaya (UM). Its purpose is to help students, staff and visitors find suitable parking through real-time availability, intelligent recommendations and navigation.

- **Brand name:** ParkSync
- **Subtitle:** Universiti Malaya
- **Tagline:** Find. Park. Navigate.
- **Nature:** Academic prototype. All occupancy, sensor events and predictions are simulated.

## 2. Approved technology stack

React · TypeScript · Vite · Tailwind CSS · React Router · Three.js · React Three Fiber · Drei · GSAP · Zustand · Recharts · Lucide React · LocalStorage.

Deployment target: GitHub + Vercel. No backend server, authentication service, external AI API, paid mapping service or external database.

## 3. Visual identity

> **Superseded (design v2.0):** The original "Vibrant Transit" palette below has been replaced by the **Soft Cloud Mobility** direction. See `DESIGN.md` in the project root for the approved colour palette (#EFF4FC / #DCE7F8 / #B9CFF0 / #3975D5 / #EF476F / #14284D / #FFFFFF), art direction, and reference images in `docs/design-references/`. Approved campus landmarks now also include Pusat Perubatan Universiti Malaya (PPUM), UM Sports Centre and Faculty of Law. The Manrope/Inter typography and light-mode appearance are unchanged.

**Palette — "Vibrant Transit" (superseded, kept for history):**

| Token | Hex | Use |
| --- | --- | --- |
| Platinum | `#EAEBED` | Light backgrounds |
| Soft Pink | `#DB6C79` | Supporting accents |
| Bold Pink | `#ED4D6E` | Selected accents, important actions |
| Cerulean | `#086788` | Primary brand colour |
| Blue Green | `#07A0C3` | Navigation & technology visualisations |

Light mode application. Accessible neutral text colours and semantic status colours are derived in `src/theme/tokens.css`. Typography: **Manrope** for headings, **Inter** for interface/body, with system fallbacks. All tokens centralised as CSS custom properties plus a shared TS theme config; no hardcoded brand colours in components.

The attached logo and design board are the master visual references. The logo is not to be redesigned; the approved SVG is in `public/branding/` since Part 6A.2a.

## 4. Website routes

- `/` — Landing page (branding, tagline, intro, entry points to the three experiences, simulated-prototype notice)
- `/app` — ParkSync Application (driver-facing parking assistant)
- `/campus` — Interactive Campus (3D UM campus)
- `/showcase` — Director Mode (cinematic scenes, simulation controls, recording tools)
- Fallback route for invalid URLs; routing must support direct navigation/refresh on Vercel.

**Planned campus destinations:** UM Chancellery, Dewan Tunku Canselor, UM Central, Faculty of Computer Science and Information Technology, Kolej Kediaman Kesepuluh, Kolej Kediaman Kedua, Pusat Perubatan Universiti Malaya (PPUM), UM Sports Centre, Faculty of Law. Actual geographical layouts, parking capacities and permissions require verification; PPUM parking may require separate access rules.

## 5. Architecture

Modular structure separating pages, 3D campus modules, showcase modules, simulation logic, geographical data and shared state:

- `src/app` — pages + reusable UI library (listed in `DESIGN.md`, section 11)
- `src/campus` — campus scene, viewport, layers and panels (conceptual stills until Part 7)
- `src/showcase` — Director Mode scenarios, playback, overlays and phone (preview until Part 8)
- `src/simulation` — occupancy/sensor engine (created in Part 6B)
- `src/stores` — Zustand; single shared store across all experiences; only user preferences persisted to LocalStorage
- `src/types` — shared domain types
- `src/theme` — design tokens

## 6. Domain model (Part 6A scope)

Types defined: `UserRole`, `VehicleType`, `CampusLocation`, `Coordinates`, `ParkingZone`, `ParkingBay`, `ParkingStatus`, `ParkingPermission`, `SensorType`, `SensorStatus`, `OccupancyEvent`, `ParkingPrediction`, `ParkingRecommendation`, `NavigationRoute`, `SimulationScenario`, `SimulationState`.

Key modelling decisions:

- Parking supports faculty, residential college, outdoor lot, roadside and motorcycle parking (`ParkingZoneKind`).
- Both individual-bay occupancy (`ParkingBay.status`) and aggregate zone-level occupancy (`ParkingZone.occupiedBays`, `hasBayLevelData`) are supported.
- `ParkingStatus.unverified` represents stale/unconfirmed sensor data and **must not be treated as vacant**.
- Coordinates are optional until verified geographical data is supplied.
- Recommendation, prediction, routing and sensor algorithms are **not** implemented yet.

## 7. State management (Part 6A scope)

Zustand store holds: selected user role, vehicle type, destination, parking zone, parking bay; simulation running/paused, current scenario, simulation speed. Persisted (LocalStorage, key `parksync-preferences`): user role, vehicle type and selection ids for cross-route continuity. Transient simulation events are not persisted. The occupancy engine itself arrives in Part 6B.

## 8. Roadmap

6A foundation → 6A.1 initial visual refinement → 6A.2a to 6A.2d visual design and Claude handover → GitHub review and merge → 6B core simulation engine → 6C functional parking application integration → 6D recommendations and predictions → 7A accurate UM geographical foundation → 7B recognisable UM 3D modelling → 7C interactive campus and navigation → 8A IoT sensor simulations → 8B extravagant cinematic simulations → 8C accurate campus asset replacement → 9 testing and deployment → 10 presentation production.

## 9. Constraints

- Do not invent official UM parking capacities, layouts or permissions.
- Clearly identify placeholder/simulated data.
- Responsive across mobile/tablet/desktop; cinematic showcase desktop-optimised.
- Nothing is pushed, published or deployed without explicit approval.
