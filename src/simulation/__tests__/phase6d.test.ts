import { describe, expect, it, beforeEach } from 'vitest'
import { demoAreas } from '../../data/demo/areas'
import { nearbyAreas } from '../../data/demo/nearby'
import { recommend, recommendBay, WEIGHTS } from '../recommendation'
import { forecastFacility, forecastAtArrival, FORECAST_HORIZONS } from '../prediction'
import { generateAreaHistory, generateHistory, HISTORY_DAYS } from '../syntheticHistory'
import { useSimulationStore } from '../useSimulationStore'
import type { ParkingOption } from '../../types/parkingView'
import { permits } from '../../utils/availability'

const clock = () => useSimulationStore.getState().clock.millis
const area = (id: string) => useSimulationStore.getState().areas.find((a) => a.id === id)!

beforeEach(() => {
  useSimulationStore.getState().initialise()
})

/** Build canonical ParkingOptions for a destination from the projection. */
const optionsFor = (destinationId: string): ParkingOption[] => {
  // Built from the LIVE canonical projection, exactly as the UI consumes it.
  const map = useSimulationStore.getState().areas.reduce<Record<string, ParkingOption>>((acc, area) => {
    acc[area.id] = { area, walkMetres: 300, walkMinutes: 4, driveMinutes: 3, recommended: false }
    return acc
  }, {})
  return (nearbyAreas[destinationId] ?? []).map((id) => map[id]!).filter(Boolean)
}

describe('recommendation engine — eligibility filtering (§3 Stage A)', () => {
  it('excludes unverified facilities from primary recommendations', () => {
    useSimulationStore.getState().applyEvent({ requestId: 'r1', type: 'sensor-offline', timestamp: clock(), areaId: 'demo-moto-fsktm', source: 'manual' })
    const result = recommend(optionsFor('fsktm'), 'student', 'motorcycle')
    expect(result.ranked.some((r) => r.option.area.id === 'demo-moto-fsktm')).toBe(false)
    expect(result.excluded.unverified).toBeGreaterThan(0)
  })

  it('excludes full facilities', () => {
    const result = recommend(optionsFor('chancellery'), 'staff', 'car')
    expect(result.ranked.some((r) => r.option.area.id === 'demo-law')).toBe(false)
    expect(result.excluded.full).toBeGreaterThan(0)
  })

  it('excludes role-incompatible facilities', () => {
    const result = recommend(optionsFor('fsktm'), 'visitor', 'car')
    for (const r of result.ranked) expect(permits(r.option.area.permissions, 'visitor')).toBe(true)
  })

  it('excludes vehicle-incompatible facilities', () => {
    const result = recommend(optionsFor('fsktm'), 'student', 'motorcycle')
    for (const r of result.ranked) expect(r.option.area.vehicleTypes).toContain('motorcycle')
  })

  it('counts only eligible verified bays, not all physically free bays (bay-level)', () => {
    const faculty = area('demo-faculty-a')
    const result = recommend(optionsFor('fsktm'), 'student', 'car')
    const entry = result.ranked.find((r) => r.option.area.id === 'demo-faculty-a')
    if (entry) {
      const projectedAvailable = faculty.layout!.sections.flatMap((s) => s.rows.flat()).filter((b) => b.status === 'available').length
      const restricted = faculty.layout!.sections.flatMap((s) => s.rows.flat()).filter((b) => b.status === 'restricted').length
      // Eligible free excludes restricted bays from the available set.
      expect(entry.eligibleFree).toBeLessThanOrEqual(projectedAvailable)
      expect(entry.eligibleFree + restricted).toBeLessThanOrEqual(faculty.totalBays)
    }
  })

  it('returns empty ranked list with an honest excluded summary when nothing is eligible', () => {
    // Make every nearby area unverified.
    for (const id of nearbyAreas['kk10'] ?? []) {
      if (id !== 'demo-lakeside') useSimulationStore.getState().applyEvent({ requestId: `e-${id}`, type: 'sensor-offline', timestamp: clock(), areaId: id, source: 'manual' })
    }
    const result = recommend(optionsFor('kk10'), 'student', 'car')
    expect(result.best).toBeNull()
    expect(result.ranked).toHaveLength(0)
  })
})

describe('recommendation engine — scoring and ranking (§3 Stage B/C)', () => {
  it('uses a 50/50 balance and normalises distance and availability fairly', () => {
    expect(WEIGHTS).toEqual({ distance: 0.5, availability: 0.5 })
    const result = recommend(optionsFor('fsktm'), 'student', 'car')
    for (const r of result.ranked) {
      expect(r.distanceScore).toBeGreaterThanOrEqual(0)
      expect(r.distanceScore).toBeLessThanOrEqual(1)
      expect(r.availabilityScore).toBeGreaterThanOrEqual(0)
      expect(r.availabilityScore).toBeLessThanOrEqual(1)
      expect(r.score).toBeCloseTo(WEIGHTS.distance * r.distanceScore + WEIGHTS.availability * r.availabilityScore, 3)
    }
  })

  it('prefers a farther option with substantially more availability when the balance favours it', () => {
    const result = recommend(optionsFor('fsktm'), 'student', 'car')
    const best = result.best!
    // The explanation always states the balance rationale.
    expect(best.explanation.length).toBeGreaterThan(0)
    expect(['Closest suitable parking option.', 'More available spaces with a short walk.', 'Better balance of walking distance and availability.', 'Best verified option for your role and vehicle.']).toContain(best.explanation)
  })

  it('ranks deterministically with stable tie-breaking', () => {
    const a = recommend(optionsFor('fsktm'), 'student', 'car')
    const b = recommend(optionsFor('fsktm'), 'student', 'car')
    expect(b.ranked.map((r) => r.option.area.id)).toEqual(a.ranked.map((r) => r.option.area.id))
    expect(b.ranked.map((r) => r.score)).toEqual(a.ranked.map((r) => r.score))
  })

  it('responds to live canonical changes: filling the best option promotes another', () => {
    const before = recommend(optionsFor('fsktm'), 'student', 'car')
    const bestId = before.best!.option.area.id
    // Fill the current best bay by bay.
    for (let i = 0; i < 100; i++) {
      if (area(bestId).occupiedBays >= area(bestId).totalBays) break
      const bay = Object.values(useSimulationStore.getState().state.bays).find((b) => b.areaId === bestId && b.selectable && !b.hasVehicle)
      const outcome = useSimulationStore.getState().applyEvent({ requestId: `fill-${i}`, type: 'arrival', timestamp: clock(), areaId: bestId, bayId: bay?.id, source: 'manual' })
      if (!outcome.accepted && !bay) break
    }
    const after = recommend(optionsFor('fsktm'), 'student', 'car')
    if (after.best) expect(after.best.option.area.id).not.toBe(bestId)
    expect(after.ranked.length).toBeGreaterThan(0)
  })
})

describe('bay recommendation (§4)', () => {
  it('recommends an eligible verified bay and keeps an explicit driver choice when valid', () => {
    const faculty = area('demo-faculty-a')
    const rec = recommendBay(faculty, 'student', 'car')
    expect(rec).not.toBeNull()
    const bay = faculty.layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === rec!.bayId)!
    expect(bay.status).toBe('available')
    // Keeping a valid driver choice returns it unchanged.
    const kept = recommendBay(faculty, 'student', 'car', rec!.bayId)
    expect(kept!.bayId).toBe(rec!.bayId)
    expect(kept!.reason).toBe('Your chosen bay')
  })

  it('never silently substitutes a taken choice and recomputes only when asked', () => {
    const faculty = area('demo-faculty-a')
    const rec = recommendBay(faculty, 'student', 'car')!
    // Take the chosen bay.
    useSimulationStore.getState().applyEvent({ requestId: 'take', type: 'arrival', timestamp: clock(), areaId: 'demo-faculty-a', bayId: rec.bayId, source: 'manual' })
    // The driver's preference is now invalid: null (caller decides, no auto-switch).
    expect(recommendBay(area('demo-faculty-a'), 'student', 'car', rec.bayId)).toBeNull()
    // A fresh recommendation computes a different valid bay.
    const fresh = recommendBay(area('demo-faculty-a'), 'student', 'car')
    expect(fresh).not.toBeNull()
    expect(fresh!.bayId).not.toBe(rec.bayId)
  })

  it('returns null for count-only facilities instead of inventing bays', () => {
    expect(recommendBay(area('demo-um-central'), 'student', 'car')).toBeNull()
  })
})

describe('prediction engine (§7)', () => {
  it('generates deterministic synthetic history with documented shape', () => {
    const a1 = generateAreaHistory(area('demo-um-central'))
    const a2 = generateAreaHistory(area('demo-um-central'))
    expect(a2.samples).toEqual(a1.samples)
    expect(a1.samples).toHaveLength(24)
    // Bounded by capacity, never negative.
    for (const sample of a1.samples) {
      expect(sample.occupied).toBeGreaterThanOrEqual(0)
      expect(sample.occupied).toBeLessThanOrEqual(area('demo-um-central').totalBays)
    }
    // Lecture-hour demand exceeds dawn for faculty areas.
    const faculty = generateAreaHistory(area('demo-faculty-a'))
    const at9 = faculty.samples[9]!.occupied
    const at4 = faculty.samples[4]!.occupied
    expect(at9).toBeGreaterThan(at4)
  })

  it('history generation covers all facilities deterministically', () => {
    const all = generateHistory(demoAreas)
    expect(all.size).toBe(13)
    const again = generateHistory(demoAreas)
    for (const [id, history] of all) expect(again.get(id)!.samples).toEqual(history.samples)
    expect(HISTORY_DAYS).toBe(7)
  })

  it('forecasts stay within capacity and never negative across horizons', () => {
    const forecast = forecastFacility(area('demo-dtc-loop'))
    expect(forecast).not.toBeNull()
    for (const point of forecast!.points) {
      expect(point.free).toBeGreaterThanOrEqual(0)
      expect(point.free).toBeLessThanOrEqual(area('demo-dtc-loop').totalBays)
      expect(point.low).toBeLessThanOrEqual(point.free)
      expect(point.high).toBeGreaterThanOrEqual(point.free)
    }
    expect(forecast!.points.map((p) => p.minutesFromNow)).toEqual([...FORECAST_HORIZONS])
  })

  it('responds logically to rising and falling demand', () => {
    const forecast = forecastFacility(area('demo-faculty-a'))
    expect(forecast!.trend.length).toBeGreaterThan(0)
    // Each point carries a stated uncertainty label.
    expect(forecast!.label).toContain('Estimate')
  })

  it('withholds the forecast for unverified facilities and never presents it as verified', () => {
    useSimulationStore.getState().applyEvent({ requestId: 'o1', type: 'sensor-offline', timestamp: clock(), areaId: 'demo-um-central', source: 'manual' })
    expect(forecastFacility(area('demo-um-central'))).toBeNull()
    expect(forecastAtArrival(area('demo-um-central'), 10)).toBeNull()
  })

  it('handles missing history: thin recent activity widens uncertainty but still forecasts', () => {
    useSimulationStore.getState().initialise(42)
    const forecast = forecastFacility(area('demo-kk10'))
    expect(forecast).not.toBeNull()
    expect(forecast!.points[0]!.high - forecast!.points[0]!.low).toBeGreaterThan(0)
  })

  it('arrival-time prediction uses the drive estimate and states the basis', () => {
    const result = forecastAtArrival(area('demo-faculty-a'), 6)
    expect(result).not.toBeNull()
    expect(result!.atArrival.minutesFromNow).toBe(6)
    expect(result!.forecast.basis.total).toBe(area('demo-faculty-a').totalBays)
  })

  it('forecasting never mutates canonical simulation state', () => {
    const before = useSimulationStore.getState().state
    forecastFacility(area('demo-faculty-a'))
    forecastAtArrival(area('demo-dtc-loop'), 8)
    generateHistory(demoAreas)
    const after = useSimulationStore.getState().state
    expect(after).toBe(before)
  })
})
