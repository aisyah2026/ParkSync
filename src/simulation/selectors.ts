/**
 * Pure selectors: projections of simulation state into the contracts the
 * existing screens consume. No store or React imports. The projection must
 * reproduce the demo dataset exactly when the simulation is at baseline.
 *
 * Rules:
 * - Only sensors with a live healthy reading (status 'online') may advertise
 *   confirmed availability. Offline, degraded, unverified and missing sensors
 *   cannot.
 * - During an outage the advertised occupancy freezes at the sensor's last
 *   verified snapshot (which moves forward with real traffic before the
 *   outage), never back to the immutable baseline.
 * - Physical occupancy (bays' hasVehicle, count-only physicalOccupied) is
 *   independent of sensor knowledge and can change during outages.
 * - Area status derives from current simulation state, never inherited from
 *   the baseline: recovered areas become verified, emptied full areas become
 *   available, filled areas become occupied.
 */
import type { ParkingBay } from '../types'
import type { ParkingArea } from '../types/parkingView'
import { demoAreas as demoAreasRef } from '../data/demo/areas'
import { availabilityLevel, freeSpaces } from '../utils/availability'
import type { ParkingZone } from '../types'
import { clockFromMillis } from './clock'
import type { SimulationClock } from './clock'
import type { SimulationState } from './types'

/** A sensor whose live reading may be advertised. Only 'online' qualifies, and
 * the sensor must currently hold knowledge: a reconnected sensor before its
 * first valid reading has no reading to advertise (its snapshot stays stale). */
const sensorLive = (state: SimulationState, areaId: string, area?: ParkingArea): boolean => {
  const sensor = state.sensors[areaId]
  if (sensor?.status !== 'online') return false
  if (area?.layout) {
    // Bay-level: at least one bay must currently be known.
    for (const bay of Object.values(state.bays)) {
      if (bay.areaId === areaId && bay.hasKnownVehicle) return true
    }
    return false
  }
  return state.countOnly[areaId]?.verified ?? false
}

/** Number of vehicles physically present in an area's bays, known or not. */
export function physicalVehicleCount(state: SimulationState, areaId: string): number {
  let vehicles = 0
  for (const bay of Object.values(state.bays)) {
    if (bay.areaId === areaId && bay.hasVehicle) vehicles += 1
  }
  // Count-only facilities carry their own physical aggregate.
  return vehicles + (state.countOnly[areaId]?.physicalOccupied ?? 0)
}

/** Bays whose sensor currently confirms their state (available or taken). */
export function knownBayCount(state: SimulationState, areaId: string, area?: ParkingArea): number {
  const target = area ?? demoAreasRef.find((a) => a.id === areaId)
  let known = 0
  for (const bay of Object.values(state.bays)) {
    if (bay.areaId === areaId && bay.hasKnownVehicle && sensorLive(state, areaId, target)) known += 1
  }
  return known
}

/**
 * Occupied count for one area under the existing user-facing rule.
 *
 * - Live sensor + bay layout: every bay that is not available counts
 *   (restricted and unverified bays count against availability — the approved
 *   zone semantics), derived from current knowledge.
 * - Live sensor + count-only: the facility's last verified aggregate.
 * - No live sensor: the sensor's last verified snapshot, frozen at the outage
 *   (never the immutable baseline), so a pre-outage arrival is retained.
 */
export function occupiedCountForArea(state: SimulationState, areaId: string, area: ParkingArea): number {
  const sensor = state.sensors[areaId]
  if (sensorLive(state, areaId, area)) {
    if (area.layout) {
      let available = 0
      for (const section of area.layout.sections) {
        for (const row of section.rows) {
          for (const bay of row) {
            // Restricted bays count against availability (approved zone rule).
            if (bay.status === 'restricted') continue
            const simulated = state.bays[bay.id]
            // A missing simulation record cannot confirm availability: it
            // counts against availability (conservative, never advertised).
            if (simulated && !simulated.hasVehicle && simulated.hasKnownVehicle) available += 1
          }
        }
      }
      return area.totalBays - available
    }
    return state.countOnly[areaId]?.lastVerifiedOccupied ?? area.occupiedBays
  }
  return sensor?.lastVerifiedOccupied ?? area.occupiedBays
}

/**
 * Project simulation state into the existing ParkingArea[] contract. Identifiers,
 * metadata, permissions, images, layouts, typicalDay and forecast come from the
 * immutable demo dataset; occupancy, status and freshness derive from current
 * simulation state.
 */
export function projectAreas(state: SimulationState, areas: ParkingArea[]): ParkingArea[] {
  return areas.map((area) => {
    const live = sensorLive(state, area.id, area)
    const occupied = occupiedCountForArea(state, area.id, area)
    // One consistent verification rule (audit D): only the live-sensor gate
    // decides verification. The count-only `verified` flag is a derived cache
    // of this rule, never an independent authority.
    // Status derives from current state: outages always show unverified;
    // fullness and emptiness follow the live or frozen occupancy.
    const status: ParkingZone['status'] = !live
      ? 'unverified'
      : occupied >= area.totalBays
        ? 'occupied'
        : 'available'
    // Deep-copy shared dataset metadata: callers of the projection must
    // never hold mutable references into the immutable demo dataset.
    const zone: ParkingArea = {
      ...area,
      permissions: [...area.permissions],
      vehicleTypes: [...area.vehicleTypes],
      image: { ...area.image },
      typicalDay: area.typicalDay.map((h) => ({ ...h })),
      forecast: area.forecast.map((f) => ({ ...f })),
      occupiedBays: occupied,
      status,
      updatedMinutesAgo: live
        ? Math.max(0, Math.round((state.clockMillis - state.sensors[area.id]!.lastVerifiedMillis) / 60_000))
        : Math.max(0, Math.round((state.clockMillis - (state.sensors[area.id]?.lastVerifiedMillis ?? state.clockMillis)) / 60_000)),
    }
    if (!area.layout) return zone
    return { ...zone, layout: projectLayout(zone, state, live) }
  })
}

/** Rebuild the bay layout from simulated bay knowledge, deriving the counts. */
function projectLayout(area: ParkingArea, state: SimulationState, live: boolean) {
  const layout = area.layout!
  const sections = layout.sections.map((section) => ({
    ...section,
    rows: [
      section.rows[0].map((bay) => projectBay(bay, state, live)),
      section.rows[1].map((bay) => projectBay(bay, state, live)),
    ] as [ParkingBay[], ParkingBay[]],
  }))
  return { ...layout, sections, recommendedBayId: recommendedBayId(layout.recommendedBayId, sections) }
}

/**
 * Project one bay for the user-facing layout. Only a live area sensor plus
 * current bay knowledge may produce a confirmed status; unknown bays keep
 * their unverified status (never the baseline's), restricted bays keep
 * theirs. Unverified bays recover as soon as a valid reading marks them
 * known.
 */
/**
 * Project one bay for the user-facing layout. Only a live area sensor plus
 * current bay knowledge may produce a confirmed status. A missing simulation
 * record is treated conservatively as unverified — never the baseline status,
 * never confirmed available. Restricted bays keep their status (restriction is
 * not occupancy). Unverified bays recover as soon as a valid reading marks
 * them known.
 */
function projectBay(bay: ParkingBay, state: SimulationState, live: boolean): ParkingBay {
  // Always return a deep copy: callers must never hold references (including
  // nested permission/vehicle arrays) into the immutable demo dataset through
  // a projection.
  if (bay.status === 'restricted') return { ...bay, permissions: [...bay.permissions], vehicleTypes: [...bay.vehicleTypes] }
  const simulated = state.bays[bay.id]
  if (!simulated || !live || !simulated.hasKnownVehicle) return { ...bay, status: 'unverified', permissions: [...bay.permissions], vehicleTypes: [...bay.vehicleTypes] }
  return { ...bay, status: simulated.hasVehicle ? 'occupied' : 'available', permissions: [...bay.permissions], vehicleTypes: [...bay.vehicleTypes] }
}

/**
 * Validity safeguard for the recommended bay: it must still be available
 * under the projected layout (restricted bays never appear as available, so
 * they are excluded naturally). Otherwise the first available bay in reading
 * order is offered, or null when none is.
 */
function recommendedBayId(original: string | null, sections: { rows: [ParkingBay[], ParkingBay[]] }[]): string | null {
  const all = sections.flatMap((section) => section.rows.flat())
  if (original) {
    const bay = all.find((b) => b.id === original)
    if (bay?.status === 'available') return original
  }
  return all.find((bay) => bay.status === 'available')?.id ?? null
}

/**
 * Refresh the last-verified snapshot of every area whose sensor is live,
 * stamping the current occupancy at `clockMillis`. Physical occupancy is
 * never touched: this only records what healthy sensors currently confirm.
 * The mutation path (Part 6B.2) calls this after every confirmed change;
 * during outages the snapshot stays frozen.
 */
export function refreshSensorReadings(state: SimulationState, areas: ParkingArea[], clockMillis: number): void {
  for (const area of areas) {
    const sensor = state.sensors[area.id]
    if (!sensor || sensor.status !== 'online') continue
    // A just-reconnected sensor without a valid reading has no knowledge to
    // refresh (bay-level: every bay blind; count-only: verified=false). It
    // stays stale until an explicit sensor-reading event reconciles it.
    if (area.layout) {
      const anyKnown = Object.values(state.bays).some((b) => b.areaId === area.id && b.hasKnownVehicle)
      if (!anyKnown) continue
    } else if (state.countOnly[area.id] && !state.countOnly[area.id]!.verified) {
      continue
    }
    // Replace records instead of mutating them: callers pass states whose
    // sensor/facility records may be shared with other state instances.
    const occupied = state.countOnly[area.id]
      ? state.countOnly[area.id]!.physicalOccupied
      : occupiedCountForArea(state, area.id, area)
    state.sensors[area.id] = { ...sensor, lastVerifiedMillis: clockMillis, lastVerifiedOccupied: occupied }
    const facility = state.countOnly[area.id]
    if (facility) {
      state.countOnly[area.id] = { ...facility, lastVerifiedOccupied: occupied, verified: true }
    }
  }
}

/** The simulation clock projected into the existing UI shapes. */
export function projectClock(state: SimulationState): SimulationClock {
  return clockFromMillis(state.clockMillis)
}

/**
 * Campus-wide totals under the existing aggregation rules: areas with an
 * unverified reading are excluded from both free and total counts.
 */
export function campusTotals(areas: ParkingArea[]): { free: number; total: number } {
  let free = 0
  let total = 0
  for (const area of areas) {
    if (availabilityLevel(area) === 'unverified') continue
    free += freeSpaces(area)
    total += area.totalBays
  }
  return { free, total }
}
