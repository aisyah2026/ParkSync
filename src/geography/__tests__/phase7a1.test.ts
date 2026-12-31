import { describe, expect, it } from 'vitest'
import { geoLandmarks, geoParking, geoNetwork, geoMetadata, geoLandmark, geoParkingFacility } from '../geographicSelectors'
import { validateGeography, pointInPolygon, facilityToLandmarkDistance } from '../validation'
import { localDistance } from '../coordinateTransforms'

/**
 * Phase 7A.1 §13: geographical corrections tests — landmark identity
 * integrity (photographic + OSM evidence), parking/building polygon
 * separation, network topology after junction splitting, and the strict
 * separation of photographic observations from measured geography.
 */

describe('corrected landmark identities (7A.1 §6)', () => {
  it('all nine landmarks are class A with OSM-sourced positions; buildings have footprints', () => {
    for (const l of geoLandmarks) {
      expect(l.verification).toBe('A')
      // 7A.2 restructure: institutional sites (FSKTM, KK10, KK2, Law,
      // sports) carry a siteBoundary plus individual building polygons —
      // never a building footprint to extrude. Single-building landmarks
      // carry the footprint directly. UM Central is the open interchange.
      if (['fsktm', 'kk10', 'kk2', 'law', 'sports'].includes(l.id)) {
        expect(l.siteBoundary).toBeDefined()
        expect(l.buildings!.length).toBeGreaterThan(0)
        expect(l.representativeBuilding).toBeDefined()
        expect(l.representativeBuilding!.verified).toBe(true)
        expect(l.footprint).toBeUndefined()
      } else if (l.id !== 'umcentral') {
        expect(l.footprint).toBeDefined()
        expect(l.footprint!.length).toBeGreaterThanOrEqual(5)
        expect(l.siteBoundary).toBeUndefined()
      }
    }
    expect(geoLandmarks).toHaveLength(9)
  })

  it('UM Central is the transport interchange, not the Perdanasiswa auditorium', () => {
    const um = geoLandmark('umcentral')!
    expect(um.source.name).toBe('UM Central')
    // The interchange node sits beside the library/perdanasiswa area but is
    // a distinct bus-stop feature at the documented position.
    expect(um.lat).toBeCloseTo(3.12109, 4)
    expect(um.lon).toBeCloseTo(101.65363, 4)
    expect(um.notes).toMatch(/transport interchange/i)
    expect(um.notes).not.toMatch(/auditorium is the landmark/)
  })

  it('Pusat Sukan is the actual sports centre building, not the Varsiti Sukan shop', () => {
    const sports = geoLandmark('sports')!
    expect(sports.source.name).toBe('Pusat Sukan Universiti Malaya')
    expect(sports.lat).toBeCloseTo(3.13159, 4)
    expect(sports.notes).toMatch(/CORRECTED/i)
  })

  it('FSKTM is the faculty building polygon, not the bus stop', () => {
    const fsktm = geoLandmark('fsktm')!
    expect(fsktm.source.name).toMatch(/Sains Komputer/)
    // 7A.2: the matched polygon is the institutional site; Block A is the
    // representative building.
    expect(fsktm.siteBoundary!.length).toBe(22)
    expect(fsktm.representativeBuilding!.name).toMatch(/Blok A/)
    expect(fsktm.notes).toMatch(/CORRECTED/)
  })

  it('KK10 is Kolej Kediaman Tun Ahmad Zaidi', () => {
    const kk10 = geoLandmark('kk10')!
    expect(kk10.name).toBe('Kolej Kediaman Tun Ahmad Zaidi')
    expect(kk10.source.name).toMatch(/Tun Ahmad Zaidi/)
    expect(kk10.siteBoundary!.length).toBe(28)
    expect(kk10.representativeBuilding!.name).toMatch(/Blok/)
  })

  it('KK2 is Kolej Kediaman Tuanku Bahiyah near DTC — the old estimate was wrong', () => {
    const kk2 = geoLandmark('kk2')!
    expect(kk2.name).toBe('Kolej Kediaman Tuanku Bahiyah')
    expect(kk2.verification).toBe('A')
    expect(kk2.siteBoundary!.length).toBe(54)
    expect(kk2.representativeBuilding!.name).toMatch(/Blok/)
    // Near DTC (documented correction): within ~700 m of it.
    const dtc = geoLandmark('dtc')!
    expect(localDistance(kk2.local, dtc.local)).toBeLessThan(700)
    // Far from KK10 (the old estimate placed it ~1.4 km away wrongly).
    const kk10 = geoLandmark('kk10')!
    expect(localDistance(kk2.local, kk10.local)).toBeGreaterThan(1500)
  })

  it('Law is the faculty building, with Sultan Azlan Shah context recorded', () => {
    const law = geoLandmark('law')!
    expect(law.source.name).toBe('Fakulti Undang-Undang')
    expect(law.siteBoundary!.length).toBe(19)
    expect(law.notes).toMatch(/Sultan Azlan Shah/)
  })

  it('Chancellery and DTC footprints are preserved from 7A', () => {
    expect(geoLandmark('chancellery')!.footprint!.length).toBe(7)
    expect(geoLandmark('dtc')!.footprint!.length).toBe(66)
    expect(geoLandmark('chancellery')!.source.name).toBe('Bangunan Canseleri')
    expect(geoLandmark('dtc')!.source.name).toBe('Dewan Tunku Canselor')
  })
})

describe('parking polygon separation (7A.1 §7)', () => {
  it('parking geometries are distinct from their landmark building footprints', () => {
    for (const p of geoParking) {
      const l = geoLandmark(p.landmark)!
      if (!p.boundary || !l.footprint) continue
      // The parking boundary must not be the identical building polygon.
      const firstPoint = p.boundary[0]!
      const sameAsBuilding = l.footprint.some((fp) => Math.abs(fp.x - firstPoint.x) < 0.5 && Math.abs(fp.y - firstPoint.y) < 0.5)
      if (p.id === 'demo-dtc-loop' || p.id === 'demo-chancellery-court') {
        // Corrected in 7A.1: no longer the building polygon.
        expect(sameAsBuilding).toBe(false)
        expect(p.notes).toMatch(/distinct from/i)
      }
    }
  })

  it('no parking facility lies inside an unrelated building footprint', () => {
    for (const p of geoParking) {
      for (const l of geoLandmarks) {
        if (!l.footprint || l.id === p.landmark) continue
        expect(pointInPolygon(p.local, l.footprint)).toBe(false)
        if (p.boundary) {
          // Every boundary point also stays out of unrelated buildings.
          for (const bp of p.boundary) expect(pointInPolygon(bp, l.footprint!)).toBe(false)
        }
      }
    }
  })

  it('parking types are preserved and count-only facilities stay bay-free', () => {
    for (const id of ['demo-um-central', 'demo-ppum', 'demo-sports']) {
      const facility = geoParkingFacility(id)!
      expect(facility.boundary === undefined || facility.boundary.length > 0).toBe(true)
      expect('bays' in facility).toBe(false)
    }
    const dtc = geoParkingFacility('demo-dtc-loop')!
    expect(dtc.parkingType).toBe('roadside')
    const moto = geoParkingFacility('demo-moto-central')!
    expect(moto.parkingType).toBe('motorcycle')
  })

  it('lakeside documents the lake catchment rather than adjacency', () => {
    const lakeside = geoParkingFacility('demo-lakeside')!
    const sports = geoLandmark('sports')!
    const d = facilityToLandmarkDistance(lakeside, sports)
    expect(d).toBeGreaterThan(1000)
    expect(lakeside.notes).toMatch(/Tasik Varsiti|lake|catchment/i)
  })
})

describe('network topology after junction splitting (7A.1 §8)', () => {
  it('every edge endpoint resolves to a node in the node set', () => {
    const nodeIds = new Set(geoNetwork.nodes.map((n) => n.id))
    for (const edge of geoNetwork.edges) {
      expect(nodeIds.has(edge.from)).toBe(true)
      expect(nodeIds.has(edge.to)).toBe(true)
    }
  })

  it('edges were split at genuine junctions (more edges, fewer standalone nodes than before)', () => {
    // Before: 1344 edges / 5797 rounded-key nodes; after splitting at
    // junctions: 2451 edges over 1958 nodes (junction + endpoint nodes).
    // 7A.2: extent extended to PPUM; junction splitting over the larger set.
    // C4: the mapped driveways of KK10 and FSKTM and a footpath (7 edges), and the ring road split where they join it (3).
    expect(geoNetwork.edgeCount).toBe(3090)
    expect(geoNetwork.nodeCount).toBe(2444)
  })

  it('topology statistics report vehicle and pedestrian networks separately', () => {
    const topology = (geoNetwork as unknown as { topology?: { vehicle: { components: number; percentReachableInLargest: number }; pedestrian: { components: number; percentReachableInLargest: number } } }).topology
    expect(topology).toBeDefined()
    expect(topology!.vehicle.percentReachableInLargest).toBeGreaterThan(80)
    expect(topology!.pedestrian.percentReachableInLargest).toBeGreaterThan(40)
    // No artificial connections: components > 1 is honest fragmentation.
    expect(topology!.vehicle.components).toBeGreaterThan(1)
  })

  it('geometry lengths still agree with stated distances after splitting', () => {
    for (const edge of geoNetwork.edges.slice(0, 300)) {
      let geom = 0
      for (let i = 1; i < edge.geometry.length; i++) geom += localDistance(edge.geometry[i - 1]!, edge.geometry[i]!)
      expect(Math.abs(geom - edge.distanceM)).toBeLessThanOrEqual(Math.max(1, edge.distanceM * 0.05))
    }
  })

  it('intermediate geometry points are not standalone nodes', () => {
    // Junction/endpoint nodes carry coordinates matching edge geometry
    // endpoints; a mid-polyline point of one edge only appears as a node if
    // another edge shares it (genuine junction).
    const endpointKeys = new Set<string>()
    for (const edge of geoNetwork.edges) {
      const first = edge.geometry[0]!
      const last = edge.geometry[edge.geometry.length - 1]!
      endpointKeys.add(`${first.x.toFixed(3)}_${first.y.toFixed(3)}`)
      endpointKeys.add(`${last.x.toFixed(3)}_${last.y.toFixed(3)}`)
    }
    const midOnly = geoNetwork.nodes.filter((n) => {
      const key = `${n.local.x.toFixed(3)}_${n.local.y.toFixed(3)}`
      return !endpointKeys.has(key)
    })
    // Every node must be an endpoint of at least one edge.
    expect(midOnly).toHaveLength(0)
  })
})

describe('photographic observations stay separated from measured geography (7A.1 §3)', () => {
  it('dataset notes record photographic identity but positions come from OSM', () => {
    for (const l of geoLandmarks) {
      // Position source is always the OSM element (or documented estimate).
      expect(l.source.type).toMatch(/way|node|relation|estimate/)
      // Photographic identity, when present, is metadata — never a position source.
      if (l.identity) expect(l.identity).toMatch(/photographs|group/i)
    }
  })

  it('no parking notes claim verified boundaries for estimated placements', () => {
    for (const p of geoParking) {
      if (p.verification === 'A') continue
      expect(p.notes).toMatch(/estimated|illustrative|representative|CORRECTED|rides the corrected/i)
      expect(p.notes).not.toMatch(/^verified/i)
    }
  })

  it('the metadata keeps OSM attribution and the estimate disclaimer separate', () => {
    expect(geoMetadata.attributionNotice).toMatch(/OpenStreetMap contributors/)
    const estimates = geoMetadata.sources.find((s) => s.id === 'estimated-positions')
    expect(estimates).toBeDefined()
    expect(estimates!.kind).toMatch(/approximation|unverified/)
  })
})

describe('regression: validation and simulation separation still hold (7A.1 §13)', () => {
  it('validation passes after all corrections', () => {
    const result = validateGeography()
    expect(result.ok).toBe(true)
    expect(result.summary.landmarks).toBe(9)
    expect(result.summary.parking).toBe(13)
    expect(result.summary.approximateFeatures.length).toBeGreaterThan(0)
  })
})
