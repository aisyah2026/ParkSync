import { demoAreas } from '../data/demo/areas'
import { geoLandmarks, geoNetwork, geoParking } from './geographicSelectors'
import type { GeoParkingFacility } from './networkTypes'
import { surroundingBuildings, waterAreas } from './surroundings'
import { isRoad, snapToRoad, type Point, type RoadSnap } from './roadRouting'
import { pointInPolygon } from './validation'

/**
 * Ground shape of each parking facility. Three facilities have a mapped
 * outline. The other ten have only a position, so they get an illustrative
 * rectangle beside the nearest road, marked `illustrative`. Its size carries no
 * capacity. Marked spaces are drawn only where the simulation has individual
 * bays, never more of them than it has, and they hold no sensor state.
 */
export interface Stall { centre: Point; corners: Point[] }

export interface ParkingLayout {
  readonly facilityId: string
  readonly outline: Point[]
  readonly illustrative: boolean
  readonly stalls: Stall[]
  /** Places where cars are drawn: the marked spaces, or plain rows where the area has a total only. */
  readonly spots: Stall[]
  /** The place a guided car takes, or -1. */
  readonly arrivalSpot: number
  /** From the road to that place. */
  readonly way: Point[]
  /** Point on the road where the access begins. */
  readonly road: RoadSnap
  /** Point on the outline where the access meets the parking area. */
  readonly entrance: Point
}

/** Illustrative length and depth in metres, by kind of parking. */
const PAD: Record<GeoParkingFacility['parkingType'], [number, number]> = {
  'outdoor-lot': [52, 30], faculty: [40, 17], roadside: [48, 6], 'residential-college': [40, 17], motorcycle: [16, 7],
}

const buildings = () => geoLandmarks.flatMap((l) => [...(l.footprint ? [l.footprint] : []), ...(l.buildings ?? []).map((b) => b.polygon)])
const mean = (points: Point[]): Point => ({ x: points.reduce((s, p) => s + p.x, 0) / points.length, y: points.reduce((s, p) => s + p.y, 0) / points.length })

function rectangle(centre: Point, u: Point, length: number, depth: number): Point[] {
  const v = { x: -u.y, y: u.x }
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({
    x: centre.x + (u.x * a! * length) / 2 + (v.x * b! * depth) / 2,
    y: centre.y + (u.y * a! * length) / 2 + (v.y * b! * depth) / 2,
  }))
}

/** Points every two metres inside a rectangle, for overlap checks. */
function samples(centre: Point, u: Point, length: number, depth: number): Point[] {
  const out: Point[] = []
  for (let a = -length / 2; a <= length / 2; a += 2) for (let b = -depth / 2; b <= depth / 2; b += 2) {
    out.push({ x: centre.x + u.x * a - u.y * b, y: centre.y + u.y * a + u.x * b })
  }
  return out
}

function distanceToLine(p: Point, line: Point[]): number {
  let best = Infinity
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!
    const b = line[i]!
    const l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2
    const t = l === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l))
    best = Math.min(best, Math.hypot(a.x + (b.x - a.x) * t - p.x, a.y + (b.y - a.y) * t - p.y))
  }
  return best
}

/** Rectangle as close to the mapped position as roads, buildings and water allow. */
function illustrativeOutline(facility: GeoParkingFacility, road: RoadSnap): Point[] {
  const [length, depth] = PAD[facility.parkingType]
  const line = road.edge.geometry
  let nearest = 1
  for (let i = 2; i < line.length; i++) if (distanceToLine(road.point, line.slice(i - 1, i + 1)) < distanceToLine(road.point, line.slice(nearest - 1, nearest + 1))) nearest = i
  const a = line[nearest - 1]!
  const b = line[nearest]!
  const size = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const u = { x: (b.x - a.x) / size, y: (b.y - a.y) / size }
  const reach = 40 + length
  const near = (p: Point) => Math.hypot(p.x - facility.local.x, p.y - facility.local.y) < reach
  const roads = geoNetwork.edges.filter(isRoad).flatMap((edge) =>
    edge.geometry.slice(1).map((q, i) => [edge.geometry[i]!, q]).filter((part) => distanceToLine(facility.local, part) < reach))
  const around = surroundingBuildings().filter((b) => near({ x: b.centre.x, y: -b.centre.z })).map((b) => b.polygon.map((p) => ({ x: p.x, y: -p.z })))
  const water = waterAreas().map((w) => w.polygon.map((p) => ({ x: p.x, y: -p.z })))
  const walls = [...buildings().filter((wall) => wall.some(near)), ...around, ...water]
  let best = { centre: facility.local, length, score: Infinity }
  // A shorter rectangle near the mapped position beats a long one further away.
  for (const share of [1, 0.75, 0.5]) for (let du = -40; du <= 40; du += 8) for (let dv = -40; dv <= 40; dv += 4) {
    const cost = Math.hypot(du, dv) + (1 - share) * 30
    if (cost >= best.score) continue
    const centre = { x: facility.local.x + u.x * du - u.y * dv, y: facility.local.y + u.y * du + u.x * dv }
    const blocked = samples(centre, u, length * share, depth).filter((p) => roads.some((part) => distanceToLine(p, part) < 4.5) || walls.some((wall) => pointInPolygon(p, wall))).length
    if (blocked * 50 + cost < best.score) best = { centre, length: length * share, score: blocked * 50 + cost }
  }
  return rectangle(best.centre, u, best.length, depth)
}

/** Rows of marked spaces along the longest side, kept inside the outline. */
function stallsFor(outline: Point[], limit: number, motorcycle: boolean): Stall[] {
  const [width, depth, aisle] = motorcycle ? [1.2, 2.4, 1.8] : [2.6, 5, 6]
  let long = 0
  let u = { x: 1, y: 0 }
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length]!
    const size = Math.hypot(q.x - p.x, q.y - p.y)
    if (size > long) { long = size; u = { x: (q.x - p.x) / size, y: (q.y - p.y) / size } }
  })
  const flat = outline.map((p) => ({ x: p.x * u.x + p.y * u.y, y: -p.x * u.y + p.y * u.x }))
  const back = (x: number, y: number): Point => ({ x: x * u.x - y * u.y, y: x * u.y + y * u.x })
  const [minX, maxX] = [Math.min(...flat.map((p) => p.x)), Math.max(...flat.map((p) => p.x))]
  const [minY, maxY] = [Math.min(...flat.map((p) => p.y)), Math.max(...flat.map((p) => p.y))]
  const room = maxY - minY
  const deep = Math.min(depth, room - 0.4)
  const rows: number[] = []
  if (room < 2 * depth + aisle) rows.push(minY + 0.2)
  else for (let y = minY + 0.4; y + deep <= maxY;) { rows.push(y); y += deep + (rows.length % 2 ? aisle : 0) }
  const stalls: Stall[] = []
  for (const y of rows) for (let x = minX + 0.4; x + width <= maxX; x += width) {
    const corners = [back(x, y), back(x + width, y), back(x + width, y + deep), back(x, y + deep)]
    if (corners.every((c) => pointInPolygon(c, outline))) stalls.push({ centre: back(x + width / 2, y + deep / 2), corners })
  }
  // Leave out the ones furthest from the middle when there are too many.
  const middle = mean(outline)
  const far = (s: Stall) => Math.hypot(s.centre.x - middle.x, s.centre.y - middle.y)
  return stalls.length > limit ? [...stalls].sort((a, b) => far(a) - far(b)).slice(0, limit) : stalls
}

function closestOnOutline(outline: Point[], to: Point): Point {
  let best = outline[0]!
  let low = Infinity
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!
    const l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2
    const t = l === 0 ? 0 : Math.min(1, Math.max(0, ((to.x - a.x) * (b.x - a.x) + (to.y - a.y) * (b.y - a.y)) / l))
    const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
    const d = Math.hypot(p.x - to.x, p.y - to.y)
    if (d < low) { low = d; best = p }
  })
  return best
}

/** Whether a line passes over one of the places, other than the one it leads to. */
const crosses = (line: Point[], spots: Stall[], own: number) => spots.filter((spot, i) => i !== own && isCrossed(line, spot)).length

const isCrossed = (line: Point[], spot: Stall) => line.slice(1).some((b, n) => {
  const a = line[n]!
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y))
  return Array.from({ length: steps + 1 }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / Math.max(1, steps), y: a.y + ((b.y - a.y) * k) / Math.max(1, steps) })).some((p) => pointInPolygon(p, spot.corners))
})

/** The place a guided car can reach most freely, near the middle, entered straight from its open side. */
function arrival(outline: Point[], spots: Stall[], road: Point, entrance: Point): { arrivalSpot: number; way: Point[] } {
  const middle = mean(outline)
  let best = { arrivalSpot: -1, way: [road, entrance, middle], score: Infinity }
  spots.forEach((spot, i) => {
    const [a, , , d] = spot.corners as [Point, Point, Point, Point]
    for (const side of [1, -1]) {
      const front = { x: spot.centre.x + (d.x - a.x) * side, y: spot.centre.y + (d.y - a.y) * side }
      if (buildings().some((wall) => pointInPolygon(front, wall) && !pointInPolygon(spot.centre, wall))) continue
      // Straight to the space, or first along the lane in front of its row, from the end near the entrance.
      const size = Math.hypot(d.x - a.x, d.y - a.y)
      const lane = spots.map((s) => ({ x: s.centre.x + (d.x - a.x) * side, y: s.centre.y + (d.y - a.y) * side }))
        .filter((p) => Math.abs((p.x - front.x) * (d.x - a.x) + (p.y - front.y) * (d.y - a.y)) / size < 0.5)
        .sort((p, q) => Math.hypot(p.x - entrance.x, p.y - entrance.y) - Math.hypot(q.x - entrance.x, q.y - entrance.y))[0]!
      for (const way of [[road, entrance, front, spot.centre], [road, entrance, lane, front, spot.centre]]) {
        const score = crosses(way, spots, i) * 8 + Math.hypot(spot.centre.x - middle.x, spot.centre.y - middle.y)
        if (score < best.score) best = { arrivalSpot: i, way, score }
      }
    }
  })
  return { arrivalSpot: best.arrivalSpot, way: best.way }
}

const cache = new Map<string, ParkingLayout>()

export function parkingLayout(facilityId: string): ParkingLayout | null {
  const known = cache.get(facilityId)
  if (known) return known
  const facility = geoParking.find((p) => p.id === facilityId)
  const road = facility && snapToRoad(facility.local)
  if (!facility || !road) return null
  const illustrative = !facility.boundary || facility.boundary.length < 3
  const outline = illustrative ? illustrativeOutline(facility, road) : facility.boundary!
  const area = demoAreas.find((item) => item.id === facilityId)
  const all = stallsFor(outline, area?.totalBays ?? 0, facility.parkingType === 'motorcycle')
  // A driveway that ends inside the area is the way in itself.
  const entrance = pointInPolygon(road.point, outline) ? road.point : closestOnOutline(outline, road.point)
  // Nothing is marked where cars drive in.
  const { arrivalSpot: own, way } = arrival(outline, all, road.point, entrance)
  const spots = all.filter((spot, i) => i === own || !isCrossed(way, spot))
  const layout: ParkingLayout = {
    facilityId,
    outline,
    illustrative,
    stalls: area?.hasBayLevelData ? spots : [],
    spots,
    road,
    entrance,
    way,
    arrivalSpot: own < 0 ? -1 : spots.indexOf(all[own]!),
  }
  cache.set(facilityId, layout)
  return layout
}
