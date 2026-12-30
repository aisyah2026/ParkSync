import { useContext, useMemo } from 'react'
import { demoAreas, withPreview } from '../data/demo/areas'
import { conceptMap } from '../data/demo/conceptMap'
import { nearbyAreas } from '../data/demo/nearby'
import { useDesignPreviewStore } from '../stores/useDesignPreviewStore'
import { useParkSyncStore } from '../stores/useParkSyncStore'
import { ParkingScenarioContext } from './ParkingScenarioContext'
import type { ParkingArea, ParkingOption } from '../types/parkingView'
import { hasSpace, permits } from '../utils/availability'

/**
 * The only place where the parking screens get their data. Point these hooks at
 * the simulation, recommendation and routing modules when they exist; no
 * component imports the demonstration figures directly.
 */
export function useParkingAreas(): ParkingArea[] {
  const scenario = useContext(ParkingScenarioContext)
  const changes = useDesignPreviewStore((state) => state.changes)
  const areas = useMemo(
    () => demoAreas.map((area) => (changes[area.id] ? withPreview(area, changes[area.id]!) : area)),
    [changes],
  )
  return scenario?.areas ?? areas
}

/**
 * The shared figures without the design-preview switches of the app. Director
 * Mode stages its scenarios on these, so nothing carries over from `/app`.
 */
export const useStagingAreas = (): ParkingArea[] => demoAreas

export function useParkingArea(id: string | undefined) {
  return useParkingAreas().find((area) => area.id === id)
}

export const useCampusMapSource = () => conceptMap

/** Areas near each destination, in the order the screens show them. */
export { nearbyAreas } from '../data/demo/nearby'
/** Staging helpers for Director Mode and the design previews. */
export { withOccupied, withPreview } from '../data/demo/areas'
/** Destinations, their search, and the demonstration clock. */
export { destinations, findDestination, searchDestinations } from '../data/demo/destinations'
export { DEMO_NOW } from '../data/demo/predictions'
export { drivingSteps, navigationScenes, walkingSteps } from '../data/demo/navigation'

/** Areas that accept the driver's role and vehicle. */
export function useSuitableAreas() {
  const areas = useParkingAreas()
  const scenario = useContext(ParkingScenarioContext)
  const storedRole = useParkSyncStore((state) => state.userRole)
  const storedVehicle = useParkSyncStore((state) => state.vehicleType)
  const role = scenario?.role ?? storedRole
  const vehicle = scenario?.vehicle ?? storedVehicle
  return useMemo(
    () => areas.filter((area) => area.vehicleTypes.includes(vehicle) && permits(area.permissions, role)),
    [areas, role, vehicle],
  )
}

/** Trip figures from the map source. Speeds are round demonstration values. */
function toOption(area: ParkingArea, destinationId: string, recommended: boolean): ParkingOption {
  const walkMetres = conceptMap.walking[`${destinationId}|${area.id}`]?.metres ?? 250
  const driveMetres = conceptMap.driving[area.id]?.metres ?? 500
  return {
    area,
    walkMetres,
    walkMinutes: Math.max(1, Math.round(walkMetres / 75)),
    driveMinutes: Math.round(driveMetres / 160) + 1,
    recommended,
  }
}

export interface ParkingOptions {
  recommended: ParkingOption | null
  /** Suitable areas with space, recommended one first. */
  open: ParkingOption[]
  full: ParkingOption[]
  unverified: ParkingOption[]
}

export function useParkingOptions(destinationId: string | undefined): ParkingOptions {
  const suitable = useSuitableAreas()
  return useMemo(() => {
    const ordered = (nearbyAreas[destinationId ?? ''] ?? [])
      .map((id) => suitable.find((area) => area.id === id))
      .filter((area) => area !== undefined)
    const first = ordered.find(hasSpace)
    const options = ordered.map((area) => toOption(area, destinationId!, area === first))
    return {
      recommended: options.find((option) => option.recommended) ?? null,
      open: options.filter((option) => hasSpace(option.area)),
      full: options.filter((option) => !hasSpace(option.area) && option.area.status !== 'unverified'),
      unverified: options.filter((option) => option.area.status === 'unverified'),
    }
  }, [suitable, destinationId])
}

/** One area with its trip figures, whether or not it suits the driver. */
export function useParkingOption(destinationId: string | undefined, areaId: string | undefined) {
  const area = useParkingArea(areaId)
  const { recommended } = useParkingOptions(destinationId)
  return useMemo(
    () => (area && destinationId ? toOption(area, destinationId, recommended?.area.id === area.id) : null),
    [area, destinationId, recommended],
  )
}
