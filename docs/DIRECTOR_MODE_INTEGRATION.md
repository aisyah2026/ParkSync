# Director Mode integration (Phase 8)

Director Mode (`/showcase`) stages a demonstration for the video team. It plays a **script over still pictures**. It is not a simulation, it does not move a camera through 3D, and it does not record video.

## 1. Scenarios

All seven are plain data in `src/showcase/data/scenarios.ts`.

| # | Id | Name | Length | Shows |
| --- | --- | --- | --- | --- |
| 1 | `normal` | Normal operation | 32 s | An arrival, a departure, current counts |
| 2 | `peak` | Peak hour | 36 s | Areas filling up |
| 3 | `full` | Parking full | 40 s | An area fills on the way, and the driver picks an alternative |
| 4 | `sensor` | Sensor failure | 38 s | Readings stop, and the area becomes not verified |
| 5 | `iot` | IoT visualisation | 48 s | One reading from the bay to the phone |
| 6 | `journey` | Complete journey | 56 s | Search to front door |
| 7 | `compare` | Before and after | 40 s | Two trips side by side, distances illustrative |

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
