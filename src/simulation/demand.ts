/**
 * Synthetic campus demand profiles. These are demonstration assumptions, not
 * verified UM traffic patterns; nothing here should ever be presented as
 * survey data. Demand configuration is plain data, deliberately separate from
 * event processing (reducer.ts).
 *
 * Model: for each facility category and each simulated minute, expected
 * arrivals and departures per hour are derived from an activity curve over the
 * day. The scheduler converts the rates into probabilistic minutes using the
 * seeded RNG. Rates are deliberately low (fractions of a vehicle per minute)
 * so a full day generates a manageable number of events for future 3D
 * rendering.
 */
import type { ParkingZoneKind } from '../types'

/** Per-category hourly arrival/departure rates at a reference intensity. */
export interface DemandProfile {
  /** Human-readable explanation of the assumed pattern. */
  readonly note: string
  /** 24 hourly arrival rates, vehicles per hour at intensity 1. */
  readonly arrivals: readonly number[]
  /** 24 hourly departure rates, vehicles per hour at intensity 1. */
  readonly departures: readonly number[]
}

const hours = (values: number[]): readonly number[] => {
  if (values.length !== 24) throw new Error('demand curve needs 24 hourly values')
  return values
}

/**
 * Category profiles. Indices are hours 0..23 (midnight..11 PM).
 *
 * Reasoning for the defaults (synthetic, plausible campus shapes):
 * - Faculty: arrivals climb from 7 AM, peak 8-10 AM lectures, sustained
 *   through the academic day, departures dominate 4-6 PM.
 * - Residential: departures peak 7-9 AM as students leave, returns peak
 *   5-8 PM, high overnight occupancy (few events at night).
 * - Outdoor lots: gentle daytime hump, busy midday, quiet overnight.
 * - Roadside: short-stay turnover — moderate arrivals and departures all day.
 * - Motorcycle: like faculty but lighter and slightly later mornings.
 * - Sports: afternoon/evening recreational peak (2-9 PM), quiet mornings.
 * - Hospital (PPUM): sustained daytime demand 8 AM-6 PM, minimal academic
 *   shaping, low overnight.
 * - Hub (UM Central): steady daytime traffic with a lunchtime bump.
 */
export const categoryProfiles: Record<'faculty' | 'residential' | 'outdoor' | 'roadside' | 'motorcycle' | 'sports' | 'hospital' | 'hub', DemandProfile> = {
  faculty: {
    note: 'Morning academic arrivals, sustained day, late-afternoon departures.',
    arrivals: hours([0, 0, 0, 0, 0, 0.2, 1.2, 3.2, 4.0, 3.4, 2.4, 2.0, 1.8, 1.8, 1.8, 1.6, 1.2, 0.6, 0.2, 0.1, 0, 0, 0, 0]),
    departures: hours([0, 0, 0, 0, 0, 0.1, 0.4, 0.6, 0.8, 0.8, 0.8, 1.0, 1.2, 1.0, 1.0, 1.4, 2.6, 3.0, 1.6, 0.4, 0.1, 0, 0, 0]),
  },
  residential: {
    note: 'Morning departures, late-afternoon returns, high overnight occupancy.',
    arrivals: hours([0, 0, 0, 0, 0, 0.1, 0.3, 0.5, 0.5, 0.3, 0.2, 0.2, 0.2, 0.2, 0.4, 0.8, 1.6, 2.0, 1.4, 0.6, 0.2, 0.1, 0, 0]),
    departures: hours([0, 0, 0, 0, 0, 0.4, 1.6, 2.2, 1.4, 0.6, 0.3, 0.2, 0.2, 0.2, 0.2, 0.3, 0.4, 0.4, 0.3, 0.1, 0, 0, 0, 0]),
  },
  outdoor: {
    note: 'Gentle daytime hump, busy midday, quiet overnight.',
    arrivals: hours([0, 0, 0, 0, 0, 0.1, 0.5, 1.0, 1.4, 1.6, 1.8, 2.0, 1.8, 1.8, 1.8, 1.6, 1.4, 1.0, 0.6, 0.2, 0.1, 0, 0, 0]),
    departures: hours([0, 0, 0, 0, 0, 0.1, 0.3, 0.6, 0.9, 1.1, 1.3, 1.5, 1.6, 1.5, 1.4, 1.4, 1.2, 1.0, 0.8, 0.3, 0.1, 0, 0, 0]),
  },
  roadside: {
    note: 'Short-stay turnover with moderate all-day flow.',
    arrivals: hours([0, 0, 0, 0, 0, 0.1, 0.6, 1.2, 1.6, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.6, 1.4, 1.0, 0.6, 0.2, 0.1, 0, 0, 0]),
    departures: hours([0, 0, 0, 0, 0, 0.1, 0.5, 1.1, 1.5, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.5, 1.3, 0.9, 0.5, 0.2, 0.1, 0, 0, 0]),
  },
  motorcycle: {
    note: 'Faculty-like but lighter and slightly later mornings.',
    arrivals: hours([0, 0, 0, 0, 0, 0.1, 0.8, 2.2, 2.8, 2.4, 1.8, 1.5, 1.4, 1.4, 1.4, 1.2, 1.0, 0.5, 0.2, 0.1, 0, 0, 0, 0]),
    departures: hours([0, 0, 0, 0, 0, 0.1, 0.3, 0.5, 0.6, 0.6, 0.6, 0.8, 1.0, 0.8, 0.8, 1.1, 2.0, 2.3, 1.2, 0.3, 0.1, 0, 0, 0]),
  },
  sports: {
    note: 'Afternoon and evening recreational peak, quiet mornings.',
    arrivals: hours([0, 0, 0, 0, 0, 0.1, 0.3, 0.5, 0.7, 0.8, 1.0, 1.2, 1.5, 1.8, 2.0, 2.0, 1.9, 1.8, 1.5, 0.9, 0.4, 0.1, 0, 0]),
    departures: hours([0, 0, 0, 0, 0, 0.1, 0.2, 0.4, 0.5, 0.6, 0.7, 0.9, 1.1, 1.3, 1.5, 1.6, 1.6, 1.6, 1.4, 1.0, 0.4, 0.1, 0, 0]),
  },
  hospital: {
    note: 'Sustained daytime demand with little academic shaping.',
    arrivals: hours([0.1, 0, 0, 0, 0, 0.2, 0.6, 1.2, 1.8, 2.0, 2.0, 2.0, 1.9, 1.9, 1.9, 1.8, 1.6, 1.2, 0.8, 0.4, 0.2, 0.1, 0.1, 0.1]),
    departures: hours([0.1, 0, 0, 0, 0, 0.1, 0.4, 0.8, 1.2, 1.5, 1.6, 1.6, 1.6, 1.6, 1.6, 1.5, 1.4, 1.2, 1.0, 0.5, 0.2, 0.1, 0.1, 0.1]),
  },
  hub: {
    note: 'Steady daytime traffic with a lunchtime bump.',
    arrivals: hours([0, 0, 0, 0, 0, 0.1, 0.6, 1.4, 1.8, 1.8, 1.8, 2.0, 2.4, 2.0, 1.8, 1.8, 1.6, 1.2, 0.8, 0.3, 0.1, 0, 0, 0]),
    departures: hours([0, 0, 0, 0, 0, 0.1, 0.4, 0.9, 1.2, 1.3, 1.4, 1.5, 1.8, 1.5, 1.4, 1.4, 1.2, 1.0, 0.7, 0.3, 0.1, 0, 0, 0]),
  },
}

/** Map an area id to its category profile; facility-specific overrides win. */
export function profileForArea(areaId: string, kind: ParkingZoneKind): DemandProfile {
  const overrides: Record<string, keyof typeof categoryProfiles> = {
    'demo-um-central': 'hub',
    'demo-ppum': 'hospital',
    'demo-sports': 'sports',
  }
  const category = overrides[areaId]
  if (category) return categoryProfiles[category]
  switch (kind) {
    case 'faculty': return categoryProfiles.faculty
    case 'residential-college': return categoryProfiles.residential
    case 'outdoor-lot': return categoryProfiles.outdoor
    case 'roadside': return categoryProfiles.roadside
    case 'motorcycle': return categoryProfiles.motorcycle
  }
}

/** Global demand configuration. */
export interface DemandConfig {
  /** Multiplier on every rate (1 = the documented default profiles). */
  readonly intensity: number
  /** When false, the scheduler generates no automatic vehicle events. */
  readonly automatic: boolean
  /** When true (default: false), sensors fail and recover at random. */
  readonly randomSensorFailures: boolean
}

export const defaultDemandConfig: DemandConfig = {
  intensity: 1,
  automatic: true,
  randomSensorFailures: false,
}
