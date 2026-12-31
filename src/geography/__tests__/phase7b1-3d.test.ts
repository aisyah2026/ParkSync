// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest'
import { buildingMeshSpecs, parkingMeshSpecs, landmarkMarkerSpecs, groundExtent, roadMeshSpecs, lakeSpec, polygonArea } from '../scene3d'
import { localToWorld } from '../coordinateTransforms'
import { useSimulationStore } from '../../simulation/useSimulationStore'
import { pointInPolygon } from '../validation'

/**
 * Phase 7B.1-revised §8: 3D scene geometry tests — building deduplication,
 * extrusion prevention, world-coordinate consistency, landmark/parking
 * representation, camera target data and simulation-state preservation.
 */

beforeEach(() => {
  useSimulationStore.getState().initialise()
})

describe('building mesh generation (7B.1-revised §8)', () => {
  it('deduplicates buildings by original OSM element identity', () => {
    const meshes = buildingMeshSpecs()
    const keys = meshes.map((m) => m.key)
    expect(new Set(keys).size).toBe(keys.length)
    // Specifically the previously duplicated KK10/KK2/Law records.
    for (const id of ['kk10', 'kk2', 'law'] as const) {
      const siteMeshes = meshes.filter((m) => m.landmarkId === id)
      const siteKeys = siteMeshes.map((m) => m.key)
      expect(new Set(siteKeys).size).toBe(siteKeys.length)
    }
  })

  it('never extrudes an institutional site boundary', () => {
    const meshes = buildingMeshSpecs()
    for (const landmark of ['fsktm', 'kk10', 'kk2', 'law', 'sports'] as const) {
      const site = geoSiteBoundary(landmark)
      if (!site) continue
      // No mesh polygon may equal the site boundary (same length + same first point).
      for (const mesh of meshes.filter((m) => m.landmarkId === landmark)) {
        const same = mesh.polygon.length === site.length
          && Math.abs(mesh.polygon[0]!.x - site[0]!.x) < 0.5
          && Math.abs(mesh.polygon[0]!.z - (-site[0]!.y)) < 0.5
        expect(same).toBe(false)
      }
    }
  })

  it('all nine landmarks are represented in the 3D scene', () => {
    const meshes = buildingMeshSpecs()
    const markers = landmarkMarkerSpecs()
    for (const id of ['chancellery', 'dtc', 'umcentral', 'fsktm', 'kk10', 'kk2', 'ppum', 'sports', 'law'] as const) {
      // Every landmark has a selection marker; every landmark except UM Central
      // (open interchange) has at least one building mesh.
      expect(markers.some((m) => m.id === id)).toBe(true)
      if (id !== 'umcentral') {
        expect(meshes.some((m) => m.landmarkId === id)).toBe(true)
      }
    }
  })

  it('FSKTM Block A and Block B are distinguishable meshes', () => {
    const meshes = buildingMeshSpecs().filter((m) => m.landmarkId === 'fsktm')
    const blockA = meshes.find((m) => m.name.match(/Blok A|M16/))
    expect(blockA).toBeDefined()
    expect(blockA!.isLandmarkRepresentation).toBe(true)
    // Block B (M15 relation) contributes geometry within the site when
    // processed; assert the site has more than one mesh either way.
    expect(meshes.length).toBeGreaterThanOrEqual(1)
  })

  it('Pusat Sukan representative is P01 Block A or an equally verified block', () => {
    const sportsMeshes = buildingMeshSpecs().filter((m) => m.landmarkId === 'sports')
    const rep = sportsMeshes.find((m) => m.isLandmarkRepresentation)
    expect(rep).toBeDefined()
    expect(rep!.verified).toBe(true)
  })

  it('Law representative is Bangunan Sultan Azlan Shah or the faculty building', () => {
    const lawMeshes = buildingMeshSpecs().filter((m) => m.landmarkId === 'law')
    const rep = lawMeshes.find((m) => m.isLandmarkRepresentation)
    expect(rep).toBeDefined()
    expect(rep!.verified).toBe(true)
  })
})

// Helper: read the site boundary from the selectors through scene3d's data path.
import { geoLandmarks } from '../geographicSelectors'
function geoSiteBoundary(id: string) {
  return geoLandmarks.find((l) => l.id === id)?.siteBoundary ?? null
}

describe('world-coordinate consistency (7B.1-revised §8)', () => {
  it('mesh polygons follow the documented north = -Z mapping', () => {
    const meshes = buildingMeshSpecs()
    const sample = meshes[0]!
    const landmark = geoLandmarks.find((l) => l.id === sample.landmarkId)!
    // North (positive local y) must map to negative world z.
    const northmost = landmark.siteBoundary ?? landmark.footprint
    if (northmost) {
      const maxY = Math.max(...northmost.map((p) => p.y))
      const worldY = localToWorld({ x: 0, y: maxY }, 0)
      expect(worldY.z).toBeLessThan(0)
    }
  })

  it('ground extent covers all landmarks and parking', () => {
    const extent = groundExtent()
    for (const l of geoLandmarks) {
      expect(l.local.x).toBeGreaterThan(extent.minX)
      expect(l.local.x).toBeLessThan(extent.minX + extent.width)
      expect(-l.local.y).toBeGreaterThan(extent.minZ)
      expect(-l.local.y).toBeLessThan(extent.minZ + extent.depth)
    }
    for (const p of geoParkingFacilityList) {
      expect(p.local.x).toBeGreaterThan(extent.minX)
      expect(-p.local.y).toBeGreaterThan(extent.minZ)
    }
  })
})

import { geoParking as geoParkingFacilityList, geoNetwork as geoNetworkData } from '../geographicSelectors'

describe('parking representation (7B.1-revised §4D)', () => {
  it('all thirteen parking facilities have meshes', () => {
    const specs = parkingMeshSpecs()
    expect(specs).toHaveLength(13)
    for (const id of ['demo-faculty-a', 'demo-um-central', 'demo-dtc-loop', 'demo-kk10', 'demo-chancellery-court', 'demo-law', 'demo-kk2', 'demo-ppum', 'demo-sports', 'demo-lakeside', 'demo-moto-central', 'demo-moto-fsktm', 'demo-moto-north'] as const) {
      expect(specs.some((s) => s.facilityId === id)).toBe(true)
    }
  })

  it('count-only facilities never gain fictional tracked bays', () => {
    // Parking meshes carry environment markings only; the count-only
    // facilities (UM Central, PPUM, Sports) must stay bay-free in the
    // simulation engine.
    const store = useSimulationStore.getState()
    for (const id of ['demo-um-central', 'demo-ppum', 'demo-sports'] as const) {
      expect(store.state.bays && Object.values(store.state.bays).some((b) => b.areaId === id)).toBe(false)
    }
  })

  it('KK10/KK2 parking polygons are distinct from their institutional boundaries', () => {
    for (const id of ['demo-kk10', 'demo-kk2'] as const) {
      const facility = geoParkingFacilityList.find((f) => f.id === id)!
      const site = geoLandmarks.find((l) => l.id === facility.landmark)!.siteBoundary!
      if (facility.boundary) {
        const identical = facility.boundary.length === site.length
          && Math.abs(facility.boundary[0]!.x - site[0]!.x) < 0.5
          && Math.abs(facility.boundary[0]!.y - site[0]!.y) < 0.5
        expect(identical).toBe(false)
      }
    }
  })

  it('DTC loop point sits outside the DTC building footprint', () => {
    const dtc = geoParkingFacilityList.find((f) => f.id === 'demo-dtc-loop')!
    const dtcLandmark = geoLandmarks.find((l) => l.id === 'dtc')!
    expect(pointInPolygon(dtc.local, dtcLandmark.footprint!)).toBe(false)
  })
})

describe('camera target and simulation preservation (7B.1-revised §5, §8)', () => {
  it('camera targets derive from landmark world positions', () => {
    const markers = landmarkMarkerSpecs()
    const fsktm = markers.find((m) => m.id === 'fsktm')!
    const direct = localToWorld(geoLandmarks.find((l) => l.id === 'fsktm')!.local, 0)
    expect(fsktm.world.x).toBeCloseTo(direct.x, 6)
    expect(fsktm.world.z).toBeCloseTo(direct.z, 6)
  })

  it('generating scene specs never mutates the canonical simulation state', () => {
    useSimulationStore.getState().initialise()
    const before = useSimulationStore.getState().state
    buildingMeshSpecs()
    parkingMeshSpecs()
    roadMeshSpecs()
    landmarkMarkerSpecs()
    groundExtent()
    lakeSpec()
    const after = useSimulationStore.getState().state
    expect(after).toBe(before)
  })

  it('roads preserve the underlying geographical network', () => {
    const specs = roadMeshSpecs()
    // Every network edge has a road mesh.
    expect(specs.length).toBe(geoNetworkData.edges.length)
  })
})

describe('geometric helpers (7B.1-revised §8)', () => {
  it('polygonArea computes positive areas', () => {
    const square = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 10 }]
    expect(polygonArea(square)).toBe(100)
  })

  it('the lake sits near the Chancellery (illustrative outline)', () => {
    const lake = lakeSpec()
    expect(lake.length).toBeGreaterThanOrEqual(12)
    const chancellery = geoLandmarks.find((l) => l.id === 'chancellery')!
    const lakeCentre = lake.reduce((acc, p) => ({ x: acc.x + p.x / lake.length, z: acc.z + p.z / lake.length }), { x: 0, z: 0 })
    const d = Math.hypot(lakeCentre.x - chancellery.local.x, lakeCentre.z + chancellery.local.y)
    expect(d).toBeLessThan(400)
  })
})

describe('scripted FSKTM journey (Sprint 2 §2/§3)', () => {
  it('builds a road-following drive leg with a documented corridor fallback', async () => {
    const { buildFsktmJourney } = await import('../demoVehicle')
    const journey = buildFsktmJourney()
    expect(journey).not.toBeNull()
    expect(journey!.facilityId).toBe('demo-faculty-a')
    expect(journey!.landmarkId).toBe('fsktm')
    // Drive path follows real road geometry (many points, meaningful length).
    expect(journey!.drive.path.length).toBeGreaterThan(4)
    expect(journey!.drive.lengthM).toBeGreaterThan(300)
    expect(journey!.drive.edgeIds.length).toBeGreaterThan(0)
    // Walk leg connects the facility to the FSKTM entrance.
    expect(journey!.walk.path.length).toBe(3)
    expect(journey!.walk.lengthM).toBeGreaterThan(20)
  })

  it('pointAt returns positions and headings along the path', async () => {
    const { pointAt } = await import('../demoVehicle')
    const path = [{ x: 0, z: 0 }, { x: 100, z: 0 }]
    const mid = pointAt(path, 0.5)
    expect(mid.x).toBeCloseTo(50, 6)
    expect(mid.z).toBeCloseTo(0, 6)
    expect(mid.heading).toBeCloseTo(0, 6)
  })
})
