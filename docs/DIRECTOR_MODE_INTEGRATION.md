# Director Mode integration (Phase 8)

Director Mode (`/showcase`) stages a demonstration for the video team. **Since Part 6B.4 it plays its approved scenarios through the canonical simulation engine**: each scenario's staged changes are compiled into valid simulation events (arrivals, departures, sensor events) and replayed deterministically from the scenario's seed and clock keyframe. Scenario 8 (`cinema`) moves a camera through the 3D campus. Director Mode does not record video itself.

**Scenario controller (6B.4, `src/simulation/scenarioController.ts`):** `replayScenarioTo(scenario, areas, seconds)` rebuilds the canonical state for any presentation position — deterministic initial state at the scenario's clock keyframe, compiled scene events applied when due, automatic traffic per the scenario's demand intensity for free-running scenarios (scripted scenarios run compiled events only). Seeking backward replays from the initial state; forward playback and direct seeks produce identical canonical states. The mapping is one presentation second = one campus second from the scenario's clock keyframe.

**Manual event history (6B.4a):** manual Director commands (arrivals, departures, sensor outages, recoveries, readings) are recorded in the showcase store's `manualEvents` history and merged into the scenario's compiled timeline at their timestamps. Replay applies them deterministically, so manual changes persist through playback, seek and replay. Scripted scenes re-assert their absolute occupancy targets, overriding manual departures at that scene's timestamp (documented deterministic semantics). Resetting or switching a scenario clears the manual history.

**Map credit:** the `cinema` scenario shows "Map outlines © OpenStreetMap contributors, Overture Maps" in the corner, also in Present and Record mode. Do not cover or remove it.

**Ownership (6B.4):** the presentation store (`useShowcaseStore`) owns the playhead, stage, camera and overlay switches and never holds parking figures; the simulation store remains the only occupancy authority. Mounting Director Mode pauses the ordinary autonomous runtime (single scheduler rule); the replay commits through the same atomic store pathway. Manual Director controls (arrival/departure buttons, sensors toggle) issue real validated events via `applyScenarioEvent`; rejected operations are displayed. The phone overlay reads the same canonical projection.

## 1. Scenarios

All eight are plain data in `src/showcase/data/scenarios.ts` and `journeyCinema.ts`. Scenarios 1 to 7 use the approved 2D pictures. Scenario 8 is the main showcase.

| # | Id | Name | Length | Shows |
| --- | --- | --- | --- | --- |
| 1 | `normal` | Normal operation | 32 s | An arrival, a departure, current counts |
| 2 | `peak` | Peak hour | 36 s | Areas filling up |
| 3 | `full` | Parking full | 40 s | An area fills on the way, and the driver picks an alternative |
| 4 | `sensor` | Sensor failure | 48 s | Readings stop, the area becomes not verified and is left out of suggestions, then the sensors reconnect |
| 5 | `iot` | IoT visualisation | 48 s | One reading from the bay to the phone |
| 6 | `journey` | Complete journey | 56 s | Search to front door |
| 7 | `compare` | Before and after | 40 s | Two trips side by side, distances illustrative |
| 8 | `cinema` | Cinematic 3D journey | 118 s | The full story in 3D, with the sensor sequence, the redirect to KK10 and the walk |

A `Scene` has a start time, title, caption, camera shot, and optional staged changes, route, detection, event, data-flow stage, phone screen and Industry 5.0 principle (`src/showcase/types.ts`).

## 2. Architecture

| Part | File | Notes |
| --- | --- | --- |
| Playhead | `useShowcaseStore.time`, moved by `usePlayback()` | The only playhead. About 30 updates a second. Playback state and speed live in `useParkSyncStore` |
| Timeline | `timeline.ts` `buildTracks()` | Eight tracks worked out from the scenes. Nothing is stored twice, and tracks cannot be edited |
| Current scene | `useDirector()` | Turns the playhead into a scene. Seeking works in both directions because each scene is derived, not accumulated |
| Staged figures | `useScenarioAreas()` | Shared figures, plus the changes of scenes so far, plus manual controls |
| Camera preview | `cameraPresets.ts` `shotView()` | Nine presets, each mapped to a still. The flythrough preview steps through five stills |
| Viewport | `DirectorViewport.tsx` | The campus viewport with the layers the scene needs |
| Overlays | `overlays/PresentationOverlays.tsx`, `data/overlayOptions.ts` | One switch each, see section 3 |
| Phone | `phone/ScenarioPhone.tsx` | Runs the real application components inside `ParkingScenarioContext` |
| Scenario change | `startScenario()` | Resets time, staged controls, chosen shot, zoom and Industry 5.0 choice. Keeps overlay switches, camera speed and transition |

## 3. Overlays and recording

`OverlaySet` has ten independent switches: branding, scenario title, captions, smartphone, availability, landmark labels, navigation routes, IoT information, Industry 5.0 and the simulated-data notice. The same `OverlaySwitches` component appears in the Overlays panel and the Record menu.

Options marked `simulated` in `overlayOptions.ts` force the notice to stay visible (`needsDisclosure`). Mark any new overlay that shows staged figures the same way.

**Recording workflow**

1. Choose a scenario, then open Record and set the switches.
2. Start recording mode. It asks for fullscreen and hides every control.
3. Record the window with screen-recording software such as OBS Studio. Space plays and pauses, the arrow keys change scene, R restarts.
4. Esc leaves. Moving the pointer brings back an exit button, and the browser's own fullscreen exit also ends the mode.

**Proposed for Phase 8, not built: a pure cinematic preset.** A preset is a value of type `OverlaySet`, and `setOverlays()` already accepts a whole set. A preset would switch off every overlay in one step and offer to restore the previous set. If moving vehicles or occupancy then come from the simulation, decide first how the recording discloses that, for example with a title card or an end card.

## 3a. One campus since C4.2a

- A fresh visit opens `cinema` (`DEFAULT_SCENARIO`). `?scenario=<id>` and an earlier choice win.
- Scenarios 1 to 7 use pictures of the 3D campus through `shotView()`, with overlays from `campusScene`. Distances come from `driveOf()` and `walkOf()`, or from `Scenario.trips` after a change of plan.
- `route.detour` starts a drive where the driver heard that Faculty zone A is full (`DETOUR_AT` in `campusAtlas.ts`).
- Before and after draws both trips on the same mapped roads. The searching driver tries DTC loop and Faculty zone A before KK10. The stops are staged, so the distances are an example and not a measured saving.

## 4. Connecting the simulation

- Turn `Scene.changes` into timed engine events, and `Scene.event` into the engine's own event list. Captions, shots and phone screens stay in the scenario.
- Keep the present playhead and timeline. Do not add a second one. GSAP timelines, if used, should be driven by `time` rather than run by themselves.
- Seeking backwards needs the engine to rebuild its state from the scenario start with the same seed.
- `useScenarioAreas()` is the only function to change for figures. See `SIMULATION_INTEGRATION.md`.

## 5. Integration points for Phase 8

| Feature | Connect at |
| --- | --- |
| Real-time camera movement | `shotView()` returns a camera target instead of a still. Preset ids, `camera.speed`, `camera.transition` and `camera.angle` already exist. Angle is stored but has no effect yet |
| Cinematic flythroughs | `flythrough` preset, with a path instead of the five-still list |
| Vehicle-follow camera | `follow` preset, tied to a vehicle id |
| Animated vehicle models | Replace `TrafficLayer` and the sprite in `RouteLayer`. Paths come from `CampusScene.streets` and `driving` |
| Parking occupancy synchronisation | Vehicles spawn, park and leave from the same engine events that change the count |
| IoT sensor detection waves | `DetectionLayer` (close-up), `SensorLayer` (campus) |
| Animated network transmission | `ConnectivityLayer`, `hub.ts` |
| Cloud processing | `HubMarker`, `FlowStrip` and `Scene.flow`, stages 0 to 5 |
| Application synchronisation | `ScenarioPhone` reads the shared state after `ParkingScenarioContext` is removed |
| Lighting and time of day | `controls.clock` and `Scenario.clock`, through `duskAt()` in `DirectorPage`. Today it blends a dusk still or a colour grade |
| Scenario sequencing | Play several scenarios in a row. Not present. Add a list of scenario ids above `useDirector()` |
| Before and after | `CompareViewport`, `data/comparison.ts`. Recompute both trips from real routes |
| Clean recording | `RecordingExit` and the `record` stage. Keep |

## 6. Rendering requirements

- Hold a steady 30 or 60 frames a second at 1920 × 1080 on the recording computer, with a lower quality setting for other machines.
- Make playback repeatable, so a take can be recorded again.
- Load every model and texture of a scenario before it plays.
- Keep reduced-motion support: cross-fades instead of camera movement.
- Never show a benefit as measured. Industry 5.0 texts say "could" or "potentially".

## 7. Known limitations

They are listed with the phase that resolves each one in `KNOWN_LIMITATIONS.md`.
