/**
 * Simulation event contract. Plain data, no React. Events are the single way
 * simulation state changes; the reducer is the single processor. Every event
 * carries stable identifiers, a simulated timestamp and ordering so future 3D
 * scenes and Director Mode can subscribe to or replay them without touching
 * occupancy themselves.
 *
 * Identifier scheme (deterministic, never the system clock): each applied
 * event receives `seq`, a monotonic counter starting at 1 per initialisation,
 * and `id = "evt-" + seq padded to 6 digits`. Events sharing a timestamp are
 * ordered by their generation order within the processing step.
 */
import type { VehicleType } from '../types'

export type SimulationEventType =
  | 'arrival'
  | 'departure'
  | 'sensor-offline'
  | 'sensor-degraded'
  | 'sensor-recovered'
  | 'sensor-reading'

export type SimulationEventSource = 'automatic' | 'manual' | 'system'

/**
 * A requested simulation change. `requestId` ties a request to its outcome
 * so callers can distinguish applied events from rejected attempts without
 * relying on the system clock.
 */
export interface SimulationEventRequest {
  /** Stable caller-provided id (or deterministic generator id). */
  readonly requestId: string
  readonly type: SimulationEventType
  /** Milliseconds after the simulation origin (campus midnight). */
  readonly timestamp: number
  readonly areaId: string
  /** Bay id for bay-level events. */
  readonly bayId?: string
  readonly vehicleType?: VehicleType
  readonly source: SimulationEventSource
}

/** One applied event, enriched with its deterministic position in history. */
export interface AppliedSimulationEvent extends SimulationEventRequest {
  /** Monotonic sequence number across the simulation run (1-based). */
  readonly seq: number
  /** Deterministic id: `evt-000001` style. */
  readonly id: string
}

/** Why an event request was rejected. */
export type SimulationEventRejection =
  | 'unknown-area'
  | 'unknown-bay'
  | 'bay-restricted'
  | 'bay-occupied'
  | 'bay-not-occupied'
  | 'vehicle-incompatible'
  | 'capacity-full'
  | 'occupancy-zero'
  | 'invalid-timestamp'
  | 'missing-record'

/** The outcome of processing one request. */
export type SimulationEventOutcome =
  | { readonly requestId: string; readonly accepted: true; readonly event: AppliedSimulationEvent }
  | { readonly requestId: string; readonly accepted: false; readonly reason: SimulationEventRejection; readonly detail: string }
