# CLAUDE Handover — ParkSync

This document hands the ParkSync project to the next developer (or AI assistant). **Continue from the existing `development-accelerated` branch — do not rebuild the project.** The branch contains the complete, tested implementation; rebuilding would discard six phases of verified work.

- **Repository:** https://github.com/aisyah2026/ParkSync
- **Working branch:** [`development-accelerated`](https://github.com/aisyah2026/ParkSync/tree/development-accelerated)
- **ILMUcode handover commit:** `9341f76` (its parent `c16ea02` holds the Sprint 3 code)
- **Work since then:** branch `claude/project-thread-bt2vev`, stages C1 to C4.1a (see `docs/DEVELOPMENT_PROGRESS.md`). Not merged and not deployed. 3D code map: `architecture.ts` and `solidMesh.ts` (buildings), `landscape.ts` (trees, markings), `parkedCars.ts`, `traffic.ts`, `SceneDetails.tsx` (light, vehicles, trees), `Surroundings.tsx` (mapped surroundings), `IotEffects.tsx` (sensor, gateway, cloud), `RouteLine.tsx`, `guidance.ts`, `src/showcase/phone/LiveGuidance.tsx` (live phone map), `SceneEffects.tsx` (labels, notice), `sceneViews.ts`, `src/showcase/cinematicCamera.ts` and `cinematicTravel.ts` (camera and vehicles from the playhead)
- **C1.1 and C1.2 (stabilisation, story order):** built on top of `9341f76`, on the branch `claude/project-thread-bt2vev`. Sections 10, 11, 14, 16 and 17 describe the state after it.
- **Do not merge into `main` or deploy publicly without the project owner's explicit approval.**

---

## 1. Project purpose and presentation objectives

ParkSync is a **browser-only academic prototype** of a smart parking information system exclusively for Universiti Malaya (UM). The single most important deliverable is **one complete, reproducible presentation scenario**: the FSKTM driver journey in Director Mode ("Cinematic 3D journey"), demonstrating the project's core innovation — **real-time (simulated) parking availability and intelligent parking directions**.

The system is geographically grounded in real OpenStreetMap data (nine verified landmarks, thirteen parking facilities) and driven by a deterministic simulation engine. Every occupancy value, prediction and IoT reading is simulated and labelled as such.

## 2. Approved visual direction

**Soft Cloud Mobility** (see `docs/design-spec-soft-cloud-mobility.md`): soft daylight palette, white/blue/green tones, friendly rounded cards, Inter/Manrope typography, tropical vegetation in the 3D scene, gentle camera moves. Do not introduce a new visual direction.

## 3. Current technology stack

React 19 + TypeScript (strict) + Vite + Tailwind CSS v4 + React Router 7 (`BrowserRouter`) + Zustand 5 + Recharts. Three.js r188 + @react-three/fiber 9 + drei 10 for the interactive 3D campus. Vitest (per-file isolation), oxlint, `tsc --noEmit`. Node.js 22 (`engines: 22.x`). **No backend, no API secrets, no server** — all data is bundled.

## 4. Setup and development commands

```bash
npm install
npm run dev        # Vite dev server on :5173
npm run test       # full Vitest suite (496 tests, about 1 min)
npx tsc --noEmit -p tsconfig.app.json   # typecheck (use this, not `tsc -b` which cache-hides errors)
npx oxlint src     # lint
npm run build      # production build to dist/
```

## 5. Architecture overview

Deterministic simulation engine → canonical store → projections → all UI. See `SIMULATION_INTEGRATION.md` for the full contract. Key rule: **the canonical simulation store is the single source of truth** — no component ever sets occupancy directly.

**One campus (C4.2a).** All pages derive from `src/geography/`. Read `docs/CAMPUS_3D_INTEGRATION.md`, sections 1 to 3, before changing any place, route or picture: run `build.mjs`, `render.mjs` and `landing.mjs` in `tools/campus/`, never move a marker by hand.

## 6. Important source directories

| Path | Contents |
| --- | --- |
| `src/simulation/` | Canonical engine: events, reducer, scheduler, selectors, scenario controller |
| `src/showcase/` | Director Mode: scenarios (data), viewport, panels, phone, transport |
| `src/geography/` | OSM-derived data (`data/`), coordinate transforms, 3D scene, journey system |
| `src/campus/` | Light UM campus: places and routes from `world.json`, pictures with cameras, layers. Used by the app, the light campus view and Director scenarios 1 to 7 |
| `src/app/` | Pages (Campus, Director, landing), app shell, dev harness |
| `src/data/` | Demo parking areas, bay layouts, nearby mappings |
| `src/hooks/`, `src/utils/` | Shared React hooks and pure utilities |
| `public/images/` | Pictures rendered from the 3D campus (`campus/`, `app/`, `landing/`). Made with `tools/campus/` |

## 7. Canonical simulation store and event interfaces

- `src/simulation/useSimulationStore.ts` — Zustand store; `applyEvent(request)` is the **single command boundary**.
- `src/simulation/events.ts` — `SimulationEventRequest` / outcome types; arrival, departure, sensor-offline/reading events; monotonic `eventSeq`; 2000-entry history cap.
- `src/simulation/scenarioController.ts` — `replayScenarioTo()` / `compileScenario()`: deterministic replay of Director scenarios from each scenario's baseline. Seeking backward rebuilds from baseline; **replay to the same position is idempotent**.
- Occupancy flows: scenario `changes` → compiled arrival/departure batches → canonical reducer → `projectAreas()` → every UI surface (app, phone overlay, 3D labels, campus total).

## 8. Geographic dataset structure and coordinate system

- WGS84 → local metres: origin = Bangunan Canseleri (3.120306, 101.657306). North = **−Z** in Three.js. Conversions in `src/geography/coordinateTransforms.ts` (`localToWorld`, `localToGeographic`, `geographicToLocal`).
- `src/geography/data/`: `landmarks.json` (9 landmarks, institutional boundaries + building footprints), `parking.json` (13 facilities, verification classes A/B/C), `network.json` (2434 nodes / 3080 edges, split at genuine junctions).
- Source: Overpass API, ODbL 1.0, © OpenStreetMap contributors.
- **Coordinate convention in the 3D scene:** `{x, z: -y}` from local metres; footprints extrude with `new THREE.Vector2(p.x, -p.z)` + `geo.rotateX(-Math.PI / 2)`.

## 9. Interactive 3D renderer architecture

- `src/geography/CampusScene3D.tsx` — the R3F scene root: buildings (per-landmark `ARCHITECTURE_STYLES`), roads (TubeGeometry ribbons), parking surfaces with live availability `Html` labels, trees, lake, guided vehicle, route line, IoT effects (`IotEffects.tsx`), `ScriptedCamera` (cinema) and `SceneCamera` (campus page).
- `src/geography/scene3d.ts` — pure mesh-spec builders (`buildingMeshSpecs`, `roadMeshSpecs`, `parkingMeshSpecs`, …), `PALETTE`, `webglAvailable()`, Sprint-2 attachment functions.
- `src/campus/Campus3DView.tsx` — the campus page's 3D view and its buttons. Leaving it, or a browser without WebGL, leads back to the 2D campus.
- Loaded via `lazy()` — the 3D bundle (`CampusScene3D-*.js`, ~645 kB, and the map data in `guidance-*.js`, ~2.0 MB) is code-split away from the landing/app bundles.

## 10. Vehicle and navigation implementation

- `src/geography/roadRouting.ts`: shortest route over connected mapped roads. A position is snapped onto the nearest road in the largest connected group, and one-way roads are respected. All thirteen facilities can be reached this way.
- `src/geography/parkingGeometry.ts`: outline, entrance and marked spaces of each facility. Three outlines are mapped; ten are illustrative rectangles beside the nearest road and are marked `illustrative`. Spaces are drawn only where the simulation has bays.
- `src/geography/demoVehicle.ts`: `buildJourney(facility, landmark)`, `driveBetween(a, b)` and `walkFrom(facility, landmark)`. Every leg belongs to one facility. The link from the road to the parking area, and to the door, is illustrative.
- On the campus page (`demoJourney`, stages in `demoJourney.ts`: drive, sensor story at the parked car, walk), the vehicle self-drives and applies its arrival through `applyEvent` exactly once (`arrivedRef` guard) with free-bay selection.
- In Director Mode (`cinematic` prop), the **playhead owns the vehicle**: progress is derived from the scenario route share, and occupancy comes from the canonical replay — the scene only renders what the playhead says, so pause/seek/restart are all deterministic.

## 11. Director Mode integration and scenario controls

- Eight scenarios in `src/showcase/data/scenarios.ts` (7 on pictures of the UM campus) + `journeyCinema.ts` (`cinema`, the genuinely 3D scenario, preset `cinematic3d`).
- `src/showcase/CinematicViewport.tsx` loads `CinematicCampus.tsx`, which mounts `CampusScene3D`. `cinematicTravel.ts` works out the car, walker and route from the playhead alone.
- `Scene.over` spreads a scene's changes over some seconds, one event each, and reports the scene's `event` at the end. `Scene.visitor` draws another driver's car arriving in that time. `shot.target` names the place a 3D scene shows; without it the camera follows the driver.
- `Scenario.trips` holds distances and driving times for one scenario. The cinema scenario uses it, so its phone and pills match the 3D routes. Other screens use the shared figures from `driveOf()` and `walkOf()`.
- Controls (all pre-existing, reused): **Play/Pause/Restart, Next/Previous scene, timeline slider + scene buttons, Present (fullscreen), Record (clean recording mode), speed 0.5–2×, keyboard shortcuts**. The scenario is also deep-linkable: `/showcase?scenario=cinema`.
- Scenario state stays synchronised because the 3D viewport holds **no simulation state of its own** — everything is read from the canonical store, replayed by `useDirectorScenario`.

## 12. Existing automated tests

38 files, **496 tests**, all passing. Highlights: `phase7c-sprint3.test.ts` (cinema scenario canonical replay, exactly-once events, no count-only bay recommendations), `director-sprint3-cinema.test.tsx` (real Director controls mounted: select/seek/restart idempotence, pause freezes playhead), `director6b4*.test.ts(x)`, `audit6b2*.test.ts`, `phase7a*.test.ts`, `phase7b1*.test.ts`, `phase6c/d/d1.test.ts(x)`. Run the full suite before committing.

## 13. Completed functionality

- Deterministic simulation engine with events/reducer/scheduler/selectors; occupancy semantics with verified vs unverified areas; retention and identity rules.
- Driver app: search, destination selection, role-aware recommendations (Student/Staff/Visitor), bay-level detail, walking/driving directions, predictions.
- Director Mode with 8 scenarios, manual events, deterministic replay, presentation/record modes.
- Geographically informed interactive 3D campus (9 landmarks, 13 facilities, live labels) with demo journey, navigation reveal, IoT visuals.
- **Sprint 3:** the cinematic 3D FSKTM presentation scenario fully integrated into Director Mode with canonical occupancy throughout.

## 14. Partially completed functionality

- Road network: 47 separate groups of vehicle roads remain in `network.json`. Routes use the largest group, which passes near every facility.
- IoT visuals are illustrative (sensor ring, cloud node, data packet tied to the guided facility) — not per-bay.
- 16:9 presentation composition exists but the browser pane was flaky during verification; the chase camera and scene composition are implemented and verified once.

## 15. Unimplemented / deferred

- Per-bay IoT sensor visuals in the 3D scene (currently facility-level).
- Additional cinematic scenarios for the other 7 Director scenarios (they use pictures rendered from the same 3D campus).
- Blender-imported hero models (see §22).

## 16. Known bugs and visual discrepancies

- **Intermittent test flake:** `src/simulation/__tests__/audit6b2b.test.ts` ("event ids stay unique and monotonic across more than 2000 applied events") occasionally times out in full-suite runs; passes in isolation and on rerun. Worker-state/timing contention; documented, not a defect. No assertions were weakened.
- **Blank 3D view:** two causes, both handled in C1.1. The canvas could stay at 300×150 when the browser did not report its size; `SceneGuard` now checks and corrects it. Director Mode also opened a new WebGL context on every render, until the browser closed the campus one; the check now runs once (`webgl.ts`). A lost context rebuilds the scene, up to twice, then shows a message with a Try again button.
- Large chunks after minification (CampusScene3D ~645 kB, map data and routes ~2.0 MB, or 577 kB compressed) — acceptable for a prototype; documented Vite warning.
- Dev-only harness shows only in `import.meta.env.DEV` (verified absent from `dist/`).

## 17. Reproducing the primary demonstration

1. `npm run dev`, open `http://localhost:5173/showcase?scenario=cinema` (or open Director Mode and pick "Cinematic 3D journey").
2. Press **Play** (or Space). 118 seconds, 12 scenes: a busy period at Faculty zone A (44 to 4 free, one arrival at a time), search, recommendation, drive (4 to 1), another car takes the last space and is followed step by step from the bay sensor to the gateway, the cloud and the app (1 to 0), the driver is told while still on the road and chooses KK10, new route to KK10 from the car's position, parked at KK10 (12 to 11), walk to FSKTM, closing view.
3. Pause/seek/restart at will — occupancy is always the canonical replay position, never duplicated.
4. For recording: **Record → Start recording mode** (hides controls), capture with OBS; Esc exits.

## 18. Recommended next development tasks (priority order)

1. Review the speed on the presentation laptop, which has not been measured.
2. Characterise/fix the audit6b2b stress-test timing flake (consider splitting the file or raising its timeout budget).
3. Bay-level IoT visuals in the 3D scene for the sensor scenario.
4. Optional secondary cinematic polish: UM Central and Chancellery camera moments.
5. Bundle-size optimisation (code-split geographicSelectors).

## 19. Vercel deployment instructions

1. Merge the branch that the owner approves into `main` (at the time of writing `claude/project-thread-bt2vev`).
2. In Vercel: **Add New Project → import the GitHub repo**, framework auto-detected as Vite (`vercel.json` already sets `buildCommand: npm run build`, `outputDirectory: dist`, and SPA rewrites so deep links like `/campus?view=landmark&landmark=fsktm` and `/showcase?scenario=cinema` survive refresh).
3. Node 22 is declared in `package.json` `engines` as `22.x`. Vercel uses it instead of the project setting. No environment variables, no API secrets, no backend needed.
4. **Do not deploy without the project owner's explicit approval.**

## 20. Improving 3D assets / importing Blender models

- The scene consumes **pure data specs** (`scene3d.ts` builders). To replace a building, add a GLB under `public/models/buildings/<landmark>/` and mount it inside `Building` in `CampusScene3D.tsx` at the same world position — **never move the geographic anchors**: `landmark.world`, building footprints in local metres, and the `{x, z: -y}` convention must stay unchanged.
- Keep `buildingMeshSpecs()` as the source of truth for placement; a Blender model replaces only the visual mesh, keyed by `spec.key`.
- After any geometry change, re-run the 3D tests (`phase7b1-3d.test.ts`) and eyeball `/campus` with `?view=landmark&landmark=fsktm`.
- The simulation integration is geometry-agnostic: no occupancy, event or store code needs to change when swapping meshes.

## 21. Components that must remain unchanged

- The canonical simulation store and event boundary (`src/simulation/` core: events, reducer, scheduler, selectors).
- The scenario replay contract (idempotent replay, deterministic baselines).
- The nine landmarks and thirteen parking facilities and their verification classes.
- The honesty rules: no real-UM parking claims; simulated labelling everywhere; dev harness stripped from production.
- The existing 496 tests (extend, never weaken).

---

*Handover written at Sprint 3 completion. Evidence and per-phase reports live outside the repository in the `ParkSync-Part-Sprint*-Evidence.zip` archives.*
