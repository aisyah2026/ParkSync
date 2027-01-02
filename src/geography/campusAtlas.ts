import { buildingMeshSpecs, parkingMeshSpecs } from './scene3d'
import { JOURNEY_START, driveBetween, driveFrom, pointAt, walkFrom, type JourneyLeg } from './demoVehicle'
import { geoLandmarks, geoNetwork, geoParking } from './geographicSelectors'
import { turnsOf } from './guidance'
import { gatewaySpot, placeView } from './sceneViews'
import { isRoad, snapToRoad, type Point } from './roadRouting'
import { parkingLayout } from './parkingGeometry'
import type { GeoNetworkEdge } from './networkTypes'

/**
 * The light version of the campus: everything the driver app, the 2D campus,
 * Director Mode and the phone need, worked out from the same mapped data and
 * the same routes as the 3D scene. `tools/campus/build.mjs` writes it to
 * `src/campus/data/geometry/world.json`, so these pages load a small file and
 * never the whole road network. A test fails when the file is out of date.
 *
 * Positions are in scene units of 13 metres: east, north and height.
 */
export const SCENE_METRES = 13

type Spot = number[]
export interface AtlasDrive { line: Spot[]; metres: number; turns: { at: number; way: 'left' | 'right'; /** Picture of the junction. */ view: string }[]; offRoad: number; /** Picture of the way in. */ view: string }
export interface AtlasWalk { line: Spot[]; metres: number; /** No mapped path all the way: part of the line is a straight link. */ illustrative: boolean; /** Picture of the last part. */ view: string }
export interface CampusAtlas {
  metresPerUnit: number
  start: Spot
  streets: Spot[][]
  /** Streets that cars use in one direction only. */
  oneWay: boolean[]
  landmarks: Record<string, Spot>
  doors: Record<string, Spot>
  areas: Record<string, { centre: Spot; outline: Spot[]; gateway: Spot }>
  /** Parking areas around each destination, nearest walk first. */
  nearby: Record<string, string[]>
  driving: Record<string, AtlasDrive>
  /** Keyed by `destinationId|areaId`. */
  walking: Record<string, AtlasWalk>
  /** The same for areas that are far from the destination, with fewer points. */
  distant: Record<string, AtlasWalk>
  /** A driver who tries two full areas before KK10. `stops` gives the share of the trip at each of them. */
  search: { line: Spot[]; metres: number; stops: Record<string, number> }
  /** From the place where a driver hears that Faculty zone A is full, to another area. */
  detours: Record<string, AtlasDrive>
  closeup: { gateway: Spot; sensors: { at: Spot }[]; focus: number; bay: Spot[] }
}

const round = (value: number) => Math.round(value * 100) / 100
const unit = (p: Point, metresUp?: number): Spot => [round(p.x / SCENE_METRES), round(p.y / SCENE_METRES), ...(metresUp === undefined ? [] : [round(metresUp / SCENE_METRES)])]
const north = (p: { x: number; z: number }): Point => ({ x: p.x, y: -p.z })
const middle = (points: Point[]): Point => ({ x: points.reduce((s, p) => s + p.x, 0) / points.length, y: points.reduce((s, p) => s + p.y, 0) / points.length })

/** Leaves out points that lie almost on the line between their neighbours. */
function simplify(line: Point[], tolerance: number): Point[] {
  if (line.length < 3) return line
  const [a, b] = [line[0]!, line.at(-1)!]
  const size = Math.hypot(b.x - a.x, b.y - a.y) || 1
  let [far, at] = [0, 0]
  line.forEach((p, i) => {
    const off = Math.hypot(b.x - a.x, b.y - a.y) < 0.01 ? Math.hypot(p.x - a.x, p.y - a.y) : Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / size
    if (off > far) { far = off; at = i }
  })
  return far <= tolerance ? [a, b] : [...simplify(line.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(line.slice(at), tolerance)]
}

/** A light line with a point at least every 18 metres, so a part behind a building can be drawn faintly. */
function light(line: Point[]): Spot[] {
  const thin = simplify(line, 0.5)
  const out: Point[] = [thin[0]!]
  for (const [i, b] of thin.slice(1).entries()) {
    const a = thin[i]!
    const parts = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 18)
    for (let k = 1; k <= parts; k++) out.push({ x: a.x + ((b.x - a.x) * k) / parts, y: a.y + ((b.y - a.y) * k) / parts })
  }
  return out.map((p) => unit(p))
}

const lineOf = (leg: JourneyLeg) => light(leg.path.map(north))

/** Campus roads joined into long streets, for the small cars of the background. */
function streets(): { line: Point[]; oneWay: boolean }[] {
  const main = new Set(['primary-road', 'secondary-road'])
  const inside = (p: Point) => p.x > -1000 && p.x < 620 && p.y > -1040 && p.y < 1330
  const roads = geoNetwork.edges.filter((e) => main.has(e.category) && isRoad(e) && !/Lebuhraya|Lorong Motosikal/.test((e as { name?: string }).name ?? '') && e.geometry.every(inside))
  const used = new Set<string>()
  const ends = (edge: GeoNetworkEdge, forward: boolean) => ({ edge, line: forward ? edge.geometry : [...edge.geometry].reverse(), to: forward ? edge.to : edge.from })
  const from = new Map<string, ReturnType<typeof ends>[]>()
  for (const edge of roads) for (const forward of edge.oneway ? [true] : [true, false]) {
    const id = forward ? edge.from : edge.to
    from.set(id, [...(from.get(id) ?? []), ends(edge, forward)])
  }
  const bearing = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
  const out: { line: Point[]; oneWay: boolean; metres: number }[] = []
  for (const first of roads) {
    if (used.has(first.id)) continue
    used.add(first.id)
    const line: Point[] = [...first.geometry]
    let oneWay = !!first.oneway
    for (let node: string | null = first.to; node !== null;) {
      const heading = bearing(line.at(-2)!, line.at(-1)!)
      const bend = (next: ReturnType<typeof ends>) => Math.abs(Math.atan2(Math.sin(bearing(next.line[0]!, next.line[1]!) - heading), Math.cos(bearing(next.line[0]!, next.line[1]!) - heading)))
      const next: ReturnType<typeof ends> | undefined = (from.get(node) ?? []).filter((n) => !used.has(n.edge.id) && bend(n) < 1).sort((a, b) => bend(a) - bend(b))[0]
      if (!next) break
      used.add(next.edge.id)
      oneWay ||= !!next.edge.oneway
      line.push(...next.line.slice(1))
      node = next.to
    }
    const metres = line.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - line[i]!.x, p.y - line[i]!.y), 0)
    if (metres > 220) out.push({ line, oneWay, metres })
  }
  return out.sort((a, b) => b.metres - a.metres).slice(0, 22)
}

/** Length of the walk in the picture of a front door. The Chancellery is tall, so it is seen from further away. */
export const walkView = (place: string) => (place === 'chancellery' ? 110 : 62)

/** Gives places that look the same from the same side one shared picture. */
type JourneyPose = ReturnType<typeof pointAt>
function sharedViews(reach: number) {
  const views: { id: string; place: JourneyPose; group: string }[] = []
  return (group: string, place: JourneyPose) => {
    const same = views.find((v) => v.group === group && Math.hypot(v.place.x - place.x, v.place.z - place.z) < reach && Math.cos(((v.place.heading - place.heading) * Math.PI) / 180) > 0.94)
    if (same) return same.id
    const id = `${group}-${views.filter((v) => v.group === group).length + 1}`
    views.push({ id, place, group })
    return id
  }
}

/** How many areas a destination offers, and the longest walk to one of them. */
const [NEAREST, FARTHEST] = [6, 2000]

/** Metres into the drive to Faculty zone A where the driver hears that it is full. */
export const DETOUR_AT = 900

export function buildAtlas(): CampusAtlas {
  const lanes = streets()
  const buildings = buildingMeshSpecs()
  const landmarks: CampusAtlas['landmarks'] = {}
  const doors: CampusAtlas['doors'] = {}
  const nearby: CampusAtlas['nearby'] = {}
  const walking: CampusAtlas['walking'] = {}
  const distant: CampusAtlas['distant'] = {}
  const doorView = sharedViews(25)
  const turnView = sharedViews(18)
  for (const { id } of geoLandmarks) {
    const own = buildings.filter((b) => b.landmarkId === id)
    const main = own.find((b) => b.isLandmarkRepresentation)
    const at = main ? middle(main.polygon.map(north)) : north(placeView(id)!.look)
    landmarks[id] = unit(at, main ? main.height + 3 : 9)
    const all = geoParking.map((p) => ({ id: p.id, leg: walkFrom(p.id, id)! })).sort((a, b) => a.leg.lengthM - b.leg.lengthM)
    const walks = all.filter(({ leg }, i) => i < NEAREST && leg.lengthM <= FARTHEST)
    for (const walk of all.slice(walks.length)) distant[`${id}|${walk.id}`] = { line: simplify(walk.leg.path.map(north), 2).map((p) => unit(p)), metres: walk.leg.lengthM, illustrative: walk.leg.edgeIds.length === 0, view: `landmark-${id}` }
    nearby[id] = walks.map((w) => w.id)
    doors[id] = unit(north(walks[0]!.leg.path.at(-1)!))
    for (const walk of walks) walking[`${id}|${walk.id}`] = { line: lineOf(walk.leg), metres: walk.leg.lengthM, illustrative: walk.leg.edgeIds.length === 0, view: doorView(`walk-${id}`, pointAt(walk.leg.path, Math.max(0.1, 1 - walkView(id) / walk.leg.lengthM))) }
  }
  const driveAs = (leg: JourneyLeg, area: string): AtlasDrive => ({ line: lineOf(leg), metres: leg.lengthM, turns: turnsOf(leg).map((t) => ({ at: Math.round(t.at), way: t.way, view: turnView('turn', pointAt(leg.path, Math.max(0, t.at - 30) / leg.lengthM)) })), offRoad: leg.offRoadM ?? 0, view: `enter-${area.replace('demo-', '')}` })
  const specs = parkingMeshSpecs()
  const areas: CampusAtlas['areas'] = {}
  const driving: CampusAtlas['driving'] = {}
  for (const spec of specs) {
    const outline = spec.boundary.map(north)
    areas[spec.facilityId] = { centre: unit(middle(outline)), outline: outline.map((p) => unit(p)), gateway: unit(north(gatewaySpot(spec)), 6.5) }
    const leg = driveFrom(JOURNEY_START, spec.facilityId)!
    driving[spec.facilityId] = driveAs(leg, spec.facilityId)
  }
  const planned = driveFrom(JOURNEY_START, 'demo-faculty-a')!
  const heard = north(pointAt(planned.path, DETOUR_AT / planned.lengthM))
  const detours = { 'demo-kk10': driveAs(driveFrom(heard, 'demo-kk10')!, 'demo-kk10') }
  const own = specs.find((s) => s.facilityId === 'demo-faculty-a')!
  const row = closeUpRow()
  return {
    metresPerUnit: SCENE_METRES,
    start: unit(snapToRoad(JOURNEY_START)!.point),
    streets: lanes.map((s) => light(s.line)),
    oneWay: lanes.map((s) => s.oneWay),
    landmarks, doors, areas, nearby, driving, walking, distant,
    search: searchTrip(),
    detours,
    closeup: {
      gateway: unit(north(gatewaySpot(own)), 6.5),
      sensors: row.stalls.map((s) => ({ at: unit(s.centre, 1) })),
      focus: row.focus,
      bay: row.stalls[row.focus]!.corners.map((p) => unit(p, 0.95)),
    },
  }
}

function searchTrip(): CampusAtlas['search'] {
  const [first, second, last] = ['demo-dtc-loop', 'demo-faculty-a', 'demo-kk10']
  const legs = [driveFrom(JOURNEY_START, first)!, driveBetween(first, second)!, driveBetween(second, last)!]
  const metres = legs.reduce((sum, l) => sum + l.lengthM, 0)
  return {
    line: legs.flatMap((l, i) => lineOf(l).slice(i ? 1 : 0)),
    metres,
    stops: { [first]: round(legs[0]!.lengthM / metres), [second]: round((legs[0]!.lengthM + legs[1]!.lengthM) / metres) },
  }
}

/** The marked spaces around the one that the guided car takes in Faculty zone A. */
export function closeUpRow() {
  const layout = parkingLayout('demo-faculty-a')!
  const own = layout.spots[layout.arrivalSpot]!
  const stalls = layout.spots.filter((s) => Math.hypot(s.centre.x - own.centre.x, s.centre.y - own.centre.y) < 14)
  return { stalls, focus: stalls.indexOf(own) }
}
