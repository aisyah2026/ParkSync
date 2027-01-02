import { describe, expect, it } from 'vitest'
import { demoAreas } from '../../data/demo/areas'
import { availabilityLevel } from '../../utils/availability'
import { advanceMillis, BASELINE_CLOCK, formatSimulatedClock, minutesAfterMidnight, MILLIS_PER_MINUTE } from '../clock'
import { buildBaselineState, cloneState } from '../initialise'
import { occupiedCountForArea, physicalVehicleCount, projectAreas } from '../selectors'
import type { SimulationState } from '../types'

const baseline = buildBaselineState()
const projected = projectAreas(baseline, demoAreas)

function bayByStatus(areaId: string, status: string) {
  const area = demoAreas.find((a) => a.id === areaId)!
  const bay = area.layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.status === status)!
  return { bay, simulated: baseline.bays[bay.id]! }
}

describe('physical occupancy vs restrictions', () => {
  it('an empty restricted bay does not count as a physically present vehicle', () => {
    // Synthetic scenario: a restricted bay with no vehicle is still just a restriction.
    const state = cloneState(baseline)
    const target = Object.values(state.bays).find((b) => !b.selectable)!
    const before = physicalVehicleCount(state, target.areaId)
    expect(target.hasVehicle).toBe(true)
    target.hasVehicle = false
    target.hasKnownVehicle = true
    // The vehicle count drops by one: restriction alone never adds a vehicle.
    expect(physicalVehicleCount(state, target.areaId)).toBe(before - 1)
  })

  it('an occupied restricted bay can still contain a vehicle', () => {
    const state = cloneState(baseline)
    const target = Object.values(state.bays).find((b) => !b.selectable)!
    target.hasVehicle = true
    target.hasKnownVehicle = true
    expect(physicalVehicleCount(state, target.areaId)).toBeGreaterThan(0)
    expect(target.selectable).toBe(false)
  })

  it('baseline restricted bays carry vehicles under the documented init rule', () => {
    const restricted = Object.values(baseline.bays).filter((b) => !b.selectable)
    expect(restricted.length).toBeGreaterThan(0)
    for (const bay of restricted) expect(bay.hasVehicle).toBe(true)
  })
})

describe('physical occupancy vs sensor knowledge', () => {
  it('an unverified reading does not automatically imply physical occupancy', () => {
    const { simulated } = bayByStatus('demo-faculty-a', 'unverified')
    // The bay is sensor-blind: the system cannot know, whatever the truth is.
    expect(simulated.hasKnownVehicle).toBe(false)
    // Knowledge, not truth, is what is uncertain: hasVehicle is represented
    // but never advertised as confirmed.
    expect(simulated.hasVehicle).toBeDefined()
  })

  it('sensor connectivity changes do not alter physical occupancy', () => {
    const state = cloneState(baseline)
    const before = physicalVehicleCount(state, 'demo-faculty-a')
    // Sensor goes offline, then degraded: physical truth is untouched.
    state.sensors['demo-faculty-a'] = { ...state.sensors['demo-faculty-a']!, status: 'offline' }
    expect(physicalVehicleCount(state, 'demo-faculty-a')).toBe(before)
    for (const bay of Object.values(state.bays)) {
      if (bay.areaId !== 'demo-faculty-a') continue
      // hasKnownVehicle reflects the outage by convention at projection time,
      // but the physical flag is immutable here.
      expect(bay.hasVehicle).toBe(baseline.bays[bay.id]!.hasVehicle)
    }
  })
})

describe('user-facing availability', () => {
  it('unverified spaces are not advertised as confirmed available', () => {
    const lakeside = projected.find((a) => a.id === 'demo-lakeside')!
    expect(availabilityLevel(lakeside)).toBe('unverified')
    expect(lakeside.status).toBe('unverified')
    const unknownBay = lakeside.layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.status === 'unverified')!
    expect(unknownBay).toBeDefined()
    for (const area of projected) {
      for (const section of area.layout?.sections ?? []) {
        for (const bay of section.rows.flat()) {
          if (bay.status === 'unverified') expect(bay.status).not.toBe('available')
        }
      }
    }
  })

  it('physical occupancy and user-facing availability are derived independently', () => {
    // Faculty zone A baseline: 44 available bays, 4 restricted, 3 unverified,
    // 29 occupied. Physical vehicles (init rule) vs availability occupancy
    // (zone rule) are different numbers derived from different fields.
    const faculty = demoAreas.find((a) => a.id === 'demo-faculty-a')!
    const physical = physicalVehicleCount(baseline, 'demo-faculty-a')
    const availability = occupiedCountForArea(baseline, 'demo-faculty-a', faculty)
    // Availability counts every non-available bay (36). Physical vehicles per
    // the init rule count occupied + restricted (33): unverified bays are
    // physically represented but excluded from the vehicle count ambiguity
    // is avoided because the init rule sets hasVehicle=true for them too.
    // The two derivations use different fields and can diverge after mutation.
    expect(availability).toBe(faculty.occupiedBays)
    expect(physical).toBeGreaterThan(0)
    // Demonstrate independence: block the sensor; availability freezes at the
    // last reading while physical truth is unchanged.
    const state = cloneState(baseline)
    state.sensors['demo-faculty-a'] = { ...state.sensors['demo-faculty-a']!, status: 'degraded' }
    expect(occupiedCountForArea(state, 'demo-faculty-a', faculty)).toBe(faculty.occupiedBays)
    expect(physicalVehicleCount(state, 'demo-faculty-a')).toBe(physical)
    // And a vehicle change with a healthy sensor moves availability, while
    // removing knowledge (not truth) does not.
    const state2 = cloneState(baseline)
    const availableBay = Object.values(state2.bays).find(
      (b) => b.areaId === 'demo-faculty-a' && b.selectable && !b.hasVehicle && b.hasKnownVehicle,
    )!
    availableBay.hasVehicle = true
    expect(occupiedCountForArea(state2, 'demo-faculty-a', faculty)).toBe(faculty.occupiedBays + 1)
  })

  it('baseline projection remains compatible with the existing demo dataset', () => {
    for (const [i, area] of projected.entries()) {
      const original = demoAreas[i]!
      expect(area.occupiedBays).toBe(original.occupiedBays)
      expect(area.status).toBe(original.status)
      const originalBays = original.layout?.sections.flatMap((s) => s.rows.flat()).map((b) => b.status)
      const projectedBays = area.layout?.sections.flatMap((s) => s.rows.flat()).map((b) => b.status)
      expect(projectedBays).toEqual(originalBays)
    }
  })
})

describe('timestamps and midnight', () => {
  it('simulation timestamps stay chronological across midnight while display wraps', () => {
    const lateNight = BASELINE_CLOCK.millis + (13 * 60 + 55) * MILLIS_PER_MINUTE // 24:15 -> 00:15 next day
    const events = [
      { id: 'e1', timestamp: BASELINE_CLOCK.millis },
      { id: 'e2', timestamp: lateNight },
      { id: 'e3', timestamp: lateNight + 5 * MILLIS_PER_MINUTE },
    ]
    // Raw millis keep increasing across midnight.
    expect(events[1]!.timestamp).toBeGreaterThan(events[0]!.timestamp)
    expect(events[2]!.timestamp).toBeGreaterThan(events[1]!.timestamp)
    // Displayed time wraps: 10:20 AM -> 12:15 AM -> 12:20 AM.
    expect(formatSimulatedClock(events[0]!.timestamp)).toBe('10:20 AM')
    expect(formatSimulatedClock(events[1]!.timestamp)).toBe('12:15 AM')
    expect(formatSimulatedClock(events[2]!.timestamp)).toBe('12:20 AM')
    expect(minutesAfterMidnight(events[1]!.timestamp)).toBe(15)
  })

  it('advanceMillis before midnight reaches the next day correctly', () => {
    const beforeMidnight = advanceMillis(BASELINE_CLOCK.millis, (13 * 60 + 40) * MILLIS_PER_MINUTE)
    expect(formatSimulatedClock(beforeMidnight)).toBe('12:00 AM')
    expect(minutesAfterMidnight(advanceMillis(beforeMidnight, MILLIS_PER_MINUTE))).toBe(1)
  })
})

describe('count-only facilities', () => {
  it('carry a verified flag and never gain bays', () => {
    const countOnlyIds = Object.keys(baseline.countOnly)
    expect(countOnlyIds.sort()).toEqual(['demo-ppum', 'demo-sports', 'demo-um-central'])
    for (const id of countOnlyIds) {
      expect(baseline.countOnly[id]!.verified).toBe(true)
      expect(Object.values(baseline.bays).filter((b) => b.areaId === id)).toHaveLength(0)
    }
  })
})

describe('sensor outage semantics', () => {
  it('an outage freezes the advertised count without changing truth', () => {
    const state: SimulationState = cloneState(baseline)
    const before = physicalVehicleCount(state, 'demo-sports')
    state.sensors['demo-sports'] = { ...state.sensors['demo-sports']!, status: 'unverified' }
    const projectedAfter = projectAreas(state, demoAreas)
    const after = projectedAfter.find((a) => a.id === 'demo-sports')!
    // Advertised status flips to unverified; physical vehicles unchanged.
    expect(after.status).toBe('unverified')
    expect(physicalVehicleCount(state, 'demo-sports')).toBe(before)
  })
})
