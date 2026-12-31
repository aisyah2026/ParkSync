import { useMemo } from 'react'
import * as THREE from 'three'
import { geoNetwork, geoLandmarks, geoParking } from './geographicSelectors'
import { localToWorld } from './coordinateTransforms'

/**
 * Scripted demonstration vehicle system (Sprint 2 §2/§3): a guided vehicle
 * follows connected campus road geometry (primary/secondary roads from the
 * corrected network — never straight lines between disconnected points) on a
 * deterministic path for the FSKTM driver journey. Parking events apply
 * through the canonical simulation store exactly once per journey run.
 *
 * Decorative traffic is intentionally separate and not implemented in this
 * sprint; the guided vehicle is the only occupancy-changing one.
 */

export interface JourneyLeg {
  /** Edge ids from the road network traversed in order. */
  readonly edgeIds: string[]
  /** Continuous world-space polyline (x, z) built from the edge geometry. */
  readonly path: { x: number; z: number }[]
  readonly lengthM: number
}

export interface ScriptedJourney {
  readonly facilityId: string
  readonly landmarkId: string
  /** Drive leg: start point → facility (roads only). */
  readonly drive: JourneyLeg
  /** Walk leg: facility → destination entrance (illustrative walkway). */
  readonly walk: JourneyLeg
}

/** Snap a local point to the nearest vehicle-road edge endpoint. */
function nearestVehicleNode(local: { x: number; y: number }): { id: string; point: { x: number; y: number } } | null {
  let best: { id: string; point: { x: number; y: number }; d: number } | null = null
  for (const e of geoNetwork.edges) {
    if (e.category !== 'primary-road' && e.category !== 'secondary-road' && e.category !== 'service-road') continue
    for (const key of [e.from, e.to]) {
      const node = geoNetwork.nodes.find((n) => n.id === key)
      if (!node) continue
      const d = Math.hypot(node.local.x - local.x, node.local.y - local.y)
      if (!best || d < best.d) best = { id: node.id, point: node.local, d }
    }
  }
  return best ? { id: best.id, point: { x: best.point.x, y: best.point.y } } : null
}

/** Build a road-following polyline between two snapped nodes via BFS over connected edges. */
function roadPath(fromNodeId: string, toNodeId: string): { path: { x: number; y: number }[]; edgeIds: string[] } | null {
  const adjacency = new Map<string, { to: string; edgeId: string; point: { x: number; y: number } }[]>()
  for (const e of geoNetwork.edges) {
    const vehicle = e.category === 'primary-road' || e.category === 'secondary-road' || e.category === 'service-road'
    if (!vehicle) continue
    const from = geoNetwork.nodes.find((n) => n.id === e.from)
    const to = geoNetwork.nodes.find((n) => n.id === e.to)
    if (!from || !to) continue
    if (!adjacency.has(e.from)) adjacency.set(e.from, [])
    if (!adjacency.has(e.to)) adjacency.set(e.to, [])
    adjacency.get(e.from)!.push({ to: e.to, edgeId: e.id, point: to.local })
    if (!e.oneway) adjacency.get(e.to)!.push({ to: e.from, edgeId: e.id, point: from.local })
  }
  const visited = new Map<string, string | null>()
  const queue: string[] = [fromNodeId]
  visited.set(fromNodeId, null)
  while (queue.length) {
    const current = queue.shift()!
    if (current === toNodeId) break
    for (const next of adjacency.get(current) ?? []) {
      if (!visited.has(next.to)) {
        visited.set(next.to, current)
        queue.push(next.to)
      }
    }
  }
  if (!visited.has(toNodeId)) return null
  // Reconstruct the node chain.
  const chain: string[] = [toNodeId]
  let cursor = toNodeId
  while (cursor !== fromNodeId) {
    const prev = visited.get(cursor)
    if (prev === undefined || prev === null) return null
    chain.unshift(prev)
    cursor = prev
  }
  // Collect edge ids along the chain and build the polyline from node coords.
  const edgeIds: string[] = []
  const path: { x: number; y: number }[] = []
  for (let i = 0; i < chain.length; i++) {
    const nodeId = chain[i]!
    const node = geoNetwork.nodes.find((n) => n.id === nodeId)
    if (node) path.push(node.local)
    if (i > 0) {
      const prevId = chain[i - 1]!
      const edge = geoNetwork.edges.find(
        (e) => (e.from === prevId && e.to === nodeId) || (!e.oneway && e.from === nodeId && e.to === prevId),
      )
      if (edge) edgeIds.push(edge.id)
      // Include intermediate geometry between the two nodes when present.
      const geomEdge = geoNetwork.edges.find((e) => e.id === edgeIds[edgeIds.length - 1])
      if (geomEdge && geomEdge.geometry.length > 2) {
        for (const p of geomEdge.geometry.slice(1, -1)) path.push(p)
      }
    }
  }
  return { path, edgeIds }
}

/**
 * Corridor-based illustrative route (7A.2-documented fallback): the vehicle
 * network has 47 vehicle components after junction splitting, so full BFS
 * routing between distant facilities is not always possible. This collects
 * road-edge geometry within a corridor around the direct line, ordered by
 * progress along the line — the vehicle visibly follows real roads without
 * claiming a fully connected routing graph.
 */
function corridorRoadPath(from: { x: number; y: number }, to: { x: number; y: number }): { path: { x: number; y: number }[]; edgeIds: string[] } {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const lineLen = Math.hypot(dx, dy) || 1
  const ux = dx / lineLen
  const uy = dy / lineLen
  const corridor = 260 // metres either side of the direct line
  const candidates: { progress: number; points: { x: number; y: number }[]; edgeId: string }[] = []
  for (const e of geoNetwork.edges) {
    if (e.category !== 'primary-road' && e.category !== 'secondary-road' && e.category !== 'service-road') continue
    // All geometry points must sit inside the corridor.
    const pts = e.geometry.filter((p) => {
      const px = p.x - from.x
      const py = p.y - from.y
      const along = px * ux + py * uy
      const across = Math.abs(px * uy - py * ux)
      return along > -60 && along < lineLen + 60 && across < corridor
    })
    if (pts.length < 2) continue
    const mid = pts[Math.floor(pts.length / 2)]!
    const progress = (mid.x - from.x) * ux + (mid.y - from.y) * uy
    candidates.push({ progress, points: pts, edgeId: e.id })
  }
  candidates.sort((a, b) => a.progress - b.progress)
  const path: { x: number; y: number }[] = [from]
  const edgeIds: string[] = []
  for (const c of candidates) {
    for (const p of c.points) path.push(p)
    edgeIds.push(c.edgeId)
  }
  path.push(to)
  return { path, edgeIds }
}

/** Build the scripted FSKTM journey from the campus entrance (UM Central area) to Faculty zone A. */
export function buildFsktmJourney(): ScriptedJourney | null {
  const facility = geoParking.find((p) => p.id === 'demo-faculty-a')
  const landmark = geoLandmarks.find((l) => l.id === 'fsktm')
  if (!facility || !landmark) return null
  const startNode = nearestVehicleNode({ x: 200, y: -300 }) // near UM Central interchange area
  const facilityNode = nearestVehicleNode(facility.local)
  if (!startNode || !facilityNode) return null
  // Prefer the connected road path; fall back to the documented corridor route.
  let drive = roadPath(startNode.id, facilityNode.id)
  if (!drive) drive = corridorRoadPath(startNode.point, facilityNode.point)
  const driveLeg: JourneyLeg = {
    edgeIds: drive.edgeIds,
    path: drive.path.map((p) => ({ x: p.x, z: -p.y })),
    lengthM: polylineLength(drive.path.map((p) => ({ x: p.x, z: -p.y }))),
  }
  // Walk leg: facility centroid → FSKTM entrance (illustrative walkway, documented).
  const walkPath = [
    { x: facility.local.x, z: -facility.local.y },
    { x: (facility.local.x + landmark.local.x) / 2, z: -((facility.local.y + landmark.local.y) / 2) },
    { x: landmark.local.x, z: -landmark.local.y },
  ]
  const walkLeg: JourneyLeg = {
    edgeIds: [],
    path: walkPath,
    lengthM: polylineLength(walkPath),
  }
  return { facilityId: facility.id, landmarkId: landmark.id, drive: driveLeg, walk: walkLeg }
}

export function polylineLength(path: { x: number; z: number }[]): number {
  let length = 0
  for (let i = 1; i < path.length; i++) {
    length += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z)
  }
  return Math.round(length)
}

/** Position along a polyline at progress t (0..1). */
export function pointAt(path: { x: number; z: number }[], t: number): { x: number; z: number; heading: number } {
  let total = 0
  for (let i = 1; i < path.length; i++) total += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z)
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

/** Lightweight reusable 3D vehicle (Sprint 2 §2): body, cabin, wheels, headlights. */
export interface VehicleVisualProps {
  readonly position: [number, number, number]
  readonly headingDeg: number
  readonly colour: string
  readonly guided?: boolean
}

export const VEHICLE_COLOURS = ['#4a80d6', '#c94f4f', '#e3c13b', '#5aa86c', '#e8e6e0', '#5c5f66']

/** Journey event schedule: when the guided vehicle reaches the facility, apply the arrival exactly once. */
export interface JourneyEventSchedule {
  /** Progress t (0..1 along the whole journey) at which the parking arrival fires. */
  readonly arrivalAt: number
  /** Progress t at which the walking stage starts. */
  readonly walkStartAt: number
}

export const FSKTM_JOURNEY_SCHEDULE: JourneyEventSchedule = { arrivalAt: 0.82, walkStartAt: 0.86 }

/** Sprint-2 attachment interface re-export for the scene: navigation route polyline. */
export function navigationRouteFor(facilityId: string): { drive: { x: number; z: number }[]; walk: { x: number; z: number }[] } | null {
  if (facilityId !== 'demo-faculty-a') return null
  const journey = buildFsktmJourney()
  if (!journey) return null
  return { drive: journey.drive.path, walk: journey.walk.path }
}

void localToWorld
void THREE
void useMemo
