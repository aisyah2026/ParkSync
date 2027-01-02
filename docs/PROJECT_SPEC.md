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

**Two-tier landmark modelling strategy (approved 31 December 2026).** All nine landmarks remain in the application, geographical dataset, search and parking system. Tier 1 primary landmarks (UM Chancellery, Dewan Tunku Canselor, UM Central, FSKTM, KK10) receive priority in Phases 7–8 for recognisable architecture, detailed parking layouts where reference data exists, bay visualisations, animated vehicles, IoT detection effects, cinematic close-ups and navigation demonstrations. Tier 2 secondary landmarks (KK2, PPUM, UM Sports Centre, Faculty of Law) use simplified but geographically positioned, searchable 3D shapes with the same simulated availability, recommendations and navigation. The count-only facility model is respected: detailed visualisation must not imply verified bay data where none exists. Secondary models may be upgraded later; reusable procedural assets are preferred.

## 5. Architecture

Modular structure separating pages, 3D campus modules, showcase modules, simulation logic, geographical data and shared state:

- `src/app` — pages + reusable UI library (listed in `DESIGN.md`, section 11)
- `src/campus` — light UM campus: shared places and routes, pictures of the 3D campus, layers and panels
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
- Recommendation, prediction and routing algorithms are not implemented yet (Parts 6D, 7C). The occupancy/sensor simulation engine foundation and deterministic scheduler are implemented (Parts 6B.1–6B.2); they are not yet connected to the live interfaces (Part 6B.3). The former type-contract conflicts (OccupancyEvent timestamps, ParkingPrediction shape, SimulationState duplication) were resolved in Part 6B.1.

## 7. State management (Part 6A scope)

Zustand store holds: selected user role, vehicle type, destination, parking zone, parking bay; simulation running/paused, current scenario, simulation speed. Persisted (LocalStorage, key `parksync-preferences`): user role, vehicle type and selection ids for cross-route continuity. Transient simulation events are not persisted. The occupancy engine itself arrived in Parts 6B.1–6B.2 (src/simulation/, unconnected to live interfaces until 6B.3).

## 8. Roadmap

6A foundation → 6A.1 initial visual refinement → 6A.2a to 6A.2d visual design and Claude handover → GitHub review and merge (PR #1, merged) → 6B.0 verification → 6B.1 simulation foundation → 6B.1a corrective review and audit corrections → 6B.2 dynamic simulation engine and scheduling → 6B.3 shared data integration → 6B.4 Director Mode integration → 6C functional parking application integration → 6D recommendations and predictions → 7A accurate UM geographical foundation → 7B recognisable UM 3D modelling → 7C interactive campus and navigation → 8A IoT sensor simulations → 8B extravagant cinematic simulations → 8C accurate campus asset replacement → 9 testing and deployment → 10 presentation production.

**Since ILMUcode (2027-01-01):** C1 technical stabilisation → C2 architecture and environment → C3 cinematic production → C4 final refinement and production readiness → C4.2a one UM campus on every page (awaiting acceptance). The 3D campus is geographically informed: mapped outlines, illustrative heights, façades and planting. The main showcase is Director Mode scenario 8, `cinema`.

## 9. Constraints

- Do not invent official UM parking capacities, layouts or permissions.
- Clearly identify placeholder/simulated data.
- Responsive across mobile/tablet/desktop; cinematic showcase desktop-optimised.
- Nothing is pushed, published or deployed without explicit approval.
