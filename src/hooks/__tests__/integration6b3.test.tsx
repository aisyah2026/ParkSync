// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { demoAreas } from '../../data/demo/areas'
import { BASELINE_CLOCK, MILLIS_PER_MINUTE } from '../../simulation/clock'
import { buildBaselineState } from '../../simulation/initialise'
import { campusTotals, projectAreas } from '../../simulation/selectors'
import { useSimulationStore } from '../../simulation/useSimulationStore'
import { useParkSyncStore } from '../../stores/useParkSyncStore'
import { useDesignPreviewStore } from '../../stores/useDesignPreviewStore'
import * as gateway from '../useParkingData'
const { useFeaturedZones, useFeaturedTotalFree } = gateway
import { availabilityLevel } from '../../utils/availability'
import type { ReactNode } from 'react'

const baseline = buildBaselineState()
const ms = (minutes: number) => minutes * MILLIS_PER_MINUTE

const wrapper = ({ children }: { children: ReactNode }) => children

afterEach(() => {
  useSimulationStore.getState().initialise()
  useDesignPreviewStore.getState().reset()
})

describe('A: shared arrival and departure updates every consumer', () => {
  it('arrival at UM Central moves featured zones, live projection and totals together', () => {
    const store = useSimulationStore.getState()
    store.initialise()
    const { result: beforeHook } = renderHook(() => useFeaturedTotalFree())
    const before = beforeHook.current
    const outcome = store.applyEvent({
      requestId: 'a1', type: 'arrival', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual',
    })
    expect(outcome.accepted).toBe(true)
    // Featured zones (four facilities scope) react.
    const { result } = renderHook(() => useFeaturedZones(), { wrapper })
    const featured = result.current.find((z) => z.id === 'demo-um-central')!
    expect(featured.occupiedBays).toBe(69)
    // Campus totals (full 13-area scope) react consistently.
    const totals = campusTotals(useSimulationStore.getState().areas)
    expect(totals.total).toBe(814)
    // Featured subset (128 free at baseline of the four facilities) is a
    // different scope from the campus 286; both react consistently.
    const { result: totalsHook } = renderHook(() => useFeaturedTotalFree())
    expect(totalsHook.current).toBe(127) // 128 - 1 arrival
    expect(before).toBe(128) // featured scope at baseline
    // Departure corrects it back.
    store.applyEvent({
      requestId: 'a2', type: 'departure', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual',
    })
    const { result: after } = renderHook(() => useFeaturedZones(), { wrapper })
    expect(after.current.find((z) => z.id === 'demo-um-central')!.occupiedBays).toBe(68)
  })
})

describe('B: bay-level changes agree with derived counts; restricted bays never recommended', () => {
  it('one bay change updates the bay display and the derived availability count', () => {
    const store = useSimulationStore.getState()
    store.initialise()
    const bayId = 'demo-faculty-a:A7'
    const outcome = store.applyEvent({
      requestId: 'b1', type: 'arrival', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-faculty-a', bayId, source: 'manual',
    })
    expect(outcome.accepted).toBe(true)
    const projected = projectAreas(useSimulationStore.getState().state, demoAreas).find((a) => a.id === 'demo-faculty-a')!
    const bay = projected.layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === bayId)!
    expect(bay.status).toBe('occupied')
    expect(projected.occupiedBays).toBe(37)
    expect(projected.occupiedBays).toBe(projected.totalBays - projected.layout!.sections.flatMap((s) => s.rows.flat()).filter((b) => b.status === 'available').length)
  })

  it('restricted bays are never recommended', () => {
    const projected = projectAreas(buildBaselineState(), demoAreas).find((a) => a.id === 'demo-faculty-a')!
    const recommended = projected.layout!.recommendedBayId!
    const recommendedBay = projected.layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === recommended)!
    expect(recommendedBay.status).toBe('available')
    expect(recommendedBay.status).not.toBe('restricted')
    // And every restricted bay keeps its status through projection.
    for (const bay of projected.layout!.sections.flatMap((s) => s.rows.flat())) {
      if (baseline.bays[bay.id]!.selectable === false) expect(bay.status).toBe('restricted')
    }
  })
})

describe('C: full facility', () => {
  it('filling a facility shows full everywhere; alternatives update; nothing auto-selected', () => {
    const store = useSimulationStore.getState()
    store.initialise()
    // Fill every selectable bay of demo-law (already full) — instead fill KK10 via aggregate-like pushes.
    for (const bay of Object.values(useSimulationStore.getState().state.bays)) {
      if (bay.areaId === 'demo-kk10' && bay.selectable && !bay.hasVehicle) bay.hasVehicle = true
    }
    // Force re-projection through a no-op confirmed event.
    store.applyEvent({ requestId: 'c0', type: 'departure', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual' })
    store.applyEvent({ requestId: 'c1', type: 'arrival', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual' })
    const projected = projectAreas(useSimulationStore.getState().state, demoAreas).find((a) => a.id === 'demo-kk10')!
    expect(projected.occupiedBays).toBe(projected.totalBays)
    // The driver's selections are never changed by simulation events.
    const prefs = useParkSyncStore.getState()
    expect(prefs.parkingZoneId).toBeNull()
    expect(prefs.destinationId).toBeNull()
  })
})

describe('D: sensor outage and recovery across facility models', () => {
  it('count-only outage: no verified count advertised, totals exclude facility, recovery needs a reading', () => {
    const store = useSimulationStore.getState()
    store.initialise()
    store.applyEvent({ requestId: 'd1', type: 'sensor-offline', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual' })
    const outaged = useSimulationStore.getState().areas.find((a) => a.id === 'demo-um-central')!
    expect(availabilityLevel(outaged)).toBe('unverified')
    // Campus totals exclude it.
    const totals = campusTotals(useSimulationStore.getState().areas)
    expect(totals.total).toBe(814 - 120)
    // Reconnect without a reading: still unverified.
    store.applyEvent({ requestId: 'd2', type: 'sensor-recovered', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual' })
    expect(availabilityLevel(useSimulationStore.getState().areas.find((a) => a.id === 'demo-um-central')!)).toBe('unverified')
    // Valid reading restores verification and the correct count (69 = 68 baseline + 1 outage arrival).
    store.applyEvent({ requestId: 'd3', type: 'arrival', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual' })
    store.applyEvent({ requestId: 'd4', type: 'sensor-reading', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual' })
    const recovered = useSimulationStore.getState().areas.find((a) => a.id === 'demo-um-central')!
    expect(availabilityLevel(recovered)).not.toBe('unverified')
    expect(recovered.occupiedBays).toBe(69)
  })

  it('bay-level outage: no available bays advertised; reading restores them', () => {
    const store = useSimulationStore.getState()
    store.initialise()
    store.applyEvent({ requestId: 'd5', type: 'sensor-offline', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-faculty-a', source: 'manual' })
    const bays = useSimulationStore.getState().areas.find((a) => a.id === 'demo-faculty-a')!.layout!.sections.flatMap((s) => s.rows.flat())
    expect(bays.filter((b) => b.status === 'available')).toHaveLength(0)
    // Reconnect, then the valid reading reconciles knowledge.
    store.applyEvent({ requestId: 'd5b', type: 'sensor-recovered', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-faculty-a', source: 'manual' })
    store.applyEvent({ requestId: 'd6', type: 'sensor-reading', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-faculty-a', source: 'manual' })
    const restored = useSimulationStore.getState().areas.find((a) => a.id === 'demo-faculty-a')!.layout!.sections.flatMap((s) => s.rows.flat())
    expect(restored.filter((b) => b.status === 'available').length).toBe(44)
  })
})

describe('E: playback and navigation lifecycle', () => {
  afterEach(() => {
    vi.useRealTimers()
    const store = useSimulationStore.getState()
    store.runtime?.dispose()
    store.pause()
    store.initialise()
  })

  it('play survives simulated navigation; pause stops advancement; reset restores baseline', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise()
    store.play()
    expect(useSimulationStore.getState().playback).toBe('running')
    expect(useSimulationStore.getState().runtime!.isRunning()).toBe(true)
    // "Navigation": re-reading the store from any page keeps one runtime.
    vi.advanceTimersByTime(5000)
    expect(useSimulationStore.getState().runtime!.isRunning()).toBe(true)
    const midClock = useSimulationStore.getState().state.clockMillis
    expect(midClock).toBeGreaterThan(BASELINE_CLOCK.millis)
    store.pause()
    const pausedClock = useSimulationStore.getState().state.clockMillis
    vi.advanceTimersByTime(8000)
    expect(useSimulationStore.getState().state.clockMillis).toBe(pausedClock)
    store.reset()
    expect(useSimulationStore.getState().state.clockMillis).toBe(BASELINE_CLOCK.millis)
    expect(useSimulationStore.getState().playback).toBe('paused')
  })

  it('StrictMode-style double play does not double-start playback', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise()
    store.play()
    store.play()
    vi.advanceTimersByTime(5000)
    const advanced = useSimulationStore.getState().state.clockMillis - BASELINE_CLOCK.millis
    expect(advanced).toBeLessThanOrEqual(10_000) // one chain, not two
    store.pause()
  })

  it('simulation state is not persisted to localStorage', () => {
    const store = useSimulationStore.getState()
    store.initialise()
    store.advance(ms(60))
    expect(globalThis.localStorage?.getItem('parksync-simulation') ?? null).toBeNull()
  })
})

describe('F: permissions change suitable results, not physical occupancy', () => {
  it('role/vehicle changes alter suitable areas only', () => {
    const store = useSimulationStore.getState()
    store.initialise()
    const physicalBefore = useSimulationStore.getState().areas.map((a) => a.occupiedBays)
    const prefs = useParkSyncStore.getState()
    prefs.setUserRole('visitor')
    prefs.setVehicleType('motorcycle')
    // Suitable areas shrink (visitors + motorcycle), but occupancy is untouched.
    const areas = useSimulationStore.getState().areas
    const suitable = areas.filter((a) => a.vehicleTypes.includes('motorcycle') && (a.permissions.includes('any') || a.permissions.includes('visitor')))
    expect(suitable.length).toBeGreaterThan(0)
    expect(areas.map((a) => a.occupiedBays)).toEqual(physicalBefore)
    prefs.setUserRole('student')
    prefs.setVehicleType('car')
  })
})

describe('G: canonical state only (Phase 6C preview removal)', () => {
  it('no design-preview occupancy overrides remain: the app reads the live projection', () => {
    const store = useSimulationStore.getState()
    store.initialise()
    // The preview store no longer holds occupancy changes at all.
    expect(useDesignPreviewStore.getState().screenState).toBeNull()
    // useParkingAreas returns the simulation projection exactly.
    const { result } = renderHook(() => gateway.useParkingAreas(), { wrapper })
    expect(result.current).toBe(useSimulationStore.getState().areas)
    // A real simulation event moves every consumer together.
    act(() => {
      store.applyEvent({ requestId: 'g1', type: 'arrival', timestamp: useSimulationStore.getState().clock.millis, areaId: 'demo-um-central', source: 'manual' })
    })
    expect(result.current.find((z) => z.id === 'demo-um-central')!.occupiedBays).toBe(69)
    const { result: featured } = renderHook(() => useFeaturedZones(), { wrapper })
    expect(featured.current.find((z) => z.id === 'demo-um-central')!.occupiedBays).toBe(69)
  })
})

describe('H: Director regression inputs remain intact', () => {
  it('staging helpers still provide raw demo areas (Director isolation preserved)', () => {
    const staging = gateway.useStagingAreas()
    expect(staging).toHaveLength(13)
    expect(staging[0]!.occupiedBays).toBe(demoAreas[0]!.occupiedBays)
  })
})
