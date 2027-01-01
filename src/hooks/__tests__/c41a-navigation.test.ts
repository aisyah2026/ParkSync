import { describe, expect, it } from 'vitest'
import { conceptMap } from '../../data/demo/conceptMap'
import { drivingSteps, walkingSteps } from '../../data/demo/navigation'
import { formatDistance } from '../../utils/availability'

describe('example directions agree with the trip distance', () => {
  const trips = [
    ...Object.values(conceptMap.driving).map((route) => ({ metres: route.metres, steps: drivingSteps('Area', null, route.metres) })),
    ...Object.values(conceptMap.walking).map((route) => ({ metres: route.metres, steps: walkingSteps('Place', route.metres) })),
  ]
  it('covers every trip of the concept map', () => expect(trips.length).toBeGreaterThan(20))
  it('never asks for more metres than are left', () => {
    for (const { metres, steps } of trips) for (const step of steps) expect(step.metres).toBeLessThanOrEqual(Math.max(10, metres * step.remaining))
  })
  it('shows the same figure twice on the last step', () => {
    for (const { metres, steps } of trips) expect(formatDistance(steps[1]!.metres)).toBe(formatDistance(Math.max(10, metres * steps[1]!.remaining)))
  })
})
