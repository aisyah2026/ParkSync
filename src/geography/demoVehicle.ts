import { geoLandmarks, geoParking } from './geographicSelectors'
import { parkingLayout } from './parkingGeometry'
import { roadRoute, snapToRoad, type Point, type RoadSnap } from './roadRouting'
import { pointInPolygon } from './validation'

/**
 * Scripted demonstration journeys: a guided vehicle drives from any position
 * to any parking facility along connected mapped roads, then the driver walks
 * to the destination. Each leg belongs to one facility, so a change of
 * facility always changes the geometry.
 *
 * The link between a road and a parking area, and the walk to the door, are
 * illustrative. Occupancy never changes here: arrivals go through the
 * canonical simulation store.
 */

export interface JourneyLeg {
  /** Edge ids from the road network traversed in order. */
  readonly edgeIds: string[]
  /** Continuous world-space polyline (x, z). */
  readonly path: { x: number; z: number }[]
  readonly lengthM: number
  /** Metres at the end between the road and the space. A walk has none. */
  readonly offRoadM?: number
}

export interface ScriptedJourney {
  readonly facilityId: string
  readonly landmarkId: string
  /** Drive leg: start point to a marked space, or to the middle of the area. */
  readonly drive: JourneyLeg
  /** Walk leg: that space to the destination entrance (illustrative). */
  readonly walk: JourneyLeg
}

/** Where the demonstration drive begins: the road beside UM Central. */
export const JOURNEY_START: Point = { x: -408, y: 87 }

const leg = (points: Point[], edgeIds: string[], offRoad: Point[] = []): JourneyLeg => {
  const path = rounded(points.map((p) => ({ x: p.x, z: -p.y })))
  return { edgeIds, path, lengthM: polylineLength(path), offRoadM: polylineLength(offRoad.map((p) => ({ x: p.x, z: -p.y }))) }
}

/** Metres cut from each side of a corner. */
const CORNER = 5

/** The same line with its corners rounded, so a car turns through them and never pivots on the spot. */
export function rounded(path: { x: number; z: number }[], corner = CORNER): { x: number; z: number }[] {
  const line = path.filter((p, i) => i === 0 || Math.hypot(p.x - path[i - 1]!.x, p.z - path[i - 1]!.z) > 0.05)
  const out = [line[0]!]
  for (let i = 1; i < line.length - 1; i++) {
    const [a, p, b] = [line[i - 1]!, line[i]!, line[i + 1]!]
    const [m, n] = [Math.hypot(p.x - a.x, p.z - a.z), Math.hypot(b.x - p.x, b.z - p.z)]
    const bend = Math.acos(Math.min(1, Math.max(-1, ((p.x - a.x) * (b.x - p.x) + (p.z - a.z) * (b.z - p.z)) / (m * n))))
    if (bend < 0.08) { out.push(p); continue }
    const cut = Math.min(corner, m / 2, n / 2)
    const from = { x: p.x + ((a.x - p.x) * cut) / m, z: p.z + ((a.z - p.z) * cut) / m }
    const to = { x: p.x + ((b.x - p.x) * cut) / n, z: p.z + ((b.z - p.z) * cut) / n }
    for (let k = 0; k <= 4; k++) { const t = k / 4; out.push({ x: from.x * (1 - t) ** 2 + p.x * 2 * t * (1 - t) + to.x * t * t, z: from.z * (1 - t) ** 2 + p.z * 2 * t * (1 - t) + to.z * t * t }) }
  }
  if (line.length > 1) out.push(line.at(-1)!)
  return out
}

/** Metres from the middle of the road to a car that keeps left. */
const KEEP_LEFT = 1.5
const drawn = new WeakMap<JourneyLeg, { x: number; z: number }[]>()

/** The line that a car really drives: on the left of the road, and straight into its space at the end. */
export function drivenPath(leg: JourneyLeg): { x: number; z: number }[] {
  const known = drawn.get(leg)
  if (known) return known
  const step = 2
  const count = Math.max(2, Math.round(leg.lengthM / step))
  const path = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count
    const at = poseAt(leg.path, t, 4)
    const left = (1 - t) * leg.lengthM - (leg.offRoadM ?? 0)
    const off = KEEP_LEFT * Math.min(1, Math.max(0, left / 25))
    const angle = (at.heading * Math.PI) / 180
    return { x: at.x + Math.sin(angle) * off, z: at.z - Math.cos(angle) * off }
  })
  drawn.set(leg, path)
  return path
}

/** Place on a path with the direction taken over the length of a car. */
export function poseAt(path: { x: number; z: number }[], t: number, span = 3): { x: number; z: number; heading: number } {
  const at = pointAt(path, t)
  const reach = span / Math.max(1, lengthOf(path))
  const [a, b] = [pointAt(path, t - reach), pointAt(path, t + reach)]
  return Math.hypot(b.x - a.x, b.z - a.z) < 0.01 ? at : { x: at.x, z: at.z, heading: (Math.atan2(b.z - a.z, b.x - a.x) * 180) / Math.PI }
}

const lengths = new WeakMap<object, number>()
function lengthOf(path: { x: number; z: number }[]): number {
  if (!lengths.has(path)) lengths.set(path, path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - path[i]!.x, p.z - path[i]!.z), 0))
  return lengths.get(path)!
}

/** Where the car stops, and the way there from the road. */
function access(facilityId: string): { road: RoadSnap; way: Point[]; stop: Point } | null {
  const layout = parkingLayout(facilityId)
  if (!layout) return null
  return { road: layout.road, way: layout.way, stop: layout.way.at(-1)! }
}

/** Drive from a position on a road to a facility. */
export function driveFrom(start: Point, facilityId: string): JourneyLeg | null {
  const from = snapToRoad(start)
  const to = access(facilityId)
  const route = from && to && roadRoute(from, to.road)
  return route && to ? leg([...route.path, ...to.way.slice(1)], route.edgeIds, to.way) : null
}

/** Drive from one facility to another, starting in the space where the car stands. */
export function driveBetween(fromId: string, toId: string): JourneyLeg | null {
  const from = access(fromId)
  const to = access(toId)
  const route = from && to && roadRoute(from.road, to.road)
  return route && from && to ? leg([...[...from.way].reverse().slice(0, -1), ...route.path, ...to.way.slice(1)], route.edgeIds) : null
}

/** Whether a straight line passes through a building of the landmark. */
const blocked = (a: Point, b: Point, walls: Point[][]) =>
  Array.from({ length: 41 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / 40, y: a.y + ((b.y - a.y) * i) / 40 })).some((p) => walls.some((wall) => pointInPolygon(p, wall)))

/** A point just outside the main building, on the side the walker comes from, with a clear way to it. */
function entranceOf(landmarkId: string, from: Point): Point | null {
  const landmark = geoLandmarks.find((l) => l.id === landmarkId)
  if (!landmark) return null
  const main = landmark.footprint ?? landmark.buildings?.find((b) => b.osmWayId === landmark.representativeBuilding?.osmWayId)?.polygon
  if (!main) return landmark.local
  const walls = [main, ...(landmark.buildings ?? []).map((b) => b.polygon)]
  const doors = main
    .map((corner) => ({ corner, away: Math.hypot(from.x - corner.x, from.y - corner.y) || 1 }))
    .sort((a, b) => a.away - b.away)
    .map(({ corner, away }) => ({ x: corner.x + ((from.x - corner.x) / away) * 4, y: corner.y + ((from.y - corner.y) / away) * 4 }))
  return doors.find((door) => !blocked(from, door, walls)) ?? doors[0]!
}

/** Where a mapped footpath reaches the destination's own car park. */
const GATE: Record<string, { facility: string; at: Point }> = { fsktm: { facility: 'demo-faculty-a', at: { x: -728, y: 974 } } }

/**
 * Walk from a facility to a landmark. From further away it follows roads and
 * mapped footpaths, then enters through the destination's own parking area.
 */
export function walkFrom(facilityId: string, landmarkId: string): JourneyLeg | null {
  const from = access(facilityId)
  if (!from) return null
  const direct = () => {
    const door = entranceOf(landmarkId, from.stop)
    return door && leg([from.stop, door], [])
  }
  const gate = GATE[landmarkId]
  const facility = geoParking.find((p) => p.id === facilityId)
  // Parking that belongs to the destination stands beside it. The last metres are a straight, illustrative link.
  if (facility?.landmark === landmarkId) return direct()
  const goal = gate?.at ?? middleOf(landmarkId)
  const [start, end] = [snapToRoad(from.road.point, true), goal && snapToRoad(goal, true)]
  const route = start && end && roadRoute(start, end, true)
  const door = end && entranceOf(landmarkId, gate?.at ?? end.point)
  if (!route || !door) return direct()
  return leg([...[...from.way].reverse().slice(0, -1), ...route.path, door], route.edgeIds)
}

/** Middle of the main building of a landmark, where the walk ends. */
function middleOf(landmarkId: string): Point | null {
  const landmark = geoLandmarks.find((l) => l.id === landmarkId)
  if (!landmark) return null
  const main = landmark.footprint ?? landmark.buildings?.find((b) => b.osmWayId === landmark.representativeBuilding?.osmWayId)?.polygon
  if (!main) return landmark.local
  return { x: main.reduce((sum, p) => sum + p.x, 0) / main.length, y: main.reduce((sum, p) => sum + p.y, 0) / main.length }
}

const journeys = new Map<string, ScriptedJourney | null>()

/** Drive and walk for one facility and one destination. */
export function buildJourney(facilityId: string, landmarkId: string, start: Point = JOURNEY_START): ScriptedJourney | null {
  const key = [facilityId, landmarkId, start.x, start.y].join('|')
  if (!journeys.has(key)) {
    const drive = driveFrom(start, facilityId)
    const walk = walkFrom(facilityId, landmarkId)
    journeys.set(key, drive && walk ? { facilityId, landmarkId, drive, walk } : null)
  }
  return journeys.get(key)!
}

/** The demonstration on the campus page: FSKTM through Faculty zone A. */
export const buildFsktmJourney = () => buildJourney('demo-faculty-a', 'fsktm')

export function polylineLength(path: { x: number; z: number }[]): number {
  let length = 0
  for (let i = 1; i < path.length; i++) {
    length += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z)
  }
  return Math.round(length)
}

/** Position along a polyline at progress t (0..1). */
export function pointAt(path: { x: number; z: number }[], t: number): { x: number; z: number; heading: number } {
  const total = lengthOf(path)
  let target = Math.max(0, Math.min(1, t)) * total
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!
    const b = path[i]!
    const seg = Math.hypot(b.x - a.x, b.z - a.z)
    if (target <= seg || i === path.length - 1) {
      const k = seg === 0 ? 0 : target / seg
      const heading = (Math.atan2(b.z - a.z, b.x - a.x) * 180) / Math.PI
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, heading }
    }
    target -= seg
  }
  const last = path[path.length - 1]!
  return { x: last.x, z: last.z, heading: 0 }
}
