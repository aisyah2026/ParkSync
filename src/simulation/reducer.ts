/**
 * Pure event reducer: the single processor of simulation events. Takes a
 * state plus one request and returns a new state plus the outcome. No React,
 * no store, no randomness — all validation is deterministic.
 *
 * Validation rules:
 * - Timestamps must lie within [clock, clock + 24h]: chronological history,
 *   and future-dated manual events cannot jump the clock past a day ahead
 *   (the scheduler applies them when time actually reaches them).
 * - Arrivals need an eligible, compatible, physically free bay belonging to
 *   the requested area (cross-area bay references are rejected), or count-only
 *   capacity with a compatible vehicle type; they never overwrite vehicles or
 *   exceed capacity.
 * - Departures need a physically occupied bay belonging to the requested area.
 *   Restricted bays follow the documented physical rule: a restriction
 *   governs eligibility to enter, not whether an occupying vehicle can leave,
 *   so system/automatic departures from restricted-occupied bays are allowed
 *   and the bay stays restricted (never publicly selectable). Manual
 *   (user-style) departures from restricted bays are still rejected because
 *   users can only choose bays offered to them.
 * - Missing bay records are treated conservatively: bay-level events on them
 *   are rejected rather than guessed.
 */
import { refreshSensorReadings } from './selectors'
import type { ParkingArea } from '../types/parkingView'
import type { AppliedSimulationEvent, SimulationEventOutcome, SimulationEventRequest, SimulationEventRejection } from './events'
import type { SimulationState } from './types'

export interface ReducerResult {
  readonly state: SimulationState
  readonly outcome: SimulationEventOutcome
}

const reject = (requestId: string, reason: SimulationEventRejection, detail: string): ReducerResult['outcome'] => ({
  requestId,
  accepted: false,
  reason,
  detail,
})

const apply = (request: SimulationEventRequest, seq: number): AppliedSimulationEvent => ({
  ...request,
  seq,
  id: `evt-${String(seq).padStart(6, '0')}`,
})

function findArea(areas: ParkingArea[], areaId: string): ParkingArea | undefined {
  return areas.find((area) => area.id === areaId)
}

/** Process one event request against the state. Pure: clone-then-mutate. */
export function reduceEvent(
  state: SimulationState,
  request: SimulationEventRequest,
  areas: ParkingArea[],
): ReducerResult {
  const next: SimulationState = {
    ...state,
    bays: { ...state.bays },
    countOnly: { ...state.countOnly },
    sensors: { ...state.sensors },
    events: state.events,
  }

  if (!Number.isFinite(request.timestamp)) {
    return { state, outcome: reject(request.requestId, 'invalid-timestamp', `timestamp ${request.timestamp} is not finite`) }
  }
  if (request.timestamp < state.clockMillis) {
    return { state, outcome: reject(request.requestId, 'invalid-timestamp', `timestamp ${request.timestamp} precedes clock ${state.clockMillis}`) }
  }
  // Future-dated events may not jump the clock: the scheduler applies them
  // when simulated time actually reaches them.
  if (request.timestamp > state.clockMillis + 24 * 60 * 60_000) {
    return { state, outcome: reject(request.requestId, 'invalid-timestamp', `timestamp ${request.timestamp} is more than a day ahead of clock ${state.clockMillis}`) }
  }

  const area = findArea(areas, request.areaId)
  if (!area) return { state, outcome: reject(request.requestId, 'unknown-area', `no area ${request.areaId}`) }

  const seq = state.eventSeq + 1
  const commit = (mutate: (s: SimulationState) => void, refresh = true): ReducerResult => {
    mutate(next)
    const event = apply(request, seq)
    // Retention is applied by the store/scheduler layer; the reducer appends
    // to full history and advances the independent sequence counter.
    next.events = [...state.events, event as unknown as typeof state.events[number]]
    next.eventSeq = seq
    next.clockMillis = Math.max(next.clockMillis, request.timestamp)
    // A state-changing event under a live sensor is itself a confirmed
    // reading. Reconnection is excluded: reconnecting claims nothing until a
    // valid reading arrives.
    if (refresh) refreshSensorReadings(next, areas, next.clockMillis)
    return { state: next, outcome: { requestId: request.requestId, accepted: true, event } }
  }

  switch (request.type) {
    case 'arrival': {
      if (area.layout) {
        const bayId = request.bayId
        const simulated = bayId ? state.bays[bayId] : undefined
        if (!bayId || !simulated) return { state, outcome: reject(request.requestId, 'missing-record', `no simulation record for bay ${bayId ?? '(none)'}`) }
        // Cross-area guard: the record and the area's layout must agree on
        // ownership, and the bay must exist in this area's layout.
        if (simulated.areaId !== request.areaId) {
          return { state, outcome: reject(request.requestId, 'unknown-bay', `bay ${bayId} belongs to ${simulated.areaId}, not ${request.areaId}`) }
        }
        const layoutBay = area.layout.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === bayId)
        if (!layoutBay) return { state, outcome: reject(request.requestId, 'unknown-bay', `bay ${bayId} is not part of area ${request.areaId}`) }
        if (!simulated.selectable) return { state, outcome: reject(request.requestId, 'bay-restricted', `bay ${bayId} is restricted`) }
        if (simulated.hasVehicle) return { state, outcome: reject(request.requestId, 'bay-occupied', `bay ${bayId} already holds a vehicle`) }
        if (request.vehicleType && !simulated.vehicleTypes.includes(request.vehicleType)) {
          return { state, outcome: reject(request.requestId, 'vehicle-incompatible', `${request.vehicleType} cannot use bay ${bayId}`) }
        }
        return commit((s) => {
          s.bays = { ...s.bays, [bayId]: { ...s.bays[bayId]!, hasVehicle: true } }
        })
      }
      const facility = state.countOnly[request.areaId]
      if (!facility) return { state, outcome: reject(request.requestId, 'missing-record', `no count-only record for ${request.areaId}`) }
      // A bay reference against an aggregate facility is a cross-area/
      // cross-model error: count-only facilities have no bays.
      if (request.bayId) {
        return { state, outcome: reject(request.requestId, 'unknown-bay', `${request.areaId} has no individual bays; bay ${request.bayId} cannot belong to it`) }
      }
      if (facility.physicalOccupied >= facility.totalBays) {
        return { state, outcome: reject(request.requestId, 'capacity-full', `${request.areaId} has no physical capacity`) }
      }
      // Vehicle compatibility for aggregate facilities (documented dataset
      // rule): an area's vehicleTypes metadata decides what may park there.
      if (request.vehicleType && !area.vehicleTypes.includes(request.vehicleType)) {
        return { state, outcome: reject(request.requestId, 'vehicle-incompatible', `${request.areaId} does not accept ${request.vehicleType}s`) }
      }
      return commit((s) => {
        s.countOnly = {
          ...s.countOnly,
          [request.areaId]: { ...facility, physicalOccupied: facility.physicalOccupied + 1 },
        }
      })
    }

    case 'departure': {
      if (area.layout) {
        const bayId = request.bayId
        const simulated = bayId ? state.bays[bayId] : undefined
        if (!bayId || !simulated) return { state, outcome: reject(request.requestId, 'missing-record', `no simulation record for bay ${bayId ?? '(none)'}`) }
        if (simulated.areaId !== request.areaId) {
          return { state, outcome: reject(request.requestId, 'unknown-bay', `bay ${bayId} belongs to ${simulated.areaId}, not ${request.areaId}`) }
        }
        const layoutBay = area.layout.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === bayId)
        if (!layoutBay) return { state, outcome: reject(request.requestId, 'unknown-bay', `bay ${bayId} is not part of area ${request.areaId}`) }
        if (!simulated.hasVehicle) return { state, outcome: reject(request.requestId, 'bay-not-occupied', `bay ${bayId} holds no vehicle`) }
        // Documented physical rule: a restriction governs eligibility to
        // enter, not whether an occupying vehicle can leave. System and
        // automatic sources may depart from restricted-occupied bays; manual
        // (user-style) requests may not, because users can only choose bays
        // offered to them. The bay stays restricted after departure.
        if (!simulated.selectable && request.source === 'manual') {
          return { state, outcome: reject(request.requestId, 'bay-restricted', `bay ${bayId} is restricted; user-style departure rejected`) }
        }
        return commit((s) => {
          s.bays = { ...s.bays, [bayId]: { ...s.bays[bayId]!, hasVehicle: false } }
        })
      }
      const facility = state.countOnly[request.areaId]
      if (!facility) return { state, outcome: reject(request.requestId, 'missing-record', `no count-only record for ${request.areaId}`) }
      if (request.bayId) {
        return { state, outcome: reject(request.requestId, 'unknown-bay', `${request.areaId} has no individual bays; bay ${request.bayId} cannot belong to it`) }
      }
      if (facility.physicalOccupied <= 0) {
        return { state, outcome: reject(request.requestId, 'occupancy-zero', `${request.areaId} holds no vehicles`) }
      }
      return commit((s) => {
        s.countOnly = {
          ...s.countOnly,
          [request.areaId]: { ...facility, physicalOccupied: facility.physicalOccupied - 1 },
        }
      })
    }

    case 'sensor-offline':
    case 'sensor-degraded': {
      const sensor = state.sensors[request.areaId]
      if (!sensor) return { state, outcome: reject(request.requestId, 'missing-record', `no sensor record for ${request.areaId}`) }
      return commit((s) => {
        s.sensors = {
          ...s.sensors,
          [request.areaId]: { ...sensor, status: request.type === 'sensor-offline' ? 'offline' : 'degraded' },
        }
        // Verification loss also blinds per-bay knowledge for this area, but
        // only knowledge: physical occupancy is untouched.
        for (const id of Object.keys(s.bays)) {
          const bay = s.bays[id]!
          if (bay.areaId === request.areaId) s.bays[id] = { ...bay, hasKnownVehicle: false }
        }
        const facility = s.countOnly[request.areaId]
        if (facility) s.countOnly = { ...s.countOnly, [request.areaId]: { ...facility, verified: false } }
      })
    }

    case 'sensor-recovered': {
      const sensor = state.sensors[request.areaId]
      if (!sensor) return { state, outcome: reject(request.requestId, 'missing-record', `no sensor record for ${request.areaId}`) }
      return commit((s) => {
        // Reconnection alone claims nothing: knowledge stays blind until a
        // valid reading arrives.
        s.sensors = { ...s.sensors, [request.areaId]: { ...sensor, status: 'online' } }
      }, false)
    }

    case 'sensor-reading': {
      const sensor = state.sensors[request.areaId]
      if (!sensor) return { state, outcome: reject(request.requestId, 'missing-record', `no sensor record for ${request.areaId}`) }
      if (sensor.status !== 'online') {
        // A reading from a non-live sensor cannot be trusted.
        return { state, outcome: reject(request.requestId, 'missing-record', `sensor ${request.areaId} is ${sensor.status}; reading rejected`) }
      }
      return commit((s) => {
        // A valid reading reconciles knowledge with physical truth: bay-level
        // areas regain per-bay knowledge; count-only snapshots refresh.
        for (const id of Object.keys(s.bays)) {
          const bay = s.bays[id]!
          if (bay.areaId === request.areaId) s.bays[id] = { ...bay, hasKnownVehicle: true }
        }
        const facility = s.countOnly[request.areaId]
        if (facility) s.countOnly = { ...s.countOnly, [request.areaId]: { ...facility, verified: true } }
      })
    }
  }
}
