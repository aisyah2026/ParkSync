import { geoNetwork } from './geographicSelectors'
import { evenPoints, type GroundPoint } from './groundShapes'
import { buildingMeshSpecs, groundExtent, lakeSpec, parkingMeshSpecs, roadMeshSpecs, UM_CENTRAL_HUB } from './scene3d'
import { rectangle } from './solidMesh'
import { pointInPolygon } from './validation'

/**
 * Illustrative planting and road markings. The positions follow the mapped
 * roads, buildings and parking areas, but no single tree or line is mapped.
 */

/** Repeatable random numbers, so the campus looks the same on every visit. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type TreeKind = 'rain' | 'round' | 'palm'
export interface TreeSpec extends GroundPoint { kind: TreeKind; scale: number; turn: number }

const CELL = 24
const key = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`

/** Free distance a tree keeps from the middle of its trunk. */
export const TREE_CLEARANCE = { road: 4, parking: 12, building: 6, lake: 4 }

function distanceToPolygon(p: GroundPoint, polygon: GroundPoint[]): number {
  if (pointInPolygon({ x: p.x, y: p.z }, polygon.map((q) => ({ x: q.x, y: q.z })))) return 0
  let best = Infinity
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length]!
    const l = (b.x - a.x) ** 2 + (b.z - a.z) ** 2
    const t = l === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / l))
    best = Math.min(best, Math.hypot(a.x + (b.x - a.x) * t - p.x, a.z + (b.z - a.z) * t - p.z))
  })
  return best
}

let trees: TreeSpec[] | null = null

/** Trees along the roads and around the buildings, clear of everything that is mapped. */
export function treeSpecs(): TreeSpec[] {
  if (trees) return trees
  const rand = seeded(2026)
  // Road points by cell, with the distance a trunk must keep from each.
  const near = new Map<string, { x: number; z: number; keep: number; main: boolean }[]>()
  for (const road of roadMeshSpecs()) for (const p of evenPoints(road.path, 5)) {
    const id = key(p.x, p.z)
    const list = near.get(id) ?? []
    list.push({ ...p, keep: road.width / 2 + TREE_CLEARANCE.road, main: road.category === 'primary-road' || road.category === 'secondary-road' })
    near.set(id, list)
  }
  const solid = [
    ...buildingMeshSpecs().map((b) => ({ polygon: b.polygon, keep: TREE_CLEARANCE.building })),
    ...parkingMeshSpecs().map((p) => ({ polygon: p.boundary, keep: TREE_CLEARANCE.parking })),
    ...parkingMeshSpecs().filter((p) => p.access.length > 1).map((p) => ({ polygon: p.access, keep: 7 })),
    { polygon: rectangle(UM_CENTRAL_HUB.at, UM_CENTRAL_HUB.u, UM_CENTRAL_HUB.length + 10, UM_CENTRAL_HUB.rows * 13 + 4), keep: TREE_CLEARANCE.parking },
    { polygon: lakeSpec(), keep: TREE_CLEARANCE.lake },
  ].map((item) => {
    const xs = item.polygon.map((p) => p.x)
    const zs = item.polygon.map((p) => p.z)
    return { ...item, box: [Math.min(...xs) - item.keep, Math.max(...xs) + item.keep, Math.min(...zs) - item.keep, Math.max(...zs) + item.keep] as const }
  })
  const planted: TreeSpec[] = []
  const { minX, minZ, width, depth } = groundExtent()
  const groves = seeded(7)
  const grove = Array.from({ length: 90 }, () => ({ x: minX + groves() * width, z: minZ + groves() * depth, r: 60 + groves() * 130 }))
  // The landmarks stand in dense greenery, as in the reference photos.
  const sites = [...buildingMeshSpecs().filter((b) => b.isLandmarkRepresentation).map((b) => b.polygon[0]!), UM_CENTRAL_HUB.at]
  for (let i = Math.floor(minX / CELL); i <= (minX + width) / CELL; i++) for (let j = Math.floor(minZ / CELL); j <= (minZ + depth) / CELL; j++) {
    const p = { x: (i + 0.12 + rand() * 0.76) * CELL, z: (j + 0.12 + rand() * 0.76) * CELL }
    const [chance, size, turn] = [rand(), rand(), rand()]
    const around = [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => near.get(`${i + a},${j + b}`) ?? []))
    let main = Infinity
    // Close to roads there are trees almost everywhere. Elsewhere they stand in groves.
    const share = around.length > 0 ? 0.9 : grove.some((g) => Math.hypot(g.x - p.x, g.z - p.z) < g.r) ? 0.75 : sites.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 170) ? 0.5 : 0.1
    if (rand() > share) continue
    if (around.some((r) => { const d = Math.hypot(r.x - p.x, r.z - p.z); if (r.main) main = Math.min(main, d); return d < r.keep + 2.5 })) continue
    if (solid.some(({ polygon, keep, box }) => p.x > box[0] && p.x < box[1] && p.z > box[2] && p.z < box[3] && distanceToPolygon(p, polygon) < keep)) continue
    // Wide rain trees and palms line the main roads. The rest is mixed.
    const kind: TreeKind = main < 20 ? (chance < 0.55 ? 'rain' : chance < 0.8 ? 'palm' : 'round') : chance < 0.22 ? 'rain' : chance < 0.3 ? 'palm' : 'round'
    planted.push({ ...p, kind, scale: 0.8 + size * 0.5, turn: turn * Math.PI * 2 })
  }
  trees = planted
  return planted
}

export interface RoadMarks { dashes: [GroundPoint, GroundPoint][]; crossings: [GroundPoint, GroundPoint][] }

let marks: RoadMarks | null = null

/** Centre lines on the main roads, and a crossing where a mapped footpath meets one. */
export function roadMarks(): RoadMarks {
  if (marks) return marks
  const isMain = (c: string) => c === 'primary-road' || c === 'secondary-road'
  const isFoot = (c: string) => c === 'footway' || c === 'pedestrian-path'
  const crossings: RoadMarks['crossings'] = []
  const middles: GroundPoint[] = []
  const foot = new Set(geoNetwork.edges.filter((e) => isFoot(e.category)).flatMap((e) => [e.from, e.to]))
  for (const edge of geoNetwork.edges.filter((e) => isMain(e.category))) {
    const width = edge.category === 'primary-road' ? 9 : 6.5
    const line = edge.geometry.map((p) => ({ x: p.x, z: -p.y }))
    for (const [node, at, next] of [[edge.from, line[0], line[1]], [edge.to, line.at(-1), line.at(-2)]] as const) {
      if (!foot.has(node) || !at || !next || middles.some((m) => Math.hypot(m.x - at.x, m.z - at.z) < 40)) continue
      middles.push(at)
      const size = Math.hypot(next.x - at.x, next.z - at.z) || 1
      const u = { x: (next.x - at.x) / size, z: (next.z - at.z) / size }
      for (let side = -width / 2 + 0.7; side <= width / 2 - 0.5; side += 1.1) {
        const c = { x: at.x - u.z * side, z: at.z + u.x * side }
        crossings.push([{ x: c.x - u.x * 1.5, z: c.z - u.z * 1.5 }, { x: c.x + u.x * 1.5, z: c.z + u.z * 1.5 }])
      }
    }
  }
  const dashes: RoadMarks['dashes'] = []
  for (const road of roadMeshSpecs().filter((r) => isMain(r.category))) {
    const points = evenPoints(road.path, 3)
    // Three metres of line, then six of road. Junctions stay open.
    for (let i = 2; i + 1 < points.length - 2; i += 3) {
      const a = points[i]!
      if (!middles.some((m) => Math.hypot(m.x - a.x, m.z - a.z) < 6)) dashes.push([a, points[i + 1]!])
    }
  }
  marks = { dashes, crossings }
  return marks
}
