# Known limitations

As of Part 6A.2d. The last column is the approved phase that resolves the item.

## Current visual limitations

| Limitation | Phase |
| --- | --- |
| Campus views and Director Mode cameras are still pictures with pan, zoom and dissolves. Nothing moves through 3D | 7B, 7C, 8B |
| The landing page says "3D model you can fly around" and "real-time availability". That is approved wording for the finished product, and it is not true of the current build | 7C and 6B, or reword before any public release |
| Moving cars appear only in the wide views, because the close-up stills already contain parked cars | 8B |
| The number of cars in a still does not follow the data. Only Faculty zone A has a second still that shows it full | 7B, 8B |
| The landscaping switch works only in the campus overview | 7B |
| Time of day has its own still in two views. The others use a colour grade | 8B |
| Below 1024 px, Director Mode has scenarios, playback and recording only. This is a desktop tool by design | None planned |
| On phones, some map markers sit close together, so their touch areas overlap. Every place is also in the list below the map | 7C |

## Temporary data limitations

| Limitation | Phase |
| --- | --- |
| All capacities, permissions and counts are simulated, and ten of the thirteen outlines are illustrative | 6B, 7A |
| The clock is fixed at 10:20 AM in the application and campus | 6B |
| The landing page reads its figures directly from `demoZones.ts` | 6B |
| Results follow the deterministic recommendation engine (50/50 walk vs availability, Phase 6D). Distances come from the illustrative routes on mapped paths (C4.2a) | Done (6D); richer scoring is out of scope |
| Typical-day chart is a synthetic curve; the arrival-time forecast is a live transparent extrapolation over the synthetic demand shape (6D) | Done (6D); calibrated models need real data |
| Full and not-verified notices are raised by the live simulation watcher (Phase 6C); the flask button now demonstrates interface states only | Done (6C) |

## Geographical limitations

| Limitation | Phase |
| --- | --- |
| The campus is geographically informed, stylised and illustrative. It is not a survey of Universiti Malaya | Open |
| Distances and times describe the drawing only | 7A, 7C |
| Some walking lines cross a building or the pond | 7A, 7C |
| Navigation moves with a "Next step" button. There is no positioning | 7C |
| Permission to use UM names, likenesses and map data is not confirmed | Before 7A |

## Simulation limitations

| Limitation | Phase |
| --- | --- |
| Director Mode figures come from the canonical engine via deterministic scenario replay (6B.4); cinematic camera movement and animated world vehicles remain Phase 7/8 | 7B, 7C, 8B |
| On-screen counts do not change by themselves yet (engine unconnected until 6B.3); cars on the road affecting counts arrive with 3D traffic (8B) | 6B.3, 8B |
| No sensors are modelled. Waves and network lines are decoration tied to an area's status | 8A |
| Camera angle is stored but has no effect. The control says so | 8B |

## Testing limitations

| Limitation | Phase |
| --- | --- |
| Tested only in headless Chromium on Linux. Not tested in Safari, Firefox or Edge, on real phones, with OBS Studio or with a screen reader | 9 |
| 120 Vitest tests cover the simulation engine; the scripted browser suite remains temporary tooling | 9 |
| Contrast was checked with axe, which cannot judge text over gradients and pictures. Those were checked by eye | 9 |
| Performance was measured on a local build in one browser, not on a phone or a slow connection | 9 |

## Deferred features

| Feature | Phase |
| --- | --- |
| Pure cinematic preset for recording (proposed enhancement, see `DIRECTOR_MODE_INTEGRATION.md`) | 8B |
| Playing scenarios one after another | 8B |
| Fonts served from the website instead of Google Fonts | 9 |

Not planned for this project: accounts, bay reservation, a backend, video export inside ParkSync.

## Part 6C notes

- Journey notifications (bay taken, facility full, facility unverified, verified again) are raised by a watcher over the canonical projection; they never redirect the driver and identical notices are not repeated.
- Parking confirmation applies exactly one arrival event per journey selection (useParkingArrivalStore guard); repeats, refreshes and revisits cannot double the occupancy. A new selection or a demonstration restart resets the guard.
- Design-preview occupancy overrides were removed: every surface (driver app, landing, campus, Director) reads the same canonical projection. The preview store now holds interface states (loading/no-location etc.) only.
- Changing role or vehicle invalidates a journey selection the new profile cannot use.
- The Director occupancy slider reflects the applied manual history (applied arrivals minus departures), not an independent value.
- Manual and scripted events at the same timestamp apply in one requestId-ordered stream during compilation and replay.

## Part 6B.2 notes

- Demand profiles are synthetic assumptions, not UM traffic data.
- Random sensor failures exist as a configurable scheduler feature, disabled by default; realistic sensor scenarios belong to Part 8A.
- Event history is capped at 2000 entries; identifiers stay unique past the cap via the monotonic eventSeq counter, and deterministic reconstruction relies on initial state + seed + inputs, not on retained history.
- The runtime clamps simulated advancement to 30 seconds per delayed tick (after playback speed); background throttling therefore cannot burst events.
- Store/runtime event operations apply only immediate events; future-dated requests must be scheduled through the scheduler's manual list (pendingManual carried forward by the caller).
- The dev-only simulation harness (DevSimulationHarness.tsx) renders under import.meta.env.DEV and is stripped from production; it is a review tool, not an approved interface element.
- Scenario replay for backward seeking rebuilds from the scenario's initial state (deterministic, but a whole-second replay per seek rather than incremental delta application).
- Manual Director events persist through playback and seek via the recorded history; scripted scenes re-assert their absolute occupancy targets at their timestamps, overriding manual changes made before that scene.

## Known bugs

No open functional bug was found in the Part 6A.2d tests. Two known behaviours:

| Behaviour | Phase |
| --- | --- |
| iPhone Safari does not let a page go fullscreen, so the button is hidden there. Recording mode still works without it. Based on browser documentation, not tested on a device | 9 |
| The phone overlay is hidden in Director Mode when less than 560 px is left for the picture, for example with a drawer open on a small laptop | 8B |

## Part 7A/7B/7C — geography, 3D and Sprint 3 limitations (2026-12-31)

- The vehicle road network has 47 separate groups after junction splitting. Routes use the largest group, which passes near all thirteen facilities (C1.1). Routing is illustrative, not GPS-verified navigation.
- KK10 and FSKTM are reached on their mapped driveways, and the walk between them follows a mapped footpath (C4.3). The last metres inside a parking area are illustrative. The footpath network is incomplete.
- Ten of the thirteen parking outlines are illustrative rectangles beside the nearest road, because only three are mapped. Their size does not describe a real capacity.
- Since C4.2a the driver app, the light campus view, Director Mode and the 3D campus share one set of routes and distances. Some areas have no mapped footpath to a landmark; the walk is then a straight line, marked as illustrative in the directions.
- Director Mode scenarios 1 to 7 use still pictures of the 3D campus with live overlays. Cars, routes and sensors move on them, and the camera pans and zooms, but it cannot orbit. Parked cars in the close pictures do not follow every single count; Faculty zone A has a second picture for when it is full.
- The pictures are rendered ahead of time. After a change to the campus they must be rendered again (`CAMPUS_3D_INTEGRATION.md`, section 2).
- Bay plans are schematic. They belong to the right parking area, but their shape does not match the mapped outline.
- The 3D architecture styles are recognisable stylisations, not survey-accurate models. Institutional sites render individual building footprints (never the site boundary as a building).
- Parking markings in the 3D scene are decorative; only facility-level availability labels carry simulation state. Count-only facilities never gain invented bays.
- IoT visuals (sensor ring, cloud node, data packets) are facility-level and illustrative; they correspond to the scenario's detections, not to real sensors, gateways or bays.
- Director Mode: only the `cinema` scenario runs in the live 3D renderer. The other seven show pictures rendered from the same campus.
- Parked cars are drawn in proportion to the simulated count (C2.1). Where fewer places are drawn than the total, one car stands for more than one vehicle. The label shows the exact count.
- Trees, road markings, window spacing and small roof parts are illustrative (C2). Storeys follow the source where it reports them.
- Buildings follow the project owner's reference photos in a simplified form, on mapped footprints. PPUM combines three blocks from the photos on one mapped outline, and signs carry no lettering.
- Background cars are scenery. They stay off the guided route and out of parking areas, and no count depends on them.
- In the cinema scenario the store changes the count when the illustrated cloud step ends, 13 seconds after the detection at Faculty zone A and 3.5 seconds after the one at KK10. These delays are for storytelling and do not measure a real system.
- UM Central stands on three mapped shelter outlines (C4.2). The shape of the shelters, the buses and the crossings are illustrative.
- The opening of the cinema scenario is speeded up: 40 simulated arrivals in 10 seconds.
- 3D canvas: a wrong size and a lost graphics context now recover without a reload (C1.1). Tested in Chromium only.
- Intermittent test-environment flake: `audit6b2b.test.ts` (event-id monotonicity stress test) occasionally times out in full-suite runs, passes in isolation and on rerun (worker-state/timing contention). No assertion weakened.
- Build chunk-size warnings (map data and routes ~2.0 MB, or 577 kB compressed, and a 3D chunk of ~650 kB) remain open; acceptable for a prototype, flagged for future code-splitting.
- The owner supplied reference photos for the landmarks on 2027-01-01. They guide the models but are not in the repository. A ground layout of the UM Central shelters is still missing.
- The surrounding buildings, woods and pitches use mapped or machine-detected outlines (OpenStreetMap, Google and Microsoft through Overture Maps). Their heights, colours, windows and roofs are illustrative, and some outlines may be out of date (C4.2).
- The ground is flat. The real campus has hills, so slopes, bridges and retaining walls are missing.
- The phone in the cinema scenario has a live map. The navigation screens of the driver app show a picture of each turn of the chosen route, one step at a time. There is no positioning, so "next step" is a button, and a note says that this is not GPS.
- Walking times, arrival times and distances are illustrative, also where they are measured on the mapped network.
- Real-time speed: the owner played the cinema scenario of C4.1a to the end on a Windows laptop. A screen recording showed about 21 different pictures a second in a 12-second sample. C4.2a has not been measured there. Without one, Chromium drew about one picture a second (C4.5). Below 24 pictures a second the 3D view lowers its resolution and then simplifies the trees and drops their cast shadows (`QualityGuard`). It does not switch back until the view is opened again.
- The layer switches of the campus page apply to the light view only, so their button is hidden in 3D (C4.1a).
- The campus page opens in 3D only when the browser reports a graphics card. Otherwise it opens the light view, and the 3D button still works. `?scene=3d` or `?scene=light` in the address decides directly.
- The campus demo journey parks one car for each page load. A repeated run shows the same story without a second change in the count.
