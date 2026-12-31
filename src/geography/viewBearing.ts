import type { BuildingMeshSpec } from './scene3d'
import { pointInPolygon } from './validation'

type Ground = { x: number; z: number }

/** Direction from a place to the camera, as degrees from x towards +z. */
export const DEFAULT_BEARING = 50
/** Camera height for each metre of horizontal distance. */
export const VIEW_SLOPE = 0.79

/** Roofs reach past the walls, so a view close along a wall counts as hidden too. */
const EAVES = 2.5

/** How many of the points are hidden behind a building, seen from this direction. */
export function hiddenPoints(points: Ground[], bearing: number, buildings: BuildingMeshSpec[]): number {
  const dx = Math.cos((bearing * Math.PI) / 180)
  const dz = Math.sin((bearing * Math.PI) / 180)
  const tallest = Math.max(0, ...buildings.map((b) => b.height))
  return points.filter((p) => {
    for (let away = 1; away * VIEW_SLOPE < tallest; away += 1) {
      const sides = [-EAVES, 0, EAVES].map((side) => ({ x: p.x + dx * away - dz * side, y: p.z + dz * away + dx * side }))
      if (buildings.some((b) => b.height > away * VIEW_SLOPE && sides.some((at) => pointInPolygon(at, b.polygon.map((q) => ({ x: q.x, y: q.z })))))) return true
    }
    return false
  }).length
}

/** The usual direction when nothing is in the way, otherwise the nearest one that hides least. */
export function clearBearing(points: Ground[], buildings: BuildingMeshSpec[]): number {
  const middle = points[0]!
  const near = buildings.filter((b) => b.polygon.some((q) => Math.hypot(q.x - middle.x, q.z - middle.z) < 150))
  let best = DEFAULT_BEARING
  let least = Infinity
  for (const turn of [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180]) {
    const hidden = hiddenPoints(points, DEFAULT_BEARING + turn, near)
    if (hidden < least) { least = hidden; best = DEFAULT_BEARING + turn }
  }
  return best
}
