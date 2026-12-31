import type { CinematicDrive } from '../geography/CampusScene3D'
import { buildJourney, driveBetween, pointAt, walkFrom, type JourneyLeg } from '../geography/demoVehicle'
import type { Scenario } from './types'

/** The road or footpath a scene travels, always for that scene's own facility. */
export function legFor(scenario: Scenario, index: number): JourneyLeg | null {
  const route = scenario.scenes[index]?.route
  if (!route) return null
  if (route.kind === 'walking') return walkFrom(route.areaId, scenario.destinationId)
  // A second drive begins where the first one ended.
  const before = scenario.scenes.slice(0, index).filter((scene) => scene.route?.kind === 'driving').pop()
  return before ? driveBetween(before.route!.areaId, route.areaId) : buildJourney(route.areaId, scenario.destinationId)?.drive ?? null
}

/**
 * Where the car and the driver are at a playhead position. Worked out from the
 * scenario alone, so seeking, pausing and restarting always give the same picture.
 */
export function travelAt(scenario: Scenario, index: number, share: number, time: number): CinematicDrive {
  const scene = scenario.scenes[index]!
  const shareOf = (i: number, played: number) => {
    const { from = 0, to = 1 } = scenario.scenes[i]!.route!
    return from + (to - from) * played
  }
  const leg = legFor(scenario, index)
  const at = leg ? shareOf(index, share) : 0
  const drives = scenario.scenes.flatMap((item, i) => (item.route?.kind === 'driving' ? [i] : []))
  const last = drives.filter((i) => i <= index).pop()
  const driveLeg = last === undefined ? null : legFor(scenario, last)
  const walked = scenario.scenes.flatMap((item, i) => (item.route?.kind === 'walking' && i <= index ? [i] : [])).pop()
  const walkLeg = walked === undefined ? null : legFor(scenario, walked)
  return {
    time,
    route: leg ? { leg, share: at, kind: scene.route!.kind } : null,
    car: driveLeg ? pointAt(driveLeg.path, last === index ? at : shareOf(last!, 1)) : null,
    walker: walkLeg ? pointAt(walkLeg.path, walked === index ? at : shareOf(walked!, 1)) : null,
    sensingId: scene.event?.kind === 'sensor' ? scene.areaId ?? null : null,
  }
}
