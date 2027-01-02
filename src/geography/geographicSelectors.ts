import { CAMPUS_ORIGIN, geographicToLocal, localToGeographic, localDistance, METRES_PER_DEGREE_LAT, METRES_PER_DEGREE_LON } from './coordinateTransforms'
import type { GeoLandmark, GeoParkingFacility, GeoNetwork, GeoNetworkEdge, GeoNetworkNode, VerificationClass } from './networkTypes'
import landmarkDataset from './data/landmarks.json'
import parkingDataset from './data/parking.json'
import networkDataset from './data/network.json'
import metadataDataset from './data/metadata.json'

/**
 * Geographical selectors (Phase 7A §7): the single place the application
 * reads processed campus geography from. Raw OSM extracts stay outside the
 * bundle; these typed datasets are compact and stable, and every id matches
 * the approved simulation ids. Synthetic simulation state (capacities,
 * permissions, occupancy) lives in the simulation engine and is never
 * modified here.
 */

export const geoLandmarks = (landmarkDataset as { landmarks: GeoLandmark[] }).landmarks
export const geoParking = (parkingDataset as { parking: GeoParkingFacility[] }).parking
export const geoNetwork = networkDataset as unknown as GeoNetwork
export const geoMetadata = metadataDataset as unknown as import('./networkTypes').GeoSourceMetadata

export const geoLandmark = (id: string): GeoLandmark | undefined => geoLandmarks.find((l) => l.id === id)
export const geoParkingFacility = (id: string): GeoParkingFacility | undefined => geoParking.find((p) => p.id === id)
export const geoParkingForLandmark = (landmarkId: string): GeoParkingFacility[] => geoParking.filter((p) => p.landmark === landmarkId)

/** Edges a given traversal mode may use. */
export const geoEdgesForMode = (mode: 'vehicle' | 'pedestrian'): GeoNetworkEdge[] =>
  geoNetwork.edges.filter((e) => e.modes === 'both' || e.modes === mode)

/** The nearest network node to a local point (for connecting access points in Phase 7C). */
export function nearestNetworkNode(local: { x: number; y: number }, edges?: GeoNetworkEdge[]): { node: GeoNetworkNode; distanceM: number } | null {
  const relevant = edges ?? geoNetwork.edges
  const wanted = new Set<string>()
  for (const edge of relevant) {
    wanted.add(edge.from)
    wanted.add(edge.to)
  }
  let best: { node: GeoNetworkNode; distanceM: number } | null = null
  for (const node of geoNetwork.nodes) {
    if (!wanted.has(node.id)) continue
    const d = localDistance(local, node.local)
    if (!best || d < best.distanceM) best = { node, distanceM: d }
  }
  return best
}

/** Feature verification at a glance (preview + validation). */
export function verificationSummary(): Record<VerificationClass, number> {
  const counts: Record<VerificationClass, number> = { A: 0, B: 0, C: 0 }
  for (const l of geoLandmarks) counts[l.verification] += 1
  for (const p of geoParking) counts[p.verification] += 1
  return counts
}

export { CAMPUS_ORIGIN, geographicToLocal, localToGeographic, METRES_PER_DEGREE_LAT, METRES_PER_DEGREE_LON }
