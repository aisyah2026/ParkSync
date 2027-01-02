# Campus and 3D integration (Phase 7)

> Sections 4 to 6 were written before the 3D campus existed and are kept for reference.

Every page shows **one campus**: Universiti Malaya, geographically informed, stylised and illustrative. Places, outlines, roads and footpaths come from mapped data. Parking figures are simulated. Nothing here is GPS navigation.

## 1. How it works (C4.2a)

```text
src/geography/data/*.json (mapped data)
        │  scene3d.ts, roadRouting.ts, parkingGeometry.ts
        ├─► CampusScene3D.tsx ............ live 3D (campus page, cinema scenario)
        ├─► campusAtlas.ts ─ build.mjs ─► world.json ......... places, outlines, routes, metres
        └─► campusViews.ts ─ render.mjs ► WebP pictures + viewpoints.json (camera matrices)
                                              │
        scene.ts + viewpoints.ts ─► projection.ts ─► markers, routes and sensors on any picture
```

| Coordinates | Unit | Where |
| --- | --- | --- |
| Geographic | latitude, longitude | `src/geography/coordinateTransforms.ts` |
| Local | metres, x east, y north | `geoLandmarks`, `geoParking`, `geoNetwork` |
| 3D world | metres, x east, y up, z south | `scene3d.ts`, `CampusScene3D.tsx` |
| Light campus | 13 metres, east, north, height | `world.json`, `CampusScene` |
| Picture | pixels | `project(view, point)` with the matrix of the picture |

| Representation | Made by | Used in |
| --- | --- | --- |
| Live 3D | `CampusScene3D` | Interactive Campus (first choice with a graphics card), cinema scenario |
| Map | `isometric` picture, `campus-map.webp` | Driver app, phones |
| Wide and close pictures | `overview`, `aerial`, `landmark-*`, `area-*`, `follow`, `street`, `bay`, `sensor` | Light campus view, seven Director scenarios |
| Road views | `turn-*`, `enter-*`, `walk-*` | Driving and walking directions |
| Islands: pieces of the 3D campus on a base | `area-*`, `place-*` in `public/images/app`, and the landing pictures | Parking details, parked and arrived screens, landing page |
| Schematic bay plan | `bayLayouts.ts`, `BayMap` | Choosing a bay. Labelled as a plan with simulated bays |

Only the live 3D page opens a WebGL scene, and never two at once. All other screens show pictures, so they work without WebGL. The light view and the fallback show the same campus.

## 2. Changing the campus

1. Change the data in `src/geography/data/`, or the models in `src/geography/`.
2. `node tools/campus/build.mjs` writes `world.json`. Every distance, route, marker and recommendation follows.
3. `node tools/campus/render.mjs` renders every picture, or only those whose id contains a given word, for example `render.mjs fsktm faculty-a`. It needs Playwright with Chromium and Pillow. All 110 pictures take about 20 minutes without a graphics card.
4. `node tools/campus/landing.mjs` updates the route and pins of the landing page and the evening picture of its Director section.
5. Run the tests. `c42a-unified-campus.test.ts` fails when `world.json`, a camera or a picture is out of date.

Do not place a marker or a route by hand. Add a place to the data, and it appears in every representation.

`tools/illustrations/` holds the Blender source of the earlier fictional campus. Only its phones, pins, clouds, cars from above, pictograms and state pictures are still used, and none of them shows a campus building.

## 3. What is mapped and what is illustrative

| Mapped (OpenStreetMap, Overture Maps) | Modelled after reference photos | Illustrative | Simulated |
| --- | --- | --- | --- |
| Landmark positions and footprints, roads, one-way streets, footpaths, water, woods, surrounding buildings, outlines of three parking areas | Roofs, façades, colours and entrances of the nine landmarks | Outlines of ten parking areas, bay lines, heights, trees, gateways, network hub, last metres of routes, straight links where no footpath is mapped | Capacities, permissions, occupancy, sensors, cloud, predictions |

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

The pictures of the campus are made from the 3D scene, see section 2.

## 6. Navigation (7C)

- Build separate graphs for driving and walking from the GeoJSON.
- Return a `NavigationRoute`, then convert it to `ScenePoint[]` for the campus and `MapRoute` for the application map.
- Compute distance and time from the route. Today they are lengths in the drawing divided by a round speed in `toOption()`.
- Generate steps in the form of `NavigationStep`. "Next step" is a button today, and there is no positioning.
- Some walking lines now cross a building or the pond. Real paths resolve that.

Two files may not differ only in case or extension, such as `Surroundings.tsx` and `surroundings.ts`: Windows mixes them up. `src/__tests__/module-names.test.ts` checks this on every system.

## 6a. The 3D scene since C4

| File in `src/geography/` | Draws |
| --- | --- |
| `CampusSurroundings.tsx`, `surroundings.ts` | Simplified buildings, lakes, pitches and hills around the landmarks, from mapped outlines |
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
| OpenStreetMap roads, buildings and places (`landmarks.json`, `parking.json`, `network.json`) | ODbL 1.0, © OpenStreetMap contributors. The credit shows on every view that uses the data: the campus page in 3D at every screen size (`MapCredit.tsx`, with links), and the cinema scenario in Director Mode, also while presenting and recording. Since C4.2a every page derives from this data, so the credit also shows on the light campus view, the driver app map, all Director scenarios and the landing page |
| Overture Maps outlines (OpenStreetMap, Google, Microsoft) in `surroundings.json` | ODbL 1.0 as a theme. Google Open Buildings outlines are CC BY 4.0, and Microsoft outlines are ODbL. Same credit, which links to https://docs.overturemaps.org/attribution/ for the full list of sources. Release 2026-12-16.0. Made with `tools/geography/fetch_overture.py` and `build_surroundings.py` |
| UM names, building likenesses, photographs, official map data | Permission not confirmed. Obtain it before any use beyond the academic presentation |
| Third-party 3D models | Record author, source, licence and changes in `public/models/README.md` |

The ODbL asks for the credit, and for the same licence when a changed version of the database itself is shared. The JSON files under `src/geography/data/` are such a version and stay under the ODbL. Images and videos made from them need the credit only. This is a summary, not legal advice.
