/**
 * Deterministic event scheduler. Advances simulation state by an arbitrary
 * (including fractional) amount of simulated milliseconds, generating
 * automatic vehicle events from the demand profiles with the seeded RNG.
 *
 * Why it is deterministic:
 * - Automatic activity is generated at fixed one-minute simulation boundaries
 *   (whole minutes after the origin). A scheduling boundary is derived
 *   absolutely from the simulation clock, so fractional advancement never
 *   overshoots, never discards accumulated time, and is subdivision-
 *   independent: advancing 60 seconds in one call or as 60 one-second calls
 *   produces identical state, RNG position and events.
 * - Per boundary the RNG draws in a fixed order (areas sorted by id, arrivals
 *   before departures). Rendering frame rate never touches the simulation.
 * - Manual events are applied at their exact timestamps as the clock passes
 *   them; a manual event dated beyond the requested target stays pending for
 *   the caller (the clock is never jumped) and is reported in `pendingManual`.
 * - The same seed and input sequence always produce the same event sequence.
 *
 * Physical activity during sensor outages: eligibility uses physical truth
 * (hasVehicle), never sensor knowledge — a physically vacant bay can receive
 * a vehicle while the sensor is blind; the frozen last verified snapshot is
 * untouched by automatic traffic.
 */
import type { ParkingArea } from '../types/parkingView'
import { createSeededRandom } from './random'
import { profileForArea, type DemandConfig, defaultDemandConfig } from './demand'
import { reduceEvent } from './reducer'
import type { AppliedSimulationEvent, SimulationEventRejection, SimulationEventRequest } from './events'
import { MILLIS_PER_MINUTE, MINUTES_PER_DAY } from './clock'
import type { SimulationState } from './types'

export interface ScheduledStepResult {
  readonly state: SimulationState
  /** Applied events, in processing order. */
  readonly applied: AppliedSimulationEvent[]
  /** Rejected automatic attempts (e.g. arrivals at a full facility). */
  readonly rejected: { readonly requestId: string; readonly reason: SimulationEventRejection; readonly detail: string }[]
  /** The minute the state now stands at (millis after origin). */
  readonly clockMillis: number
  /** Manual events dated after the requested target; the caller keeps them. */
  readonly pendingManual: SimulationEventRequest[]
}

interface AreaRate {
  readonly areaId: string
  readonly arrivalRate: number // vehicles per minute at current intensity
  readonly departureRate: number
}

const ratesForMinuteOfDay = (areas: ParkingArea[], minuteOfDay: number, intensity: number): AreaRate[] =>
  [...areas]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((area) => {
      const profile = profileForArea(area.id, area.kind)
      const hour = Math.floor(minuteOfDay / 60) % 24
      return {
        areaId: area.id,
        arrivalRate: (profile.arrivals[hour] ?? 0) * intensity / 60,
        departureRate: (profile.departures[hour] ?? 0) * intensity / 60,
      }
    })

/**
 * Next automatic scheduling boundary strictly after `fromMillis`: the next
 * whole minute of simulation time. Derived absolutely from the clock, so the
 * position survives pauses, resumes and arbitrary subdivision.
 */
const nextBoundary = (fromMillis: number): number =>
  (Math.floor(fromMillis / MILLIS_PER_MINUTE) + 1) * MILLIS_PER_MINUTE

/**
 * Advance the state by an arbitrary amount of simulated milliseconds.
 * Pure: returns a new state. Automatic activity is generated only at whole
 * minute boundaries inside the advanced window; no event is processed beyond
 * the requested target.
 */
export function advanceTime(
  state: SimulationState,
  areas: ParkingArea[],
  milliseconds: number,
  config: DemandConfig = defaultDemandConfig,
  manual: SimulationEventRequest[] = [],
): ScheduledStepResult {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) {
    return { state, applied: [], rejected: [], clockMillis: state.clockMillis, pendingManual: [...manual] }
  }
  let current = state
  const applied: AppliedSimulationEvent[] = []
  const rejected: ScheduledStepResult['rejected'] = []
  const target = current.clockMillis + milliseconds

  // Deterministic RNG stream resumed from the state's saved position.
  const rng = createSeededRandom(current.randomState)
  const commit = (next: SimulationState) => {
    current = { ...next, randomState: rng.state() }
  }

  // Manual events in chronological order (stable ordering by requestId for ties).
  const pending = [...manual].sort(
    (a, b) => a.timestamp - b.timestamp || (a.requestId < b.requestId ? -1 : 1),
  )
  const pendingManual: SimulationEventRequest[] = []
  let pendingIndex = 0

  // Deterministic attempt counter per (type, area, boundary): identity never
  // derives from per-call event totals.
  const attempts = new Map<string, number>()
  const attemptId = (key: string): number => {
    const n = (attempts.get(key) ?? 0) + 1
    attempts.set(key, n)
    return n
  }

  const applyRequest = (request: SimulationEventRequest) => {
    const result = reduceEvent(current, request, areas)
    commit(result.state)
    if (result.outcome.accepted) applied.push(result.outcome.event)
    else rejected.push({ requestId: result.outcome.requestId, reason: result.outcome.reason, detail: result.outcome.detail })
  }

  // Drop stale pending requests: anything dated before the current clock
  // was already applied by an earlier call (re-submission would duplicate).
  const fresh: SimulationEventRequest[] = []
  for (const request of pending) {
    if (request.timestamp < current.clockMillis) continue
    fresh.push(request)
  }
  pending.length = 0
  pending.push(...fresh)
  pendingIndex = 0

  // Whole-minute boundaries inside (clock, target].
  let boundary = nextBoundary(current.clockMillis)
  while (boundary <= target) {
    // Manual events that have come due by this boundary (exact timestamps).
    while (pendingIndex < pending.length && pending[pendingIndex]!.timestamp <= boundary) {
      applyRequest(pending[pendingIndex++]!)
    }

    if (config.automatic) {
      const minuteOfDay = Math.floor(boundary / MILLIS_PER_MINUTE) % MINUTES_PER_DAY
      for (const rate of ratesForMinuteOfDay(areas, minuteOfDay, config.intensity)) {
        // Fixed draw order: arrivals before departures, per area, in id order.
        if (rng.chance(rate.arrivalRate)) {
          attemptAutomatic(current, areas, 'arrival', rate.areaId, boundary, attemptId, applyRequest)
        }
        if (rng.chance(rate.departureRate)) {
          attemptAutomatic(current, areas, 'departure', rate.areaId, boundary, attemptId, applyRequest)
        }
        if (config.randomSensorFailures) {
          // Documented placeholder rate: rare failures (~1 per 500 area-minutes).
          if (rng.chance(0.002)) {
            applyRequest({
              requestId: `auto-fail-${rate.areaId}-b${boundary}`,
              type: 'sensor-degraded',
              timestamp: boundary,
              areaId: rate.areaId,
              source: 'automatic',
            })
          }
        }
      }
    }

    current = { ...current, clockMillis: boundary }
    boundary += MILLIS_PER_MINUTE
  }

  // Manual events that fall within the remaining partial step (before target).
  while (pendingIndex < pending.length && pending[pendingIndex]!.timestamp <= target) {
    applyRequest(pending[pendingIndex++]!)
  }
  // Anything dated after the target stays pending: the clock never jumps.
  while (pendingIndex < pending.length) {
    pendingManual.push(pending[pendingIndex++]!)
  }

  // Advance the clock to the exact requested target: fractional time is
  // never discarded. The next call's boundary derivation continues from
  // here, so accumulated partial minutes are preserved. Sensor/facility
  // maps are cloned so the reading refresh below cannot touch the
  // caller's records.
  current = {
    ...current,
    clockMillis: target,
    sensors: { ...current.sensors },
    countOnly: { ...current.countOnly },
  }
  // Persist the RNG position even when a call consumed draws without
  // producing events: subdivision-independent determinism requires the
  // stream position to survive every call boundary.
  return { state: { ...current, randomState: rng.state() }, applied, rejected, clockMillis: current.clockMillis, pendingManual }
}

/** Attempt one automatic arrival or departure for an area at a boundary. */
function attemptAutomatic(
  state: SimulationState,
  areas: ParkingArea[],
  type: 'arrival' | 'departure',
  areaId: string,
  boundary: number,
  attemptId: (key: string) => number,
  applyRequest: (request: SimulationEventRequest) => void,
): void {
  const area = areas.find((a) => a.id === areaId)
  if (!area) return
  const attempt = attemptId(`${type}-${areaId}-b${boundary}`)
  const requestId = `auto-${type}-${areaId}-b${boundary}-a${attempt}`
  let bayId: string | undefined
  let vehicleType: SimulationEventRequest['vehicleType']

  if (area.layout) {
    // PHYSICAL eligibility: physically empty for arrivals, occupied for
    // departures. Sensor knowledge does not gate physical activity.
    // Automatic ARRIVALS require selectable (non-restricted), physically
    // vacant bays. Automatic DEPARTURES may release physically occupied
    // restricted bays (documented physical rule — the bay stays restricted).
    const pool = Object.values(state.bays).filter((b) =>
      b.areaId === areaId &&
      (type === 'arrival' ? b.selectable && !b.hasVehicle : b.hasVehicle),
    ).map((b) => b.id).sort()
    if (pool.length === 0) return // silently skip: a full area attracts no automatic arrival
    bayId = pool[0]!
    const record = state.bays[bayId]!
    // Deterministic vehicle type: the first supported type for the bay
    // (car before motorcycle by dataset convention).
    vehicleType = record.vehicleTypes[0]
  } else {
    // Count-only: physical aggregate bounds gate eligibility.
    const facility = state.countOnly[areaId]
    if (!facility) return
    if (type === 'arrival' ? facility.physicalOccupied >= facility.totalBays : facility.physicalOccupied <= 0) return
    // Documented rule: count-only areas accept car traffic by default.
    vehicleType = 'car'
  }

  applyRequest({ requestId, type, timestamp: boundary, areaId, bayId, vehicleType, source: 'automatic' })
}

/** Retention: cap the event history, keeping the most recent entries. */
export const EVENT_HISTORY_LIMIT = 2000

export function applyRetention(state: SimulationState): SimulationState {
  if (state.events.length <= EVENT_HISTORY_LIMIT) return state
  return { ...state, events: state.events.slice(state.events.length - EVENT_HISTORY_LIMIT) }
}

export { defaultDemandConfig } from './demand'
