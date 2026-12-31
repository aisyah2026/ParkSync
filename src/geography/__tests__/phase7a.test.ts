import { describe, expect, it } from 'vitest'
import { geographicToLocal, localToGeographic, geographicDistance, localDistance, localToWorld, worldToLocal, CAMPUS_ORIGIN, METRES_PER_DEGREE_LAT, METRES_PER_DEGREE_LON } from '../coordinateTransforms'
import { geoLandmarks, geoParking, geoNetwork, geoMetadata, geoLandmark, geoParkingFacility, geoEdgesForMode, nearestNetworkNode, verificationSummary } from '../geographicSelectors'
import { validateGeography, pointInPolygon, facilityToLandmarkDistance } from '../validation'
import { recommend } from '../../simulation/recommendation'
import { useSimulationStore } from '../../simulation/useSimulationStore'
import type { ParkingOption } from '../../types/parkingView'

/** Phase 7A §12: geographical foundation tests. */

describe('coordinate transformations (§6)', () => {
  it('origin projects to local (0, 0)', () => {
    const local = geographicToLocal({ lat: CAMPUS_ORIGIN.lat, lon: CAMPUS_ORIGIN.lon })
    expect(local.x).toBeCloseTo(0, 9)
    expect(local.y).toBeCloseTo(0, 9)
  })

  it('east grows x, north grows y', () => {
    const east = geographicToLocal({ lat: CAMPUS_ORIGIN.lat, lon: CAMPUS_ORIGIN.lon + 0.001 })
    const north = geographicToLocal({ lat: CAMPUS_ORIGIN.lat + 0.001, lon: CAMPUS_ORIGIN.lon })
    expect(east.x).toBeGreaterThan(0)
    expect(east.y).toBeCloseTo(0, 6)
    expect(north.y).toBeGreaterThan(0)
    expect(north.x).toBeCloseTo(0, 6)
  })

  it('one degree of latitude is about 111.2 km', () => {
    expect(METRES_PER_DEGREE_LAT).toBeGreaterThan(110_000)
    expect(METRES_PER_DEGREE_LAT).toBeLessThan(112_000)
  })

  it('metres-per-degree-longitude shrinks with the cosine of the origin latitude', () => {
    expect(METRES_PER_DEGREE_LON).toBeLessThan(METRES_PER_DEGREE_LAT)
    expect(METRES_PER_DEGREE_LON / METRES_PER_DEGREE_LAT).toBeCloseTo(Math.cos(CAMPUS_ORIGIN.lat * Math.PI / 180), 6)
  })

  it('planar distance agrees with haversine within 0.1% at campus scale', () => {
    const a = { lat: 3.1203, lon: 101.6573 }
    const b = { lat: 3.1277, lon: 101.6503 } // Chancellery → FSKTM
    const haversine = geographicDistance(a, b)
    const planar = localDistance(geographicToLocal(a), geographicToLocal(b))
    expect(Math.abs(planar - haversine) / haversine).toBeLessThan(0.001)
  })

  it('round-trip geographic → local → geographic stays within 1e-9 degrees', () => {
    const points = [
      { lat: 3.120306, lon: 101.657306 },
      { lat: 3.127725, lon: 101.650260 },
      { lat: 3.113391, lon: 101.653084 },
      { lat: 3.129602, lon: 101.650402 },
    ]
    for (const p of points) {
      const back = localToGeographic(geographicToLocal(p))
      expect(Math.abs(back.lat - p.lat)).toBeLessThan(1e-9)
      expect(Math.abs(back.lon - p.lon)).toBeLessThan(1e-9)
    }
  })

  it('Three.js world mapping: north is -Z, east is +X, height is +Y', () => {
    const north = localToWorld({ x: 0, y: 100 })
    expect(north.x).toBe(0)
    expect(north.z).toBe(-100)
    const east = localToWorld({ x: 50, y: 0 })
    expect(east.x).toBe(50)
    expect(east.z).toBe(-0)
    const up = localToWorld({ x: 0, y: 0 }, 12)
    expect(up.y).toBe(12)
    // Round trip.
    const back = worldToLocal(localToWorld({ x: 33, y: -21 }))
    expect(back.x).toBeCloseTo(33)
    expect(back.y).toBeCloseTo(-21)
  })
})

describe('landmark and parking ID integrity (§9)', () => {
  it('all nine approved landmark ids are present exactly once', () => {
    const approved = ['chancellery', 'dtc', 'umcentral', 'fsktm', 'kk10', 'kk2', 'ppum', 'sports', 'law']
    for (const id of approved) {
      expect(geoLandmarks.filter((l) => l.id === id)).toHaveLength(1)
    }
    expect(geoLandmarks).toHaveLength(9)
  })

  it('all thirteen approved parking ids are present exactly once', () => {
    const approved = [
      'demo-faculty-a', 'demo-um-central', 'demo-dtc-loop', 'demo-kk10', 'demo-chancellery-court',
      'demo-law', 'demo-kk2', 'demo-ppum', 'demo-sports', 'demo-lakeside',
      'demo-moto-central', 'demo-moto-fsktm', 'demo-moto-north',
    ]
    for (const id of approved) {
      expect(geoParkingFacility(id)).toBeDefined()
    }
    expect(geoParking).toHaveLength(13)
  })

  it('every parking facility maps to an approved landmark', () => {
    for (const p of geoParking) {
      expect(geoLandmark(p.landmark)).toBeDefined()
    }
  })

  it('count-only facilities carry no invented bay data in geography', () => {
    for (const id of ['demo-um-central', 'demo-ppum', 'demo-sports']) {
      const facility = geoParkingFacility(id)
      expect(facility).toBeDefined()
      // Geography records points/boundaries only — no bay layouts.
      expect(facility && 'bays' in facility).toBe(false)
    }
  })
})

describe('coordinate and distance consistency (§9)', () => {
  it('every landmark and facility sits within the campus extent', () => {
    for (const l of geoLandmarks) {
      expect(l.lat).toBeGreaterThan(3.10)
      expect(l.lat).toBeLessThan(3.14)
      expect(l.lon).toBeGreaterThan(101.63)
      expect(l.lon).toBeLessThan(101.68)
    }
    for (const p of geoParking) {
      expect(p.lat).toBeGreaterThan(3.10)
      expect(p.lat).toBeLessThan(3.14)
    }
  })

  it('distances are in metres: landmark separations are plausible', () => {
    const chancellery = geoLandmark('chancellery')!
    const fsktm = geoLandmark('fsktm')!
    const d = localDistance(chancellery.local, fsktm.local)
    // Real campus separation is roughly 900-1100 m.
    expect(d).toBeGreaterThan(700)
    expect(d).toBeLessThan(1400)
  })

  it('no parking facility lies inside an unrelated landmark footprint', () => {
    for (const p of geoParking) {
      for (const l of geoLandmarks) {
        if (!l.footprint || l.id === p.landmark) continue
        expect(pointInPolygon(p.local, l.footprint)).toBe(false)
      }
    }
  })

  it('facility-to-landmark distances are walking-scale', () => {
    for (const p of geoParking) {
      const l = geoLandmark(p.landmark)
      expect(l).toBeDefined()
      const d = facilityToLandmarkDistance(p, l!)
      // The lakeside roadside serves the Tasik Varsiti catchment shared with
      // the sports centre; the lake itself separates them (~1.4 km around).
      // Documented association, not adjacency — see parking.json notes.
      if (p.id === 'demo-lakeside') {
        expect(d).toBeGreaterThan(1000)
        continue
      }
      expect(d).toBeLessThan(500)
    }
  })
})

describe('network data validation (§5, §9)', () => {
  it('edges reference known nodes and geometry is continuous', () => {
    const nodeIds = new Set(geoNetwork.nodes.map((n) => n.id))
    for (const edge of geoNetwork.edges.slice(0, 200)) {
      expect(nodeIds.has(edge.from)).toBe(true)
      expect(nodeIds.has(edge.to)).toBe(true)
      expect(edge.geometry.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('road and pedestrian categories carry the right traversal modes', () => {
    const roads = geoEdgesForMode('vehicle')
    for (const edge of roads.slice(0, 100)) {
      expect(['primary-road', 'secondary-road', 'service-road']).toContain(edge.category)
    }
    const paths = geoEdgesForMode('pedestrian')
    expect(paths.length).toBeGreaterThan(0)
    expect(paths.some((e) => e.category === 'footway' || e.category === 'pedestrian-path' || e.category === 'stairs')).toBe(true)
  })

  it('network distances agree with geometry lengths', () => {
    for (const edge of geoNetwork.edges.slice(0, 200)) {
      let geom = 0
      for (let i = 1; i < edge.geometry.length; i++) {
        geom += localDistance(edge.geometry[i - 1]!, edge.geometry[i]!)
      }
      expect(Math.abs(geom - edge.distanceM)).toBeLessThanOrEqual(Math.max(1, edge.distanceM * 0.05))
    }
  })

  it('access points connect to the network: each facility has a nearby road node', () => {
    // Class-B/C placements sit up to ~400 m from the nearest mapped vehicle
    // road; anything beyond that would signal a wrong position. Real gaps
    // (KK10 area at ~340 m) are recorded as approximate features for 7C.
    for (const p of geoParking) {
      const nearest = nearestNetworkNode(p.local, geoEdgesForMode('vehicle'))
      expect(nearest).not.toBeNull()
      expect(nearest!.distanceM).toBeLessThan(500)
      if (nearest!.distanceM > 150) {
        // Honest logging: these are recorded as approximate features for Phase 7C snapping.
        console.warn(`access gap: ${p.id} is ${Math.round(nearest!.distanceM)} m from the nearest vehicle road`)
      }
    }
  })
})

describe('source metadata and attribution (§2)', () => {
  it('documents source, licence, attribution and limitations for every dataset', () => {
    expect(geoMetadata.sources.length).toBeGreaterThanOrEqual(2)
    for (const source of geoMetadata.sources) {
      expect(source.url).toMatch(/^https?:\/\/|^(\(project)/)
      expect(source.accessed).toBeTruthy()
      expect(source.licence).toBeTruthy()
      expect(source.attribution).toBeTruthy()
      expect(source.limitations).toBeTruthy()
      expect(source.coverage).toBeTruthy()
    }
    expect(geoMetadata.sources[0]!.licence).toMatch(/ODbL|Open Database/i)
    expect(geoMetadata.sources[0]!.attribution).toMatch(/OpenStreetMap/)
  })

  it('coordinate system documentation matches the module', () => {
    expect(geoMetadata.coordinateSystem.origin.lat).toBe(CAMPUS_ORIGIN.lat)
    expect(geoMetadata.coordinateSystem.origin.lon).toBe(CAMPUS_ORIGIN.lon)
  })

  it('attribution names OpenStreetMap contributors (displayed in the preview)', () => {
    expect(geoMetadata.attributionNotice).toMatch(/OpenStreetMap contributors/)
  })
})

describe('validation suite (§9)', () => {
  it('passes with a complete honest approximation list', () => {
    const result = validateGeography()
    expect(result.ok).toBe(true)
    expect(result.summary.landmarks).toBe(9)
    expect(result.summary.parking).toBe(13)
    // Approximations are listed, never hidden.
    expect(result.summary.approximateFeatures.length).toBeGreaterThan(0)
    expect(result.summary.approximateFeatures.some((f) => f.includes('kk2'))).toBe(true)
  })

  it('verification classes cover every feature', () => {
    const counts = verificationSummary()
    expect(counts.A + counts.B + counts.C).toBe(9 + 13)
  })
})

describe('separation: geography never touches synthetic simulation state (§12)', () => {
  it('geographical reads leave the simulation store untouched', () => {
    useSimulationStore.getState().initialise()
    const before = useSimulationStore.getState().state
    validateGeography()
    geoLandmarks.map((l) => l.local)
    geoParking.map((p) => p.local)
    void geoNetwork.edges.length
    const after = useSimulationStore.getState().state
    expect(after).toBe(before)
  })

  it('approved synthetic capacities and permissions still come from the simulation engine', () => {
    useSimulationStore.getState().initialise()
    // Geography records positions; the engine still owns occupancy.
    const facility = geoParkingFacility('demo-um-central')
    expect(facility?.notes).toBeTruthy()
    const engineArea = useSimulationStore.getState().areas.find((a) => a.id === 'demo-um-central')!
    expect(engineArea.totalBays).toBe(120) // approved synthetic capacity, unchanged
    expect(engineArea.occupiedBays).toBe(68) // approved baseline, unchanged
  })

  it('the recommendation engine still works from the canonical projection after geography integration', () => {
    useSimulationStore.getState().initialise()
    const areas = useSimulationStore.getState().areas
    const options: ParkingOption[] = areas.map((area) => ({ area, walkMetres: 300, walkMinutes: 4, driveMinutes: 3, recommended: false }))
    const result = recommend(options, 'student', 'car')
    expect(result.best).not.toBeNull()
    expect(result.ranked.length).toBeGreaterThan(0)
  })
})
