# Campus and 3D integration (Phase 7)

> Written before the 3D campus existed. For the current 3D scene, read `CLAUDE_HANDOVER.md` in the project root.

The campus is **conceptual**. Its streets, buildings, distances, capacities and permissions are invented and do not describe Universiti Malaya. What looks like 3D is a set of still pictures rendered in Blender. No Three.js code runs in the website today.

## 1. How it works now

```text
Blender (tools/illustrations) ─► WebP stills + a 3 × 4 camera matrix for each still
                                     │
CampusScene (positions) ─► projection.ts ─► overlays drawn on the still
```

| Part | File | Role |
| --- | --- | --- |
| Scene data | `src/campus/data/scene.ts`, `geometry/world.json` | Streets, landmarks, doors, areas, routes in scene units |
| Camera views | `src/campus/data/viewpoints.ts`, `geometry/viewpoints.json` | One `Viewpoint` per still, with its matrix |
| Contracts | `src/campus/types.ts` | `CampusScene`, `Viewpoint`, `CameraMatrix` |
| Projection | `src/campus/projection.ts` | Scene position to picture pixel |
| Viewport | `src/campus/viewport/CampusViewport.tsx`, `ShotLayer.tsx` | Dissolves between stills, pans and zooms inside one |
| Layers | `src/campus/layers/` | Areas, routes, traffic, sensors, markers |
| Interface | `src/campus/panels/`, `CampusPage.tsx` | Search, panel, layer switches, view dock |

The parking application has its own flat map: `CampusMapSource` (`src/types/campusMap.ts`), filled by `src/data/demo/conceptMap.ts`, drawn by `CampusMap.tsx`.

## 2. Where Three.js or React Three Fiber goes in

`ShotLayer` is the boundary. Replace it with a canvas and keep everything around it.

1. Build a `CampusScene` from verified data and set `conceptual: false`. The conceptual labels read that flag in the application map. Check the fixed wording in `CampusPage`, `CampusPanel` and `PresentationOverlays` by hand.
2. Render the scene in a React Three Fiber canvas inside `CampusViewport`.
3. Each frame, turn the live camera into the same 3 × 4 matrix and pass it on as a `Viewpoint`. Markers, routes and sensors then keep working. Scene axes are x east, y north, z up. Three.js uses Y up, so convert once, at this boundary.
4. Replace `CameraHandle` (`zoomIn`, `zoomOut`, `refit`) with real camera actions. `ViewControls` calls only those.
5. Map each `CampusViewMode` and each view id to a camera position. The address format (`?view=`, `?landmark=`, `?area=`) stays.
6. `Viewpoint.hidden` lists street points behind buildings, worked out in Blender. A live scene needs a depth test instead.
7. Keep the stills as the loading picture and as a fallback for devices without WebGL.

Moving SVG overlays every frame through React will be slow. Update positions through refs, as `TrafficLayer` does, or draw routes and areas inside the canvas and keep only labels in HTML.

`three`, `@react-three/fiber`, `@react-three/drei`, `gsap` and `@types/three` are installed and unused. They add nothing to the build until imported. Import them only from the campus and Director chunks, so the landing page and application stay light.

## 3. Static pictures and illustrative routes to replace

| Component | Uses today | Replace in |
| --- | --- | --- |
| `CampusViewport`, `ShotLayer` | Stills in `public/images/campus/`, CSS transforms from `useMapCamera` | 7B, 7C |
| `CampusMap`, `useMapCamera` | `campus-map.webp`, CSS transforms, fixed marker pixels | 7A to 7C |
| `ScenarioPhone` map | A crop of `campus-map-1800.webp` | 7C |
| `NavigationScene` | Three stills (`nav-drive`, `nav-approach`, `nav-walk`) with fixed ribbons in `data/demo/geometry/` | 7C |
| `RouteLayer` | Lines drawn by hand in `world.json` | 7A, 7C |
| `TrafficLayer` | Car pictures that loop along streets | 8B |
| `BayMap`, `bayLayouts.ts` | Invented layouts | 7A |
| `DetectionLayer`, `closeUp` scene | One separate close-up set of bays, not a real car park | 8A |
| Area pictures `area-*.webp` | One picture for each kind of area | 7B, 8C |
| Destination list `data/demo/destinations.ts` | Nine approved names, no coordinates | 7A adds `coordinates` |
| `hub.ts` | Invented position of a network hub | 8A |
| Landing artwork | Approved illustrations, not a map | Keep |

## 4. Data needed (7A)

| Data | Format | Notes |
| --- | --- | --- |
| Campus boundary, roads, pedestrian paths | GeoJSON lines and polygons, WGS84 | One-way streets, entrances and barriers as properties. Drives the driving and walking graphs |
| Building footprints | GeoJSON polygons | Height or number of floors |
| Parking areas | GeoJSON polygons | Verified outline, entrance point, kind, who may park, capacity, and the source and date of each fact |
| Bay positions | GeoJSON polygons or points | Only where verified. Elsewhere use `hasBayLevelData: false`, and the application shows a total |
| Landmark doors | Points | End of the walking route |
| Terrain | Height map or contours, 5 m or better | The campus is hilly |

Convert WGS84 to local metres once, from a fixed origin near the campus centre, and keep that origin in one file. Store `Coordinates` in the data and local metres in `CampusScene`.

Do not enter a capacity, layout or permission without a source. Hospital (PPUM) parking may have separate rules.

## 5. Landmark models (7B)

Nine destinations: UM Chancellery, Dewan Tunku Canselor, UM Central, Faculty of Computer Science and Information Technology, Kolej Kediaman Kesepuluh, Kolej Kediaman Kedua, Pusat Perubatan Universiti Malaya, UM Sports Centre, Faculty of Law.

**Two-tier modelling strategy (approved 31 December 2026).**

- **Tier 1 — primary landmarks** (UM Chancellery, Dewan Tunku Canselor, UM Central, FSKTM, KK10): full detail below, priority ordering for modelling, animation, IoT effects, cinematic close-ups and navigation demonstrations.
- **Tier 2 — secondary landmarks** (KK2, PPUM, UM Sports Centre, Faculty of Law): simplified but recognisable shapes, geographically positioned, searchable, with the same simulated availability, recommendations and navigation. No customised cinematic sequences required. Models may be upgraded to Tier 1 quality later; prefer reusable procedural assets.

All nine keep their identifiers, dataset entries and parking behaviour. The count-only facility model is respected: detailed visualisation must not imply verified individual bay data where none exists.

Tier 1 model conventions:

- glTF binary (`.glb`), metres, Y up, origin at ground centre, facing recorded.
- About 50,000 triangles and one 2048 px texture set each. Draco or Meshopt geometry, KTX2 textures.
- Two or three levels of detail for the overview.
- Reference photographs from four sides if no model exists.
- Files go in `public/models/buildings/`, `vehicles/` and `environment/`. Tier 2 shapes target lower budgets (about 10,000 triangles) with shared procedural materials.

The generic trees, streets and buildings in `tools/illustrations/` can be exported from Blender to `.glb`. The rendered source images (PNG) of the stills are not in the repository. Rendering all campus stills again takes about 50 minutes.

## 6. Navigation (7C)

- Build separate graphs for driving and walking from the GeoJSON.
- Return a `NavigationRoute`, then convert it to `ScenePoint[]` for the campus and `MapRoute` for the application map.
- Compute distance and time from the route. Today they are lengths in the drawing divided by a round speed in `toOption()`.
- Generate steps in the form of `NavigationStep`. "Next step" is a button today, and there is no positioning.
- Some walking lines now cross a building or the pond. Real paths resolve that.

## 6a. The 3D scene since C4

| File in `src/geography/` | Draws |
| --- | --- |
| `Surroundings.tsx`, `surroundings.ts` | Simplified buildings, lakes, pitches and hills around the landmarks, from mapped outlines |
| `architecture.ts`, `solidMesh.ts`, `textures.ts` | The nine landmarks, façades and ground textures |
| `landscape.ts`, `SceneDetails.tsx`, `models.ts` | Trees, shrubs, lamps, pavements, light, haze, shadows, cars and people |
| `RouteLine.tsx`, `guidance.ts` | The route with moving arrows, and directions worked out from it |
| `IotEffects.tsx`, `iotColours.ts` | Detection, gateway, cloud, count and lost-signal effects |

## 7. Licences and attribution

| Asset | Status |
| --- | --- |
| Illustrations and stills | Made for this project |
| ParkSync logo | Supplied by the project owner. Do not redraw it |
| Manrope, Inter | SIL Open Font License. The website loads them from Google Fonts |
| Lucide icons | ISC licence |
| OpenStreetMap roads, buildings and places (`landmarks.json`, `parking.json`, `network.json`) | ODbL 1.0, © OpenStreetMap contributors. The credit shows on every view that uses the data: the campus page in 3D at every screen size (`MapCredit.tsx`, with links), and the cinema scenario in Director Mode, also while presenting and recording. The 2D campus, the driver app and the landing page use an invented layout and need no map credit |
| Overture Maps outlines (OpenStreetMap, Google, Microsoft) in `surroundings.json` | ODbL 1.0 as a theme. Google Open Buildings outlines are CC BY 4.0, and Microsoft outlines are ODbL. Same credit, which links to https://docs.overturemaps.org/attribution/ for the full list of sources. Release 2026-12-16.0. Made with `tools/geography/fetch_overture.py` and `build_surroundings.py` |
| UM names, building likenesses, photographs, official map data | Permission not confirmed. Obtain it before any use beyond the academic presentation |
| Third-party 3D models | Record author, source, licence and changes in `public/models/README.md` |

The ODbL asks for the credit, and for the same licence when a changed version of the database itself is shared. The JSON files under `src/geography/data/` are such a version and stay under the ODbL. Images and videos made from them need the credit only. This is a summary, not legal advice.
