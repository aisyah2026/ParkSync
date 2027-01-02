/**
 * Campus coordinate system (Phase 7A §6).
 *
 * Raw geographic coordinates (WGS84 latitude/longitude, as supplied by
 * OpenStreetMap) are PRESERVED as the source of truth. For the future 3D
 * environment and distance maths, every position is projected into a local
 * planar coordinate system in metres:
 *
 * - Reference origin (0,0): the main UM Chancellery building
 *   (Bangunan Canseleri), 3.120306° N, 101.657306° E — a stable, central,
 *   well-mapped primary landmark. Documented as CAMPUS_ORIGIN.
 * - Projection: local equirectangular approximation, accurate to
 *   centimetres at campus scale (~2 km):
 *       x = (lon - lon0) * π/180 * R * cos(lat0)
 *       y = (lat - lat0) * π/180 * R
 *   with R = 6371008.8 m (OSM's mean Earth radius) and lat0/lon0 the origin.
 *   x grows EAST, y grows NORTH. This is a documented approximation that is
 *   exact at the origin latitude; distortion across the campus extent is
 *   < 0.05% (see validateCoordinateSystem tests).
 * - Three.js mapping (Phase 7B contract): the 3D world is XZ-grounded —
 *   worldX = local x (east), worldZ = -local y (north points towards -Z,
 *   the Three.js camera convention of looking "down" the +Z axis from a
 *   south-placed camera), worldY = height above ground. A fixed scale of
 *   1 world unit = 1 metre keeps distances meaningful; scenes that need a
 *   smaller numeric range divide by an explicit SCENE_METRES_PER_UNIT
 *   constant rather than rescaling the geography.
 *
 * Precision: IEEE-754 doubles throughout; round-trip local→geographic is
 * asserted to stay within 1e-9 degrees (~0.1 mm) in tests.
 */

/** Mean Earth radius in metres (OSM convention). */
const EARTH_RADIUS_M = 6371008.8

/**
 * Campus reference origin: Bangunan Canseleri (UM Chancellery), a primary
 * landmark mapped in OSM (way 754193158). Documented in
 * reports/7a-evidence/geo-foundation-report.md.
 */
export const CAMPUS_ORIGIN = {
  /** Human-readable name of the reference origin. */
  name: 'Bangunan Canseleri (UM Chancellery)',
  /** WGS84 latitude of the origin, degrees north. */
  lat: 3.120306,
  /** WGS84 longitude of the origin, degrees east. */
  lon: 101.657306,
} as const

const RADIANS = Math.PI / 180

/** Metres per degree of longitude at the origin latitude (constant, campus-local). */
export const METRES_PER_DEGREE_LON = EARTH_RADIUS_M * RADIANS * Math.cos(CAMPUS_ORIGIN.lat * RADIANS)

/** Metres per degree of latitude (constant, campus-local). */
export const METRES_PER_DEGREE_LAT = EARTH_RADIUS_M * RADIANS

export interface GeographicPoint {
  /** Degrees north (WGS84). */
  readonly lat: number
  /** Degrees east (WGS84). */
  readonly lon: number
}

export interface LocalPoint {
  /** Metres east of the campus origin. */
  readonly x: number
  /** Metres north of the campus origin. */
  readonly y: number
}

/** Geographic → local metres (eastings/northings from CAMPUS_ORIGIN). */
export function geographicToLocal(point: GeographicPoint): LocalPoint {
  return {
    x: (point.lon - CAMPUS_ORIGIN.lon) * METRES_PER_DEGREE_LON,
    y: (point.lat - CAMPUS_ORIGIN.lat) * METRES_PER_DEGREE_LAT,
  }
}

/** Local metres → geographic (round-trips through geographicToLocal). */
export function localToGeographic(point: LocalPoint): GeographicPoint {
  return {
    lon: CAMPUS_ORIGIN.lon + point.x / METRES_PER_DEGREE_LON,
    lat: CAMPUS_ORIGIN.lat + point.y / METRES_PER_DEGREE_LAT,
  }
}

/** Great-circle distance in metres (haversine) — used to validate the planar approximation and for genuine geo distances. */
export function geographicDistance(a: GeographicPoint, b: GeographicPoint): number {
  const dLat = (b.lat - a.lat) * RADIANS
  const dLon = (b.lon - a.lon) * RADIANS
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RADIANS) * Math.cos(b.lat * RADIANS) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(s))
}

/** Planar distance in metres between two local points. */
export function localDistance(a: LocalPoint, b: LocalPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/**
 * Three.js world coordinates (Phase 7B contract). Ground plane is XZ:
 * worldX = east metres, worldZ = -north metres (north towards -Z), worldY =
 * height above ground. Optional scene scale for rendering (default 1 unit = 1 m).
 */
export interface WorldPoint {
  readonly x: number
  readonly y: number
  readonly z: number
}

/** Local metres → Three.js world coordinates. */
export function localToWorld(point: LocalPoint, height = 0, sceneMetresPerUnit = 1): WorldPoint {
  return {
    x: point.x / sceneMetresPerUnit,
    y: height / sceneMetresPerUnit,
    z: -point.y / sceneMetresPerUnit,
  }
}

/** Three.js world coordinates → local metres (inverse of localToWorld). */
export function worldToLocal(point: WorldPoint, sceneMetresPerUnit = 1): LocalPoint {
  return {
    x: point.x * sceneMetresPerUnit,
    y: -point.z * sceneMetresPerUnit,
  }
}
