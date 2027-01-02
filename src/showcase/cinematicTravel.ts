import type { CinematicDrive } from '../geography/CampusScene3D'
import { buildJourney, drivenPath, driveFrom, pointAt, poseAt, walkFrom, type JourneyLeg } from '../geography/demoVehicle'
import { detectionAt } from './timeline'
import type { Scenario } from './types'

/** Metres of road shown for another driver's arrival, and the seconds it takes. */
const VISITOR_APPROACH = 85
const VISITOR_SECONDS = 5.5

/** Share of its route that a scene has covered, when `played` of the scene has passed. */
export function routeShare(scenario: Scenario, index: number, played: number): number {
  const { from = 0, to = 1 } = scenario.scenes[index]!.route!
  return from + (to - from) * played
}

const drivesUpTo = (scenario: Scenario, index: number) =>
  scenario.scenes.flatMap((scene, i) => (i <= index && scene.route?.kind === 'driving' ? [i] : []))

/** The road or footpath a scene travels, always for that scene's own facility. */
export function legFor(scenario: Scenario, index: number): JourneyLeg | null {
  const route = scenario.scenes[index]?.route
  if (!route) return null
  if (route.kind === 'walking') return walkFrom(route.areaId, scenario.destinationId)
  // A change of facility starts a new route from where the car is by then.
  const before = drivesUpTo(scenario, index - 1).filter((i) => scenario.scenes[i]!.route!.areaId !== route.areaId).pop()
  if (before === undefined) return buildJourney(route.areaId, scenario.destinationId)?.drive ?? null
  const earlier = legFor(scenario, before)
  if (!earlier) return null
  const car = pointAt(drivenPath(earlier), routeShare(scenario, before, 1))
  return driveFrom({ x: car.x, y: -car.z }, route.areaId)
}

/**
 * Where the car and the driver are at a playhead position. Worked out from the
 * scenario alone, so seeking, pausing and restarting always give the same picture.
 */
export function travelAt(scenario: Scenario, index: number, share: number, time: number): CinematicDrive {
  const scene = scenario.scenes[index]!
  const leg = legFor(scenario, index)
  const at = leg ? routeShare(scenario, index, share) : 0
  const last = drivesUpTo(scenario, index).pop()
  const driveLeg = last === undefined ? null : legFor(scenario, last)
  const walked = scenario.scenes.flatMap((item, i) => (item.route?.kind === 'walking' && i <= index ? [i] : [])).pop()
  const walkLeg = walked === undefined ? null : legFor(scenario, walked)
  const visitor = visitorAt(scenario, time)
  // Before the trip the car waits where the first drive begins.
  const first = scenario.scenes.findIndex((item) => item.route?.kind === 'driving')
  const waiting = last === undefined && index > 0 && first > 0 ? legFor(scenario, first) : null
  const carLeg = driveLeg ?? waiting
  const car = carLeg ? poseAt(drivenPath(carLeg), waiting ? 0 : last === index ? at : routeShare(scenario, last!, 1)) : null
  const detection = detectionAt(scenario, time)
  const choice = scene.choice && time >= scene.at + scene.choice.after ? scene.choice.areaId : null
  return {
    time,
    route: leg ? { leg, share: at, kind: scene.route!.kind } : null,
    car,
    walker: walkLeg ? poseAt(walkLeg.path, walked === index ? at : routeShare(scenario, walked!, 1), 1) : null,
    visitor,
    // A scene with a target shows that place. The traveller goes on meanwhile.
    follow: !scene.shot.target,
    sensingId: detection?.areaId ?? null,
    sensed: detection ? { at: (detection.by === 'other' ? visitor : car) ?? null, since: time - detection.at, steps: { sent: detection.sent - detection.at, cloud: detection.cloud - detection.at, counted: detection.counted - detection.at } } : null,
    noticeFor: scene.phone === 'full' && car ? time - scene.at : null,
    choiceId: choice,
  }
}

/** Another driver's car: it stands in its space exactly when the sensor detects it, and stays there. */
function visitorAt(scenario: Scenario, time: number) {
  const arrival = scenario.detections?.filter((d) => d.by === 'other' && time >= d.at - VISITOR_SECONDS).pop()
  const leg = arrival && buildJourney(arrival.areaId, scenario.destinationId)?.drive
  if (!leg) return null
  const played = Math.min(1, (time - arrival.at + VISITOR_SECONDS) / VISITOR_SECONDS)
  // It slows down as it turns into the space.
  return poseAt(drivenPath(leg), 1 - ((1 - played) ** 1.6 * VISITOR_APPROACH) / leg.lengthM)
}
