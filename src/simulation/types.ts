/**
 * Simulation types. Plain data only — no React, no store imports. The state
 * model separates physical occupancy from parking availability, from sensor
 * knowledge, and from restrictions:
 *
 * - Physical occupancy: does a vehicle actually stand in the bay? (`hasVehicle`)
 * - Sensor knowledge: can the system currently confirm that? (`hasKnownVehicle`;
 *   a bay can hold a vehicle the system cannot see, and a healthy sensor can
 *   confirm an empty bay.)
 * - Restrictions and permissions: bay attributes (`selectable: false` for
 *   restricted bays). A restricted bay is not necessarily occupied.
 * - Count-only facilities carry a last verified reading and a `verified` flag;
 *   a degraded sensor keeps the last-known count without claiming freshness.
 */
import type { ParkingBay } from '../types'
import type { OccupancyEvent, SensorStatus, SensorType } from '../types'

/** One simulated parking bay. Physical occupancy lives here, never in a count. */
export interface SimulatedBay {
  /** Stable id, matching the existing BayLayout bay ids (e.g. "demo-faculty-a:A5"). */
  readonly id: string
  readonly areaId: string
  readonly label: string
  readonly vehicleTypes: ParkingBay['vehicleTypes']
  readonly permissions: ParkingBay['permissions']
  /** False for restricted bays: drivers cannot choose them. A restriction, not an occupancy fact. */
  readonly selectable: boolean
  /** Physical truth: a vehicle stands in this bay. Independent of sensors. */
  hasVehicle: boolean
  /** Whether the sensor can currently confirm the physical state. */
  hasKnownVehicle: boolean
}

/** A facility with only an aggregate reading; no invented individual bays. */
export interface CountOnlyFacility {
  readonly areaId: string
  /** Capacity, copied from the approved dataset. */
  readonly totalBays: number
  /** Last verified reading of occupied spaces; frozen during sensor outages. */
  lastVerifiedOccupied: number
  /**
   * Physical truth for aggregate facilities: vehicles actually present,
   * including any that arrived or left while the sensor was blind. Never
   * advertised directly; the projection uses the last verified reading.
   */
  physicalOccupied: number
  /** True when `lastVerifiedOccupied` is a live reading; false during outages. */
  verified: boolean
}

/**
 * Simulated sensor knowledge. Losing connectivity does not free a bay or
 * remove a vehicle: physical occupancy (bays) and the system's knowledge
 * (sensors + hasKnownVehicle) are separate.
 */
export interface SensorState {
  /** Area id, or bay id when the sensor is per-bay (future refinement). */
  readonly targetId: string
  readonly kind: SensorType
  status: SensorStatus
  /** Milliseconds after the origin of the last confirmed reading. Updated on every healthy reading. */
  lastVerifiedMillis: number
  /**
   * The last confirmed occupancy snapshot for the area, frozen at
   * `lastVerifiedMillis`. Retained during outages so the advertised count
   * does not fall back to stale baseline data; updated on every healthy
   * reading. Bay-level areas keep this in step with their bays.
   */
  lastVerifiedOccupied: number
}

export interface SimulationState {
  /** Milliseconds after the simulation origin (campus midnight). */
  clockMillis: number
  /** Seed and generator state, so runs are reproducible and resumable. */
  readonly seed: number
  randomState: number
  /**
   * Monotonic applied-event sequence counter, independent of retained
   * history length: identifiers stay unique after retention trims records.
   */
  eventSeq: number
  bays: Record<string, SimulatedBay>
  countOnly: Record<string, CountOnlyFacility>
  sensors: Record<string, SensorState>
  /**
   * Event history; empty at the approved baseline. Holds the domain
   * OccupancyEvent entries and the engine's AppliedSimulationEvent records
   * (which carry richer scheduling data for replay/3D integration).
   */
  events: (OccupancyEvent | import('./events').AppliedSimulationEvent)[]
  /** Whether the simulation has been initialised (guard against stale use). */
  initialised: boolean
}

/** A sensor outage: the area keeps its physical occupancy but shows unverified. */
export interface SensorOutage {
  areaId: string
  /** Milliseconds after the origin at which readings stopped. */
  sinceMillis: number
}

/** Full initialisation input: baseline data plus scenario options. */
export interface SimulationInit {
  seed: number
  clockMillis: number
  bays: Record<string, SimulatedBay>
  countOnly: Record<string, CountOnlyFacility>
  sensors: Record<string, SensorState>
  outages?: SensorOutage[]
  events?: OccupancyEvent[]
}
