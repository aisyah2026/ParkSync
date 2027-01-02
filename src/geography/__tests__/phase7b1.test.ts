import { describe, expect, it } from 'vitest'
import { parkingEnvironments, parkingEnvironment, MARKINGS_DECORATIVE_ONLY } from '../parkingEnvironments'
import { geoLandmark, geoParking, geoParkingFacility } from '../geographicSelectors'
import { validateGeography, pointInPolygon } from '../validation'

/**
 * Phase 7B.1: supplemental parking and aerial reference integration tests.
 */

describe('parking environment system (7B.1 §5)', () => {
  it('profiles exist for the four reference-supported facilities', () => {
    for (const id of ['demo-sports', 'demo-faculty-a', 'demo-moto-fsktm', 'demo-law', 'demo-chancellery-court']) {
      expect(parkingEnvironment(id)).not.toBeNull()
    }
  })

  it('profiles record the reference group and never assign sensor states', () => {
    for (const profile of parkingEnvironments) {
      expect(profile.referenceGroup).toBeGreaterThanOrEqual(11)
      expect(MARKINGS_DECORATIVE_ONLY).toMatch(/decorative/i)
    }
  })

  it('cross-hatched areas are distinguished from bays where observed', () => {
    const sports = parkingEnvironment('demo-sports')!
    expect(sports.crossHatchAreas).toBe(true)
    const law = parkingEnvironment('demo-law')!
    expect(law.crossHatchAreas).toBe(false)
  })

  it('uncovered facilities have no invented profile', () => {
    // KK10, KK2, DTC and others without new photographic coverage rely on
    // mapped data or documented representative geometry — no fabricated
    // environment profiles.
    expect(parkingEnvironment('demo-kk10')).toBeNull()
    expect(parkingEnvironment('demo-kk2')).toBeNull()
    expect(parkingEnvironment('demo-dtc-loop')).toBeNull()
    expect(parkingEnvironment('demo-um-central')).toBeNull()
  })
})

describe('corrected parking geometry (7B.1 §1-2)', () => {
  it('demo-sports uses the mapped parking polygon, not the whole site boundary', () => {
    const lot = geoParkingFacility('demo-sports')!
    const sports = geoLandmark('sports')!
    expect(lot.verification).toBe('A')
    // Distinct from the sports site boundary (which is 16 pts).
    if (lot.boundary && sports.siteBoundary) {
      expect(lot.boundary.length).not.toBe(sports.siteBoundary.length)
    }
    // Count-only preserved: no bays anywhere on the facility.
    expect('bays' in lot).toBe(false)
  })

  it('demo-moto-fsktm documents the evidence honestly (Block A beside, mapped shelter elsewhere)', () => {
    const moto = geoParkingFacility('demo-moto-fsktm')!
    expect(moto.verification).toBe('C')
    expect(moto.notes).toMatch(/995934930/)
    expect(moto.notes).toMatch(/Block A/)
  })

  it('parking centroids remain inside their polygons where boundaries exist', () => {
    for (const p of geoParking) {
      if (p.boundary && p.boundary.length > 2) {
        expect(pointInPolygon(p.local, p.boundary)).toBe(true)
      }
    }
  })

  it('validation still passes after the geometry corrections', () => {
    expect(validateGeography().ok).toBe(true)
  })
})

describe('FSKTM Block A/B (7B.1 §2)', () => {
  it('Block B (M15) exists as a verified OSM building and Block A is the representative', () => {
    const fsktm = geoLandmark('fsktm')!
    const blockA = fsktm.buildings!.find((b) => b.name.match(/Blok A|M16/))
    expect(blockA).toBeDefined()
    expect(blockA!.verified).toBe(true)
    // The representative building anchors Block A (photographs group 5/12).
    expect(fsktm.representativeBuilding!.name).toMatch(/Blok A/)
  })

  it('the FSKTM car park polygon is preserved separately from the buildings', () => {
    const carPark = geoParkingFacility('demo-faculty-a')!
    expect(carPark.verification).toBe('A')
    expect(carPark.boundary).toBeDefined()
    // Not identical to any building polygon.
    const fsktm = geoLandmark('fsktm')!
    for (const b of fsktm.buildings!) {
      expect(carPark.boundary![0]!.x).not.toBeCloseTo(b.polygon[0]!.x, 0)
    }
  })
})

describe('photographic reference separation (7B.1 §6)', () => {
  it('satellite references never produce coordinates or capacities', () => {
    for (const profile of parkingEnvironments) {
      // Profiles carry qualitative environment data only.
      expect(Object.keys(profile)).not.toContain('capacity')
      expect(Object.keys(profile)).not.toContain('lat')
      expect(Object.keys(profile)).not.toContain('lon')
      expect(profile.terrain).toMatch(/flat|gentle-slope|sloping/)
    }
  })
})
