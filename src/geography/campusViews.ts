import type { Island, StillSpec } from './CampusStill'
import { closeUpRow, walkView, type CampusAtlas } from './campusAtlas'
import { drivenPath, driveFrom, JOURNEY_START, pointAt, poseAt, walkFrom } from './demoVehicle'
import { buildingMeshSpecs } from './scene3d'
import { bayView, campusView, placeView, type StillView } from './sceneViews'
import { VIEW_SLOPE } from './viewBearing'
import { surroundingBuildings } from './surroundings'
import { pointInPolygon } from './validation'

/**
 * Camera positions of all rendered campus pictures. Development only, used by
 * tools/campus/render.mjs. Every position comes from the mapped campus.
 */
type Vec = [number, number, number]
const WIDE = { width: 2400, height: 1500 }
const CLOSE = { width: 1680, height: 1050 }

function still(view: StillView, { distance = view.distance, turn = 0, slope = VIEW_SLOPE } = {}): { position: Vec; look: Vec } {
  const angle = ((view.bearing + turn) * Math.PI) / 180
  const flat = distance * 0.78
  const lift = view.lift ?? 0
  return { position: [view.look.x + Math.cos(angle) * flat, lift + flat * slope, view.look.z + Math.sin(angle) * flat], look: [view.look.x, lift, view.look.z] }
}

interface Ground { x: number; z: number }

/** Behind a traveller, looking along the way. */
function behind(at: Ground, toward: Ground, back: number, up: number, ahead = 0, lift = 1): { position: Vec; look: Vec } {
  const size = Math.hypot(toward.x - at.x, toward.z - at.z) || 1
  const [dx, dz] = [(toward.x - at.x) / size, (toward.z - at.z) / size]
  return { position: [at.x - dx * back, up, at.z - dz * back], look: [toward.x + dx * ahead, lift, toward.z + dz * ahead] }
}

const walls = () => [
  ...buildingMeshSpecs().map((b) => ({ height: b.height + 3, polygon: b.polygon })),
  ...surroundingBuildings().map((b) => ({ height: b.floors * 3.6 + 4, polygon: b.polygon })),
].map((b) => ({ height: b.height, outline: b.polygon.map((q) => ({ x: q.x, y: q.z })) }))
let known: ReturnType<typeof walls> | null = null
const inside = (p: Vec) => (known ??= walls()).some((b) => b.height > p[1] && pointInPolygon({ x: p[0], y: p[2] }, b.outline))

/** How much of the sight line, and of the space beside the camera, is taken by buildings. */
function blocked({ position, look }: { position: Vec; look: Vec }): number {
  const size = Math.hypot(look[0] - position[0], look[2] - position[2]) || 1
  const side = [-(look[2] - position[2]) / size, (look[0] - position[0]) / size] as const
  let count = 0
  for (const t of [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) for (const s of t < 0.5 ? [0, -7, 7] : [0]) {
    if (inside([position[0] + (look[0] - position[0]) * t + side[0] * s, position[1] + (look[1] - position[1]) * t, position[2] + (look[2] - position[2]) * t + side[1] * s])) count += s === 0 ? 4 : 1
  }
  return count
}

/** The same view from closer by, from lower down or from higher up, when a building would be in the way. */
function clear(make: (back: number, up: number) => { position: Vec; look: Vec }, back: number, up: number) {
  let best = make(back, up)
  let low = blocked(best)
  for (const nearer of [1, 0.7, 0.45, 0.2]) for (const lower of [1, 0.75, 0.5, 1.6, 2.4]) {
    const shot = make(back * nearer, Math.max(5, up * lower))
    const score = blocked(shot) + (1 - nearer) + Math.abs(1 - lower)
    if (score < low - 0.01) { best = shot; low = score }
  }
  return best
}

/** Middle of the nine landmarks, seen from the east-north-east, so that the long campus fills a wide picture. */
export const MAP = { width: 3600, height: 2700 }
const FAR = { ...WIDE, fov: 34, haze: [1.05, 2.1] as [number, number] }

export function campusViews(atlas: CampusAtlas): StillSpec[] {
  const views: StillSpec[] = []
  const overview = still(campusView(), { slope: 0.95 })
  const aerial = still({ ...campusView(), look: { x: 10, z: -400 } }, { distance: 2900, slope: 0.5 })
  views.push({ id: 'overview', ...FAR, ...overview, trees: 0.5 }, { id: 'overview-bare', ...FAR, ...overview, trees: 0 })
  views.push({ id: 'aerial', ...FAR, ...aerial, trees: 0.6 })
  // From far away with a narrow lens, which keeps the scale of the map almost even.
  views.push({ id: 'isometric', ...MAP, fov: 11.2, ...still({ look: { x: -185, z: -395 }, distance: 7900, bearing: campusView().bearing }, { slope: 1.35 }), trees: 0.35, haze: [3, 4] })
  for (const id of Object.keys(atlas.landmarks)) {
    const view = placeView(id)!
    views.push({ id: `landmark-${id}`, ...CLOSE, fov: 40, ...still(view, { distance: Math.max(150, view.distance * (view.distance > 400 ? 0.56 : 0.66)) }) })
  }
  for (const id of Object.keys(atlas.areas)) {
    const view = placeView(id)!
    views.push({ id: `area-${id.replace('demo-', '')}`, ...CLOSE, fov: 40, ...still(view, { distance: view.distance * 0.6, slope: id === 'demo-moto-central' ? 1.5 : VIEW_SLOPE }) })
  }
  const zone = placeView('demo-faculty-a')!
  views.push({ id: 'area-faculty-a-full', ...CLOSE, fov: 40, ...still(zone, { distance: zone.distance * 0.6 }), occupied: { 'demo-faculty-a': 80 } })

  // The guided car on its way to Faculty zone A, and the road from the driver's seat.
  const drive = driveFrom(JOURNEY_START, 'demo-faculty-a')!
  const path = drivenPath(drive)
  const at = (metres: number) => poseAt(path, metres / drive.lengthM)
  const car = at(FOLLOW_AT)
  views.push({ id: 'follow', ...CLOSE, fov: 40, ...behind(car, at(FOLLOW_AT + 14), 36, 19, 0), cars: [{ ...car, colour: '#2f6fe0' }] })
  views.push({ id: 'street', ...CLOSE, fov: 48, ...behind(at(STREET_AT), at(STREET_AT + 40), 4, 7, 10, 3) })

  // One marked space of Faculty zone A with its sensor.
  const row = closeUpRow()
  const space = row.stalls[row.focus]!
  const [a, , , d] = space.corners
  const size = Math.hypot(d!.x - a!.x, d!.y - a!.y)
  const view = bayView('demo-faculty-a')!
  const angle = (view.bearing * Math.PI) / 180
  // Seen from the open lane, along the direction of the space that faces the usual camera.
  const way = { x: (d!.x - a!.x) / size, z: -(d!.y - a!.y) / size }
  const side = way.x * Math.cos(angle) + way.z * Math.sin(angle) > 0 ? 1 : -1
  const centre = { x: space.centre.x, z: -space.centre.y }
  const eye = (back: number, across: number, up: number): { position: Vec; look: Vec } => ({ position: [centre.x + way.x * side * back - way.z * side * across, up, centre.z + way.z * side * back + way.x * side * across], look: [centre.x, 1, centre.z] })
  const sensors = row.stalls.map((s) => ({ x: s.centre.x, z: -s.centre.y }))
  const heading = (Math.atan2(-way.z * side, -way.x * side) * 180) / Math.PI
  const parked = [{ ...centre, heading, colour: '#ef476f' }]
  const bay = { ...CLOSE, fov: 38, ...eye(17, 7, 12), sensors, taken: 'demo-faculty-a' }
  const sensor = { ...CLOSE, fov: 38, ...eye(9.5, 3.4, 6.2), sensors, taken: 'demo-faculty-a' }
  views.push({ id: 'bay', ...bay }, { id: 'bay-car', ...bay, cars: parked }, { id: 'sensor', ...sensor }, { id: 'sensor-car', ...sensor, cars: parked })

  views.push(...guideViews(atlas), ...islandViews(atlas))
  return views
}

/** Metres along the drive to Faculty zone A where the two road views are. */
export const FOLLOW_AT = 560
export const STREET_AT = 880

/** Road views for the directions of the driver app: every turn, every entrance and every front door. */
function guideViews(atlas: CampusAtlas): StillSpec[] {
  const out = new Map<string, StillSpec>()
  const shape = { ...CLOSE, fov: 46 }
  const add = (id: string, make: () => Omit<StillSpec, 'id' | 'width' | 'height' | 'fov'>) => { if (!out.has(id)) out.set(id, { ...shape, id, ...make() }) }
  for (const [id, drive] of Object.entries(atlas.driving)) {
    const leg = driveFrom(JOURNEY_START, id)!
    const at = (metres: number) => pointAt(leg.path, Math.max(0, metres) / leg.lengthM)
    for (const turn of drive.turns) add(turn.view, () => clear((back, up) => behind(at(turn.at - 30), at(turn.at), back, up, 4, 0), 20, 15))
    const gate = leg.lengthM - (leg.offRoadM ?? 0)
    const end = at(leg.lengthM)
    const middle = { x: (at(gate).x + end.x) / 2, z: (at(gate).z + end.z) / 2 }
    add(drive.view, () => ({ ...clear((back, up) => behind(at(gate - 34), middle, back, up, 0, 0), 16, 19), taken: id }))
  }
  for (const [key, walk] of Object.entries(atlas.walking)) {
    const [place, area] = key.split('|') as [string, string]
    const leg = walkFrom(area, place)!
    const near = Math.min(walkView(place), leg.lengthM * 0.9)
    const from = pointAt(leg.path, 1 - near / leg.lengthM)
    add(walk.view, () => clear((back, up) => behind(from, pointAt(leg.path, 1), back, up, 8, place === 'chancellery' ? 14 : 4), near < 40 ? 30 : 20, near < 40 ? 17 : 14))
  }
  return [...out.values()]
}

const BASE = { rim: 2.2, height: 6, colours: ['#ffffff', '#d5e1f6'] as [string, string] }

/** A piece of the campus on a base, seen like a drawing: from far away through a narrow lens. */
function islandView(id: string, island: Omit<Island, 'corner' | 'base'> & Partial<Island>, size: { width: number; height: number }, { turn = 45, zoom = 1, lift = 0, slope = 0.72 } = {}): StillSpec {
  const angle = ((island.bearing + turn) * Math.PI) / 180
  const reach = island.half[0] * Math.abs(Math.sin((turn * Math.PI) / 180)) + island.half[1] * Math.abs(Math.cos((turn * Math.PI) / 180))
  const fov = 9
  const distance = (reach * 1.09 * (size.height / size.width)) / Math.tan((fov * Math.PI) / 360) / zoom
  const flat = distance / Math.hypot(1, slope)
  return {
    id: `island-${id}`, ...size, fov, haze: [5, 9],
    position: [island.x + Math.cos(angle) * flat, lift + flat * slope, island.z + Math.sin(angle) * flat], look: [island.x, lift, island.z],
    island: { corner: 9, base: BASE, ...island },
  }
}

/** Parking areas and landmarks as separate miniatures, and the pictures of the landing page. */
function islandViews(atlas: CampusAtlas): StillSpec[] {
  const views: StillSpec[] = landingViews()
  const card = { width: 1100, height: 777 }
  const metres = (p: number[]) => ({ x: p[0]! * 13, z: -p[1]! * 13 })
  for (const [id, area] of Object.entries(atlas.areas)) {
    const at = metres(area.centre)
    const reach = Math.max(...area.outline.map((p) => Math.hypot(metres(p).x - at.x, metres(p).z - at.z)))
    const half = Math.max(id.includes('moto') ? 30 : 42, reach + 14)
    const view = placeView(id)!
    views.push(islandView(`area-${id.replace('demo-', '')}`, { ...at, half: [half, half], bearing: view.bearing - 45, corner: half * 0.16, base: { ...BASE, rim: half * 0.03, height: half * 0.085 } }, card, { lift: half * 0.05 }))
  }
  for (const id of Object.keys(atlas.landmarks)) {
    const view = placeView(id)!
    const half = Math.min(150, Math.max(58, view.distance / 3.6))
    views.push(islandView(`place-${id}`, { ...view.look, half: [half, half], bearing: view.bearing - 45, corner: half * 0.16, base: { ...BASE, rim: half * 0.03, height: half * 0.085 } }, card, { lift: id === 'chancellery' ? 9 : half * 0.03, zoom: id === 'chancellery' ? 0.92 : 1 }))
  }
  return views
}

/** FSKTM with Faculty zone A, the last stretch of the drive lying on a phone, and the Chancellery with its neighbours. */
function landingViews(): StillSpec[] {
  const zone = placeView('demo-faculty-a')!
  const phone = { rim: 7, height: 15, colours: ['#27406f', '#5f83c9'] as [string, string] }
  return [
    islandView('campus-diorama', { x: -735, z: -925, half: [118, 118], bearing: zone.bearing - 45, corner: 20, base: { rim: 4, height: 10, colours: BASE.colours } }, { width: 2000, height: 1300 }, { lift: 3 }),
    islandView('parking-court', { ...zone.look, half: [66, 66], bearing: zone.bearing - 45, corner: 11, base: { rim: 2.4, height: 6, colours: BASE.colours } }, { width: 1700, height: 1180 }, { lift: 3 }),
    islandView('hero-phone-campus', { x: -722, z: -800, half: [228, 112], bearing: -98, corner: 26, base: phone }, { width: 2200, height: 1420 }, { turn: 135, zoom: 0.97 }),
    islandView('campus-skyline', { x: 10, z: -20, half: [215, 80], bearing: placeView('chancellery')!.bearing + 90, corner: 4, base: null }, { width: 2400, height: 720 }, { turn: -90, slope: 0.09, lift: 26, zoom: 1.12 }),
  ]
}
