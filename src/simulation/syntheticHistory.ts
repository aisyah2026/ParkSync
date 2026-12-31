import type { ParkingArea } from '../types/parkingView'

/**
 * Synthetic historical parking data (Phase 6D §6). REPRODUCIBLE, DETERMINISTIC
 * DEMONSTRATION DATA — generated from documented demand assumptions and
 * seeded PRNGs. Nothing here was collected from Universiti Malaya; every
 * consumer must label it as simulated demonstration data.
 *
 * Documented generation assumptions (minutes after campus midnight):
 * - Morning arrivals ramp 7:00–9:30 as staff and students reach campus.
 * - Lecture-hour demand (9:30–13:00) holds faculty areas near their peak;
 *   residential colleges stay low (residents have already parked).
 * - Midday churn (13:00–14:30): departures and arrivals roughly balance.
 * - Afternoon departures dominate from 16:00, freeing spaces towards evening.
 * - Healthcare (PPUM) keeps high, steady occupancy all day with slow churn.
 * - Each area's peak level derives from its approved baseline occupancy so
 *   the history agrees with the canonical dataset.
 *
 * History granularity: one sample per hour, 24 hours per area, one week of
 * days (seeded per area) so trend curves are stable and cheap to compute.
 */

export const HISTORY_LABEL = 'Simulated demonstration history — invented from demand assumptions, not collected from UM'

/** Days of synthetic history per area. */
export const HISTORY_DAYS = 7
/** Minutes after midnight each sample represents (hourly). */
export const HISTORY_STEP_MINUTES = 60

export interface HistoricalSample {
  /** Hour of the day, 0–23 (minutes = hour * HISTORY_STEP_MINUTES). */
  readonly hour: number
  /** Occupied spaces 0..totalBays (bounded). */
  readonly occupied: number
}

export interface AreaHistory {
  readonly areaId: string
  readonly samples: HistoricalSample[]
}

/** Deterministic PRNG (mulberry32) — same seed, same history, every time. */
export function createHistoryRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Stable seed per area id. */
const areaSeed = (areaId: string): number => {
  let hash = 2166136261
  for (let i = 0; i < areaId.length; i++) {
    hash ^= areaId.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/**
 * The expected occupied share of an area at a given hour, from the documented
 * demand assumptions and the area's kind. Returns 0–1 of capacity.
 */
function expectedShare(hour: number, area: ParkingArea): number {
  const baseline = area.occupiedBays / area.totalBays
  // Campus-wide shape: low at night, morning ramp, midday plateau,
  // afternoon decline.
  const shape = (h: number): number => {
    if (h < 6) return 0.25
    if (h < 9.5) return 0.25 + ((h - 6) / 3.5) * 0.65 // morning arrivals
    if (h < 13) return 0.9 // lecture hours
    if (h < 14.5) return 0.82 // midday churn
    if (h < 16) return 0.8
    return Math.max(0.35, 0.8 - ((h - 16) / 8) * 0.45) // afternoon departures
  }
  switch (area.kind) {
    case 'residential-college':
      // Residents park overnight; daytime falls slightly as some leave.
      return Math.min(0.97, baseline * (hour < 8 ? 1.05 : hour < 16 ? 0.85 : 1))
    case 'faculty':
      // Strong lecture-hour peaks.
      return Math.min(0.97, baseline * shape(hour))
    case 'outdoor-lot':  // includes the PPUM visitor lot (healthcare pattern)
      // High, steady all-day occupancy with slow churn.
      return Math.min(0.97, Math.max(0.6, baseline * (0.85 + 0.15 * Math.sin((hour / 24) * 2 * Math.PI + 1))))
    case 'motorcycle':
      return Math.min(0.97, baseline * (shape(hour) * 0.9 + 0.1))
    default:
      return Math.min(0.97, baseline * shape(hour))
  }
}

/** One week of hourly history for one area, deterministic in the area id. */
export function generateAreaHistory(area: ParkingArea): AreaHistory {
  const random = createHistoryRandom(areaSeed(area.id))
  const samples: HistoricalSample[] = []
  // Average several synthetic days so the curve is smooth but patterned.
  for (let hour = 0; hour < 24; hour++) {
    let total = 0
    for (let day = 0; day < HISTORY_DAYS; day++) {
      const share = expectedShare(hour, area)
      // ±8% noise around the expected share, seeded per (area, hour, day).
      const noise = (random() - 0.5) * 0.16
      const occupied = Math.round(area.totalBays * Math.min(1, Math.max(0, share + noise)))
      total += occupied
    }
    samples.push({ hour, occupied: Math.round(total / HISTORY_DAYS) })
  }
  return { areaId: area.id, samples }
}

/** History for every approved facility, computed once per projection read. */
export function generateHistory(areas: ParkingArea[]): Map<string, AreaHistory> {
  const map = new Map<string, AreaHistory>()
  for (const area of areas) map.set(area.id, generateAreaHistory(area))
  return map
}

/** The demand shape at an arbitrary minute (0..1439), for live forecasting. */
export function demandFactorAt(minutesAfterMidnight: number, area: ParkingArea): number {
  const hour = Math.floor(minutesAfterMidnight / 60)
  const next = Math.min(23, hour + 1)
  const blend = (minutesAfterMidnight % 60) / 60
  const now = expectedShare(hour, area)
  const later = expectedShare(next, area)
  // Relative rate of change per hour at this minute, normalised.
  return blend === 0 ? 1 : 1 + ((later - now) / Math.max(0.05, now)) * blend
}
