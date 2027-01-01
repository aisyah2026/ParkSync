# Simulation integration (Parts 6B to 6D)

How the simulation engine connects to the interfaces. **Since Part 6B.3 the live interfaces read the simulation store**: the landing page's featured facilities, the whole parking application, the Interactive Campus counters and panels, and the shared simulation clock all react to simulation events. Director Mode keeps its scripted staging path (ParkingScenarioContext + useStagingAreas) isolated until Part 6B.4; design previews apply only on top of /app's view of the projection and never touch canonical state.

## 0. Simulation engine (Parts 6B.1 + 6B.2, implemented)

```text
src/simulation/
  clock.ts        Deterministic clock: millis after campus midnight, 10:20 AM baseline, midnight rollover.
  random.ts       mulberry32 seeded RNG (createSeededRandom). Same seed = same sequence.
  config.ts       INITIAL_CLOCK_MILLIS and the unverified-excluded aggregation rule.
  types.ts        SimulatedBay (hasVehicle/hasKnownVehicle/selectable), CountOnlyFacility
                  (lastVerifiedOccupied + physicalOccupied + verified), SensorState (status,
                  lastVerifiedMillis + lastVerifiedOccupied snapshot), SimulationInit/State.
  initialise.ts   buildBaselineState() from the approved demo dataset; cloneState()/cloneInit()
                  deep isolation including nested permission/vehicle arrays.
  events.ts       Typed event contract: arrival, departure, sensor-offline/degraded/recovered/reading;
                  deterministic ids (evt-NNNNNN, per-run sequence) and rejection reasons.
  reducer.ts      The single pure event processor: validation (capacity, restrictions, vehicle
                  compatibility, chronology), physical vs knowledge updates, snapshot refresh.
  demand.ts       Synthetic per-category hourly demand profiles (faculty, residential, outdoor,
                  roadside, motorcycle, sports, hospital PPUM, hub UM Central) + DemandConfig
                  (intensity, automatic, randomSensorFailures). Synthetic assumptions, not UM data.
  scheduler.ts    advanceTime(): millisecond-precision advancement; automatic activity generates
                  only at fixed one-minute boundaries derived absolutely from the clock (fractional
                  time is never discarded and never overshoots); seeded draws in deterministic order
                  (areas by id, arrivals before departures); manual events apply at their exact
                  timestamps, and future-dated ones are returned as pendingManual (the clock never
                  jumps); subdivision-independent (60x1s == 1x60s, compared on full canonical state);
                  EVENT_HISTORY_LIMIT retention (2000) with a monotonic eventSeq counter so
                  identifiers stay unique after retention.
  runtime.ts      createSimulationRuntime(): injectable timers, ONE active runtime per store
                  (each creation supersedes the previous one; dispose unregisters and clears the
                  playback flag); initialise/reset/initialiseFrom fully stop the runtime; every
                  change flows through the store's atomic commit (state + projection + clock);
                  demand is read live from the store so setDemand() takes effect at the next
                  boundary; delayed-tick clamp caps SIMULATED time at 30 s per tick AFTER speed
                  multiplication. Store applyEvent accepts only immediate events (timestamp <=
                  clock); future-dated requests belong in advanceTime's manual list, whose
                  pendingManual the caller carries forward (processed requests cannot be
                  resubmitted — stale ones are dropped).
  invariants.ts   checkInvariants(): bounds, bay/count consistency, no invented bays,
                  chronology, permissions drift. For tests and debug paths, not per frame.
  selectors.ts    projectAreas() -> ParkingArea[]; physicalVehicleCount(); occupiedCountForArea();
                  campusTotals(); refreshSensorReadings(). Live-sensor-only verification.
  useSimulationStore.ts  Non-persisted Zustand store: state + atomic projection + clock +
                  playback (paused by default), applyEvent, advance, play/pause/setPlaybackSpeed,
                  setDemand, failSensor/recoverSensor/confirmSensorReading.
  __tests__/      120 Vitest tests across 9 suites.
```

**Verification rule (single source of truth):** only `online` sensors *with current knowledge* may advertise confirmed availability. A reconnected sensor before its first valid reading is not live. The count-only `verified` flag is a derived cache of this rule. Baseline statuses are seeds, not verification states: unverified bays/areas recover on valid readings, and missing bay records project as unverified (never confirmed available, never recommended).

**Timestamp contract.** `OccupancyEvent.timestamp` and event timestamps are milliseconds after the simulation origin (campus midnight, origin = 0). Convert with `minutesAfterMidnight()` and `formatSimulatedClock()`; the UI clock format is unchanged.

**Forecast contract.** `ParkingPrediction` is one point of a series (`targetTime`, `predictedFree`, `low`, `high`, optional `confidence`), aligning with the chart's `ForecastPoint[]`. No algorithm yet (Part 6D).

**Occupancy model.** Physical occupancy (`hasVehicle`, `physicalOccupied`) is independent of sensor knowledge (`hasKnownVehicle`, `SensorState`) and of restrictions (`selectable`). Bay-level counts derive as capacity − confirmed-available bays under a live reading; outages freeze the last verified snapshot (never the baseline) while reading age increases. Sensor failures never alter physical truth.

**Event flow.** All changes — manual or automatic — flow through `reduceEvent()`, which validates, applies, appends to history (deterministic `evt-NNNNNN` ids from a monotonic `eventSeq` counter independent of retained history length), and refreshes live snapshots via record replacement (projections never mutate shared records). Validation includes cross-area bay ownership (a bay must belong to the requested area and exist in its layout; bay references at count-only facilities are rejected), vehicle compatibility for both facility models, and a 24-hour future-event horizon. Restricted bays follow the documented physical rule: restrictions govern entry, so system/automatic departures from restricted-occupied bays are allowed (the bay stays restricted and non-selectable), while manual user-style departures are rejected. Rejected attempts carry a reason and never corrupt state. Event history is capped (2000) for long runs; determinism is preserved because reconstruction depends only on the initial state, seed and inputs, not on history.

**Physical activity during outages.** Automatic arrivals and departures use physical eligibility (`hasVehicle`, aggregate bounds), never sensor knowledge — a physically vacant bay can receive a vehicle while the sensor is blind, and the frozen last verified snapshot is untouched by automatic traffic. Automatic events always carry a deterministic vehicle type drawn from the facility's supported types; background traffic never inherits the user's role or selections.

**Scheduling determinism.** Fixed one-minute steps; per step the RNG is drawn in a fixed order (areas sorted by id, arrivals before departures); manual events apply at their exact timestamps in chronological order with requestId tie-breaks. Same seed + inputs = same sequence; tick subdivision does not change outcomes.

**Future 3D integration contract.** Every `AppliedSimulationEvent` carries type, timestamp, areaId, bayId (when applicable) and stable ids, so Phase 8 scenes and Director Mode can subscribe to the store's event history or replay it, mapping stable area/bay ids to scene objects. Visual consumers must not modify occupancy — the reducer is the only writer.

**Testing.** `npm test` (run once) and `npm run test:watch`. 184 tests across 11 suites, including fractional-advancement equivalence, event-identity uniqueness beyond 2000 events across five separate calls, runtime projection synchronisation, reset/reinitialise lifecycle, sensor-timing subdivision independence (automatic and manual outages), and long-running stress (multi-day, all 13 areas, invariants asserted mid-run). Node 22 LTS verified by execution (v22.21.1). Deterministic demonstration trace: `npx tsx scripts/generate-trace.ts` → `reports/evidence/demonstration-trace.json`.

**Sensor recovery semantics (6B.2b).** Reconnection (`sensor-recovered`) never confirms anything: it flips the sensor to online without touching knowledge, snapshots, timestamps or bay display, and the reading-refresh skips reconnected-but-unread sensors (bay-level: all bays blind; count-only: verified=false). Only an explicit `sensor-reading` event reconciles knowledge with truth and restores verification. Sensor timing is subdivision-independent: snapshots change only inside event commits, never during plain time advancement.

**Playback ownership (6B.2a).** The runtime playback authority is `useSimulationStore` (`playback`, `playbackSpeed`, `demand`, `runtime`), created lazily by `play()` and guarded by the runtime's own running state. The legacy `useParkSyncStore` fields (`simulationStatus`, `simulationSpeed`, `scenarioId`) remain untouched for interface compatibility; during Part 6B.3 the existing interface controls will delegate to the simulation store's operations (one-way calls, no bidirectional synchronisation). The Director presentation playhead stays in `useShowcaseStore`.

**Integrated data flow (6B.3):** simulation events → reducer → useSimulationStore (canonical state + derived areas projection + clock) → useParkingData.ts hooks → landing page (useFeaturedZones/useFeaturedTotalFree for the four featured facilities), parking application (useParkingAreas and downstream hooks, with design-preview overrides layered on top in /app only), Interactive Campus (same projection via the same hooks). The shared reactive clock is useSimulationClock() (minutes/millis/label) used by Predictions, DetailsScreen, NavigateScreen, AreaChangeNotice and CampusPanel. DEMO_NOW remains exported only for Director staging.

**Counter scopes.** The landing hero and availability widgets show the FOUR featured facilities (128 free at baseline), not the campus-wide 286/814 — both scopes are correct and must stay distinct.

**Playback ownership (6B.3).** useSimulationStore.play/pause/reset/setPlaybackSpeed/setDemand are the sole runtime authority; a DEV-only verification harness (src/app/components/DevSimulationHarness.tsx, rendered under import.meta.env.DEV and stripped from production) exposes playback, manual events, outage and recovery for reviewers. Navigation between pages never reinitialises the simulation; StrictMode double-play cannot double-start it.

## 0a. Detections in the cinema scenario (C4.4)

`Scenario.detections` holds the moments of each shown detection: `at` (the car stands in its space), `sent`, `cloud`, `counted`, `until`. It changes no figures. `counted` equals the time of the one compiled arrival event for that car, and `c4-journey.test.ts` checks this. The effects, the flow strip, the 3D label and the phone all read the same playhead and the same store. The area change `'recovered'` compiles to a `sensor-recovered` event followed by a `sensor-reading`.

## 1. How data flows today

## 0. Simulation foundation (Part 6B.1, implemented)

```text
src/simulation/
  clock.ts        Deterministic clock: millis after campus midnight, 10:20 AM baseline,
                  minutesAfterMidnight()/formatSimulatedClock() conversions. Never reads the system clock.
  random.ts       mulberry32 seeded RNG (createSeededRandom). Same seed = same sequence; state can be saved.
  config.ts       INITIAL_CLOCK_MILLIS and the unverified-excluded aggregation rule.
  types.ts        SimulatedBay, CountOnlyFacility, SensorState, SimulationInit, SimulationState.
  initialise.ts   buildBaselineState(): derives the initial state from the approved demo dataset
                  (13 areas, bay layouts, sensors, empty events) and cloneState() for isolation.
  selectors.ts    projectAreas(state, areas) -> ParkingArea[] for the existing screens;
                  occupiedCountForArea(); projectClock(); campusTotals().
  useSimulationStore.ts  Non-persisted Zustand store: state, areas projection, clock,
                  initialise(seed), initialiseFrom(init), reset(), nextRandom().
  index.ts        Public surface; nothing outside src/simulation imports deeper.
  __tests__/      32 Vitest tests (initialisation, clock, randomness, store, contract).
```

**State ownership.** Preferences and selections: `useParkSyncStore` (persisted). Playback status, scenario id, speed: `useParkSyncStore` (transient). Director playhead and presentation: `useShowcaseStore`. Occupancy (bays and count-only), sensor state, simulation clock, random state, event history: `useSimulationStore` (never persisted). The former `SimulationState` interface was removed.

**Timestamp contract.** `OccupancyEvent.timestamp` is milliseconds after the simulation origin (campus midnight, origin = 0). Convert with `minutesAfterMidnight()` and `formatSimulatedClock()`; the UI clock format is unchanged.

**Forecast contract.** `ParkingPrediction` is one point of a series: `targetTime` (minutes after midnight), `predictedFree`, `low`, `high`, optional `confidence`. It aligns with the chart's `ForecastPoint[]`; no algorithm exists yet (Part 6D).

**Occupancy model (corrected in 6B.1a).** Physical occupancy, restrictions, sensor knowledge and availability are separate concepts:

- *Physical occupancy*: `SimulatedBay.hasVehicle` — a vehicle stands in the bay. Independent of sensors and restrictions; restricted bays can hold vehicles.
- *Sensor knowledge*: `SimulatedBay.hasKnownVehicle` — the sensor can currently confirm the bay's state. `hasVehicle: true, hasKnownVehicle: false` = a vehicle the system cannot see (sensor-blind bay). A sensor outage changes knowledge, never truth.
- *Restrictions*: `SimulatedBay.selectable: false` for restricted bays — a permission fact, not an occupancy fact.
- *Count-only facilities*: `occupied` is the last reading, with a `verified` flag; degraded sensors keep the last-known count without claiming freshness.

Derivations: `physicalVehicleCount()` counts vehicles present; `occupiedCountForArea()` follows the existing user-facing zone rule (every non-available bay counts against availability) only when the reading is live; unverified areas are never advertised as available. Baseline synthetic init rule (documented, deterministic): layout `occupied` → vehicle present + known; `restricted` → vehicle present + known (illustrations show cars at entrances; keeps totals consistent); `unverified` → vehicle represented but unknown; `available` → no vehicle + known. Bay-level occupied counts derive as capacity − available bays under a live reading. `utils/availability.ts` remains the only availability classifier.

**Testing.** `npm test` (run once) and `npm run test:watch`. 66 tests across 6 suites (32 foundation + 12 occupancy-semantics + 22 independent-audit transition tests). Node 22 LTS verified by execution (v22.21.1, standalone install): clean install, tests, lint and build all pass; Vitest 5.1.2 resolves the audit findings of the Vitest 3 line and supports Node 22. Generated reports live in `reports/`, excluded from Git via `.git/info/exclude`.

**Audit-corrected projection semantics (6B.1a-audit).** Only `online` sensors may advertise confirmed availability; offline/degraded/unverified/missing sensors yield area `unverified` and no confirmed-available bays. `SensorState.lastVerifiedOccupied` snapshots the last confirmed count, frozen during outages (never falling back to baseline) and refreshed by `refreshSensorReadings()` on confirmed changes. `CountOnlyFacility` separates `physicalOccupied` (truth, event-driven) from `lastVerifiedOccupied` (advertised) plus `verified`. Bay display derives from current knowledge only (baseline statuses are seeds, not verification states); unverified bays recover on valid readings. Area status derives from current state (outage → unverified, full → occupied, else available). `recommendedBayId` is re-validated against the projected layout and replaced/null when invalid. `initialiseFrom()` deep-copies its input and applies `SimulationInit.outages` (degrade sensor at `sinceMillis`, freeze snapshot, blind bays).

**Next:** 6B.2 adds the scheduler (arrival/departure events, clock advancement) and connects `useParkingAreas()`; 6B.4 integrates Director Mode.

**Integrated data flow (6B.3):** simulation events → reducer → useSimulationStore (canonical state + derived areas projection + clock) → useParkingData.ts hooks → landing page (useFeaturedZones/useFeaturedTotalFree for the four featured facilities), parking application (useParkingAreas and downstream hooks, with design-preview overrides layered on top in /app only), Interactive Campus (same projection via the same hooks). The shared reactive clock is useSimulationClock() (minutes/millis/label) used by Predictions, DetailsScreen, NavigateScreen, AreaChangeNotice and CampusPanel. DEMO_NOW remains exported only for Director staging.

**Counter scopes.** The landing hero and availability widgets show the FOUR featured facilities (128 free at baseline), not the campus-wide 286/814 — both scopes are correct and must stay distinct.

**Playback ownership (6B.3).** useSimulationStore.play/pause/reset/setPlaybackSpeed/setDemand are the sole runtime authority; a DEV-only verification harness (src/app/components/DevSimulationHarness.tsx, rendered under import.meta.env.DEV and stripped from production) exposes playback, manual events, outage and recovery for reviewers. Navigation between pages never reinitialises the simulation; StrictMode double-play cannot double-start it.

## 1. How data flows today

```text
src/data/demoZones.ts ──► src/data/demo/areas.ts ──► src/hooks/useParkingData.ts ──► /app, /campus
        │                 (+ bayLayouts, predictions)          │
        │                                                     └► useStagingAreas ─► useScenarioAreas ─► /showcase
        └──────────────► landing page (direct import)                                    │
                                                        ParkingScenarioContext ◄─────────┘ (phone overlay only)
```

- `src/hooks/useParkingData.ts` is the shared integration point. Keep it. Screens call its hooks and never import `src/data/demo` themselves.
- The one exception is the landing page: `HeroIllustration.tsx` and `AvailabilitySection.tsx` read `src/data/demoZones.ts`. Point both at the hook in 6B, so the landing page and the application never disagree.
- `src/utils/availability.ts` turns counts into Available, Filling, Busy, Full or Not verified. It is the only rule. Do not copy it into the engine.

## 2. Integration points

| Concern | Read today from | Connect the engine at | Part |
| --- | --- | --- | --- |
| Parking occupancy and availability | `demoAreas` | `useParkingAreas()` returns engine areas | 6B |
| Individual bay states | `buildLayout()` spreads statuses to match the count | `ParkingArea.layout`, with bay states held by the engine and the count derived from them | 6B |
| Arrivals and departures | None. Scenarios set a new count | Engine events shaped like `OccupancyEvent` | 6B |
| Simulation clock | `DEMO_NOW` (10:20 AM, a constant) in the application and campus. `Scenario.clock` in Director Mode | Replace the constant with a hook such as `useSimulationClock()`. Consumers: `Predictions`, `DetailsScreen`, `NavigateScreen`, `AreaChangeNotice`, `CampusPanel` | 6B |
| Playback state, speed, active scenario | `useParkSyncStore`: `simulationStatus`, `simulationSpeed`, `scenarioId` | The engine reads these. Do not add a second set | 6B |
| Driver notifications (full, not verified) | `useDesignPreviewStore.notice`, raised by hand from the flask menu | `AreaChangeNotice` listens to engine changes for the chosen area | 6C |
| Loading, error, no-parking, no-location states | `useDesignPreviewStore.screenState` | Real states of the data source, in `MapLayout`, `MapHomeScreen`, `ResultsScreen`, `DetailsScreen` | 6C |
| Recommendations | Hand-ordered lists in `data/demo/nearby.ts`; the first suitable area with space wins | `useParkingOptions()`. Keep its `ParkingOptions` return type | 6D |
| Recommended bay | `BayLayout.recommendedBayId`, fixed | Same field | 6D |
| Historical availability | `typicalDay()` | `ParkingArea.typicalDay` | 6D |
| Arrival-time prediction | `forecast()`, a straight line with a widening range | `ParkingArea.forecast` | 6D |
| Sensor readings and connectivity | `status: 'unverified'` and `updatedMinutesAgo` on the area. Detection in close-ups is `Scene.detection` | Sensor state per bay or gateway, reduced to the same two fields | 6B for the state, 8A for the sensor models |
| Director Mode scenarios | `Scene.changes`, applied in `useScenarioAreas()` | Replace that function's body with engine output | 6B, 8B |
| Smartphone overlay | `ParkingScenarioContext` | Remove the context once the engine drives the shared data. The phone then reads the same state as `/app` | 6C |

## 3. TypeScript contracts

In use and to be preserved:

- `ParkingZone`, `ParkingBay`, `ParkingStatus`, `ParkingPermission`, `VehicleType`, `UserRole` in `src/types/index.ts`.
- `ParkingArea`, `BayLayout`, `ForecastPoint`, `HourlyOccupancy`, `ParkingOption` in `src/types/parkingView.ts`. These are what the screens draw.
- `ParkingOptions` in `useParkingData.ts`.

Defined in Part 6A and not used yet: `OccupancyEvent`, `SensorType`, `SensorStatus`, `ParkingPrediction`, `ParkingRecommendation`, `NavigationRoute`, `Coordinates`, `SimulationState`. They were kept for the engine. Three differences to settle first:

1. `OccupancyEvent.timestamp` is in epoch milliseconds. The interface shows minutes after midnight (`formatClock`).
2. `ParkingPrediction` holds one point with a confidence. The chart needs a `ForecastPoint` series with a low and high value.
3. `SimulationState` repeats three fields of `useParkSyncStore`. Use one of them.

## 4. Proposed engine boundary

This is a recommendation, not an approved design.

- Put the engine in `src/simulation/` as plain TypeScript with no React imports, so it can be tested alone.
- Give it one Zustand store holding bays or counts, sensor state and the clock. Keep selections and transport in `useParkSyncStore`.
- Inputs: speed, status, scenario events, a random seed. Outputs: `ParkingArea[]`, a clock, an event list.
- Expose it only through `useParkingData.ts`. Components do not import from `src/simulation/`.
- Use a seed, so a scenario plays the same way for every recording.

## 5. Components that read temporary data

| Component | Reads |
| --- | --- |
| `landing/HeroIllustration`, `landing/AvailabilitySection` | `demoZones` directly |
| `IntroPage`, `MapHomeScreen`, `MapLayout`, `ResultsScreen`, `DetailsScreen`, `Predictions`, `BaysScreen`, `NavigateScreen`, `ArrivalScreen`, `AreaChangeNotice` | `useParkingData`, some through `useJourney` |
| `PreviewMenu`, `MapHomeScreen`, `MapLayout`, `ResultsScreen`, `DetailsScreen`, `AreaChangeNotice` | `useDesignPreviewStore` |
| `useCampusExplorer`, `CampusPanel` directly; `CampusPage`, `CampusCounter` and the campus layers through props | `useParkingData` |
| `DirectorPage`, `DirectorViewport`, `PresentationOverlays`, `ToolPanel` | `useScenarioAreas` |
| `ScenarioPhone` | `useParkingData`, answered by `ParkingScenarioContext` |

## 6. Which state is temporary

| State | Kind | Action |
| --- | --- | --- |
| `useParkSyncStore` role, vehicle, destination, area, bay | Shared, saved in the browser | Keep. In 6C, check that a saved bay is still free before showing it as chosen |
| `useParkSyncStore` status, scenario, speed | Shared, not saved | Keep. The engine reads it |
| `useDesignPreviewStore`, `PreviewMenu` | Temporary | Remove when real states exist (6C) |
| `ParkingScenarioContext` | Temporary | Remove (6C) |
| `useStagingAreas`, `withOccupied`, `withPreview` | Temporary | Remove with `useScenarioAreas` staging (6B, 8B) |
| `useShowcaseStore.controls` (`demand`, `nudges`, `sensorsOnline`, `traffic`, `clock`) | Presentation switches that will become engine inputs | Send them to the engine as events or settings |
| `useShowcaseStore` stage, tab, overlays, camera, pillar | Presentation | Keep |
| `useShowcaseStore.time` | Playhead | Keep as the only playhead. See section 8 |
| `useSceneClock` | Decorative clock for looping cars | Keep until Phase 8 replaces the vehicles |

## 7. Recommended order

1. **6B.** Write the engine and its tests. Feed `useParkingAreas()`. Replace `DEMO_NOW` with the clock. Point the landing page at the hook. Check that every screen looks the same when the engine is paused at 10:20 with the present figures.
2. **6B.** Turn `Scene.changes` into engine events and remove the staging in `useScenarioAreas()`.
3. **6C.** Raise notices and screen states from the engine. Remove `ParkingScenarioContext`, `useDesignPreviewStore` and the flask button.
4. **6D.** Replace `nearbyAreas`, `typicalDay()` and `forecast()` behind the same return types.

Rules the interface already keeps and the engine must not break: an unverified area never shows a free count and is left out of campus totals; a chosen bay is not a reservation; an alternative is offered and never selected for the driver; every figure is labelled as simulated.

## 8. Risks of duplicate state

- **Two clocks.** The Director playhead (`time`) and an engine clock can drift apart. Derive one from the other, and make seeking backwards rebuild the state from the start of the scenario.
- **Counts and bays.** If both are stored they will disagree. Store bays and derive counts. For areas without bay data, store the count alone.
- **Landing page.** It will show old numbers if it keeps importing `demoZones`.
- **Phone overlay.** Leaving `ParkingScenarioContext` in place beside a live engine gives the phone a second truth.
- **Saving.** Do not save engine state under `parksync-preferences`.
- **Redraws.** `useParkingAreas()` returns every area. Update it a few times a second at most, and select narrowly.

## 9. Arrival without a chosen bay (C4.2a)

`useParkingArrivalStore.confirmArrival()` with no bay in an area with bays takes the first free bay that suits the role and vehicle, and returns its id, so the parked screen names it. A chosen bay is never replaced: if it is taken, the arrival is rejected and the driver chooses again. Changing the campus picture or opening another page never touches the simulation store.
