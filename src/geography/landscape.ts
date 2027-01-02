import { geoNetwork } from './geographicSelectors'
import { evenPoints, type GroundPoint } from './groundShapes'
import { buildingMeshSpecs, groundExtent, parkingMeshSpecs, roadMeshSpecs, UM_CENTRAL_HUB } from './scene3d'
import { grown, outward, rectangle } from './solidMesh'
import { inSurroundings, inWoods, mappedTrees } from './surroundings'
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

export type TreeKind = 'rain' | 'round' | 'palm' | 'flower' | 'tall'
export interface TreeSpec extends GroundPoint { kind: TreeKind; scale: number; turn: number }

const CELL = 24
/** One possible tree in every square of this size. */
const STEP = 12
const key = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`

/** Free distance a tree keeps from the middle of its trunk. */
export const TREE_CLEARANCE = { road: 4, parking: 12, building: 6, surroundings: 3.5 }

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

const NONE: never[] = []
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
    { polygon: rectangle(UM_CENTRAL_HUB.at, UM_CENTRAL_HUB.u, UM_CENTRAL_HUB.length + 6, UM_CENTRAL_HUB.width + 8), keep: 5 },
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
  const bumps = Array.from({ length: 6 }, () => ({ x: (groves() - 0.5) * 0.09, z: (groves() - 0.5) * 0.09, s: groves() * 6 }))
  for (let i = Math.floor(minX / STEP); i <= (minX + width) / STEP; i++) for (let j = Math.floor(minZ / STEP); j <= (minZ + depth) / STEP; j++) {
    const p = { x: (i + 0.1 + rand() * 0.8) * STEP, z: (j + 0.1 + rand() * 0.8) * STEP }
    const [chance, size, turn, luck] = [rand(), rand(), rand(), rand()]
    if (luck > 0.86) continue
    const [a, b] = [Math.floor(p.x / CELL), Math.floor(p.z / CELL)]
    let main = Infinity
    let road = Infinity
    for (let c = 0; c < 9; c++) for (const r of near.get(`${a - 1 + (c % 3)},${b - 1 + Math.floor(c / 3)}`) ?? NONE) { const d = Math.hypot(r.x - p.x, r.z - p.z); road = Math.min(road, d - r.keep); if (r.main) main = Math.min(main, d) }
    if (road < 2.5) continue
    // Mapped woods are dense. Elsewhere trees line the roads and stand in clumps, with open lawn between them.
    const wood = inWoods(p)
    const clump = bumps.reduce((sum, k) => sum + Math.sin(p.x * k.x + p.z * k.z + k.s), 0)
    const share = wood ? 0.86 : road < 7 ? 0.42 : clump > 1.3 ? 0.72 : clump > 0.5 ? 0.3 : grove.some((g) => Math.hypot(g.x - p.x, g.z - p.z) < g.r) ? 0.16 : sites.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 170) ? 0.13 : 0.05
    if (luck > share) continue
    if (solid.some(({ polygon, keep, box }) => p.x > box[0] && p.x < box[1] && p.z > box[2] && p.z < box[3] && distanceToPolygon(p, polygon) < keep)) continue
    if (inSurroundings(p, TREE_CLEARANCE.surroundings)) continue
    // Wide rain trees and palms line the main roads. The rest is mixed.
    const kind: TreeKind = main < 20 ? (chance < 0.45 ? 'rain' : chance < 0.72 ? 'palm' : chance < 0.84 ? 'flower' : 'round') : wood ? (chance < 0.3 ? 'rain' : chance < 0.36 ? 'palm' : chance < 0.6 ? 'tall' : 'round') : chance < 0.24 ? 'rain' : chance < 0.34 ? 'palm' : chance < 0.42 ? 'flower' : chance < 0.56 ? 'tall' : 'round'
    planted.push({ ...p, kind, scale: (wood ? 0.95 : 0.75) + size * 0.55, turn: turn * Math.PI * 2 })
  }
  // Small trees around the parking areas, outside the kerb and clear of the way in.
  const clear = clearance()
  for (const lot of parkingMeshSpecs()) for (const p of evenPoints(ring(grown(outward(lot.boundary), 3.6)), 7.5)) {
    const [chance, size, turn] = [rand(), rand(), rand()]
    if (chance < 0.12 || !clear(p, 2.6)) continue
    planted.push({ ...p, kind: chance < 0.3 ? 'flower' : chance < 0.42 ? 'palm' : 'round', scale: 0.55 + size * 0.2, turn: turn * Math.PI * 2 })
  }
  for (const p of mappedTrees()) if (clear(p, 3)) planted.push({ ...p, kind: 'rain', scale: 1, turn: p.x })
  trees = planted
  return planted
}

const ring = (outline: GroundPoint[]) => [...outline, outline[0]!]

let test: ((p: GroundPoint, keep: number) => boolean) | null = null

/** Whether a point keeps its distance from every road, building, parking area and way in. */
function clearance() {
  if (test) return test
  const cells = new Map<string, { x: number; z: number; r: number }[]>()
  for (const road of roadMeshSpecs()) for (const p of evenPoints(road.path, 2.5)) {
    const id = key(p.x, p.z)
    const list = cells.get(id)
    const item = { ...p, r: road.width / 2 + 0.6 }
    if (list) list.push(item)
    else cells.set(id, [item])
  }
  const lots = parkingMeshSpecs()
  const walls = buildingMeshSpecs().map((b) => b.polygon)
  const hub = rectangle(UM_CENTRAL_HUB.at, UM_CENTRAL_HUB.u, UM_CENTRAL_HUB.length + 2, UM_CENTRAL_HUB.width + 8)
  test = (p, keep) => {
    const [i, j] = [Math.floor(p.x / CELL), Math.floor(p.z / CELL)]
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (cells.get(`${i + a},${j + b}`)?.some((r) => Math.hypot(r.x - p.x, r.z - p.z) < r.r + keep)) return false
    return !inSurroundings(p, keep)
      && !walls.some((o) => Math.hypot(o[0]!.x - p.x, o[0]!.z - p.z) < 120 && distanceToPolygon(p, o) < keep)
      && !lots.some((l) => Math.hypot(l.boundary[0]!.x - p.x, l.boundary[0]!.z - p.z) < 200 && (distanceToPolygon(p, l.boundary) < Math.min(keep, 1) || (l.access.length > 1 ? evenPoints(l.access, 2) : []).some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 4.2 + keep)))
      && distanceToPolygon(p, hub) > 0
  }
  return test
}

export interface Shrub extends GroundPoint { scale: number; turn: number; colour: string }
export interface Planting { shrubs: Shrub[]; hedges: [GroundPoint, GroundPoint][]; lamps: { x: number; z: number; turn: number }[]; pavements: GroundPoint[][] }

const FLOWERS = ['#7cc47f', '#69b574', '#8fcf86', '#f09ab4', '#7cc47f', '#f6cf7a', '#c79be4']
let planting: Planting | null = null

/** Hedges round the parking areas, shrubs beside the landmarks, street lamps and pavements. Illustrative. */
export function plantingSpecs(): Planting {
  if (planting) return planting
  const random = seeded(77)
  const clear = clearance()
  const shrubs: Shrub[] = []
  const hedges: Planting['hedges'] = []
  const lamps: Planting['lamps'] = []
  const pavements: GroundPoint[][] = []
  for (const lot of parkingMeshSpecs()) {
    const line = evenPoints(ring(grown(outward(lot.boundary), 1.5)), 2)
    line.slice(1).forEach((b, i) => { const a = line[i]!; if (clear({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, 1)) hedges.push([a, b]) })
  }
  for (const b of buildingMeshSpecs()) for (const p of evenPoints(ring(grown(outward(b.polygon), 2.1)), 2.7)) {
    const [chance, size, turn, tint] = [random(), random(), random(), random()]
    if (chance < 0.35 || !clear(p, 1.3)) continue
    shrubs.push({ ...p, scale: 0.7 + size * 0.7, turn: turn * 6.28, colour: FLOWERS[Math.floor(tint * FLOWERS.length)]! })
  }
  for (const road of roadMeshSpecs().filter((r) => r.width > 6)) {
    const points = evenPoints(road.path, 4)
    const side = (off: number) => points.map((p, i) => {
      const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!]
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
      return { x: p.x - ((b.z - a.z) / l) * off, z: p.z + ((b.x - a.x) / l) * off, turn: Math.atan2(-(b.x - a.x) * Math.sign(off), -(b.z - a.z) * Math.sign(off)) }
    })
    for (const s of [-1, 1]) {
      pavements.push(side(s * (road.width / 2 + 2)))
      const spots = side(s * (road.width / 2 + 1.4))
      for (let i = s > 0 ? 3 : 8; i < spots.length - 1; i += 11) if (clear(spots[i]!, 0.2)) lamps.push(spots[i]!)
    }
  }
  planting = { shrubs, hedges, lamps, pavements }
  return planting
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
