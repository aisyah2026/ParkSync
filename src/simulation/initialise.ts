/**
 * Pure initialisation of simulation state from the approved demo dataset.
 * The paused initial simulation must reproduce the existing demonstration:
 * same bay states, capacities, permissions, availability and 10:20 AM clock.
 * No store code here — the Zustand adapter (useSimulationStore.ts) calls this.
 */
import { demoAreas } from '../data/demo/areas'
import type { ParkingArea } from '../types/parkingView'
import { INITIAL_CLOCK_MILLIS } from './config'
import { DEFAULT_SEED } from './random'
import type { CountOnlyFacility, SensorState, SimulatedBay, SimulationInit, SimulationState } from './types'

/**
 * Build the simulated bays for one area from its existing BayLayout, applying
 * the documented deterministic synthetic initialisation rule:
 *
 * - `occupied`  -> a vehicle stands there and the sensor confirms it.
 * - `restricted`-> a vehicle stands there and the sensor confirms it. The
 *   approved illustrations show cars parked beside entrances, and treating
 *   restricted bays as filled keeps area totals consistent. A restriction is
 *   a permission fact, not an occupancy fact: `selectable: false` captures it.
 * - `unverified` -> the sensor cannot see the bay. The physical state is
 *   represented as occupied-but-unknown: the pre-existing picture shows cars,
 *   so treating them as absent would invent information. Never advertised as
 *   confirmed vacant or confirmed available.
 * - `available` -> no vehicle; the sensor confirms the empty bay.
 *
 * Bay statuses here are baseline seeds, not permanent verification states:
 * projection always derives current display from live simulation knowledge.
 */
function baysForArea(area: ParkingArea): Record<string, SimulatedBay> {
  const bays: Record<string, SimulatedBay> = {}
  if (!area.layout) return bays
  for (const section of area.layout.sections) {
    for (const row of section.rows) {
      for (const bay of row) {
        const knownVehicle = bay.status === 'occupied' || bay.status === 'restricted'
        bays[bay.id] = {
          id: bay.id,
          areaId: area.id,
          label: bay.label,
          // Own copies of the nested metadata arrays: simulation state must
          // never alias the immutable demo dataset.
          vehicleTypes: [...bay.vehicleTypes],
          permissions: [...bay.permissions],
          selectable: bay.status !== 'restricted',
          hasVehicle: bay.status === 'unverified' ? true : knownVehicle,
          hasKnownVehicle: bay.status !== 'unverified',
        }
      }
    }
  }
  return bays
}

/**
 * Initial simulation state derived from the approved demo dataset.
 *
 * Areas with a bay layout become bay-level facilities (counts derived from
 * bays). Areas without one (hasBayLevelData: false) become count-only
 * facilities carrying their existing aggregate occupancy — no fictitious bays
 * are generated. Baseline sensor conditions follow each area's status and
 * updatedMinutesAgo: 'unverified' areas are marked degraded with a stale
 * last-verified time, everything else online. Sensor snapshots seed
 * lastVerifiedOccupied from the approved counts so the projection reproduces
 * the baseline exactly.
 */
export function buildBaselineState(seed: number = DEFAULT_SEED): SimulationState {
  const bays: Record<string, SimulatedBay> = {}
  const countOnly: Record<string, CountOnlyFacility> = {}
  const sensors: Record<string, SensorState> = {}

  for (const area of demoAreas) {
    const areaBays = baysForArea(area)
    const bayIds = Object.keys(areaBays)
    const degraded = area.status === 'unverified'
    const snapshot = {
      status: (degraded ? 'degraded' : 'online') as SensorState['status'],
      lastVerifiedMillis: INITIAL_CLOCK_MILLIS - area.updatedMinutesAgo * 60_000,
      lastVerifiedOccupied: area.occupiedBays,
    }
    if (bayIds.length > 0) {
      Object.assign(bays, areaBays)
      sensors[area.id] = { targetId: area.id, kind: 'ultrasonic', ...snapshot }
    } else {
      countOnly[area.id] = {
        areaId: area.id,
        totalBays: area.totalBays,
        lastVerifiedOccupied: area.occupiedBays,
        physicalOccupied: area.occupiedBays,
        verified: !degraded,
      }
      sensors[area.id] = { targetId: area.id, kind: 'camera', ...snapshot }
    }
  }

  return {
    clockMillis: INITIAL_CLOCK_MILLIS,
    seed,
    randomState: seed >>> 0,
    eventSeq: 0,
    bays,
    countOnly,
    sensors,
    events: [],
    initialised: true,
  }
}

/** Explicit init input (future scenarios); falls back to the approved baseline. */
export function createInitFromBaseline(seed: number = DEFAULT_SEED): SimulationInit {
  const base = buildBaselineState(seed)
  return {
    seed,
    clockMillis: base.clockMillis,
    bays: base.bays,
    countOnly: base.countOnly,
    sensors: base.sensors,
    events: [],
  }
}

/** Deep-copy a state so multiple initialisations never share mutable state. */
export function cloneState(state: SimulationState): SimulationState {
  const bays: Record<string, SimulatedBay> = {}
  for (const id of Object.keys(state.bays)) bays[id] = cloneBay(state.bays[id]!)
  const countOnly: Record<string, CountOnlyFacility> = {}
  for (const id of Object.keys(state.countOnly)) countOnly[id] = { ...state.countOnly[id]! }
  const sensors: Record<string, SensorState> = {}
  for (const id of Object.keys(state.sensors)) sensors[id] = { ...state.sensors[id]! }
  return {
    ...state,
    bays,
    countOnly,
    sensors,
    events: state.events.map((event) => ({ ...event })),
  }
}

/**
 * Deep-copy a bay including its nested permission and vehicle-type arrays, so
 * caller-owned metadata can never be mutated through simulation state.
 */
function cloneBay(bay: SimulatedBay): SimulatedBay {
  return {
    ...bay,
    vehicleTypes: [...bay.vehicleTypes],
    permissions: [...bay.permissions],
  }
}

/**
 * Deep-copy an initialisation input so the store never shares mutable state
 * with its caller, including nested arrays and metadata, and so events/outages
 * are owned by the store.
 */
export function cloneInit(init: SimulationInit): SimulationInit {
  const bays: Record<string, SimulatedBay> = {}
  for (const id of Object.keys(init.bays)) bays[id] = cloneBay(init.bays[id]!)
  const countOnly: Record<string, CountOnlyFacility> = {}
  for (const id of Object.keys(init.countOnly)) countOnly[id] = { ...init.countOnly[id]! }
  const sensors: Record<string, SensorState> = {}
  for (const id of Object.keys(init.sensors)) sensors[id] = { ...init.sensors[id]! }
  return {
    ...init,
    bays,
    countOnly,
    sensors,
    events: init.events?.map((event) => ({ ...event })),
    outages: init.outages?.map((outage) => ({ ...outage })),
  }
}
