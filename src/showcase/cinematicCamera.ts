import type { CameraPose } from '../geography/CampusScene3D'
import { pointAt } from '../geography/demoVehicle'
import { GLIDE_REACH, placeView, storyView, type StillView } from '../geography/sceneViews'
import { VIEW_SLOPE } from '../geography/viewBearing'
import { legFor, routeShare } from './cinematicTravel'
import { sceneShare } from './timeline'
import type { Scenario } from './types'

/** Starts and ends gently. */
const ease = (t: number) => t * t * (3 - 2 * t)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * The camera of a scene at a playhead position. Worked out from the scenario
 * alone, like the car, so every replay frames the story in the same way.
 */
export function cameraAt(scenario: Scenario, index: number, time: number): CameraPose {
  const { shot } = scenario.scenes[index]!
  const played = sceneShare(scenario, index, time)
  const move = shot.move ?? {}
  // A flight between two places arrives early, so the scene ends on its subject.
  const t = ease(move.from ? Math.min(1, played / 0.7) : played)
  const zoom = mix(...(move.zoom ?? [1, 1]), t)
  const turn = mix(...(move.turn ?? [0, 0]), t)
  const leg = shot.target ? null : legFor(scenario, index)
  if (leg) {
    // Behind the traveller. The direction is taken over a stretch of road, so bends turn the camera gently.
    const at = routeShare(scenario, index, played)
    const span = Math.min(0.5, 35 / leg.lengthM)
    const here = pointAt(leg.path, at)
    const back = pointAt(leg.path, Math.max(0, at - span))
    const ahead = pointAt(leg.path, Math.min(1, at + span))
    const heading = Math.atan2(ahead.z - back.z, ahead.x - back.x)
    const angle = heading + Math.PI + (turn * Math.PI) / 180
    const [behind, height] = scenario.scenes[index]!.route!.kind === 'driving' ? [62, 36] : [44, 26]
    // Looks a little ahead when it is behind, and at the traveller from the side.
    const lead = 10 * zoom * Math.cos((turn * Math.PI) / 180)
    return {
      position: [here.x + Math.cos(angle) * behind * zoom, height * zoom, here.z + Math.sin(angle) * behind * zoom],
      look: [here.x + Math.cos(heading) * lead, 2, here.z + Math.sin(heading) * lead],
    }
  }
  const to: StillView = (shot.target && placeView(shot.target)) || storyView()
  const from = (move.from && placeView(move.from)) || to
  const look = { x: mix(from.look.x, to.look.x, t), z: mix(from.look.z, to.look.z, t) }
  const flat = mix(from.distance, to.distance, t) * zoom * 0.78
  // The short way round.
  const swing = ((to.bearing - from.bearing + 540) % 360) - 180
  const angle = ((from.bearing + swing * t + turn) * Math.PI) / 180
  const lift = mix(from.lift ?? 0, to.lift ?? 0, t)
  return {
    position: [look.x + Math.cos(angle) * flat, lift + flat * (move.slope ?? VIEW_SLOPE), look.z + Math.sin(angle) * flat],
    look: [look.x, lift, look.z],
  }
}

/** Seconds of veil before and after a cut. */
const VEIL = 0.5

/** 0 to 1: how much of the picture the cloud veil covers while a scene changes to a far place. */
export function veilAt(scenario: Scenario, time: number): number {
  let veil = 0
  scenario.scenes.forEach((scene, i) => {
    const near = Math.abs(time - scene.at)
    if (i === 0 || near >= VEIL) return
    const a = cameraAt(scenario, i - 1, scene.at).look
    const b = cameraAt(scenario, i, scene.at).look
    if (Math.hypot(a[0] - b[0], a[2] - b[2]) > GLIDE_REACH) veil = Math.max(veil, ease(1 - near / VEIL))
  })
  return veil
}
