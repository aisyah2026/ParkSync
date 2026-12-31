import { describe, expect, it } from 'vitest'
import { demoAreas } from '../../data/demo/areas'
import { availabilityLevel, freeSpaces } from '../../utils/availability'
import { BASELINE_MINUTES, millisForMinutes } from '../clock'
import { buildBaselineState } from '../initialise'
import { projectAreas } from '../selectors'

const projected = projectAreas(buildBaselineState(), demoAreas)

describe('initialisation preserves the approved dataset', () => {
  it('keeps all 13 parking areas with their identifiers', () => {
    expect(projected).toHaveLength(13)
    expect(projected.map((area) => area.id)).toEqual(demoAreas.map((area) => area.id))
  })

  it('preserves capacities, permissions and vehicle restrictions', () => {
    for (const [i, area] of projected.entries()) {
      const original = demoAreas[i]!
      expect(area.totalBays).toBe(original.totalBays)
      expect(area.permissions).toEqual(original.permissions)
      expect(area.vehicleTypes).toEqual(original.vehicleTypes)
      expect(area.kind).toBe(original.kind)
    }
  })

  it('reproduces the baseline availability of every area', () => {
    for (const [i, area] of projected.entries()) {
      const original = demoAreas[i]!
      expect(area.occupiedBays).toBe(original.occupiedBays)
      expect(availabilityLevel(area)).toBe(availabilityLevel(original))
    }
  })

  it('keeps bay layouts, bay ids and per-bay statuses', () => {
    for (const [i, area] of projected.entries()) {
      const original = demoAreas[i]!
      if (!original.layout) {
        expect(area.layout).toBeUndefined()
        continue
      }
      expect(area.layout).toBeDefined()
      const originalBays = original.layout.sections.flatMap((s) => s.rows.flat())
      const projectedBays = area.layout!.sections.flatMap((s) => s.rows.flat())
      expect(projectedBays.map((b) => b.id)).toEqual(originalBays.map((b) => b.id))
      // Restricted and unverified bays keep their status; available/occupied
      // pairs reproduce the baseline occupancy.
      expect(projectedBays.map((b) => b.status)).toEqual(originalBays.map((b) => b.status))
    }
  })

  it('reproduces the unverified area exactly (Lakeside roadside)', () => {
    const lakeside = projected.find((area) => area.id === 'demo-lakeside')!
    expect(lakeside.status).toBe('unverified')
    expect(lakeside.updatedMinutesAgo).toBe(46)
    expect(availabilityLevel(lakeside)).toBe('unverified')
  })
})

describe('baseline aggregates', () => {
  it('campus totals exclude the unverified area, matching 286 of 814', () => {
    // Derived from the dataset, never hardcoded: sum verified areas only.
    const expected = demoAreas
      .filter((area) => availabilityLevel(area) !== 'unverified')
      .reduce(
        (acc, area) => ({ free: acc.free + freeSpaces(area), total: acc.total + area.totalBays }),
        { free: 0, total: 0 },
      )
    expect(expected.total).toBe(814)
    expect(expected.free).toBe(286)
    // The projected dataset must produce the same totals.
    const projectedTotals = projected
      .filter((area) => availabilityLevel(area) !== 'unverified')
      .reduce(
        (acc, area) => ({ free: acc.free + freeSpaces(area), total: acc.total + area.totalBays }),
        { free: 0, total: 0 },
      )
    expect(projectedTotals).toEqual(expected)
  })

  it('count-only facilities do not acquire invented individual bays', () => {
    const state = buildBaselineState()
    const withLayout = new Set(demoAreas.filter((a) => a.layout).map((a) => a.id))
    for (const area of demoAreas) {
      if (withLayout.has(area.id)) {
        expect(state.countOnly[area.id]).toBeUndefined()
      } else {
        expect(state.countOnly[area.id]).toBeDefined()
        expect(state.countOnly[area.id]!.totalBays).toBe(area.totalBays)
        expect(state.countOnly[area.id]!.lastVerifiedOccupied).toBe(area.occupiedBays)
        expect(state.countOnly[area.id]!.physicalOccupied).toBe(area.occupiedBays)
        expect(state.countOnly[area.id]!.verified).toBe(true)
        const baysOfArea = Object.values(state.bays).filter((b) => b.areaId === area.id)
        expect(baysOfArea).toHaveLength(0)
      }
    }
  })
})

describe('data invariants', () => {
  it('bay-level occupied counts are derived from bay states', () => {
    const state = buildBaselineState()
    for (const area of demoAreas.filter((a) => a.layout && a.status !== 'unverified')) {
      // The zone rule counts every bay that is not available as taken.
      const availableBays = area.layout!.sections
        .flatMap((s) => s.rows.flat())
        .filter((b) => b.status === 'available').length
      const occupiedFromBays = area.totalBays - availableBays
      const projectedArea = projected.find((a) => a.id === area.id)!
      expect(projectedArea.occupiedBays).toBe(occupiedFromBays)
      expect(occupiedFromBays).toBe(area.occupiedBays)
      void state
    }
  })

  it('occupancy never exceeds capacity and never goes negative', () => {
    for (const area of projected) {
      expect(area.occupiedBays).toBeGreaterThanOrEqual(0)
      expect(area.occupiedBays).toBeLessThanOrEqual(area.totalBays)
      expect(freeSpaces(area)).toBeGreaterThanOrEqual(0)
    }
  })

  it('unverified areas are never represented as confirmed vacant', () => {
    for (const area of projected) {
      if (availabilityLevel(area) === 'unverified') {
        expect(area.status).toBe('unverified')
        expect(area.status).not.toBe('available')
      }
    }
  })
})

describe('sensor baseline', () => {
  it('marks the unverified area degraded and the rest online', () => {
    const state = buildBaselineState()
    expect(state.sensors['demo-lakeside']!.status).toBe('degraded')
    for (const [id, sensor] of Object.entries(state.sensors)) {
      if (id === 'demo-lakeside') continue
      expect(sensor.status).toBe('online')
    }
  })

  it('keeps last-verified time consistent with updatedMinutesAgo', () => {
    const state = buildBaselineState()
    for (const [i, area] of demoAreas.entries()) {
      const sensor = state.sensors[area.id]!
      expect(sensor.lastVerifiedMillis).toBe(millisForMinutes(BASELINE_MINUTES - area.updatedMinutesAgo))
      expect(i).toBeLessThan(demoAreas.length)
    }
  })
})
