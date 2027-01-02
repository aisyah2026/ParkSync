/**
 * Parking environment system (Phase 7B.1 §5): a reusable, data-driven
 * description of parking environments — bay markings, surfaces, circulation,
 * cross-hatched non-parking areas, kerbs, landscaped islands and covered
 * walkways — derived from the owner-supplied satellite/photographic
 * references. Decorative only: no individual sensor states are assigned to
 * markings, and cross-hatched areas are never parking bays.
 *
 * Environment profiles are applied per facility according to the reference
 * evidence (photographic-reference-register.json groups 11–14), not
 * indiscriminately to every landmark.
 */

export type KerbStyle = 'black-white'
export type MarkingColour = 'yellow' | 'white'

export interface ParkingEnvironmentProfile {
  /** Facility this profile describes (approved simulation id). */
  readonly facilityId: string
  /** Reference group that evidences the profile (register group number). */
  readonly referenceGroup: number
  /** Bay marking colour(s) observed. */
  readonly markings: { colour: MarkingColour; kind: 'bays' | 'crossing' }[]
  /** Surface treatment. */
  readonly surface: 'asphalt' | 'paved'
  /** Cross-hatched non-parking areas observed (never bays). */
  readonly crossHatchAreas: boolean
  /** Kerb treatment. */
  readonly kerbs: KerbStyle | null
  /** Landscaped islands within the parking area. */
  readonly landscapedIslands: boolean
  /** Covered pedestrian walkways adjacent. */
  readonly coveredWalkways: boolean
  /** Internal vehicle circulation areas (driving aisles between rows). */
  readonly internalCirculation: boolean
  /** Qualitative terrain (photographs; never measured). */
  readonly terrain: 'flat' | 'gentle-slope' | 'sloping'
  /** Free-text modelling notes for Phase 7B.2/7B.3 decoration. */
  readonly notes: string
}

export const parkingEnvironments: ParkingEnvironmentProfile[] = [
  {
    facilityId: 'demo-sports',
    referenceGroup: 11,
    markings: [{ colour: 'white', kind: 'bays' }, { colour: 'yellow', kind: 'crossing' }],
    surface: 'asphalt',
    crossHatchAreas: true,
    kerbs: null,
    landscapedIslands: false,
    coveredWalkways: false,
    internalCirculation: true,
    terrain: 'flat',
    notes: 'Satellite reference: parking rows beside the sports centre building, white bay markings, yellow cross-hatched non-parking zones, open paved circulation, adjacent roads and vegetation.',
  },
  {
    facilityId: 'demo-faculty-a',
    referenceGroup: 12,
    markings: [{ colour: 'yellow', kind: 'bays' }, { colour: 'yellow', kind: 'crossing' }],
    surface: 'asphalt',
    crossHatchAreas: true,
    kerbs: 'black-white',
    landscapedIslands: true,
    coveredWalkways: true,
    internalCirculation: true,
    terrain: 'gentle-slope',
    notes: 'Aerial reference: multiple outdoor parking rows with yellow bay markings, landscaped central islands, covered walkways, B/W kerbs, sloping terrain around Blocks A/B.',
  },
  {
    facilityId: 'demo-moto-fsktm',
    referenceGroup: 12,
    markings: [{ colour: 'yellow', kind: 'bays' }],
    surface: 'asphalt',
    crossHatchAreas: false,
    kerbs: 'black-white',
    landscapedIslands: false,
    coveredWalkways: true,
    internalCirculation: false,
    terrain: 'gentle-slope',
    notes: 'Motorcycle parking beside Block A (photographs); yellow markings, shared kerbs and walkways with the car park. Independent facility — geometry not inferred from the car park.',
  },
  {
    facilityId: 'demo-law',
    referenceGroup: 13,
    markings: [{ colour: 'yellow', kind: 'bays' }],
    surface: 'asphalt',
    crossHatchAreas: false,
    kerbs: null,
    landscapedIslands: false,
    coveredWalkways: false,
    internalCirculation: true,
    terrain: 'sloping',
    notes: 'Photographs: large outdoor paved court with yellow markings, wide circulation, rows beside faculty buildings, raised parking areas on landscaped slopes.',
  },
  {
    facilityId: 'demo-chancellery-court',
    referenceGroup: 14,
    markings: [{ colour: 'yellow', kind: 'bays' }],
    surface: 'asphalt',
    crossHatchAreas: false,
    kerbs: 'black-white',
    landscapedIslands: false,
    coveredWalkways: false,
    internalCirculation: true,
    terrain: 'gentle-slope',
    notes: 'Photographs: paved court adjacent to the Chancellery façade, yellow markings, entrance canopy/stair/ramp relationship, flagpoles, B/W kerbs, landscaped slopes and mature trees.',
  },
]

/** The environment profile for one facility, or null when no reference evidence covers it. */
export function parkingEnvironment(facilityId: string): ParkingEnvironmentProfile | null {
  return parkingEnvironments.find((p) => p.facilityId === facilityId) ?? null
}

/** Decorative-marking rule: markings never carry sensor states. */
export const MARKINGS_DECORATIVE_ONLY = 'Parking markings are decorative environment features. Individual bays carry sensor states only inside the approved bay-level simulation (bayLayouts.ts); count-only facilities never gain bays, and cross-hatched areas are never bays.'
