import { create } from 'zustand'
import { useSimulationStore } from '../simulation/useSimulationStore'
import { useParkSyncStore } from '../stores/useParkSyncStore'
import type { VehicleType } from '../types'
import { permits } from '../utils/availability'

/**
 * Parking arrival (Phase 6C §9, corrected in Phase 6D §2A): applies exactly
 * ONE valid vehicle arrival event per completed parking confirmation, and
 * revalidates the whole journey context at the final confirmation boundary —
 * facility eligibility, vehicle compatibility, bay permissions, current
 * availability and sensor verification. Distinguishes a successful new
 * arrival, an arrival already confirmed for the same journey, and a rejected
 * arrival (with the reason) so the journey screens can respond honestly
 * instead of silently substituting bays or navigating on regardless.
 *
 * Note the deliberate boundary: this store serves the driver's VERIFIED
 * parking flow. Director Mode's physical activity during sensor outages is a
 * separate command path (the showcase command boundary) and is unaffected.
 */

export type ArrivalOutcome =
  | { status: 'success'; bayId: string | null }
  | { status: 'already-confirmed'; bayId: string | null }
  | { status: 'rejected'; reason: string; advice: string; alternatives?: string[] }

interface ParkingArrivalStore {
  /** The journey selection whose arrival has already been applied. */
  appliedKey: string | null
  /** Bay id (if any) the arrival used, so a re-selection can be validated. */
  appliedBayId: string | null
  confirmArrival: (selection: {
    destinationId: string
    areaId: string
    bayId: string | null
    vehicleType: VehicleType
  }) => ArrivalOutcome
  /** Clear the guard (new journey or demonstration restart). */
  reset: () => void
}

export const useParkingArrivalStore = create<ParkingArrivalStore>()((set, get) => ({
  appliedKey: null,
  appliedBayId: null,
  confirmArrival: ({ destinationId, areaId, bayId, vehicleType }) => {
    const sim = useSimulationStore.getState()
    const area = sim.areas.find((a) => a.id === areaId)
    // For count-only facilities the bay id is meaningless: it never forms
    // part of the journey key and never selects a bay (no silent
    // substitution, no invented bays).
    const effectiveBay = area?.layout ? bayId : null
    const key = `${destinationId}|${areaId}|${effectiveBay ?? ''}`
    // An arrival already confirmed for this exact journey is not a duplicate
    // event and not a rejection: the parked screen may proceed.
    if (get().appliedKey === key) return { status: 'already-confirmed', bayId: get().appliedBayId ?? effectiveBay }

    const state = sim.state

    // --- Final-boundary validation (Phase 6D §2A) -------------------------
    if (!area) return { status: 'rejected', reason: 'unknown-area', advice: 'This parking area is not in the prototype.' }
    if (area.status === 'unverified') {
      return {
        status: 'rejected',
        reason: 'unverified',
        advice: `We can't confirm spaces at ${area.name}, so parking there cannot be confirmed.`,
        alternatives: ['Choose a verified parking area'],
      }
    }
    if (!permits(area.permissions, useParkSyncStore.getState().userRole)) {
      return { status: 'rejected', reason: 'not-permitted', advice: `${area.name} is not open to your role.` }
    }
    if (!area.vehicleTypes.includes(vehicleType)) {
      return { status: 'rejected', reason: 'vehicle-incompatible', advice: `${area.name} does not accept ${vehicleType === 'car' ? 'cars' : 'motorcycles'}.` }
    }
    if (area.occupiedBays >= area.totalBays) {
      return { status: 'rejected', reason: 'full', advice: `${area.name} is full right now.`, alternatives: ['Choose another area with space'] }
    }
    // Bay-level: the chosen bay must still exist, be permitted, compatible,
    // selectable, verified and physically vacant at this moment.
    if (area.layout) {
      if (bayId) {
        const bay = area.layout.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === bayId)
        const simulated = state.bays[bayId]
        if (!bay || !simulated) return { status: 'rejected', reason: 'unknown-bay', advice: 'That bay is no longer offered.' }
        if (bay.status === 'restricted' || !simulated.selectable) return { status: 'rejected', reason: 'bay-restricted', advice: `Bay ${bay.label} is restricted.` }
        if (!simulated.vehicleTypes.includes(vehicleType)) return { status: 'rejected', reason: 'vehicle-incompatible', advice: `Bay ${bay.label} does not suit your vehicle.` }
        if (!permits(bay.permissions, useParkSyncStore.getState().userRole)) return { status: 'rejected', reason: 'bay-not-permitted', advice: `Bay ${bay.label} is not open to your role.` }
        if (bay.status !== 'available' || simulated.hasVehicle) {
          return {
            status: 'rejected',
            reason: 'bay-taken',
            advice: `Bay ${bay.label} has been taken.`,
            alternatives: ['Choose another bay', 'Choose another area with space'],
          }
        }
      }
    }

    // Bay-level areas confirm into a specific bay. A chosen bay is never swapped;
    // count-only facilities confirm into the aggregate.
    // Without a chosen bay, the driver takes the first free one that suits them,
    // and the result names it. Nobody chose, so nothing is substituted.
    const role = useParkSyncStore.getState().userRole
    const resolvedBay = !area.layout ? null : bayId ?? area.layout.sections.flatMap((s) => s.rows.flat()).find((b) => {
      const simulated = state.bays[b.id]
      return b.status === 'available' && simulated?.selectable && !simulated.hasVehicle && simulated.vehicleTypes.includes(vehicleType) && permits(b.permissions, role)
    })?.id ?? null
    if (area.layout && !resolvedBay) return { status: 'rejected', reason: 'full', advice: `${area.name} has no free bay for you right now.`, alternatives: ['Choose another area with space'] }
    const outcome = sim.applyEvent({
      requestId: `park-${key}`,
      type: 'arrival',
      timestamp: state.clockMillis,
      areaId,
      bayId: resolvedBay ?? undefined,
      vehicleType,
      source: 'manual',
    })
    if (!outcome.accepted) {
      const detail = 'detail' in outcome ? outcome.detail : ''
      return { status: 'rejected', reason: outcome.reason, advice: `Parking was not confirmed: ${detail}` }
    }
    set({ appliedKey: key, appliedBayId: resolvedBay })
    return { status: 'success', bayId: resolvedBay }
  },
  reset: () => set({ appliedKey: null, appliedBayId: null }),
}))
