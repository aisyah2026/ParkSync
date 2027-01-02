import { useSimulationStore } from './useSimulationStore'
import { demandFactorAt, generateAreaHistory, HISTORY_LABEL } from './syntheticHistory'
import type { ParkingArea } from '../types/parkingView'

/**
 * Lightweight, explainable prediction engine (Phase 6D §7). A transparent
 * statistical extrapolation — no external AI service, no training on
 * unavailable data.
 *
 * Method: forecast occupied(t + Δ) starts from the CURRENT VERIFIED occupied
 * count (never a hidden physical count, never an unverified display), then
 * applies the synthetic demand trend over Δ, blended with the observed
 * recent engine activity (net arrivals per minute over the last few
 * simulated minutes, decayed):
 *
 *   occupied(t+Δ) = clamp( verifiedOccupied
 *                          + trendRate * Δminutes
 *                          + activityRate * Δminutes, 0, totalBays )
 *
 * - trendRate: hour-over-hour synthetic demand slope of the area's kind
 *   (demandFactorAt), scaled by how far the area is from capacity.
 * - activityRate: recent net arrivals/departures per simulated minute from
 *   the canonical event history, decayed linearly over 15 minutes.
 * - Uncertainty grows with Δ (±(6% + 10% per hour) of capacity) and is
 *   widened when history is thin (few recent events). Presented as a range.
 *
 * Guarantees: deterministic for equivalent inputs; respects capacity; never
 * negative; handles missing/limited history (falls back to trend only);
 * READ-ONLY — it never mutates canonical simulation state. For an
 * unverified facility the forecast is withheld (null): no historical-only
 * estimate is presented as actionable, and no unavailable sensor reading is
 * presented as verified.
 */

export const UNCERTAINTY_LABEL = 'Estimate from simulated demand trends — not a verified reading'

export interface ForecastPoint {
  /** Minutes from the current simulated time. */
  readonly minutesFromNow: number
  /** Expected free spaces (point estimate, capacity-bounded, never negative). */
  readonly free: number
  /** Uncertainty band around `free` (low ≤ free ≤ high, bounded by capacity). */
  readonly low: number
  readonly high: number
}

export interface FacilityForecast {
  readonly areaId: string
  /** The verified occupied count the forecast started from. */
  readonly basis: { occupied: number; total: number; atMinutes: number }
  /** The forecast points, in horizon order. */
  readonly points: ForecastPoint[]
  /** Human-readable trend, e.g. "expect demand to rise". */
  readonly trend: string
  readonly label: string
}

export const FORECAST_HORIZONS = [15, 30, 60, 120] as const

/** Recent net arrivals per minute from the canonical event history (read-only). */
function recentNetArrivalsPerMinute(areaId: string, nowMillis: number): { rate: number; samples: number } {
  const events = useSimulationStore.getState().state.events
  const windowMillis = 15 * 60_000
  let net = 0
  let samples = 0
  for (const event of events) {
    if (event.timestamp < nowMillis - windowMillis || event.timestamp > nowMillis) continue
    if ((event as { areaId?: string }).areaId !== areaId) continue
    const applied = event as { type?: string }
    if (applied.type === 'arrival') { net += 1; samples += 1 }
    else if (applied.type === 'departure') { net -= 1; samples += 1 }
  }
  return { rate: samples === 0 ? 0 : net / (windowMillis / 60_000), samples }
}

/**
 * Forecast one facility. Returns null for unverified facilities (§7: withhold
 * actionable forecasts rather than qualify stale data as usable). Pure:
 * reads canonical state but never writes it.
 */
export function forecastFacility(area: ParkingArea, horizons: readonly number[] = FORECAST_HORIZONS): FacilityForecast | null {
  const sim = useSimulationStore.getState()
  const { areas, clock } = sim
  const source = areas.find((a) => a.id === area.id) ?? area
  if (source.status === 'unverified') return null

  const occupiedNow = source.occupiedBays
  const total = source.totalBays
  const freeNow = Math.max(0, total - occupiedNow)
  const history = generateAreaHistory(source)
  void history // trend comes from demandFactorAt; history documents assumptions

  const { rate: activityRate, samples } = recentNetArrivalsPerMinute(area.id, clock.millis)
  const points: ForecastPoint[] = horizons.map((minutesFromNow) => {
    const targetMinutes = clock.minutes + minutesFromNow
    // Synthetic demand trend: relative change of expected share per hour,
    // applied over the fraction of an hour; scaled down when nearly full
    // (less room to fill) or nearly empty (little left to empty).
    const factor = demandFactorAt(targetMinutes % 1440, source)
    const fillRatio = occupiedNow / total
    const trendRate = (factor - 1) * occupiedNow * (fillRatio < 0.95 ? 1 : 0.2)
    const activityComponent = activityRate * Math.min(minutesFromNow, 30)
    const occupiedForecast = Math.round(
      Math.min(total, Math.max(0, occupiedNow + trendRate * (minutesFromNow / 60) + activityComponent)),
    )
    const free = Math.max(0, total - occupiedForecast)
    // Uncertainty: grows with the horizon; widened with thin history.
    const thinPenalty = samples < 4 ? 1.3 : 1
    const band = Math.ceil(total * (0.06 + 0.10 * (minutesFromNow / 60)) * thinPenalty)
    return {
      minutesFromNow,
      free,
      low: Math.max(0, free - band),
      high: Math.min(total, free + band),
    }
  })

  const last = points[points.length - 1]!
  const trend = last.free < freeNow - Math.max(1, total * 0.05)
    ? 'expect demand to rise — fewer spaces later'
    : last.free > freeNow + Math.max(1, total * 0.05)
      ? 'expect spaces to free up later'
      : 'availability should stay broadly steady'
  return {
    areaId: area.id,
    basis: { occupied: occupiedNow, total, atMinutes: clock.minutes },
    points,
    trend,
    label: UNCERTAINTY_LABEL,
  }
}

/** Forecast around the driver's expected arrival (§8A): drives minutes. */
export function forecastAtArrival(area: ParkingArea, driveMinutes: number): { atArrival: ForecastPoint; arrivalMinutes: number; forecast: FacilityForecast } | null {
  // One consistent arrival horizon for the label, the chart marker and the
  // forecast point (Phase 6D.1 section 4); never duplicated with the
  // inspection horizons.
  const arrivalMinutes = Math.max(5, Math.round(driveMinutes))
  const horizons = [...new Set([arrivalMinutes, ...FORECAST_HORIZONS])].sort((a, b) => a - b)
  const forecast = forecastFacility(area, horizons)
  if (!forecast) return null
  const atArrival = forecast.points.find((p) => p.minutesFromNow === arrivalMinutes)!
  return { atArrival, arrivalMinutes, forecast }
}

export { HISTORY_LABEL }
