import { describe, expect, it } from 'vitest'
import { campusMap } from '../../data/demo/campusMap'
import { drivingSteps, walkingSteps } from '../../data/demo/navigation'
import { formatDistance } from '../../utils/availability'

describe('example directions agree with the trip distance', () => {
  const trips = [
    ...Object.entries(campusMap.driving).map(([id, route]) => ({ metres: route.metres, steps: drivingSteps(id, 'Area', null) })),
    ...Object.entries(campusMap.walking).map(([key, route]) => { const [place, area] = key.split('|'); return { metres: route.metres, steps: walkingSteps(place!, 'Place', area!) } }),
  ]
  it('covers every trip of the campus map', () => expect(trips.length).toBeGreaterThan(20))
  it('never asks for more metres than are left', () => {
    for (const { metres, steps } of trips) for (const step of steps) expect(step.metres).toBeLessThanOrEqual(Math.max(10, metres * step.remaining) + 0.01)
  })
  it('shows the same figure twice on the last step', () => {
    for (const { metres, steps } of trips) { const last = steps.at(-1)!; expect(formatDistance(last.metres)).toBe(formatDistance(metres * last.remaining)) }
  })
  it('adds up to the trip', () => {
    for (const { metres, steps } of trips) expect(steps.reduce((sum, step) => sum + step.metres, 0)).toBeCloseTo(metres, 5)
  })
})
