import type { CameraPose } from '../geography/CampusScene3D'
import { drivenPath, pointAt } from '../geography/demoVehicle'
import { bayView, GLIDE_REACH, placeView, storyView, type StillView } from '../geography/sceneViews'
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
  const t = ease(move.from ? Math.min(1, played / 0.8) : played)
  const zoom = mix(...(move.zoom ?? [1, 1]), t)
  const turn = mix(...(move.turn ?? [0, 0]), t)
  const slope = Array.isArray(move.slope) ? mix(...move.slope, t) : move.slope ?? VIEW_SLOPE
  const leg = shot.target ? null : legFor(scenario, index)
  if (leg) {
    const driving = scenario.scenes[index]!.route!.kind === 'driving'
    const path = driving ? drivenPath(leg) : leg.path
    // Behind the traveller. The direction is taken over a stretch of road, so bends turn the camera gently.
    const at = routeShare(scenario, index, played)
    const span = Math.min(0.5, 45 / leg.lengthM)
    const here = pointAt(path, at)
    let [x, z] = [0, 0]
    // Averaged over several stretches, which leaves no sudden swing.
    for (const share of [0.4, 0.7, 1]) {
      const [back, ahead] = [pointAt(path, at - span * share), pointAt(path, at + span * share)]
      const l = Math.hypot(ahead.x - back.x, ahead.z - back.z) || 1
      x += (ahead.x - back.x) / l
      z += (ahead.z - back.z) / l
    }
    const heading = Math.atan2(z, x)
    const angle = heading + Math.PI + (turn * Math.PI) / 180
    const chase = move.chase ?? (driving ? { back: [62, 62], up: [36, 36] } : { back: [44, 44], up: [26, 26] })
    const back = mix(chase.back[0]!, chase.back[1]!, t) * zoom
    const up = mix(chase.up[0]!, chase.up[1]!, t) * zoom
    // Looks a little ahead when it is behind, and at the traveller from the side.
    const lead = chase.ahead ? mix(...chase.ahead, t) : 10 * zoom * Math.cos((turn * Math.PI) / 180)
    return {
      position: [here.x + Math.cos(angle) * back, up, here.z + Math.sin(angle) * back],
      look: [here.x + Math.cos(heading) * lead, 2, here.z + Math.sin(heading) * lead],
    }
  }
  const to: StillView = (shot.target && (move.bay ? bayView(shot.target) : placeView(shot.target))) || storyView()
  const from = (move.from && placeView(move.from)) || to
  const look = { x: mix(from.look.x, to.look.x, t), z: mix(from.look.z, to.look.z, t) }
  // Distances change by equal shares, so a long way in feels even.
  const flat = move.bay ? mix(...move.bay, t) : from.distance * (to.distance / from.distance) ** t * zoom * 0.78
  // The short way round.
  const swing = ((to.bearing - from.bearing + 540) % 360) - 180
  const angle = ((from.bearing + swing * t + turn) * Math.PI) / 180
  const lift = move.lift ? mix(...move.lift, t) : mix(from.lift ?? 0, to.lift ?? 0, t)
  return {
    position: [look.x + Math.cos(angle) * flat, lift + flat * slope, look.z + Math.sin(angle) * flat],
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
