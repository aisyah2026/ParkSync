import { campusScene, driveOf, walkOf } from '../../campus/data/scene'
import { viewpoint } from '../../campus/data/viewpoints'
import { circle, partOf, pathCursor, project, projectBand, projectShape } from '../../campus/projection'
import type { ScenePoint, Viewpoint } from '../../campus/types'
import type { NavigationSceneSource, NavigationStep } from '../../types/campusMap'

/**
 * Example directions for the drawn routes: the turns, the metres between them
 * and the picture of each place all come from the same route on the mapped
 * campus. Nothing follows a real position, so this is not GPS navigation.
 */
const M = 1 / campusScene.metresPerUnit
/** Turns closer together than this are one instruction. */
const TOGETHER = 60
/** How far before a turn its picture shows the car. */
const BEFORE = 27

const roundCorners = (line: ScenePoint[]): ScenePoint[] => {
  let out = line
  for (let pass = 0; pass < 3; pass += 1) {
    out = out.flatMap((p, i) => {
      const q = out[i + 1]
      if (!q) return [p]
      const mix = (t: number): ScenePoint => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
      return i === 0 ? [p, mix(0.75)] : [mix(0.25), mix(0.75)]
    })
  }
  return out
}

/** Paints a stretch of the route on the ground of one picture. */
function paint(view: Viewpoint, line: ScenePoint[], from: number, to: number, walking: boolean, marker?: 'destination' | 'parking'): NavigationSceneSource {
  const cursor = pathCursor(line)
  const inside = (at: number) => { const p = project(view, cursor.at(at).point); return p && p.y < view.height * 0.86 && p.x > view.width * 0.06 && p.x < view.width * 0.94 }
  let start = Math.max(0, from)
  while (start < to - 6 * M && !inside(start)) start += M
  // The line ends where a building hides it, once it has gone a little way.
  let end = start
  while (end < to && (marker || end < start + 24 * M || !view.hidden.has(cursor.at(end).key))) end += M
  end = Math.min(to, end)
  const way = partOf([...line].reverse(), 1 - start / cursor.length).reverse()
  const part = roundCorners(partOf(way, (end - start) / Math.max(0.01, cursor.length - start)))
  const own = pathCursor(part)
  const size = walking ? 0.62 : 1
  const flat = (at: number, shape: [number, number][], grow: number): ScenePoint[] => {
    const { point, dx, dy } = own.at(at)
    return shape.map(([a, b]) => [point[0] + (dx * a - dy * b) * grow * M, point[1] + (dy * a + dx * b) * grow * M, 0.1])
  }
  const spot = own.at(0).point
  const last = own.at(own.length).point
  const pin = project(view, [last[0], last[1], 0.1])
  const arrow: [number, number][] = [[1.25, 0], [0.1, 1.05], [-0.5, 1.05], [0.35, 0], [-0.5, -1.05], [0.1, -1.05]]
  return {
    image: { src: view.image.src, srcSet: view.image.srcSet, width: view.width, height: view.height, alt: view.image.alt },
    ribbon: projectBand(view, part, 3.1 * size * M).clear,
    core: projectBand(view, part, 1.7 * size * M).clear,
    chevrons: [9, 15, 21, 27].filter((m) => m * M < own.length - 4 * M).map((m) => projectShape(view, flat(m * M, arrow, 0.95 * size))),
    halo: projectShape(view, circle(spot, 3.7 * size * M)),
    puck: projectShape(view, circle(spot, 2.5 * size * M)),
    disc: projectShape(view, circle(spot, 2.1 * size * M)),
    arrow: projectShape(view, flat(0, [[1.5, 0], [-1, 1.05], [-0.5, 0], [-1, -1.05]], size)),
    end: projectShape(view, circle(last, 3 * size * M)),
    head: marker ? undefined : projectShape(view, flat(own.length, [[3.4, 0], [-0.6, 2.9], [-0.6, -2.9]], size)),
    marker: marker && pin ? { kind: marker, point: { x: pin.x, y: pin.y }, width: 105 } : undefined,
  }
}

/** Steps from the start of the demonstration to a parking area. */
export function drivingSteps(areaId: string, areaName: string, bayLabel: string | null): NavigationStep[] {
  const drive = driveOf(areaId)
  const line = campusScene.driving[areaId]
  if (!drive || !line) return []
  const unit = pathCursor(line).length / drive.metres
  const gate = drive.metres - drive.offRoad
  const groups: (typeof drive.turns)[] = []
  for (const turn of drive.turns.filter((t) => t.at < gate - 20)) {
    const last = groups.at(-1)
    if (last && last.length < 2 && turn.at - last.at(-1)!.at < TOGETHER) last.push(turn)
    else groups.push([turn])
  }
  let done = 0
  const steps = groups.map((turns): NavigationStep => {
    const [first, second] = turns
    const step: NavigationStep = {
      manoeuvre: first!.way,
      metres: first!.at - done,
      text: second ? `Turn ${first!.way}, then ${second.way}` : `Turn ${first!.way}`,
      detail: `Then keep going towards ${areaName}`,
      scene: paint(viewpoint(first!.view), line, (first!.at - BEFORE) * unit, ((second ?? first!).at + 45) * unit, false),
      remaining: 1 - done / drive.metres,
    }
    done = first!.at
    return step
  })
  return [...steps, {
    manoeuvre: 'arrive',
    metres: drive.metres - done,
    text: `Enter ${areaName}`,
    detail: bayLabel ? `Bay ${bayLabel} is your chosen space` : 'Take any free space inside',
    scene: paint(viewpoint(drive.view), line, (gate - 32) * unit, drive.metres * unit, false, 'parking'),
    remaining: 1 - done / drive.metres,
  }]
}

/** Steps from the parking area to the door of the destination. */
export function walkingSteps(destinationId: string, destinationName: string, areaId: string): NavigationStep[] {
  const walk = walkOf(destinationId, areaId)
  const line = campusScene.walking[`${destinationId}|${areaId}`]
  if (!walk || !line) return []
  const length = pathCursor(line).length
  const scene = (from: number) => paint(viewpoint(walk.view), line, from * M, length, true, 'destination')
  const near = Math.min(60, walk.metres * 0.5)
  const way = walk.illustrative ? 'No mapped footpath. The line only shows the direction.' : `Towards ${destinationName}`
  return [
    { manoeuvre: 'straight', metres: walk.metres - near, text: walk.illustrative ? 'Walk across' : 'Follow the footpath', detail: way, scene: scene(length / M - 110), remaining: 1 },
    { manoeuvre: 'arrive', metres: near, text: 'Entrance ahead', detail: destinationName, scene: scene(length / M - near), remaining: near / walk.metres },
  ]
}
