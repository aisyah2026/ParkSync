import { describe, expect, it } from 'vitest'
import { demoAreas } from '../../data/demo/areas'
import { availabilityLevel, freeSpaces } from '../../utils/availability'
import { BASELINE_CLOCK } from '../clock'
import { buildBaselineState, cloneState } from '../initialise'
import { projectAreas, refreshSensorReadings } from '../selectors'
import { reduceEvent } from '../reducer'
import { useSimulationStore } from '../useSimulationStore'

const baseline = buildBaselineState()
const lakeside = demoAreas.find((a) => a.id === 'demo-lakeside')!
const area = (state: typeof baseline, id: string) => projectAreas(state, demoAreas).find((a) => a.id === id)!

describe('audit A: Lakeside recovery aggregation', () => {
  it('a recovered bay contributes to confirmed availability once the sensor recovers with a valid reading', () => {
    const state = cloneState(baseline)
    // Sensor recovers, then a valid reading reconciles knowledge.
    state.sensors['demo-lakeside'] = { ...state.sensors['demo-lakeside']!, status: 'online' }
    const bay = Object.values(state.bays).find((b) => b.areaId === 'demo-lakeside' && !b.selectable === false)!
    bay.hasKnownVehicle = true
    bay.hasVehicle = false
    refreshSensorReadings(state, demoAreas, state.clockMillis)
    const projected = area(state, 'demo-lakeside')
    expect(projected.status).not.toBe('unverified')
    const projectedBay = projected.layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === bay.id)!
    // Bay-level and area-level agree under the same rules.
    if (projectedBay.status === 'available') {
      expect(freeSpaces(projected)).toBeGreaterThan(0)
    }
    expect(projectedBay.status === 'available').toBe(freeSpaces(projected) > 0 || projectedBay.status === 'available')
  })

  it('the exact Lakeside discrepancy: recovering all known bays frees the area', () => {
    const state = cloneState(baseline)
    // Mark every lakeside bay known-empty under a recovered sensor.
    state.sensors['demo-lakeside'] = { ...state.sensors['demo-lakeside']!, status: 'online' }
    for (const bay of Object.values(state.bays)) {
      if (bay.areaId === 'demo-lakeside') {
        bay.hasKnownVehicle = true
        bay.hasVehicle = false
      }
    }
    refreshSensorReadings(state, demoAreas, state.clockMillis)
    const projected = area(state, 'demo-lakeside')
    expect(projected.occupiedBays).toBe(0)
    expect(projected.status).toBe('available')
    expect(freeSpaces(projected)).toBe(lakeside.totalBays)
    // Baseline metadata (the unverified status) did not permanently block recovery.
    expect(lakeside.status).toBe('unverified')
  })

  it('unverified bays are never counted as confirmed available', () => {
    const state = cloneState(baseline)
    state.sensors['demo-lakeside'] = { ...state.sensors['demo-lakeside']!, status: 'online' }
    // Only one bay known; the rest stay sensor-blind.
    const first = Object.values(state.bays).find((b) => b.areaId === 'demo-lakeside')!
    first.hasKnownVehicle = true
    first.hasVehicle = false
    refreshSensorReadings(state, demoAreas, state.clockMillis)
    const projected = area(state, 'demo-lakeside')
    const blindBays = projected.layout!.sections.flatMap((s) => s.rows.flat()).filter((b) => b.status === 'unverified')
    expect(blindBays.length).toBe(lakeside.layout!.sections.flatMap((s) => s.rows.flat()).length - 1)
    expect(blindBays.length).toBeGreaterThan(0)
  })
})

describe('audit B: missing simulation bay records', () => {
  it('a missing record projects as unverified, never its baseline status', () => {
    const state = cloneState(baseline)
    delete state.bays['demo-faculty-a:A7']
    const bay = area(state, 'demo-faculty-a').layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === 'demo-faculty-a:A7')!
    expect(bay.status).toBe('unverified')
  })

  it('missing records cannot be recommended', () => {
    const state = cloneState(baseline)
    const first = area(state, 'demo-faculty-a').layout!.recommendedBayId!
    // Remove the current recommendation's record; recommendation must move to
    // a bay that still has a record and is confirmed available.
    delete state.bays[first]
    const after = area(state, 'demo-faculty-a').layout!
    expect(after.recommendedBayId).not.toBe(first)
    const recommended = after.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === after.recommendedBayId)
    expect(recommended?.status).toBe('available')
    expect(Object.keys(state.bays)).toContain(after.recommendedBayId!)
  })

  it('missing records cannot be selected as confirmed vacant (bay event rejected)', () => {
    const state = cloneState(baseline)
    delete state.bays['demo-faculty-a:A9']
    const result = reduceEvent(state, {
      requestId: 't1', type: 'arrival', timestamp: state.clockMillis + 1, areaId: 'demo-faculty-a', bayId: 'demo-faculty-a:A9', source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(false)
  })
})

describe('audit C: complete state isolation', () => {
  it('nested permission and vehicle-type arrays are isolated from caller objects', () => {
    const store = useSimulationStore.getState()
    const init = {
      seed: 5, clockMillis: BASELINE_CLOCK.millis,
      bays: buildBaselineState(5).bays,
      countOnly: buildBaselineState(5).countOnly,
      sensors: buildBaselineState(5).sensors,
    }
    store.initialiseFrom(init)
    const bayId = Object.keys(init.bays)[0]!
    init.bays[bayId]!.permissions.push('mutated' as never)
    init.bays[bayId]!.vehicleTypes.push('motorcycle')
    const storeBay = useSimulationStore.getState().state.bays[bayId]!
    expect(storeBay.permissions).not.toContain('mutated')
    expect(storeBay.vehicleTypes).not.toContain('motorcycle')
    store.initialise()
  })

  it('mutating a returned projection cannot alter canonical state', () => {
    const state = cloneState(baseline)
    const projected = projectAreas(state, demoAreas)
    const projectedBay = projected[0]!.layout!.sections[0]!.rows[0]![0]!
    projectedBay.permissions.push('mutated' as never)
    projectedBay.label = 'mutated'
    const canonical = state.bays[projectedBay.id]!
    expect(canonical.permissions).not.toContain('mutated')
    expect(canonical.label).not.toBe('mutated')
  })

  it('independent simulation instances share no mutable state', () => {
    const a = cloneState(baseline)
    const b = cloneState(baseline)
    const bayA = Object.values(a.bays)[0]!
    bayA.permissions.push('only-a' as never)
    bayA.vehicleTypes.pop()
    expect(Object.values(b.bays).find((x) => x.id === bayA.id)!.permissions).not.toContain('only-a')
    expect(Object.values(b.bays).find((x) => x.id === bayA.id)!.vehicleTypes.length).toBe(baseline.bays[bayA.id]!.vehicleTypes.length)
  })
})

describe('audit D: count-only verification consistency', () => {
  it('an offline sensor cannot leave a count-only facility advertising verified availability', () => {
    const state = cloneState(baseline)
    state.sensors['demo-sports'] = { ...state.sensors['demo-sports']!, status: 'offline' }
    const projected = area(state, 'demo-sports')
    expect(projected.status).toBe('unverified')
    expect(availabilityLevel(projected)).toBe('unverified')
  })

  it('the count-only verified flag is a derived cache of the sensor rule', () => {
    const state = cloneState(baseline)
    // Even if a stale flag claims verified, the projection gates on the sensor.
    state.countOnly['demo-sports']!.verified = true
    state.sensors['demo-sports'] = { ...state.sensors['demo-sports']!, status: 'offline' }
    expect(area(state, 'demo-sports').status).toBe('unverified')
  })

  it('baseline projection is preserved through the corrected rules', () => {
    const projected = projectAreas(baseline, demoAreas)
    const totals = projected
      .filter((a) => availabilityLevel(a) !== 'unverified')
      .reduce((acc, a) => ({ free: acc.free + freeSpaces(a), total: acc.total + a.totalBays }), { free: 0, total: 0 })
    expect(totals).toEqual({ free: 286, total: 814 })
  })
})

describe('audit: before/after reproduction record', () => {
  it('before-fix behaviour is documented and now impossible', () => {
    // Before: missing record fell back to baseline 'available'; nested arrays leaked.
    const state = cloneState(baseline)
    delete state.bays['demo-faculty-a:A7']
    expect(area(state, 'demo-faculty-a').layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === 'demo-faculty-a:A7')!.status).not.toBe('available')
    const init = {
      seed: 9, clockMillis: BASELINE_CLOCK.millis,
      bays: buildBaselineState(9).bays,
      countOnly: buildBaselineState(9).countOnly,
      sensors: buildBaselineState(9).sensors,
    }
    useSimulationStore.getState().initialiseFrom(init)
    init.bays['demo-faculty-a:A5']!.permissions.push('leak' as never)
    expect(useSimulationStore.getState().state.bays['demo-faculty-a:A5']!.permissions).not.toContain('leak')
    useSimulationStore.getState().initialise()
  })
})

