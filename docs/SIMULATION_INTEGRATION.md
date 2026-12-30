# Simulation integration (Parts 6B to 6D)

How to connect the simulation engine without rebuilding the approved screens. No engine exists yet. Every figure on screen today is fixed demonstration data or a scripted change to it.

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
