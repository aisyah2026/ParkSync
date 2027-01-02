import { describe, expect, it } from 'vitest'
import { demoAreas } from '../../data/demo/areas'
import { availabilityLevel, freeSpaces } from '../../utils/availability'
import { BASELINE_CLOCK, MILLIS_PER_MINUTE } from '../clock'
import { buildBaselineState, cloneState } from '../initialise'
import {
  occupiedCountForArea,
  physicalVehicleCount,
  projectAreas,
  refreshSensorReadings,
} from '../selectors'
import { reduceEvent } from '../reducer'
import { useSimulationStore } from '../useSimulationStore'
import type { SimulationState } from '../types'

const baseline = buildBaselineState()
const faculty = demoAreas.find((a) => a.id === 'demo-faculty-a')!

/** Helper: confirm current occupancy at a given time on every live sensor. */
const confirm = (state: SimulationState, millis: number) => refreshSensorReadings(state, demoAreas, millis)
const area = (state: SimulationState, id: string) => projectAreas(state, demoAreas).find((a) => a.id === id)!
const firstEligibleBay = (state: SimulationState, areaId: string) =>
  Object.values(state.bays).find((b) => b.areaId === areaId && b.selectable && !b.hasVehicle && b.hasKnownVehicle)!

describe('audit: sensor verification', () => {
  it('an offline sensor cannot advertise confirmed availability (area level)', () => {
    const state = cloneState(baseline)
    state.sensors['demo-faculty-a'] = { ...state.sensors['demo-faculty-a']!, status: 'offline' }
    const projected = area(state, 'demo-faculty-a')
    expect(projected.status).toBe('unverified')
    expect(availabilityLevel(projected)).toBe('unverified')
  })

  it('degraded, unverified and missing sensors cannot advertise availability either', () => {
    for (const status of ['degraded', 'unverified'] as const) {
      const state = cloneState(baseline)
      state.sensors['demo-um-central'] = { ...state.sensors['demo-um-central']!, status }
      expect(area(state, 'demo-um-central').status).toBe('unverified')
    }
    const missing = cloneState(baseline)
    delete missing.sensors['demo-sports']
    expect(area(missing, 'demo-sports').status).toBe('unverified')
  })

  it('area-level outages propagate to bay-level verification: no confirmed available bays', () => {
    const state = cloneState(baseline)
    state.sensors['demo-faculty-a'] = { ...state.sensors['demo-faculty-a']!, status: 'offline' }
    const bays = area(state, 'demo-faculty-a').layout!.sections.flatMap((s) => s.rows.flat())
    expect(bays.filter((b) => b.status === 'available')).toHaveLength(0)
    // Known-empty bays become unverified, not their baseline statuses.
    const knownEmpty = baseline.bays['demo-faculty-a:A7']!
    expect(knownEmpty.hasVehicle).toBe(false)
    expect(bays.find((b) => b.id === 'demo-faculty-a:A7')!.status).toBe('unverified')
  })

  it('restrictions stay independent of occupancy during outages', () => {
    const state = cloneState(baseline)
    state.sensors['demo-faculty-a'] = { ...state.sensors['demo-faculty-a']!, status: 'offline' }
    const bay = area(state, 'demo-faculty-a').layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === 'demo-faculty-a:A1')!
    expect(bay.status).toBe('restricted')
    expect(bay.status).not.toBe('available')
  })
})

describe('audit: last verified readings during outages', () => {
  it('arrival confirmed while live, then sensor failure, retains 37', () => {
    const state = cloneState(baseline)
    firstEligibleBay(state, 'demo-faculty-a').hasVehicle = true
    confirm(state, state.clockMillis)
    expect(occupiedCountForArea(state, 'demo-faculty-a', faculty)).toBe(37)
    state.sensors['demo-faculty-a'] = { ...state.sensors['demo-faculty-a']!, status: 'degraded' }
    expect(occupiedCountForArea(state, 'demo-faculty-a', faculty)).toBe(37)
    expect(area(state, 'demo-faculty-a').status).toBe('unverified')
  })

  it('the last verified snapshot is separate from physical occupancy', () => {
    const state = cloneState(baseline)
    confirm(state, state.clockMillis)
    const snapshotBefore = state.sensors['demo-faculty-a']!.lastVerifiedOccupied
    // A vehicle arrives while the sensor is degraded: truth moves, snapshot frozen.
    state.sensors['demo-faculty-a'] = { ...state.sensors['demo-faculty-a']!, status: 'degraded' }
    firstEligibleBay(state, 'demo-faculty-a').hasVehicle = true
    expect(physicalVehicleCount(state, 'demo-faculty-a')).toBe(snapshotBefore + 1)
    expect(state.sensors['demo-faculty-a']!.lastVerifiedOccupied).toBe(snapshotBefore)
  })

  it('stale-reading age keeps increasing during an outage', () => {
    const state = cloneState(baseline)
    state.sensors['demo-faculty-a'] = { ...state.sensors['demo-faculty-a']!, status: 'offline' }
    const at0 = area(state, 'demo-faculty-a').updatedMinutesAgo
    state.clockMillis += 10 * MILLIS_PER_MINUTE
    const at10 = area(state, 'demo-faculty-a').updatedMinutesAgo
    state.clockMillis += 10 * MILLIS_PER_MINUTE
    const at20 = area(state, 'demo-faculty-a').updatedMinutesAgo
    expect(at10).toBe(at0 + 10)
    expect(at20).toBe(at0 + 20)
  })
})

describe('audit: bay projection', () => {
  it('an unknown bay cannot produce a confirmed available status, and recovers on a valid reading', () => {
    const state = cloneState(baseline)
    // Force the healthy sensor's knowledge off for one bay (sensor-blind bay).
    const bay = state.bays['demo-faculty-a:A7']!
    bay.hasKnownVehicle = false
    bay.hasVehicle = false
    expect(area(state, 'demo-faculty-a').layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === 'demo-faculty-a:A7')!.status).toBe('unverified')
    // A valid reading arrives: the bay becomes confirmed available again.
    bay.hasKnownVehicle = true
    expect(area(state, 'demo-faculty-a').layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === 'demo-faculty-a:A7')!.status).toBe('available')
  })

  it('projection never reuses baseline bay statuses as verification states', () => {
    // Make a baseline-available bay occupied and a baseline-occupied bay empty
    // under the live sensor; projection must follow current knowledge only.
    const state = cloneState(baseline)
    state.bays['demo-faculty-a:A7']!.hasVehicle = true
    const occupiedBay = Object.values(state.bays).find((b) => b.areaId === 'demo-faculty-a' && b.selectable && b.hasVehicle && b.hasKnownVehicle)!
    occupiedBay.hasVehicle = false
    const projected = area(state, 'demo-faculty-a').layout!.sections.flatMap((s) => s.rows.flat())
    expect(projected.find((b) => b.id === 'demo-faculty-a:A7')!.status).toBe('occupied')
    expect(projected.find((b) => b.id === occupiedBay.id)!.status).toBe('available')
  })
})

describe('audit: count-only facilities', () => {
  it('physical occupancy exists for all three count-only facilities without invented bays', () => {
    for (const [id, occupied] of [['demo-um-central', 68], ['demo-ppum', 131], ['demo-sports', 38]] as const) {
      expect(physicalVehicleCount(baseline, id)).toBe(occupied)
      expect(Object.values(baseline.bays).filter((b) => b.areaId === id)).toHaveLength(0)
    }
  })

  it('vehicle events change physical aggregate occupancy during an outage without moving the last verified reading', () => {
    const state = cloneState(baseline)
    state.sensors['demo-sports'] = { ...state.sensors['demo-sports']!, status: 'degraded' }
    const facility = state.countOnly['demo-sports']!
    facility.physicalOccupied += 3
    expect(physicalVehicleCount(state, 'demo-sports')).toBe(41)
    expect(state.sensors['demo-sports']!.lastVerifiedOccupied).toBe(38)
    // Advertised count stays frozen at the last verified reading.
    expect(area(state, 'demo-sports').occupiedBays).toBe(38)
  })

  it('count-only outage freezes the reading, and restoration revives it', () => {
    const state = cloneState(baseline)
    state.sensors['demo-um-central'] = { ...state.sensors['demo-um-central']!, status: 'offline' }
    expect(area(state, 'demo-um-central').status).toBe('unverified')
    // Traffic happens while blind.
    state.countOnly['demo-um-central']!.physicalOccupied -= 5
    expect(area(state, 'demo-um-central').occupiedBays).toBe(68)
    // Sensor recovers: fresh reading confirms the new physical truth.
    state.sensors['demo-um-central'] = { ...state.sensors['demo-um-central']!, status: 'online' }
    confirm(state, state.clockMillis + 5 * MILLIS_PER_MINUTE)
    expect(area(state, 'demo-um-central').status).toBe('available')
    expect(area(state, 'demo-um-central').occupiedBays).toBe(63)
    expect(state.countOnly['demo-um-central']!.lastVerifiedOccupied).toBe(63)
  })
})

describe('audit: dynamic area status', () => {
  it('a previously unverified area recovers when valid readings resume', () => {
    const state = cloneState(baseline)
    expect(area(state, 'demo-lakeside').status).toBe('unverified')
    // Recovery path: reconnect, then a valid reading reconciles knowledge.
    state.sensors['demo-lakeside'] = { ...state.sensors['demo-lakeside']!, status: 'online' }
    const reading = reduceEvent(state, { requestId: 'rec1', type: 'sensor-reading', timestamp: state.clockMillis + 1, areaId: 'demo-lakeside', source: 'manual' }, demoAreas)
    expect(reading.outcome.accepted).toBe(true)
    confirm(reading.state, state.clockMillis)
    const projected = area(reading.state, 'demo-lakeside')
    expect(projected.status).not.toBe('unverified')
    expect(['available', 'occupied']).toContain(projected.status)
  })

  it('a previously full area becomes available after a departure', () => {
    const state = cloneState(baseline)
    expect(area(state, 'demo-law').status).toBe('occupied')
    Object.values(state.bays).find((b) => b.areaId === 'demo-law' && b.selectable && b.hasVehicle && b.hasKnownVehicle)!.hasVehicle = false
    confirm(state, state.clockMillis)
    const projected = area(state, 'demo-law')
    expect(projected.status).toBe('available')
    expect(projected.occupiedBays).toBe(35)
  })

  it('a newly full area is classified occupied', () => {
    const state = cloneState(baseline)
    // Fill the last free verified bay of Faculty zone A (44 available bays).
    for (const bay of Object.values(state.bays)) {
      if (bay.areaId === 'demo-faculty-a' && bay.selectable && !bay.hasVehicle && bay.hasKnownVehicle) bay.hasVehicle = true
    }
    confirm(state, state.clockMillis)
    expect(area(state, 'demo-faculty-a').status).toBe('occupied')
  })
})

describe('audit: recommended bay validity', () => {
  it('an occupied recommended bay is replaced by an available one', () => {
    const state = cloneState(baseline)
    const original = area(state, 'demo-faculty-a').layout!.recommendedBayId!
    state.bays[original]!.hasVehicle = true
    confirm(state, state.clockMillis)
    const projected = area(state, 'demo-faculty-a').layout!
    expect(projected.recommendedBayId).not.toBe(original)
    const bay = projected.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === projected.recommendedBayId)!
    expect(bay.status).toBe('available')
  })

  it('the baseline recommended bay is unchanged when still valid', () => {
    const projected = area(baseline, 'demo-faculty-a').layout!
    expect(projected.recommendedBayId).toBe('demo-faculty-a:A5')
  })
})

describe('audit: simulation state isolation', () => {
  it('mutating an initialisation input after passing it to the store does not affect the store', () => {
    const store = useSimulationStore.getState()
    const init = {
      seed: 777,
      clockMillis: BASELINE_CLOCK.millis,
      bays: buildBaselineState(777).bays,
      countOnly: buildBaselineState(777).countOnly,
      sensors: buildBaselineState(777).sensors,
    }
    store.initialiseFrom(init)
    const bayId = Object.keys(init.bays)[0]!
    const before = useSimulationStore.getState().state.bays[bayId]!.hasVehicle
    // Caller mutates their own objects afterwards.
    init.bays[bayId]!.hasVehicle = !init.bays[bayId]!.hasVehicle
    init.countOnly['demo-sports']!.physicalOccupied = 999
    init.sensors['demo-faculty-a']!.lastVerifiedOccupied = 999
    expect(useSimulationStore.getState().state.bays[bayId]!.hasVehicle).toBe(before)
    expect(useSimulationStore.getState().state.countOnly['demo-sports']!.physicalOccupied).not.toBe(999)
    expect(useSimulationStore.getState().state.sensors['demo-faculty-a']!.lastVerifiedOccupied).not.toBe(999)
    store.initialise()
  })

  it('initialiseFrom applies documented outages: sensor degraded since the outage, knowledge frozen', () => {
    const store = useSimulationStore.getState()
    const init = {
      seed: 42,
      clockMillis: BASELINE_CLOCK.millis,
      bays: buildBaselineState(42).bays,
      countOnly: buildBaselineState(42).countOnly,
      sensors: buildBaselineState(42).sensors,
      outages: [{ areaId: 'demo-faculty-a', sinceMillis: BASELINE_CLOCK.millis - 5 * MILLIS_PER_MINUTE }],
    }
    store.initialiseFrom(init)
    const state = useSimulationStore.getState().state
    expect(state.sensors['demo-faculty-a']!.status).toBe('degraded')
    expect(state.sensors['demo-faculty-a']!.lastVerifiedMillis).toBe(BASELINE_CLOCK.millis - 5 * MILLIS_PER_MINUTE)
    const projected = area(useSimulationStore.getState().state, 'demo-faculty-a')
    expect(projected.status).toBe('unverified')
    store.initialise()
  })

  it('the derived projection always matches the canonical state (atomic updates)', () => {
    const store = useSimulationStore.getState()
    store.initialise(31337)
    const { state, areas } = useSimulationStore.getState()
    expect(areas).toEqual(projectAreas(state, demoAreas))
    store.reset()
    expect(useSimulationStore.getState().areas).toEqual(projectAreas(useSimulationStore.getState().state, demoAreas))
  })
})

describe('audit: approved baseline preserved', () => {
  it('the paused baseline still projects 286 free of 814 at 10:20 AM', () => {
    const projected = projectAreas(buildBaselineState(), demoAreas)
    const totals = projected
      .filter((a) => availabilityLevel(a) !== 'unverified')
      .reduce((acc, a) => ({ free: acc.free + freeSpaces(a), total: acc.total + a.totalBays }), { free: 0, total: 0 })
    expect(totals).toEqual({ free: 286, total: 814 })
    for (const [i, area_] of projected.entries()) {
      expect(area_.occupiedBays).toBe(demoAreas[i]!.occupiedBays)
      expect(area_.status).toBe(demoAreas[i]!.status)
    }
  })

  it('no weak assertions: departure/arrival arithmetic is asserted against explicit numbers', () => {
    // Guards against tautological regressions in this suite: real figures.
    const state = cloneState(baseline)
    firstEligibleBay(state, 'demo-faculty-a').hasVehicle = true
    confirm(state, state.clockMillis)
    expect(occupiedCountForArea(state, 'demo-faculty-a', faculty)).toBe(37)
    const freeBay2 = Object.values(state.bays).find((b) => b.areaId === 'demo-faculty-a' && b.selectable && !b.hasVehicle && b.hasKnownVehicle)!
    freeBay2.hasVehicle = true
    confirm(state, state.clockMillis)
    expect(occupiedCountForArea(state, 'demo-faculty-a', faculty)).toBe(38)
  })
})
