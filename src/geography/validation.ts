import { geographicToLocal, localToGeographic, localDistance, CAMPUS_ORIGIN } from './coordinateTransforms'
import { geoLandmarks, geoParking, geoNetwork } from './geographicSelectors'
import type { GeoLandmark, GeoParkingFacility } from './networkTypes'

/**
 * Geographical validation (Phase 7A §9): run before any 3D modelling to
 * confirm the processed foundation is complete and self-consistent. Every
 * check returns a concrete problem list — approximations are listed, never
 * silently presented as confirmed facts.
 */

export interface ValidationIssue {
  readonly severity: 'error' | 'warning'
  readonly subject: string
  readonly message: string
}

export interface ValidationResult {
  readonly ok: boolean
  readonly issues: ValidationIssue[]
  readonly summary: {
    landmarks: number
    parking: number
    networkNodes: number
    networkEdges: number
    approximateFeatures: string[]
  }
}

const EXTENT = { minLat: 3.10, maxLat: 3.14, minLon: 101.63, maxLon: 101.68 }

const APPROVED_LANDMARKS = ['chancellery', 'dtc', 'umcentral', 'fsktm', 'kk10', 'kk2', 'ppum', 'sports', 'law'] as const
const APPROVED_PARKING = [
  'demo-faculty-a', 'demo-um-central', 'demo-dtc-loop', 'demo-kk10', 'demo-chancellery-court',
  'demo-law', 'demo-kk2', 'demo-ppum', 'demo-sports', 'demo-lakeside',
  'demo-moto-central', 'demo-moto-fsktm', 'demo-moto-north',
] as const

export function validateGeography(): ValidationResult {
  const issues: ValidationIssue[] = []
  const approximate: string[] = []

  // 1. All nine landmark ids present, exactly once.
  for (const id of APPROVED_LANDMARKS) {
    const matches = geoLandmarks.filter((l) => l.id === id)
    if (matches.length === 0) issues.push({ severity: 'error', subject: id, message: 'Approved landmark missing from the geographical dataset.' })
    else if (matches.length > 1) issues.push({ severity: 'error', subject: id, message: `Duplicate landmark entries: ${matches.length}.` })
  }
  const unknownLandmarks = geoLandmarks.filter((l) => !APPROVED_LANDMARKS.includes(l.id as never))
  for (const l of unknownLandmarks) issues.push({ severity: 'error', subject: l.id, message: 'Landmark id outside the approved nine.' })

  // 2. All thirteen parking ids present, exactly once.
  for (const id of APPROVED_PARKING) {
    const matches = geoParking.filter((p) => p.id === id)
    if (matches.length === 0) issues.push({ severity: 'error', subject: id, message: 'Approved parking facility missing from the geographical dataset.' })
    else if (matches.length > 1) issues.push({ severity: 'error', subject: id, message: `Duplicate parking entries: ${matches.length}.` })
  }
  for (const p of geoParking) {
    if (!APPROVED_PARKING.includes(p.id as never)) issues.push({ severity: 'error', subject: p.id, message: 'Parking id outside the approved thirteen.' })
    if (!geoLandmarks.find((l) => l.id === p.landmark)) {
      issues.push({ severity: 'error', subject: p.id, message: `Associated landmark ${p.landmark} is not an approved landmark id.` })
    }
  }

  // 3. Coordinates within the intended extent; polygons valid.
  for (const l of geoLandmarks) {
    if (l.lat < EXTENT.minLat || l.lat > EXTENT.maxLat || l.lon < EXTENT.minLon || l.lon > EXTENT.maxLon) {
      issues.push({ severity: 'error', subject: l.id, message: `Landmark position ${l.lat}, ${l.lon} is outside the campus extent.` })
    }
    if (l.footprint) {
      if (l.footprint.length < 3) issues.push({ severity: 'warning', subject: l.id, message: 'Footprint polygon has fewer than 3 points.' })
      for (const pt of l.footprint) {
        if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) issues.push({ severity: 'error', subject: l.id, message: 'Footprint contains a non-finite coordinate.' })
      }
    }
  }
  for (const p of geoParking) {
    if (p.lat < EXTENT.minLat || p.lat > EXTENT.maxLat || p.lon < EXTENT.minLon || p.lon > EXTENT.maxLon) {
      issues.push({ severity: 'error', subject: p.id, message: `Parking position ${p.lat}, ${p.lon} is outside the campus extent.` })
    }
    if (p.boundary && p.boundary.length < 3) {
      issues.push({ severity: 'warning', subject: p.id, message: 'Parking boundary polygon has fewer than 3 points.' })
    }
    // 8. (7A.2 §2) Parking inside institutional grounds is acceptable;
    // overlapping an actual BUILDING footprint is not. Genuine polygon
    // intersection: building vertices inside the parking polygon, and
    // parking points inside building polygons. The associated landmark's
    // own buildings are exempt (a shelter beside its faculty is physical
    // reality), documented via the facility notes.
    const parkingPoly = p.boundary && p.boundary.length > 2 ? p.boundary : null
    for (const l of geoLandmarks) {
      const buildingPolygons: { id: string; polygon: { x: number; y: number }[] }[] = []
      if (l.footprint) buildingPolygons.push({ id: l.id + ':main', polygon: l.footprint })
      for (const b of l.buildings ?? []) buildingPolygons.push({ id: l.id + ':' + b.osmWayId, polygon: b.polygon })
      const ownSite = l.id === p.landmark
      for (const { id: buildingId, polygon: building } of buildingPolygons) {
        if (parkingPoly) {
          for (const bp of building) {
            if (pointInPolygon(bp, parkingPoly)) {
              if (ownSite) continue
              issues.push({ severity: 'error', subject: p.id, message: `Parking polygon overlaps building ${buildingId} (vertex inside parking).` })
            }
          }
        }
        if (pointInPolygon(p.local, building)) {
          if (ownSite) continue
          issues.push({ severity: 'error', subject: p.id, message: `Parking point lies inside building ${buildingId} of unrelated landmark ${l.id}.` })
        }
      }
    }
  }

  // 4. Distances in metres consistently: round-trip tolerance on every landmark.
  for (const l of geoLandmarks) {
    const back = localToGeographic(geographicToLocal({ lat: l.lat, lon: l.lon }))
    if (Math.abs(back.lat - l.lat) > 1e-9 || Math.abs(back.lon - l.lon) > 1e-9) {
      issues.push({ severity: 'error', subject: l.id, message: 'Coordinate round-trip exceeded the 1e-9 degree tolerance.' })
    }
    // Local distance from origin should be plausible for a campus (< 4 km).
    const d = localDistance(l.local, { x: 0, y: 0 })
    if (d > 4000) issues.push({ severity: 'warning', subject: l.id, message: `Landmark is ${Math.round(d)} m from the campus origin — check the position.` })
  }

  // 5. Network integrity: edges reference known nodes; geometry continuous.
  const nodeIds = new Set(geoNetwork.nodes.map((n) => n.id))
  let disconnectedEndpoints = 0
  for (const edge of geoNetwork.edges) {
    if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to)) {
      issues.push({ severity: 'error', subject: edge.id, message: 'Edge references a node absent from the node set.' })
    }
    if (edge.geometry.length < 2) issues.push({ severity: 'error', subject: edge.id, message: 'Edge geometry has fewer than 2 points.' })
    const first = edge.geometry[0]!
    const last = edge.geometry[edge.geometry.length - 1]!
    const from = geoNetwork.nodes.find((n) => n.id === edge.from)
    const to = geoNetwork.nodes.find((n) => n.id === edge.to)
    if (from && localDistance(first, from.local) > 1.5) disconnectedEndpoints += 1
    if (to && localDistance(last, to.local) > 1.5) disconnectedEndpoints += 1
    // Geometry length should agree with the stated distance within 5%.
    let geom = 0
    for (let i = 1; i < edge.geometry.length; i++) geom += localDistance(edge.geometry[i - 1]!, edge.geometry[i]!)
    if (Math.abs(geom - edge.distanceM) > Math.max(1, edge.distanceM * 0.05)) {
      issues.push({ severity: 'warning', subject: edge.id, message: `Stated distance ${edge.distanceM} m differs from geometry length ${Math.round(geom)} m.` })
    }
  }
  if (disconnectedEndpoints > 0) {
    issues.push({ severity: 'warning', subject: 'network', message: `${disconnectedEndpoints} edge endpoints do not coincide with their node positions (rounded node keys). Phase 7C should snap them.` })
  }

  // 6. Duplicate entities across the whole dataset.
  const seenIds = new Set<string>()
  for (const l of geoLandmarks) {
    if (seenIds.has(l.id)) issues.push({ severity: 'error', subject: l.id, message: 'Duplicate landmark id.' })
    seenIds.add(l.id)
  }
  for (const p of geoParking) {
    if (seenIds.has(p.id)) issues.push({ severity: 'error', subject: p.id, message: 'Duplicate parking id.' })
    seenIds.add(p.id)
  }

  // 7. Approximate features listed honestly (never presented as verified).
  for (const l of geoLandmarks) {
    if (l.verification !== 'A') approximate.push(`landmark ${l.id} (${l.verification})`)
    if (!l.footprint) approximate.push(`landmark ${l.id} has no building footprint`)
  }
  for (const p of geoParking) {
    if (p.verification !== 'A') approximate.push(`parking ${p.id} (${p.verification})`)
    if (!p.boundary) approximate.push(`parking ${p.id} has no mapped boundary`)
  }

  return {
    ok: !issues.some((i) => i.severity === 'error'),
    issues,
    summary: {
      landmarks: geoLandmarks.length,
      parking: geoParking.length,
      networkNodes: geoNetwork.nodes.length,
      networkEdges: geoNetwork.edges.length,
      approximateFeatures: approximate,
    },
  }
}

/** Even-odd point-in-polygon in local metres. */
export function pointInPolygon(point: { x: number; y: number }, polygon: { x: number; y: number }[]): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!
    const b = polygon[j]!
    const intersects = a.y > point.y !== b.y > point.y
      && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    if (intersects) inside = !inside
  }
  return inside
}

/** Genuine walking-style distance between a parking facility and its landmark (metres, planar). */
export function facilityToLandmarkDistance(parking: GeoParkingFacility, landmark: GeoLandmark): number {
  return localDistance(parking.local, landmark.local)
}

export { CAMPUS_ORIGIN }
