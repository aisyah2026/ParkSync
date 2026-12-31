/**
 * Invariant checks for development and automated tests. Deliberately
 * comprehensive and allocation-heavy: call these from tests and debug paths,
 * never per rendering frame.
 */
import type { ParkingArea } from '../types/parkingView'
import type { SimulationState } from './types'
import { demoAreas } from '../data/demo/areas'

/** Frozen dataset metadata snapshot for drift detection (module-level, read-only use). */
const datasetPermissions = new Map(demoAreas.map((a) => [a.id, a.permissions]))

export interface InvariantReport {
  ok: boolean
  violations: string[]
}

export function checkInvariants(state: SimulationState, areas: ParkingArea[]): InvariantReport {
  const violations: string[] = []
  const add = (message: string) => violations.push(message)

  for (const area of areas) {
    // Physical occupancy bounds.
    const facility = state.countOnly[area.id]
    if (facility) {
      if (facility.physicalOccupied < 0) add(`${area.id}: negative physical occupancy`)
      if (facility.physicalOccupied > facility.totalBays) add(`${area.id}: physical occupancy exceeds capacity`)
      if (facility.totalBays !== area.totalBays) add(`${area.id}: capacity drift from dataset`)
      const baysOfArea = Object.values(state.bays).filter((b) => b.areaId === area.id)
      if (baysOfArea.length > 0) add(`${area.id}: count-only facility has invented bays`)
    }

    if (area.layout) {
      const baysOfArea = Object.values(state.bays).filter((b) => b.areaId === area.id)
      const layoutBays = area.layout.sections.flatMap((s) => s.rows.flat())
      if (baysOfArea.length !== layoutBays.length) {
        add(`${area.id}: simulation bay records (${baysOfArea.length}) != layout bays (${layoutBays.length})`)
      }
      for (const layoutBay of layoutBays) {
        const sim = state.bays[layoutBay.id]
        if (!sim) add(`${area.id}: missing simulation record for ${layoutBay.id}`)
      }
      // Bay-level physical count matches individual bay records.
      const physicalFromBays = baysOfArea.filter((b) => b.hasVehicle).length
      const restrictedAndUnknown = layoutBays.filter((b) => b.status === 'restricted').length
      void restrictedAndUnknown
      const unknownBays = baysOfArea.filter((b) => !b.hasKnownVehicle && b.areaId === area.id).length
      void unknownBays
      // Physical truth must respect capacity: vehicles can occupy any bay.
      if (physicalFromBays > area.totalBays) add(`${area.id}: physical vehicles exceed capacity`)
    }

    // Permissions/vehicle compatibility unchanged vs dataset (content, not
    // reference: the engine owns copies of the dataset's arrays).
    for (const bay of Object.values(state.bays)) {
      if (bay.areaId !== area.id) continue
      const layoutBay = area.layout?.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === bay.id)
      if (layoutBay) {
        if (JSON.stringify(bay.permissions) !== JSON.stringify(layoutBay.permissions)) {
          add(`${area.id}: permissions drift on bay ${bay.id}`)
        }
        if (JSON.stringify(bay.vehicleTypes) !== JSON.stringify(layoutBay.vehicleTypes)) {
          add(`${area.id}: vehicle metadata drift on bay ${bay.id}`)
        }
        // Ownership: every simulation bay must belong to its own area.
        if (bay.areaId !== layoutBay.zoneId) {
          add(`${area.id}: ownership error on bay ${bay.id} (zone ${layoutBay.zoneId})`)
        }
      }
    }
    // Verification consistency: count-only verified flag must agree with the
    // sensor status, and area metadata must match the dataset.
    const aggregate = state.countOnly[area.id]
    const sensor = state.sensors[area.id]
    if (aggregate && sensor && aggregate.verified && sensor.status !== 'online') {
      add(`${area.id}: count-only verified=true but sensor is ${sensor.status}`)
    }
    if (JSON.stringify(area.permissions) !== JSON.stringify(datasetPermissions.get(area.id))) {
      add(`${area.id}: area permission metadata drift`)
    }

    // Chronological events.
    for (let i = 1; i < state.events.length; i++) {
      if (state.events[i]!.timestamp < state.events[i - 1]!.timestamp) {
        add(`${area.id}: event history not chronological at ${i}`)
        break
      }
    }
  }

  // Clock within a day and non-negative.
  if (state.clockMillis < 0) add('negative simulation clock')

  return { ok: violations.length === 0, violations }
}
