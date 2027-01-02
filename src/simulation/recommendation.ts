import type { ParkingOption } from '../types/parkingView'
import { availabilityLevel, freeSpaces, permits } from '../utils/availability'
import type { UserRole, VehicleType } from '../types'

/**
 * Deterministic, explainable parking recommendation engine (Phase 6D §3).
 * Consumes the canonical simulation projection — never independent or
 * hardcoded availability.
 *
 * Stage A — eligibility: a facility can be recommended only when it permits
 * the user's role, supports the user's vehicle, is VERIFIED (live sensor),
 * and has capacity compatible with the driver (for bay-level facilities, at
 * least one eligible verified bay). Full, incompatible, restricted and
 * unverified facilities never receive the primary recommendation.
 *
 * Stage B — scoring: a balanced 50/50 combination of walking distance and
 * verified availability, both normalised to 0–1 across the eligible set so
 * they compare fairly:
 *   distanceScore  = clamp(1 - walk / DISTANCE_REFERENCE_M, 0, 1)
 *   availabilityScore = eligibleFree / facility capacity (share of the facility)
 *   score = 0.5 * distanceScore + 0.5 * availabilityScore
 * Both scales are ABSOLUTE (not min-max normalised across the candidate
 * set), so adding or removing a candidate never reshapes the others'
 * scores: a slightly farther facility can genuinely outrank a nearly full
 * closer one. Configuration is centralised in WEIGHTS and
 * DISTANCE_REFERENCE_M. Ties break deterministically: higher score, then
 * shorter walk, then name, then id.
 *
 * The score expresses which option best balances the two criteria; it never
 * implies guaranteed parking — bays cannot be reserved.
 */

export const WEIGHTS = { distance: 0.5, availability: 0.5 } as const

/**
 * Reference walking distance for the absolute distance scale (metres): a
 * walk of this length scores 0, a walk from the door scores 1. Chosen so
 * typical campus walks (60-600 m) spread meaningfully across 0-1.
 */
export const DISTANCE_REFERENCE_M = 800

export interface Recommendation {
  readonly option: ParkingOption
  /** 0–100, higher is better; a balance of the two criteria, not a promise. */
  readonly score: number
  /** Normalised inputs, for transparency and testing. */
  readonly distanceScore: number
  readonly availabilityScore: number
  readonly eligibleFree: number
  /** Human-readable reason the option ranks where it does. */
  readonly explanation: string
}

export interface RecommendationResult {
  /** Best eligible facility, or null when nothing is eligible. */
  readonly best: Recommendation | null
  /** All eligible facilities, ranked (best first). */
  readonly ranked: Recommendation[]
  /** Eligible-but-unranked reasons are unnecessary; ineligible counts are. */
  readonly excluded: { total: number; unverified: number; full: number; incompatible: number }
}

/** Verified, driver-compatible free spaces of one facility. */
function eligibleFree(option: ParkingOption, role: UserRole): number {
  const { area } = option
  if (availabilityLevel(area) === 'unverified' || availabilityLevel(area) === 'full') return 0
  if (!permits(area.permissions, role)) return 0
  if (area.layout) {
    // Bay-level: count only eligible verified bays, never all physically
    // free bays (restricted or role-incompatible bays are not eligible).
    let free = 0
    for (const bay of area.layout.sections.flatMap((s) => s.rows.flat())) {
      if (bay.status !== 'available') continue
      if (!permits(bay.permissions, role)) continue
      free += 1
    }
    return free
  }
  // Count-only: the facility-level verified count (no invented bays).
  return freeSpaces(area)
}

/** Human-readable explanation of the ranking rationale. */
function explain(r: Omit<Recommendation, 'explanation'>, isBest: boolean, distanceRange: { min: number; max: number }, availabilityRange: { min: number; max: number }): string {
  const { option, distanceScore, availabilityScore } = r
  if (!isBest) {
    if (availabilityScore > 0.8 && option.walkMetres > distanceRange.min + 60) return 'Alternative with better availability.'
    return 'Also suitable, ranked by the same balance.'
  }
  const distanceMeaningful = distanceRange.max > distanceRange.min
  const availabilityMeaningful = availabilityRange.max > availabilityRange.min
  if (distanceMeaningful && availabilityMeaningful) {
    if (distanceScore >= availabilityScore + 0.15) return 'Closest suitable parking option.'
    if (availabilityScore >= distanceScore + 0.15) return 'More available spaces with a short walk.'
    return 'Better balance of walking distance and availability.'
  }
  if (distanceMeaningful) return 'Closest suitable parking option.'
  if (availabilityMeaningful) return 'More available spaces with a short walk.'
  return 'Best verified option for your role and vehicle.'
}

/**
 * Rank the options near one destination for one driver profile. Options must
 * come from the canonical projection (useParkingOptions nearby lists).
 */
export function recommend(options: ParkingOption[], role: UserRole, vehicle: VehicleType): RecommendationResult {
  const eligible = options.filter((option) => {
    const { area } = option
    if (!permits(area.permissions, role)) return false
    if (!area.vehicleTypes.includes(vehicle)) return false
    if (area.status === 'unverified') return false
    return eligibleFree(option, role) > 0
  })
  const excluded = {
    total: options.length - eligible.length,
    unverified: options.filter((o) => o.area.status === 'unverified').length,
    full: options.filter((o) => availabilityLevel(o.area) === 'full' && o.area.status !== 'unverified').length,
    incompatible: options.filter((o) => !o.area.vehicleTypes.includes(vehicle) || !permits(o.area.permissions, role)).length,
  }
  if (eligible.length === 0) return { best: null, ranked: [], excluded }

  const scored = eligible.map((option) => {
    const free = eligibleFree(option, role)
    // Absolute, consistent scales (Phase 7A): distance against the fixed
    // reference walk; availability as the facility's own verified free
    // share. Explanations still compare candidates via the ranges below.
    const distanceScore = Math.max(0, Math.min(1, 1 - option.walkMetres / DISTANCE_REFERENCE_M))
    const availabilityScore = option.area.totalBays === 0 ? 0 : free / option.area.totalBays
    return {
      option,
      distanceScore,
      availabilityScore,
      eligibleFree: free,
      score: WEIGHTS.distance * distanceScore + WEIGHTS.availability * availabilityScore,
      explanation: '',
    }
  })
  const walks = eligible.map((o) => o.walkMetres)
  const frees = eligible.map((o) => eligibleFree(o, role))
  const distanceRange = { min: Math.min(...walks), max: Math.max(...walks) }
  const availabilityRange = { min: Math.min(...frees), max: Math.max(...frees) }
  // Deterministic tie-breaking: score, then walk, then name, then id.
  const ranked = [...scored].sort((a, b) =>
    b.score - a.score
    || a.option.walkMetres - b.option.walkMetres
    || a.option.area.name.localeCompare(b.option.area.name)
    || (a.option.area.id < b.option.area.id ? -1 : 1),
  )
  // Explanations are assigned AFTER sorting so the best option's reason
  // reflects its actual rank, not its input position.
  const withExplanations = ranked.map((r, index) => ({
    ...r,
    score: Math.round(r.score * 1000) / 1000,
    explanation: explain(r, index === 0, distanceRange, availabilityRange),
  }))
  return { best: withExplanations[0] ?? null, ranked: withExplanations, excluded }
}

/**
 * Recommend one individual bay for a facility (Phase 6D §4): verified
 * available, permitted for the role, compatible with the vehicle, chosen
 * deterministically (nearest section/row to the entrance — reading order
 * with a stable tie-break on the bay label). `preferredBayId` keeps a
 * driver's explicit choice when it is still valid; the recommendation is
 * recomputed when it becomes unavailable. Returns null when the driver's
 * preference is invalid (so callers never auto-switch a confirmed choice).
 */
export function recommendBay(
  area: ParkingOption['area'],
  role: UserRole,
  vehicle: VehicleType,
  preferredBayId: string | null = null,
): { bayId: string; label: string; reason: string } | null {
  if (!area.layout) return null // count-only: individual bays unavailable
  const bays = area.layout.sections.flatMap((s) => s.rows.flat())
  if (preferredBayId) {
    const preferred = bays.find((b) => b.id === preferredBayId)
    const simulatedAvailable = preferred?.status === 'available'
    if (preferred && simulatedAvailable && permits(preferred.permissions, role) && preferred.vehicleTypes.includes(vehicle)) {
      return { bayId: preferred.id, label: preferred.label, reason: 'Your chosen bay' }
    }
    return null // never silently substitute a confirmed selection
  }
  for (const bay of bays) {
    if (bay.status !== 'available') continue
    if (!permits(bay.permissions, role) || !bay.vehicleTypes.includes(vehicle)) continue
    return { bayId: bay.id, label: bay.label, reason: 'Nearest eligible bay with a verified reading' }
  }
  return null
}
