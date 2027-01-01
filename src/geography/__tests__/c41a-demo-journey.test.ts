import { describe, expect, it } from 'vitest'
import { advanceDemo, DEMO_START, DEMO_STEPS, demoCounted, demoFinished, demoTravel, PARKED_SECONDS, type DemoProgress } from '../demoJourney'
import { buildFsktmJourney } from '../demoVehicle'

const journey = buildFsktmJourney()!
/** Every moment of the demonstration at ten steps a second. */
const run = () => {
  const moments: DemoProgress[] = [DEMO_START]
  while (!demoFinished(journey, moments.at(-1)!) && moments.length < 5000) moments.push(advanceDemo(journey, moments.at(-1)!, 0.1))
  return moments
}

describe('campus demo journey', () => {
  it('drives, shows the sensor story at the parked car, and then walks', () => {
    const kinds = run().map((at) => { const t = demoTravel(journey, at); return t.sensed ? 'sensing' : t.route!.kind })
    expect(kinds.filter((kind, i) => kind !== kinds[i - 1])).toEqual(['driving', 'sensing', 'walking'])
  })

  it('never draws sensor effects while the driver walks', () => {
    for (const at of run()) {
      const travel = demoTravel(journey, at)
      if (travel.walker) expect([travel.sensed, travel.sensingId, travel.watchId]).toEqual([null, null, null])
      if (travel.sensed) expect([travel.walker, travel.route, travel.follow]).toEqual([null, null, false])
    }
  })

  it('changes the count once, while the story is on screen', () => {
    const moments = run()
    const first = moments.find(demoCounted)!
    expect(first.parked).toBeGreaterThanOrEqual(DEMO_STEPS.counted)
    expect(first.parked).toBeLessThan(PARKED_SECONDS)
    expect(demoTravel(journey, first).sensed).not.toBeNull()
  })

  it('starts again without leftovers', () => {
    const travel = demoTravel(journey, DEMO_START)
    expect(travel.route).toMatchObject({ kind: 'driving', share: 0 })
    expect([travel.sensed, travel.walker]).toEqual([null, null])
  })
})
