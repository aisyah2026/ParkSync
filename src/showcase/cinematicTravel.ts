import type { CinematicDrive } from '../geography/CampusScene3D'
import { buildJourney, driveFrom, pointAt, walkFrom, type JourneyLeg } from '../geography/demoVehicle'
import { eventTime } from './timeline'
import type { Scenario } from './types'

/** Metres of road shown for another driver's arrival. */
const VISITOR_APPROACH = 90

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
  const car = pointAt(earlier.path, routeShare(scenario, before, 1))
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
  const visitor = visitorAt(scenario, index, time)
  const car = driveLeg ? pointAt(driveLeg.path, last === index ? at : routeShare(scenario, last!, 1)) : null
  const sensing = scene.event?.kind === 'sensor' && time >= eventTime(scene)
  return {
    time,
    route: leg ? { leg, share: at, kind: scene.route!.kind } : null,
    car,
    walker: walkLeg ? pointAt(walkLeg.path, walked === index ? at : routeShare(scenario, walked!, 1)) : null,
    visitor,
    // A scene with a target shows that place. The traveller goes on meanwhile.
    follow: !scene.shot.target,
    sensingId: sensing ? scene.areaId ?? null : null,
    sensed: sensing ? { at: (scene.visitor ? visitor : car) ?? null, since: time - eventTime(scene) } : null,
    noticeFor: scene.phone === 'full' && car ? time - scene.at : null,
  }
}

/** Another driver's car: it reaches its space exactly when the count changes, and stays there. */
function visitorAt(scenario: Scenario, index: number, time: number) {
  const scene = scenario.scenes.slice(0, index + 1).filter((item) => item.visitor).pop()
  const leg = scene?.areaId && buildJourney(scene.areaId, scenario.destinationId)?.drive
  if (!scene || !leg) return null
  const played = scene.over ? Math.min(1, (time - scene.at) / scene.over) : 1
  return pointAt(leg.path, 1 - ((1 - played) * VISITOR_APPROACH) / leg.lengthM)
}
