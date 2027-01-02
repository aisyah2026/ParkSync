import { surroundingBuildings, waterAreas } from './surroundings'
import type { LocalPoint } from './coordinateTransforms'
import { geoLandmarks, geoParking, geoNetwork } from './geographicSelectors'
import { localToWorld } from './coordinateTransforms'
import { parkingLayout } from './parkingGeometry'

/**
 * 3D scene data assembly (Phase 7B.1 §4): converts the processed geography
 * into renderable Three.js geometry inputs. All positions flow through the
 * documented coordinate transform (local metres → world XZ, north = −Z).
 * Never mutates the canonical simulation state — availability labels are
 * read from the simulation store projection at render time.
 */

export interface BuildingMeshSpec {
  /** Stable key (landmark id + OSM way id) preventing duplicate meshes. */
  readonly key: string
  readonly name: string
  /** Footprint polygon in world coordinates (XZ ground plane). */
  readonly polygon: { x: number; z: number }[]
  /** Extrusion height in metres. */
  readonly height: number
  /** Subtle colour variation for the miniature look. */
  readonly colour: string
  /** The landmark this building belongs to / represents. */
  readonly landmarkId: string
  /** True when this mesh is THE representative model of a landmark. */
  readonly isLandmarkRepresentation: boolean
  /** Source-reported levels or estimated storeys. */
  readonly levels: number
  readonly verified: boolean
  /** Architectural style for procedural hero geometry. */
  readonly style: ArchitecturalStyle
  readonly accent: string
  readonly wall: string
  readonly roof: string
}

export interface RoadMeshSpec {
  readonly key: string
  readonly path: { x: number; z: number }[]
  readonly width: number
  readonly colour: string
  readonly category: string
}

export interface ParkingMeshSpec {
  readonly key: string
  readonly facilityId: string
  readonly name: string
  readonly boundary: { x: number; z: number }[]
  readonly colour: string
  readonly verified: boolean
  readonly markings: { colour: 'yellow' | 'white'; kind: 'bays' | 'crossing' }[]
  readonly environmentApplied: boolean
  /** The outline is a stand-in rectangle, because no mapped outline exists. */
  readonly illustrative: boolean
  /** Corners of the marked spaces. Empty for areas that only have a total. */
  readonly stalls: { x: number; z: number }[][]
  /** Places where cars are drawn. Without `stalls` they are plain rows, not bays. */
  readonly spots: { x: number; z: number }[][]
  /** The place a guided car takes, or -1. It is the last one to fill. */
  readonly arrivalSpot: number
  readonly motorcycle: boolean
  /** Illustrative link from the mapped road to the parking area. */
  readonly access: { x: number; z: number }[]
}

export interface LandmarkMarkerSpec {
  readonly id: string
  readonly name: string
  readonly shortName: string
  readonly world: { x: number; y: number; z: number }
  readonly priority: 'primary' | 'secondary'
  readonly siteBoundary: { x: number; z: number }[] | null
}

const PALETTE = {
  massing: ['#f4f1ea', '#eef0f4', '#f7f3ec', '#eceff3', '#f2efe7', '#e8ecf2'],
  roof: '#c9d4e4',
  primaryBuilding: '#e6ebf4',
  ground: '#b4dfb4',
  grass: '#bfe5bc',
  site: '#c9eac4',
  lake: '#9fd0f2',
  road: '#b3bfe0',
  serviceRoad: '#c0cae6',
  path: '#e4e6f2',
  kerb: '#f1f5fd',
  marking: '#ffffff',
  /** Yellow bay lines and raised yellow crossings, as in the reference photos. */
  bayLine: '#f7d777',
  crossing: '#f8e2a8',
  parkingSurface: '#7d89b2',
  parkingBoundary: { A: '#2f8a57', B: '#c2912b', C: '#c26b1d' },
  siteBoundary: '#a4b978',
}

/**
 * Per-landmark architectural style (Sprint 1 PRIORITY 1): drives procedural
 * hero geometry in CampusScene3D. Derived from the photographic reference
 * register (groups 1-14); positions stay geographically informed.
 */
export type ArchitecturalStyle =
  | 'fsktm' | 'umcentral-hub' | 'dtc' | 'chancellery'
  | 'sports' | 'hospital' | 'residential' | 'residential-sign' | 'law-brick'
  | 'generic'

export const ARCHITECTURE_STYLES: Record<string, { style: ArchitecturalStyle; accent: string; wall: string; roof: string; label: string }> = {
  fsktm: { style: 'fsktm', accent: '#9b59b6', wall: '#f5f2fa', roof: '#b04a6c', label: 'White FSKTM blocks with purple fascias and glazed entrance bays' },
  umcentral: { style: 'umcentral-hub', accent: '#2e6fce', wall: '#eef2f8', roof: '#2e6fce', label: 'Blue-roofed interchange shelters with yellow/blue supports' },
  dtc: { style: 'dtc', accent: '#c9c4ba', wall: '#d8d3c8', roof: '#b3ada1', label: 'Brutalist concrete hall with broad horizontal roof' },
  chancellery: { style: 'chancellery', accent: '#3aa8b8', wall: '#f4f7f9', roof: '#d8e2e8', label: 'White block with a blue-framed pointed arch and teal window bands' },
  sports: { style: 'sports', accent: '#3f74c9', wall: '#f3f4f6', roof: '#3f74c9', label: 'Low white halls with a blue metal edge' },
  ppum: { style: 'hospital', accent: '#c0392b', wall: '#e8eaee', roof: '#c0392b', label: 'Long ward block, tower with red roof wings, low base with blue roofs' },
  kk10: { style: 'residential', accent: '#d9c68a', wall: '#f2ecd8', roof: '#7d94b8', label: 'Cream blocks with dark timber balconies and brown roofs' },
  kk2: { style: 'residential-sign', accent: '#d9c68a', wall: '#f4f1e4', roof: '#7d94b8', label: 'Residential blocks with entrance monument' },
  law: { style: 'law-brick', accent: '#8d4a2f', wall: '#e2d3c4', roof: '#8d5a3a', label: 'Brick facades with tiled pitched roofs' },
}

/**
 * Sprint-2 attachment points (PRIORITY 5): stable world-coordinate interfaces
 * for animation systems. Positions come from the geographic transform; nothing
 * here animates yet.
 */
export interface Sprint2Attachment {
  readonly kind: 'vehicle-lane' | 'parking-event' | 'navigation-route' | 'iot-sensor' | 'cinematic-camera'
  readonly facilityOrLandmarkId: string
  readonly path?: { x: number; z: number }[]
  readonly world: { x: number; y: number; z: number }
}

/** Vehicle lanes follow the road network centre-lines (primary + secondary). */
export function vehicleLaneAttachments(): Sprint2Attachment[] {
  return geoNetwork.edges
    .filter((e) => e.category === 'primary-road' || e.category === 'secondary-road')
    .map((e) => ({
      kind: 'vehicle-lane' as const,
      facilityOrLandmarkId: e.id,
      path: e.geometry.map((p) => ({ x: p.x, z: -p.y })),
      world: localToWorld(e.geometry[0]!, 0),
    }))
}

/** Parking arrival/departure event anchors at each facility centroid. */
export function parkingEventAttachments(): Sprint2Attachment[] {
  return geoParking.map((p) => ({
    kind: 'parking-event' as const,
    facilityOrLandmarkId: p.id,
    world: localToWorld(p.local, 0),
  }))
}

/** Navigation route overlay anchors from landmark to its parking. */
export function navigationRouteAttachments(): Sprint2Attachment[] {
  return geoParking.map((p) => {
    const l = geoLandmarks.find((x) => x.id === p.landmark)
    return {
      kind: 'navigation-route' as const,
      facilityOrLandmarkId: p.id,
      path: l ? [{ x: p.local.x, z: -p.local.y }, { x: l.local.x, z: -l.local.y }] : [{ x: p.local.x, z: -p.local.y }],
      world: localToWorld(p.local, 0),
    }
  })
}

/** IoT sensor visualisation anchors at each bay-level facility entrance. */
export function iotSensorAttachments(): Sprint2Attachment[] {
  return geoLandmarks
    .filter((l) => ['fsktm', 'kk10', 'kk2', 'chancellery', 'dtc'].includes(l.id))
    .map((l) => ({ kind: 'iot-sensor' as const, facilityOrLandmarkId: l.id, world: localToWorld(l.local, 4) }))
}

/** Cinematic camera keyframes: the nine landmark + two composition shots. */
export function cinematicCameraAttachments(): Sprint2Attachment[] {
  const keys: Sprint2Attachment[] = geoLandmarks.map((l) => ({ kind: 'cinematic-camera' as const, facilityOrLandmarkId: l.id, world: localToWorld(l.local, 0) }))
  keys.push({ kind: 'cinematic-camera' as const, facilityOrLandmarkId: 'chancellery-lake' as string, world: localToWorld(geoLandmarks.find((l) => l.id === 'chancellery')!.local, 0) })
  return keys
}

/** Rough per-storey height for source-reported levels; illustrative for estimated ones. */
const METRES_PER_LEVEL = 3.2

function estimateHeight(levelsTag: string | undefined, polygon: { x: number; z: number }[], isRepresentative: boolean): number {
  if (levelsTag && Number.isFinite(Number(levelsTag)) && Number(levelsTag) > 0) {
    return Math.max(4, Number(levelsTag) * METRES_PER_LEVEL)
  }
  // Illustrative estimate: bigger footprints get more storeys (min 2, max 8).
  const area = polygonArea(polygon)
  const storeys = Math.max(2, Math.min(8, Math.round(Math.sqrt(area) / 9)))
  void isRepresentative
  return storeys * METRES_PER_LEVEL
}

export function polygonArea(polygon: { x: number; z: number }[]): number {
  let area = 0
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    area += (polygon[j]!.x - polygon[i]!.x) * (polygon[j]!.z + polygon[i]!.z)
  }
  return Math.abs(area / 2)
}

/** Storeys that the source reports for single-building landmarks, kept in their notes. */
const SOURCE_LEVELS: Record<string, string> = { chancellery: '10', dtc: '3' }

/**
 * The three mapped bus shelters of UM Central stand in one line on a paved
 * strip between two roads. The strip itself is illustrative.
 */
export const UM_CENTRAL_HUB = { at: { x: -409.6, z: -84.9 }, u: { x: 0, z: 1 }, length: 50, width: 8.6 }

/** The KK10 car park is also listed among the KK10 buildings. It is a parking surface, so no block stands on it. */
const isMappedParking = (polygon: LocalPoint[]) =>
  geoParking.some((p) => p.boundary?.length === polygon.length && p.boundary.every((q, i) => q.x === polygon[i]!.x && q.y === polygon[i]!.y))

/** Collect every building mesh across the nine landmarks (deduplicated). */
export function buildingMeshSpecs(): BuildingMeshSpec[] {
  const meshes: BuildingMeshSpec[] = []
  const seenKeys = new Set<string>()
  for (const landmark of geoLandmarks) {
    const push = (key: string, name: string, polygon: { x: number; z: number }[], levelsTag: string | undefined, verified: boolean, isRep: boolean) => {
      if (polygon.length < 3 || seenKeys.has(key)) return
      seenKeys.add(key)
      const styleInfo = ARCHITECTURE_STYLES[landmark.id] ?? { style: 'generic' as ArchitecturalStyle, accent: '#8898ab', wall: '#eef1f5', roof: '#b7c4d9', label: '' }
      meshes.push({
        key,
        name,
        polygon,
        height: estimateHeight(levelsTag, polygon, isRep),
        colour: isRep ? styleInfo.wall : PALETTE.massing[meshes.length % PALETTE.massing.length]!,
        landmarkId: landmark.id,
        isLandmarkRepresentation: isRep,
        levels: Number(levelsTag) || 0,
        verified,
        style: styleInfo.style,
        accent: styleInfo.accent,
        wall: styleInfo.wall,
        roof: styleInfo.roof,
      })
    }
    // Single-building landmarks: the footprint IS the building.
    if (landmark.footprint) {
      const world = landmark.footprint.map((p) => ({ x: p.x, z: -p.y }))
      push(`${landmark.id}:main:${(landmark as { source?: { id?: number } }).source?.id ?? 'main'}`, landmark.name, world, SOURCE_LEVELS[landmark.id], true, true)
    }
    // Institutional sites: individual buildings only (never the site boundary).
    for (const b of landmark.buildings ?? []) {
      if (isMappedParking(b.polygon)) continue
      const world = b.polygon.map((p) => ({ x: p.x, z: -p.y }))
      push(`${landmark.id}:${b.osmWayId}`, b.name, world, b.buildingLevels, b.verified, b.osmWayId === landmark.representativeBuilding?.osmWayId)
    }
  }
  // FSKTM Block B with its curved lecture wing. The first map extract had no outline of them.
  for (const part of surroundingBuildings().filter((b) => b.kind === 'fsktm')) {
    const style = ARCHITECTURE_STYLES.fsktm!
    meshes.push({
      key: `fsktm:wing-${part.index}`, name: 'FSKTM Block B', polygon: part.polygon, height: part.floors * METRES_PER_LEVEL, colour: style.wall, landmarkId: 'fsktm', isLandmarkRepresentation: false,
      levels: part.floorsMapped ? part.floors : 0, verified: true, style: style.style, accent: style.accent, wall: style.wall, roof: style.roof,
    })
  }
  return meshes
}

/** Road meshes: category-driven widths and colours. */
export function roadMeshSpecs(): RoadMeshSpec[] {
  const specs: RoadMeshSpec[] = []
  for (const edge of geoNetwork.edges) {
    const width = edge.category === 'primary-road' ? 9 : edge.category === 'secondary-road' ? 6.5 : edge.category === 'service-road' ? 4.5 : 2.4
    const colour = edge.category === 'primary-road' || edge.category === 'secondary-road' ? PALETTE.road : edge.category === 'service-road' ? PALETTE.serviceRoad : PALETTE.path
    specs.push({
      key: edge.id,
      path: edge.geometry.map((p) => ({ x: p.x, z: -p.y })),
      width,
      colour,
      category: edge.category,
    })
  }
  return specs
}

/** Parking surfaces for all thirteen facilities, with an illustrative outline where none is mapped. */
export function parkingMeshSpecs(): ParkingMeshSpec[] {
  const world = (p: LocalPoint) => ({ x: p.x, z: -p.y })
  return geoParking.map((facility) => {
    const layout = parkingLayout(facility.id)
    return {
      key: `parking:${facility.id}`,
      facilityId: facility.id,
      name: facility.name,
      boundary: (layout?.outline ?? facility.boundary ?? [facility.local]).map(world),
      colour: PALETTE.parkingSurface,
      verified: facility.verification === 'A',
      markings: facility.verification === 'A' ? [{ colour: 'white' as const, kind: 'bays' as const }] : [{ colour: 'yellow' as const, kind: 'bays' as const }],
      environmentApplied: ['demo-sports', 'demo-faculty-a', 'demo-moto-fsktm', 'demo-law', 'demo-chancellery-court'].includes(facility.id),
      illustrative: layout?.illustrative ?? true,
      stalls: (layout?.stalls ?? []).map((stall) => stall.corners.map(world)),
      spots: (layout?.spots ?? []).map((spot) => spot.corners.map(world)),
      arrivalSpot: layout?.arrivalSpot ?? -1,
      motorcycle: facility.parkingType === 'motorcycle',
      access: layout && layout.entrance !== layout.road.point ? [layout.road.point, layout.entrance].map(world) : [],
    }
  })
}

/** Landmark markers with site boundaries as ground outlines. */
export function landmarkMarkerSpecs(): LandmarkMarkerSpec[] {
  return geoLandmarks.map((landmark) => ({
    id: landmark.id,
    name: landmark.name,
    shortName: landmark.shortName,
    world: localToWorld(landmark.local, 0),
    priority: landmark.priority,
    siteBoundary: landmark.siteBoundary ? landmark.siteBoundary.map((p) => ({ x: p.x, z: -p.y })) : null,
  }))
}

/** Tasik Varsiti, the mapped lake beside the Chancellery. */
export function lakeSpec(): { x: number; z: number }[] {
  return waterAreas().reduce((best, w) => (Math.hypot(w.centre.x - 41, w.centre.z - 117) < Math.hypot(best.centre.x - 41, best.centre.z - 117) ? w : best)).polygon
}

/** Greenery patches: illustrative soft-green circles around the campus. */
export function greenerySpecs(): { x: number; z: number; r: number }[] {
  const patches: { x: number; z: number; r: number }[] = []
  // A handful of landscaped areas derived from landmark surroundings.
  const centres: { lat: number; lon: number; r: number }[] = [
    { lat: 3.1195, lon: 101.6590, r: 110 }, // Varsiti Green
    { lat: 3.1292, lon: 101.6560, r: 130 }, // KK10 gardens
    { lat: 3.1249, lon: 101.6505, r: 90 },  // Laman Pidato
    { lat: 3.1150, lon: 101.6555, r: 80 },  // engineering green
    { lat: 3.1210, lon: 101.6525, r: 70 },  // library green
  ]
  for (const c of centres) {
    const local = geographicToLocalSafe(c)
    patches.push({ x: local.x, z: -local.y, r: c.r })
  }
  return patches
}

function geographicToLocalSafe(point: { lat: number; lon: number }): LocalPoint {
  const R = 6371008.8
  const rad = Math.PI / 180
  return {
    x: (point.lon - 101.657306) * rad * R * Math.cos(3.120306 * rad),
    y: (point.lat - 3.120306) * rad * R,
  }
}

/** Campus ground extent (world XZ): covers every node plus margin. */
export function groundExtent(): { minX: number; minZ: number; width: number; depth: number; centreX: number; centreZ: number } {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (const n of geoNetwork.nodes) {
    minX = Math.min(minX, n.local.x)
    maxX = Math.max(maxX, n.local.x)
    minZ = Math.min(minZ, -n.local.y)
    maxZ = Math.max(maxZ, -n.local.y)
  }
  for (const l of geoLandmarks) {
    minX = Math.min(minX, l.local.x)
    maxX = Math.max(maxX, l.local.x)
    minZ = Math.min(minZ, -l.local.y)
    maxZ = Math.max(maxZ, -l.local.y)
  }
  const margin = 200
  return {
    minX: minX - margin,
    minZ: minZ - margin,
    width: maxX - minX + margin * 2,
    depth: maxZ - minZ + margin * 2,
    centreX: (minX + maxX) / 2,
    centreZ: (minZ + maxZ) / 2,
  }
}

export { PALETTE }
