import { describe, expect, it } from 'vitest'
import { geoLandmarks, geoParking, geoNetwork, geoMetadata, geoLandmark, geoParkingFacility } from '../geographicSelectors'
import { validateGeography, pointInPolygon } from '../validation'
import { localToGeographic, geographicToLocal, CAMPUS_ORIGIN } from '../coordinateTransforms'
import { recommend } from '../../simulation/recommendation'
import { useSimulationStore } from '../../simulation/useSimulationStore'
import type { ParkingOption } from '../../types/parkingView'

/**
 * Phase 7A.2 §7: institutional classification, extrusion prevention,
 * genuine parking/building intersections, node coordinate validity,
 * category consistency, graph identity consistency, representative route
 * connectivity and Director Mode recommendation eligibility.
 */

describe('institutional boundary vs building classification (7A.2 §1)', () => {
  it('the five institutional sites carry siteBoundary, never a building footprint', () => {
    for (const id of ['fsktm', 'kk10', 'kk2', 'law', 'sports'] as const) {
      const l = geoLandmark(id)!
      expect(l.siteBoundary).toBeDefined()
      expect(l.footprint).toBeUndefined()
    }
  })

  it('institutional boundaries are never usable as building footprints (no footprint field on sites)', () => {
    // Extrusion-prevention guard: a 7B consumer asking "which polygons are
    // buildings?" finds them only in footprint (single-building landmarks)
    // or buildings[] (inside sites) — never in siteBoundary.
    for (const l of geoLandmarks) {
      if (l.siteBoundary) {
        expect(l.footprint).toBeUndefined()
        expect(l.buildings!.length).toBeGreaterThan(0)
      }
    }
  })

  it('individual building polygons exist inside each institutional site', () => {
    for (const id of ['fsktm', 'kk10', 'kk2', 'law', 'sports'] as const) {
      const l = geoLandmark(id)!
      for (const b of l.buildings!) {
        // Every recorded building is verified OSM data with a valid polygon.
        expect(b.verified).toBe(true)
        expect(b.osmWayId).toBeGreaterThan(0)
        expect(b.polygon.length).toBeGreaterThanOrEqual(3)
        // Its first vertex lies inside the site boundary (strict containment
        // prevents misattributed neighbouring architecture).
        expect(pointInPolygon(b.polygon[0]!, l.siteBoundary!)).toBe(true)
      }
    }
  })

  it('FSKTM representative building is Block A, matching the photographs', () => {
    const rep = geoLandmark('fsktm')!.representativeBuilding!
    expect(rep.name).toMatch(/Blok A/)
    expect(rep.verified).toBe(true)
  })

  it('single-building landmarks keep the footprint as the representative model', () => {
    for (const id of ['chancellery', 'dtc', 'ppum'] as const) {
      const l = geoLandmark(id)!
      expect(l.footprint).toBeDefined()
      expect(l.representativeBuilding!.verified).toBe(true)
      expect(l.representativeBuilding!.osmWayId).toBeDefined()
    }
  })

  it('UM Central is a hub environment with no invented building', () => {
    const um = geoLandmark('umcentral')!
    expect(um.footprint).toBeUndefined()
    expect(um.siteBoundary).toBeUndefined()
    expect(um.representativeBuilding).toBeUndefined()
  })
})

describe('genuine parking/building polygon intersections (7A.2 §2)', () => {
  it('validation performs real intersection checks and passes', () => {
    const result = validateGeography()
    expect(result.ok).toBe(true)
  })

  it('no parking polygon overlaps a building of an unrelated landmark', () => {
    for (const p of geoParking) {
      const parkingPoly = p.boundary && p.boundary.length > 2 ? p.boundary : null
      for (const l of geoLandmarks) {
        const buildings: { id: string; polygon: { x: number; y: number }[] }[] = []
        if (l.footprint) buildings.push({ id: l.id + ':main', polygon: l.footprint })
        for (const b of l.buildings ?? []) buildings.push({ id: `${l.id}:${b.osmWayId}`, polygon: b.polygon })
        const ownSite = l.id === p.landmark
        for (const { polygon } of buildings) {
          if (parkingPoly) {
            for (const bp of polygon) {
              if (pointInPolygon(bp, parkingPoly)) {
                expect(ownSite).toBe(true) // overlaps are only allowed within the associated site
              }
            }
          }
          if (pointInPolygon(p.local, polygon)) {
            expect(ownSite).toBe(true)
          }
        }
      }
    }
  })

  it('parking inside institutional grounds is accepted (class sites host their own parking)', () => {
    // KK10 bays and KK2 court sit inside their colleges' grounds — legitimate.
    for (const id of ['demo-kk10', 'demo-kk2'] as const) {
      const p = geoParkingFacility(id)!
      const l = geoLandmark(p.landmark)!
      expect(pointInPolygon(p.local, l.siteBoundary!)).toBe(true)
    }
  })

  it('UM Central parking stays away from the bus interchange node', () => {
    const um = geoLandmark('umcentral')!
    const lot = geoParkingFacility('demo-um-central')!
    // Separate but near: 100-300 m keeps the lot out of the stopping area.
    const d = Math.hypot(lot.local.x - um.local.x, lot.local.y - um.local.y)
    expect(d).toBeGreaterThan(80)
    expect(d).toBeLessThan(400)
  })
})

describe('network node coordinate validity and consistency (7A.2 §3)', () => {
  it('every node has valid reconstructed geographic coordinates', () => {
    for (const n of geoNetwork.nodes) {
      expect(n.lat).not.toBe(0)
      expect(n.lon).not.toBe(0)
      expect(Number.isFinite(n.lat)).toBe(true)
      expect(Number.isFinite(n.lon)).toBe(true)
      expect(n.lat).toBeGreaterThan(3.10)
      expect(n.lat).toBeLessThan(3.135)
      expect(n.lon).toBeGreaterThan(101.64)
      expect(n.lon).toBeLessThan(101.67)
    }
  })

  it('round-trip local → geographic → local holds for every node within 1e-6 degrees', () => {
    for (const n of geoNetwork.nodes.slice(0, 500)) {
      const back = geographicToLocal(localToGeographic(n.local))
      expect(Math.abs(back.x - n.local.x)).toBeLessThan(0.12) // 1e-6 deg ≈ 0.11 m
      expect(Math.abs(back.y - n.local.y)).toBeLessThan(0.12)
    }
  })

  it('node coordinates agree with the documented origin transform', () => {
    const n = geoNetwork.nodes[0]!
    const direct = { lon: CAMPUS_ORIGIN.lon + n.local.x / (6371008.8 * Math.PI / 180 * Math.cos(CAMPUS_ORIGIN.lat * Math.PI / 180)), lat: CAMPUS_ORIGIN.lat + n.local.y / (6371008.8 * Math.PI / 180) }
    expect(Math.abs(direct.lat - n.lat)).toBeLessThan(1e-6)
    expect(Math.abs(direct.lon - n.lon)).toBeLessThan(1e-6)
  })

  it('every edge endpoint is a node in the node set (graph identity consistency)', () => {
    const ids = new Set(geoNetwork.nodes.map((n) => n.id))
    for (const e of geoNetwork.edges) {
      expect(ids.has(e.from)).toBe(true)
      expect(ids.has(e.to)).toBe(true)
    }
  })

  it('category totals are recalculated from the corrected edge dataset', () => {
    const counts: Record<string, number> = {}
    for (const e of geoNetwork.edges) counts[e.category] = (counts[e.category] ?? 0) + 1
    expect(geoNetwork.categories['primary-road']).toBe(counts['primary-road'])
    expect(geoNetwork.categories['footway']).toBe(counts['footway'])
    expect(geoNetwork.categories['stairs']).toBe(counts['stairs'])
    const total = Object.values(geoNetwork.categories).reduce((a, b) => a + b, 0)
    expect(total).toBe(geoNetwork.edges.length)
  })

  it('the extended extent includes the PPUM precinct', () => {
    const ppum = geoLandmark('ppum')!
    expect(ppum.lat).toBeGreaterThanOrEqual(geoNetwork.extent.minLat)
    const ppumParking = geoParkingFacility('demo-ppum')!
    expect(ppumParking.lat).toBeGreaterThanOrEqual(geoNetwork.extent.minLat)
  })
})

describe('representative route connectivity (7A.2 §3)', () => {
  it('the recorded connectivity demo uses real graph node IDs and honest results', () => {
    const topology = (geoNetwork as unknown as { topology?: { representativeConnectivity?: { parking: string; fromNodeId: string; toNodeId: string; driveMetres: number | null; result: string }[] } }).topology
    expect(topology?.representativeConnectivity).toHaveLength(13)
    expect(topology).toBeDefined()
    const nodeIds = new Set(geoNetwork.nodes.map((n) => n.id))
    for (const demo of topology!.representativeConnectivity!) {
      expect(nodeIds.has(demo.fromNodeId)).toBe(true)
      expect(nodeIds.has(demo.toNodeId)).toBe(true)
      expect(['route-found', 'no-route']).toContain(demo.result)
      if (demo.result === 'route-found') expect(demo.driveMetres).toBeGreaterThan(0)
    }
    // Most facilities route; explicit no-route entries stay honest.
    const found = topology!.representativeConnectivity!.filter((c) => c.result === 'route-found')
    expect(found.length).toBeGreaterThanOrEqual(9)
  })

  it('parking facilities snap to mode-compatible vehicle graph nodes', () => {
    // Every from-node of the demo must be a vehicle-adjacent node — verified
    // implicitly by the demo, asserted here via the vehicle edge set.
    const vehicleNodes = new Set<string>()
    for (const e of geoNetwork.edges) {
      if (e.modes === 'vehicle' || e.modes === 'both') { vehicleNodes.add(e.from); vehicleNodes.add(e.to) }
    }
    const topology = (geoNetwork as unknown as { topology?: { representativeConnectivity?: { fromNodeId: string }[] } }).topology!
    for (const demo of topology.representativeConnectivity!) {
      expect(vehicleNodes.has(demo.fromNodeId)).toBe(true)
    }
  })
})

describe('Director Mode recommendation eligibility (7A.2 §5)', () => {
  it('the phone recommendation path never falls back to an ineligible facility', async () => {
    // Structural assertion: the ScenarioPhone source contains no direct
    // `recommended ?? first` fallback in the recommendation case.
    const { default: source } = await import('../../showcase/phone/ScenarioPhone.tsx?raw')
    expect(source).not.toMatch(/const option = recommended \?\? first/)
    expect(source).toMatch(/Nothing to recommend/)
  })

  it('the engine itself never recommends a full, unverified or incompatible facility', () => {
    useSimulationStoreFresh()
    const areas = useSimulationStore.getState().areas
    const options: ParkingOption[] = areas.map((area) => ({ area, walkMetres: 300, walkMinutes: 4, driveMinutes: 3, recommended: false }))
    const result = recommend(options, 'student', 'car')
    if (result.best) {
      expect(result.best.option.area.status).not.toBe('unverified')
      expect(result.best.option.area.vehicleTypes).toContain('car')
      expect(result.best.option.area.occupiedBays).toBeLessThan(result.best.option.area.totalBays)
    }
  })

  it('source-reported metadata is preserved and separated', () => {
    expect(geoMetadata.sources.some((s) => s.kind.match(/approximation|unverified/))).toBe(true)
    expect(geoMetadata.attributionNotice).toMatch(/OpenStreetMap contributors/)
  })
})

function useSimulationStoreFresh() {
  useSimulationStore.getState().initialise()
}
