import { describe, expect, it } from 'vitest'
import { demoAreas } from '../../data/demo/areas'
import { millisForMinutes } from '../clock'
import { buildBaselineState, cloneState } from '../initialise'
import { reduceEvent } from '../reducer'
import { physicalVehicleCount, projectAreas, refreshSensorReadings } from '../selectors'
import { checkInvariants } from '../invariants'
import type { SimulationState } from '../types'

const baseline = buildBaselineState()
const T = (minutes: number) => millisForMinutes(minutes)
const area = (state: SimulationState, id: string) => projectAreas(state, demoAreas).find((a) => a.id === id)!
const freeKnownBay = (state: SimulationState, areaId: string) =>
  Object.values(state.bays).find((b) => b.areaId === areaId && b.selectable && !b.hasVehicle && b.hasKnownVehicle)!

describe('vehicle arrivals', () => {
  it('successful bay-level arrival: physical occupancy, capacity respected', () => {
    const before = physicalVehicleCount(baseline, 'demo-faculty-a')
    const bay = freeKnownBay(baseline, 'demo-faculty-a')
    const result = reduceEvent(baseline, {
      requestId: 'r1', type: 'arrival', timestamp: T(621), areaId: 'demo-faculty-a', bayId: bay.id, vehicleType: 'car', source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(true)
    expect(physicalVehicleCount(result.state, 'demo-faculty-a')).toBe(before + 1)
    expect(result.state.bays[bay.id]!.hasVehicle).toBe(true)
    expect(checkInvariants(result.state, demoAreas).ok).toBe(true)
  })

  it('successful count-only arrival', () => {
    const result = reduceEvent(baseline, {
      requestId: 'r2', type: 'arrival', timestamp: T(621), areaId: 'demo-um-central', source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(true)
    expect(physicalVehicleCount(result.state, 'demo-um-central')).toBe(69)
    expect(Object.values(result.state.bays).filter((b) => b.areaId === 'demo-um-central')).toHaveLength(0)
  })

  it('rejects arrival when bay capacity is exhausted', () => {
    const state = cloneState(baseline)
    for (const bay of Object.values(state.bays)) {
      if (bay.areaId === 'demo-law' && bay.selectable) bay.hasVehicle = true
    }
    const free = Object.values(state.bays).find((b) => b.areaId === 'demo-law' && b.selectable && !b.hasVehicle && b.hasKnownVehicle)
    expect(free).toBeUndefined()
    const anyBay = Object.values(state.bays).find((b) => b.areaId === 'demo-law' && b.selectable)!
    const result = reduceEvent(state, {
      requestId: 'r3', type: 'arrival', timestamp: T(621), areaId: 'demo-law', bayId: anyBay.id, source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(false)
  })

  it('rejects vehicle-incompatible arrivals', () => {
    const motorcycleBay = Object.values(baseline.bays).find((b) => b.areaId.startsWith('demo-moto') && b.selectable && !b.hasVehicle)!
    const result = reduceEvent(baseline, {
      requestId: 'r4', type: 'arrival', timestamp: T(621), areaId: motorcycleBay.areaId, bayId: motorcycleBay.id, vehicleType: 'car', source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(false)
  })

  it('respects restricted parking and never double-occupies', () => {
    const restricted = Object.values(baseline.bays).find((b) => !b.selectable)!
    const r1 = reduceEvent(baseline, {
      requestId: 'r5', type: 'arrival', timestamp: T(621), areaId: restricted.areaId, bayId: restricted.id, source: 'manual',
    }, demoAreas)
    expect(r1.outcome.accepted).toBe(false)
    const occupied = Object.values(baseline.bays).find((b) => b.areaId === 'demo-faculty-a' && b.hasVehicle)!
    const r2 = reduceEvent(baseline, {
      requestId: 'r6', type: 'arrival', timestamp: T(621), areaId: occupied.areaId, bayId: occupied.id, source: 'manual',
    }, demoAreas)
    expect(r2.outcome.accepted).toBe(false)
  })

  it('count-only arrival rejects at capacity and never invents bays', () => {
    const state = cloneState(baseline)
    state.countOnly['demo-sports']!.physicalOccupied = state.countOnly['demo-sports']!.totalBays
    const result = reduceEvent(state, {
      requestId: 'r7', type: 'arrival', timestamp: T(621), areaId: 'demo-sports', source: 'manual',
    }, demoAreas)
    expect(result.outcome).toMatchObject({ accepted: false })
  })
})

describe('vehicle departures', () => {
  it('successful bay-level departure', () => {
    const occupied = Object.values(baseline.bays).find((b) => b.areaId === 'demo-faculty-a' && b.selectable && b.hasVehicle)!
    const before = physicalVehicleCount(baseline, 'demo-faculty-a')
    const result = reduceEvent(baseline, {
      requestId: 'd1', type: 'departure', timestamp: T(621), areaId: 'demo-faculty-a', bayId: occupied.id, source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(true)
    expect(physicalVehicleCount(result.state, 'demo-faculty-a')).toBe(before - 1)
    expect(result.state.bays[occupied.id]!.hasVehicle).toBe(false)
  })

  it('successful count-only departure; never negative', () => {
    const result = reduceEvent(baseline, {
      requestId: 'd2', type: 'departure', timestamp: T(621), areaId: 'demo-ppum', source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(true)
    expect(physicalVehicleCount(result.state, 'demo-ppum')).toBe(130)
    const empty = cloneState(baseline)
    empty.countOnly['demo-ppum']!.physicalOccupied = 0
    const r = reduceEvent(empty, {
      requestId: 'd3', type: 'departure', timestamp: T(621), areaId: 'demo-ppum', source: 'manual',
    }, demoAreas)
    expect(r.outcome.accepted).toBe(false)
    expect(physicalVehicleCount(r.state, 'demo-ppum')).toBe(0)
  })

  it('rejects departure from a bay without a vehicle', () => {
    const empty = freeKnownBay(baseline, 'demo-faculty-a')
    const result = reduceEvent(baseline, {
      requestId: 'd4', type: 'departure', timestamp: T(621), areaId: 'demo-faculty-a', bayId: empty.id, source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(false)
  })

  it('restricted but physically occupied bays cannot take user-style departures', () => {
    const restricted = Object.values(baseline.bays).find((b) => !b.selectable && b.hasVehicle)!
    const result = reduceEvent(baseline, {
      requestId: 'd5', type: 'departure', timestamp: T(621), areaId: restricted.areaId, bayId: restricted.id, source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(false)
  })

  it('unknown sensor readings are not silently reinterpreted as vehicles', () => {
    // The init rule represents unverified bays as occupied-but-unknown; a
    // departure needs a bay record with a vehicle and is rejected only when
    // the bay is restricted. An unknown bay record still holds hasVehicle,
    // so a departure from an unrestricted unknown bay applies physically
    // (documented deterministic rule: the picture shows a car, the car may
    // leave) — and the sensor cannot confirm the change until recovery.
    const state = cloneState(baseline)
    const unknown = Object.values(state.bays).find((b) => b.areaId === 'demo-faculty-a' && b.selectable && b.hasVehicle && !b.hasKnownVehicle)!
    const before = physicalVehicleCount(state, 'demo-faculty-a')
    const result = reduceEvent(state, {
      requestId: 'd6', type: 'departure', timestamp: T(621), areaId: 'demo-faculty-a', bayId: unknown.id, source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(true)
    expect(physicalVehicleCount(result.state, 'demo-faculty-a')).toBe(before - 1)
    expect(result.state.bays[unknown.id]!.hasKnownVehicle).toBe(false)
  })
})

describe('sensor transitions', () => {
  it('arrival followed by sensor failure retains the last verified reading', () => {
    const state = cloneState(baseline)
    freeKnownBay(state, 'demo-faculty-a').hasVehicle = true
    refreshSensorReadings(state, demoAreas, state.clockMillis)
    state.sensors['demo-faculty-a'] = { ...state.sensors['demo-faculty-a']!, status: 'degraded' }
    expect(area(state, 'demo-faculty-a').occupiedBays).toBe(37)
  })

  it('arrival and departure during an outage change truth without advertisement', () => {
    const state = cloneState(baseline)
    state.sensors['demo-faculty-a'] = { ...state.sensors['demo-faculty-a']!, status: 'offline' }
    const before = physicalVehicleCount(state, 'demo-faculty-a')
    freeKnownBay(state, 'demo-faculty-a').hasVehicle = true
    expect(physicalVehicleCount(state, 'demo-faculty-a')).toBe(before + 1)
    expect(area(state, 'demo-faculty-a').occupiedBays).toBe(36)
    expect(area(state, 'demo-faculty-a').status).toBe('unverified')
  })

  it('reconnection without a valid reading claims nothing; recovery after a reading verifies', () => {
    const state = cloneState(baseline)
    // Degrade through the reducer so per-bay knowledge is blinded properly.
    const offline = reduceEvent(state, { requestId: 's0', type: 'sensor-offline', timestamp: T(621), areaId: 'demo-faculty-a', source: 'manual' }, demoAreas)
    expect(offline.outcome.accepted).toBe(true)
    state.bays = offline.state.bays
    state.sensors = offline.state.sensors
    // Reconnect: status online but knowledge still blind.
    const r1 = reduceEvent(state, { requestId: 's1', type: 'sensor-recovered', timestamp: T(630), areaId: 'demo-faculty-a', source: 'manual' }, demoAreas)
    expect(r1.outcome.accepted).toBe(true)
    expect(area(r1.state, 'demo-faculty-a').status).toBe('unverified')
    expect(area(r1.state, 'demo-faculty-a').layout!.sections.flatMap((s) => s.rows.flat()).filter((b) => b.status === 'available')).toHaveLength(0)
    // Valid reading: knowledge reconciles with truth.
    const r2 = reduceEvent(r1.state, { requestId: 's2', type: 'sensor-reading', timestamp: T(631), areaId: 'demo-faculty-a', source: 'manual' }, demoAreas)
    expect(r2.outcome.accepted).toBe(true)
    const projected = area(r2.state, 'demo-faculty-a')
    expect(projected.status).toBe('available')
    expect(projected.layout!.sections.flatMap((s) => s.rows.flat()).filter((b) => b.status === 'available').length).toBeGreaterThan(0)
  })

  it('reading from a non-live sensor is rejected', () => {
    const state = cloneState(baseline)
    state.sensors['demo-faculty-a'] = { ...state.sensors['demo-faculty-a']!, status: 'offline' }
    const result = reduceEvent(state, { requestId: 's3', type: 'sensor-reading', timestamp: T(621), areaId: 'demo-faculty-a', source: 'manual' }, demoAreas)
    expect(result.outcome.accepted).toBe(false)
  })

  it('missing sensor record is handled conservatively', () => {
    const state = cloneState(baseline)
    delete state.sensors['demo-faculty-a']
    const result = reduceEvent(state, { requestId: 's4', type: 'sensor-offline', timestamp: T(621), areaId: 'demo-faculty-a', source: 'manual' }, demoAreas)
    expect(result.outcome.accepted).toBe(false)
    expect(area(state, 'demo-faculty-a').status).toBe('unverified')
  })
})

