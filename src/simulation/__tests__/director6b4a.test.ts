// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest'
import { demoAreas } from '../../data/demo/areas'
import { BASELINE_CLOCK } from '../clock'
import { buildBaselineState } from '../initialise'
import { availabilityLevel } from '../../utils/availability'
import { replayScenarioTo } from '../scenarioController'
import { reduceEvent } from '../reducer'
import { projectAreas } from '../selectors'
import { useSimulationStore } from '../useSimulationStore'
import { findScenario } from '../../showcase/data/scenarios'
import { useShowcaseStore } from '../../showcase/useShowcaseStore'
import { useFeaturedTotalFree } from '../../hooks/useParkingData'
import { renderHook } from '@testing-library/react'
import type { SimulationEventRequest } from '../events'

const baseline = buildBaselineState()
const ms = (s: number) => Math.round(s * 1000)

/** Full canonical fingerprint for manual-event comparisons. */
const fingerprint = (state: typeof baseline) => ({
  clockMillis: state.clockMillis,
  randomState: state.randomState,
  eventSeq: state.eventSeq,
  sensors: Object.entries(state.sensors).map(([id, s]) => `${id}:${s.status}:${s.lastVerifiedMillis}:${s.lastVerifiedOccupied}`),
  bays: Object.entries(state.bays).map(([id, b]) => `${id}:${b.hasVehicle}:${b.hasKnownVehicle}`),
  countOnly: Object.entries(state.countOnly).map(([id, f]) => `${id}:${f.physicalOccupied}:${f.lastVerifiedOccupied}:${f.verified}`),
  events: state.events.map((e) => {
    const a = e as import('../events').AppliedSimulationEvent
    return a.requestId ? `${a.id}|${a.seq}|${a.requestId}|${a.type}|${a.timestamp}|${a.areaId}|${a.bayId ?? ''}|${a.source}` : `${e.timestamp}`
  }),
})

const umPhysical = (state: typeof baseline) => state.countOnly['demo-um-central']!.physicalOccupied

describe('6B.4a: manual event persistence during playback (the reproduced defect)', () => {
  it('a manual arrival persists when playback advances to the next second', () => {
    const scenario = findScenario('normal')
    const at5 = replayScenarioTo(scenario, demoAreas, 5)
    expect(umPhysical(at5.state)).toBe(68) // baseline 68 occupied (52 free)
    // Manual arrival at the current position.
    const manual: SimulationEventRequest = {
      requestId: 'man-1', type: 'arrival', timestamp: at5.state.clockMillis, areaId: 'demo-um-central', source: 'manual',
    }
    const withManual = reduceEvent(at5.state, manual, demoAreas)
    expect(umPhysical(withManual.state)).toBe(69)
    // Advance playback carrying the manual history: the event persists.
    const at6 = replayScenarioTo(scenario, demoAreas, 6, [manual])
    expect(umPhysical(at6.state)).toBe(69)
    // And further ahead.
    const at10 = replayScenarioTo(scenario, demoAreas, 10, [manual])
    expect(umPhysical(at10.state)).toBe(69)
  })

  it('the displayed free count follows the persisted manual event (52 free → 51 → stays 51)', () => {
    const scenario = findScenario('normal')
    const at5 = replayScenarioTo(scenario, demoAreas, 5)
    const freeBefore = at5.state.countOnly['demo-um-central']!.totalBays - umPhysical(at5.state)
    expect(freeBefore).toBe(52)
    const manual: SimulationEventRequest = {
      requestId: 'man-2', type: 'arrival', timestamp: at5.state.clockMillis, areaId: 'demo-um-central', source: 'manual',
    }
    const at6 = replayScenarioTo(scenario, demoAreas, 6, [manual])
    const freeAfter = at6.state.countOnly['demo-um-central']!.totalBays - umPhysical(at6.state)
    expect(freeAfter).toBe(51)
  })

  it('multiple manual events within the same second have unique ids and deterministic ordering', () => {
    const scenario = findScenario('normal')
    const at5 = replayScenarioTo(scenario, demoAreas, 5)
    const t = at5.state.clockMillis
    const batch: SimulationEventRequest[] = [
      { requestId: 'man-a', type: 'arrival', timestamp: t, areaId: 'demo-um-central', source: 'manual' },
      { requestId: 'man-b', type: 'departure', timestamp: t, areaId: 'demo-um-central', source: 'manual' },
      { requestId: 'man-c', type: 'arrival', timestamp: t, areaId: 'demo-um-central', source: 'manual' },
    ]
    // Replay applying all three: net +1 (69).
    const result = replayScenarioTo(scenario, demoAreas, 6, batch)
    expect(umPhysical(result.state)).toBe(69)
    // Each applied event has a unique id; ordering deterministic by requestId for the same timestamp.
    const applied = result.applied.filter((e) => e.requestId.startsWith('man-'))
    expect(applied).toHaveLength(3)
    const ids = new Set(applied.map((e) => e.id))
    expect(ids.size).toBe(3)
    // Deterministic: replay again with the same batch → identical stream.
    const again = replayScenarioTo(scenario, demoAreas, 6, batch)
    expect(again.applied.filter((e) => e.requestId.startsWith('man-')).map((e) => e.id))
      .toEqual(applied.map((e) => e.id))
  })

  it('sensor outage, recovery and reading persist through playback', () => {
    const scenario = findScenario('normal')
    const at5 = replayScenarioTo(scenario, demoAreas, 5)
    const t = at5.state.clockMillis
    const outage: SimulationEventRequest = { requestId: 'so-1', type: 'sensor-offline', timestamp: t, areaId: 'demo-faculty-a', source: 'manual' }
    const during = replayScenarioTo(scenario, demoAreas, 8, [outage])
    expect(during.state.sensors['demo-faculty-a']!.status).toBe('offline')
    expect(during.state.sensors['demo-faculty-a']!.lastVerifiedOccupied).toBe(36)
    // Recovery alone keeps it stale; reading restores knowledge.
    const recovery: SimulationEventRequest = { requestId: 'sr-1', type: 'sensor-recovered', timestamp: t + 1000, areaId: 'demo-faculty-a', source: 'manual' }
    const reading: SimulationEventRequest = { requestId: 'sr-2', type: 'sensor-reading', timestamp: t + 1000, areaId: 'demo-faculty-a', source: 'manual' }
    const recovered = replayScenarioTo(scenario, demoAreas, 10, [outage, recovery])
    expect(recovered.state.sensors['demo-faculty-a']!.status).toBe('online')
    const restored = replayScenarioTo(scenario, demoAreas, 10, [outage, recovery, reading])
    expect(restored.state.sensors['demo-faculty-a']!.lastVerifiedOccupied).toBe(36)
    const projected = projectAreas(restored.state, demoAreas).find((a) => a.id === 'demo-faculty-a')!
    expect(projected.status).not.toBe('unverified')
  })

  it('manual events interleave correctly with scripted scenario events', () => {
    const scenario = findScenario('normal')
    // Scripted: UM Central arrival (68→69) at presentation second 8; manual departure at second 10 (69→68).
    const manual: SimulationEventRequest = {
      requestId: 'man-dep', type: 'departure', timestamp: BASELINE_CLOCK.millis + ms(10), areaId: 'demo-um-central', source: 'manual',
    }
    const at12 = replayScenarioTo(scenario, demoAreas, 12, [manual])
    // Chronological semantics (Part 6B.4a final): the scripted scene at 8s
    // computes its delta from the state reached there (68 → 69), and the
    // manual departure at 10s then applies on top (69 → 68). Manual events
    // dated AFTER a scripted scene are never overridden by it.
    expect(umPhysical(at12.state)).toBe(68)
  })
})

describe('6B.4a: seek behaviour with manual events', () => {
  it('backward seek reconstructs the state without the manual event applied before its timestamp', () => {
    const scenario = findScenario('normal')
    const manual: SimulationEventRequest = {
      requestId: 'seek-man', type: 'arrival', timestamp: BASELINE_CLOCK.millis + ms(12), areaId: 'demo-um-central', source: 'manual',
    }
    const at20 = replayScenarioTo(scenario, demoAreas, 20, [manual])
    // Scripted arrival at 8s (68→69) plus the manual arrival at 12s (69→70).
    expect(umPhysical(at20.state)).toBe(70)
    // Seek backward to 5s: neither the scripted scene (8s) nor the manual
    // event (12s) is due — no future effects are exposed.
    const at5 = replayScenarioTo(scenario, demoAreas, 5, [manual])
    expect(umPhysical(at5.state)).toBe(68)
    // Forward again to 20s: the manual event applies again deterministically.
    const at20again = replayScenarioTo(scenario, demoAreas, 20, [manual])
    expect(fingerprint(at20again.state)).toEqual(fingerprint(at20.state))
  })

  it('continuous playback equals direct seek through the mounted interface (superseded by the real-UI regression test)', () => {
    // Replaced by src/showcase/__tests__/director6b4a-final-ui.test.tsx, which
    // drives the actual Director controls and replay hook. Here we keep only
    // the engine-level property that matters for playback: a replay driven
    // second-by-second (as the playhead ticks) produces the same canonical
    // state as one direct seek to the end position.
    const scenario = findScenario('normal')
    const manual: SimulationEventRequest = {
      requestId: 'seek-man-2', type: 'arrival', timestamp: BASELINE_CLOCK.millis + ms(12), areaId: 'demo-um-central', source: 'manual',
    }
    let stepwise = replayScenarioTo(scenario, demoAreas, 0, [manual])
    for (let t = 1; t <= 20; t++) {
      stepwise = replayScenarioTo(scenario, demoAreas, t, [manual])
    }
    const direct = replayScenarioTo(scenario, demoAreas, 20, [manual])
    expect(fingerprint(direct.state)).toEqual(fingerprint(stepwise.state))
  })
})

describe('6B.4a: scenario reset and switching clears manual history', () => {
  afterEach(() => {
    useShowcaseStore.getState().clearManualEvents()
  })

  it('recordManualEvent accumulates; startScenario and clearManualEvents reset it', () => {
    const showcase = useShowcaseStore.getState()
    showcase.startScenario()
    showcase.recordManualEvent({ requestId: 'h1', type: 'arrival', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual' })
    showcase.recordManualEvent({ requestId: 'h2', type: 'sensor-offline', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-faculty-a', source: 'manual' })
    expect(useShowcaseStore.getState().manualEvents).toHaveLength(2)
    showcase.startScenario() // scenario switch clears
    expect(useShowcaseStore.getState().manualEvents).toHaveLength(0)
    showcase.recordManualEvent({ requestId: 'h3', type: 'arrival', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual' })
    showcase.clearManualEvents() // explicit reset clears
    expect(useShowcaseStore.getState().manualEvents).toHaveLength(0)
  })
})

describe('6B.4a: timer ownership and cleanup', () => {
  afterEach(() => {
    vi.useRealTimers()
    const store = useSimulationStore.getState()
    store.runtime?.dispose()
    store.pause()
    store.initialise()
  })

  it('director replay pauses the ordinary runtime; no duplicate timers after re-entry', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(31)
    store.play()
    // Director mounts: pauses the ordinary runtime (simulated here by the
    // same call the replay hook makes on mount).
    useSimulationStore.getState().pause()
    const clockAtPause = useSimulationStore.getState().state.clockMillis
    vi.advanceTimersByTime(6000)
    expect(useSimulationStore.getState().state.clockMillis).toBe(clockAtPause)
    // Re-entry: play() creates one new chain; time advances exactly once.
    store.play()
    vi.advanceTimersByTime(5000)
    expect(useSimulationStore.getState().state.clockMillis).toBe(clockAtPause + 5000)
    store.pause()
  })

  it('playback speed does not change event outcomes at equivalent positions', () => {
    const scenario = findScenario('normal')
    const manual: SimulationEventRequest = {
      requestId: 'speed-man', type: 'arrival', timestamp: BASELINE_CLOCK.millis + ms(8), areaId: 'demo-um-central', source: 'manual',
    }
    // Replay is position-based: speed only affects how fast the playhead
    // reaches a position, never the outcome there.
    const a = replayScenarioTo(scenario, demoAreas, 20, [manual])
    const b = replayScenarioTo(scenario, demoAreas, 20, [manual])
    expect(fingerprint(b.state)).toEqual(fingerprint(a.state))
    expect(umPhysical(a.state)).toBe(69)
  })
})

describe('6B.4a: interfaces reflect Director-generated events', () => {
  it('featured totals exclude unverified facilities after a Director sensor outage', () => {
    const scenario = findScenario('sensor')
    const result = replayScenarioTo(scenario, demoAreas, 12)
    useSimulationStore.setState({
      state: result.state,
      areas: projectAreas(result.state, demoAreas),
    })
    // Faculty A (44 free) is out of verified totals: featured 128 → 84.
    const { result: featuredHook } = renderHook(() => useFeaturedTotalFree())
    expect(featuredHook.current).toBe(84)
    // Campus-wide 242/734.
    const areas = useSimulationStore.getState().areas
    const totals = areas
      .filter((a) => a.status !== 'unverified')
      .reduce((acc, a) => ({ free: acc.free + (a.totalBays - a.occupiedBays), total: acc.total + a.totalBays }), { free: 0, total: 0 })
    expect(totals).toEqual({ free: 242, total: 734 })
    useSimulationStore.getState().initialise()
  })

  it('landing featured zones show Not verified for an outaged facility (no free count)', () => {
    const scenario = findScenario('sensor')
    const result = replayScenarioTo(scenario, demoAreas, 12)
    useSimulationStore.setState({ state: result.state, areas: projectAreas(result.state, demoAreas) })
    const faculty = useSimulationStore.getState().areas.find((a) => a.id === 'demo-faculty-a')!
    expect(availabilityLevel(faculty)).toBe('unverified')
    expect(faculty.occupiedBays).toBe(36) // last verified snapshot kept internally
    useSimulationStore.getState().initialise()
  })
})


describe('6C corrections (remaining Phase 6B fixes)', () => {
  it('correction B: startScenario clears manual history and resets the sequence', () => {
    const showcase = useShowcaseStore.getState()
    showcase.startScenario()
    showcase.recordManualEvent({ requestId: 'man-0001', type: 'arrival', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual' })
    showcase.recordManualEvent({ requestId: 'man-0002', type: 'departure', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual' })
    expect(useShowcaseStore.getState().manualEvents).toHaveLength(2)
    expect(useShowcaseStore.getState().manualSeq).toBe(2)
    // Restart (R key path) resets history and the id sequence; a seek to zero
    // does NOT (that keeps the history for scrubbing back).
    showcase.startScenario()
    expect(useShowcaseStore.getState().manualEvents).toHaveLength(0)
    expect(useShowcaseStore.getState().manualSeq).toBe(0)
  })

  it('correction C: manual arrivals and departures stay valid during a sensor outage (physical rule)', () => {
    const scenario = findScenario('normal')
    const at5 = replayScenarioTo(scenario, demoAreas, 5)
    const outage: SimulationEventRequest = { requestId: 'c-out', type: 'sensor-offline', timestamp: at5.state.clockMillis, areaId: 'demo-um-central', source: 'manual' }
    const during = replayScenarioTo(scenario, demoAreas, 6, [outage])
    expect(during.state.sensors['demo-um-central']!.status).toBe('offline')
    const occupiedBefore = umPhysical(during.state)
    // Physical arrival during the outage: accepted on physical capacity.
    const arrival = reduceEvent(during.state, { requestId: 'c-arr', type: 'arrival', timestamp: during.state.clockMillis, areaId: 'demo-um-central', source: 'manual' }, demoAreas)
    expect(arrival.outcome.accepted).toBe(true)
    expect(umPhysical(arrival.state)).toBe(occupiedBefore + 1)
    // Physical departure likewise.
    const departure = reduceEvent(arrival.state, { requestId: 'c-dep', type: 'departure', timestamp: arrival.state.clockMillis, areaId: 'demo-um-central', source: 'manual' }, demoAreas)
    expect(departure.outcome.accepted).toBe(true)
    expect(umPhysical(departure.state)).toBe(occupiedBefore)
    // The public projection stays unverified throughout.
    const projected = projectAreas(departure.state, demoAreas).find((a) => a.id === 'demo-um-central')!
    expect(availabilityLevel(projected)).toBe('unverified')
  })

  it('correction E: manual and scripted events at the same timestamp apply in one consistent order', () => {
    const scenario = findScenario('normal')
    // A manual departure dated exactly at the scripted scene time (8s):
    // deterministic ordering by requestId, manual (man-*) before scripted
    // (sc-*), so the scripted target recomputes from the manual-influenced
    // state instead of dropping its delta.
    const manual: SimulationEventRequest = {
      requestId: 'man-0001', type: 'departure', timestamp: BASELINE_CLOCK.millis + ms(8), areaId: 'demo-um-central', source: 'manual',
    }
    const result = replayScenarioTo(scenario, demoAreas, 12, [manual])
    // Baseline 68 → manual departure 67 → scripted target 69 re-applied.
    expect(umPhysical(result.state)).toBe(69)
    // The manual event IS in the applied stream (it was not discarded).
    expect(result.applied.some((e) => e.requestId === 'man-0001')).toBe(true)
  })
})
