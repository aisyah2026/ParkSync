import type { LocalPoint, GeographicPoint } from './coordinateTransforms'

/**
 * Geographical data layer types (Phase 7A §7). Raw OSM extracts stay in
 * reports/; the application consumes only these processed datasets. All
 * identifiers match the approved simulation ids exactly.
 */

export type VerificationClass = 'A' | 'B' | 'C'
/** A = verified from a reliable source (OSM-mapped); B = estimated from references; C = illustrative placement needing confirmation. */

export type ModellingPriority = 'primary' | 'secondary'

export interface GeoLandmark {
  id: 'chancellery' | 'dtc' | 'umcentral' | 'fsktm' | 'kk10' | 'kk2' | 'ppum' | 'sports' | 'law'
  name: string
  shortName: string
  lat: number
  lon: number
  local: LocalPoint
  source: { type: string; id: number; name: string }
  /** Institutional/site boundary polygon in local metres (amenity=university,
   *  student_accommodation, college, leisure=sports_centre grounds). NEVER to
   *  be extruded as a building (7A.2 §1). */
  siteBoundary?: LocalPoint[]
  /** Individual OSM building=* polygons inside the site. */
  buildings?: { name: string; osmWayId: number; buildingLevels?: string; verified: boolean; polygon: LocalPoint[] }[]
  /** Representative architectural model basis for Phase 7B (a real building
   *  polygon, or an explicitly unverified illustrative-massing note). */
  representativeBuilding?: { name: string; osmWayId?: number; verified: boolean; note: string }
  /** Single-building landmark footprint (the building IS the landmark). */
  footprint?: LocalPoint[]
  /** Photographic/OSM identity established in Phase 7A.1 (metadata, never a position source). */
  identity?: string
  verification: VerificationClass
  priority: ModellingPriority
  notes?: string
}

export type ParkingGeoType = 'faculty' | 'outdoor-lot' | 'roadside' | 'residential-college' | 'motorcycle'

export interface GeoParkingFacility {
  id: string
  name: string
  landmark: GeoLandmark['id']
  lat: number
  lon: number
  local: LocalPoint
  parkingType: ParkingGeoType
  boundary?: LocalPoint[]
  vehicleAccess: { lat: number; lon: number; description: string }
  walkingAccess: { lat: number; lon: number; description: string }
  verification: VerificationClass
  notes: string
}

export type NetworkCategory = 'primary-road' | 'secondary-road' | 'service-road' | 'pedestrian-path' | 'footway' | 'stairs'
export type TraversalMode = 'vehicle' | 'pedestrian' | 'both'

export interface GeoNetworkNode {
  id: string
  lat: number
  lon: number
  local: LocalPoint
}

export interface GeoNetworkEdge {
  id: string
  from: string
  to: string
  geometry: LocalPoint[]
  distanceM: number
  category: NetworkCategory
  modes: TraversalMode
  oneway?: boolean
  name?: string
  verification: VerificationClass
  osmWayId: number
}

export interface GeoNetwork {
  origin: { name: string; lat: number; lon: number }
  extent: { minLat: number; maxLat: number; minLon: number; maxLon: number }
  nodeCount: number
  edgeCount: number
  categories: Record<NetworkCategory, number>
  nodes: GeoNetworkNode[]
  edges: GeoNetworkEdge[]
}

export interface GeoSourceMetadata {
  generated: string
  sources: {
    id: string
    url: string
    rawFile: string
    accessed: string
    licence: string
    attribution: string
    limitations: string
    coverage: string
    kind: string
  }[]
  coordinateSystem: {
    origin: { name: string; lat: number; lon: number }
    method: string
    threeJsMapping: string
    roundTripTolerance: string
  }
  attributionNotice: string
}

export type { GeographicPoint }
