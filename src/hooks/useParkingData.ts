import { useContext, useMemo } from 'react'
import { demoAreas } from '../data/demo/areas'
import { driveOf, walkOf } from '../campus/data/scene'
import { campusMap } from '../data/demo/campusMap'
import { nearbyAreas } from '../data/demo/nearby'
import { useParkSyncStore } from '../stores/useParkSyncStore'
import { ParkingScenarioContext, type ScenarioTrips } from './ParkingScenarioContext'
import type { ParkingArea, ParkingOption } from '../types/parkingView'
import type { ParkingZone } from '../types'
import { demoZones } from '../data/demoZones'
import { freeBays } from '../data/demoZones'
import { availabilityLevel } from '../utils/availability'
import { hasSpace, permits } from '../utils/availability'
import { useSimulationStore } from '../simulation/useSimulationStore'
import { recommend } from '../simulation/recommendation'

/**
 * The only place where the parking screens get their data. Since Part 6B.3
 * the normal live source is the simulation store's derived areas projection.
 * Phase 6C removed the design-preview occupancy overrides: every consumer —
 * driver app, landing page, campus view and Director Mode — reads the same
 * canonical simulation state, and no hardcoded counts can shadow it.
 * Director Mode's ParkingScenarioContext still replaces the projection inside
 * the phone overlay only; its staged figures stay isolated to the showcase.
 */
export function useParkingAreas(): ParkingArea[] {
  const scenario = useContext(ParkingScenarioContext)
  const live = useSimulationStore((state) => state.areas)
  return scenario?.areas ?? live
}

/**
 * The shared figures without the design-preview switches of the app. Director
 * Mode stages its scenarios on these, so nothing carries over from `/app`.
 */
export const useStagingAreas = (): ParkingArea[] => demoAreas

export function useParkingArea(id: string | undefined) {
  return useParkingAreas().find((area) => area.id === id)
}

/**
 * Shared reactive simulation clock (Part 6B.3). Normal interface displays use
 * this instead of the hardcoded DEMO_NOW constant. While the simulation is
 * paused at its initial state this reports exactly 10:20 AM. Consumers:
 * minutes after campus midnight for the existing UI maths, the absolute
 * millis for conversions, and the formatted label for direct display.
 */
export function useSimulationClock() {
  const clock = useSimulationStore((state) => state.clock)
  return clock
}

/**
 * Landing-page featured facilities (Part 6B.3): the four demo zones mapped to
 * their LIVE simulation areas. Counter scope is the four featured facilities,
 * not the campus-wide total — display components must keep that distinction.
 * Names/capacities/permissions come from the approved demoZones metadata;
 * occupancy, status and verification come from the simulation projection.
 */
export function useFeaturedZones(): ParkingZone[] {
  const live = useSimulationStore((state) => state.areas)
  return useMemo(
    () =>
      demoZones.map((zone) => {
        const area = live.find((a) => a.id === zone.id)
        return area ? { ...zone, occupiedBays: area.occupiedBays, status: area.status } : zone
      }),
    [live],
  )
}

/** Free spaces across VERIFIED featured facilities only (their own scope).
 * Unverified facilities are excluded — their last-known counts are never
 * advertised as confirmed availability (existing classifier rule). */
export function useFeaturedTotalFree(): number {
  const zones = useFeaturedZones()
  return useMemo(
    () => zones.reduce((sum, zone) => (availabilityLevel(zone) === 'unverified' ? sum : sum + freeBays(zone)), 0),
    [zones],
  )
}

export const useCampusMapSource = () => campusMap

/** Areas near each destination, in the order the screens show them. */
export { nearbyAreas } from '../data/demo/nearby'
/** Staging helpers for Director Mode and the design previews. */
export { withOccupied, withPreview } from '../data/demo/areas'
/** Destinations, their search, and the demonstration clock. */
export { destinations, findDestination, searchDestinations } from '../data/demo/destinations'
export { DEMO_NOW } from '../data/demo/predictions'
export { drivingSteps, walkingSteps } from '../data/demo/navigation'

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

/** Stands in for a route that the campus data does not have. Such areas are never near the destination. */
const FAR = 2500

/** Trip figures from the routes on the campus map. Speeds are round demonstration values: 75 m a minute on foot, 400 m by car. */
function toOption(area: ParkingArea, destinationId: string, recommended: boolean, trips?: ScenarioTrips): ParkingOption {
  const trip = trips?.[area.id]
  const walkMetres = trip?.walkMetres ?? walkOf(destinationId, area.id)?.metres ?? FAR
  const driveMetres = trip?.driveMetres ?? driveOf(area.id)?.metres ?? FAR
  return {
    area,
    walkMetres,
    walkMinutes: Math.max(1, Math.round(walkMetres / 75)),
    driveMinutes: trip?.driveMinutes ?? Math.round(driveMetres / 400) + 1,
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

/**
 * One source of truth (Phase 6D.1 §2): the deterministic engine ranks the
 * nearby facilities for the driver's profile, so the map and search results,
 * parking details, alternative selection, driver notifications and the
 * Director phone overlay all agree on the same eligibility and ranking for
 * the same role, vehicle, destination and simulation state. When nothing is
 * eligible, `recommended` is null — never a full, unverified or incompatible
 * fallback.
 */
export function useParkingOptions(destinationId: string | undefined): ParkingOptions {
  const suitable = useSuitableAreas()
  const role = useParkSyncStore((state) => state.userRole)
  const vehicle = useParkSyncStore((state) => state.vehicleType)
  const scenario = useContext(ParkingScenarioContext)
  const effectiveRole = scenario?.role ?? role
  const effectiveVehicle = scenario?.vehicle ?? vehicle
  const trips = scenario?.trips
  return useMemo(() => {
    const ordered = (trips ? Object.keys(trips) : nearbyAreas[destinationId ?? ''] ?? [])
      .map((id) => suitable.find((area) => area.id === id))
      .filter((area) => area !== undefined)
    const options = ordered.map((area) => toOption(area, destinationId!, false, trips))
    const { best } = recommend(options, effectiveRole, effectiveVehicle)
    return {
      recommended: best?.option ?? null,
      open: options.filter((option) => hasSpace(option.area)),
      full: options.filter((option) => !hasSpace(option.area) && option.area.status !== 'unverified'),
      unverified: options.filter((option) => option.area.status === 'unverified'),
    }
  }, [suitable, destinationId, effectiveRole, effectiveVehicle, trips])
}

/** One area with its trip figures, whether or not it suits the driver. */
export function useParkingOption(destinationId: string | undefined, areaId: string | undefined) {
  const area = useParkingArea(areaId)
  const { recommended } = useParkingOptions(destinationId)
  const trips = useContext(ParkingScenarioContext)?.trips
  return useMemo(
    () => (area && destinationId ? toOption(area, destinationId, recommended?.area.id === area.id, trips) : null),
    [area, destinationId, recommended, trips],
  )
}

/**
 * Intelligent recommendations (Phase 6D §3): the deterministic engine ranks
 * the nearby options for the driver's profile from the canonical projection.
 * The recommendation reacts live to occupancy, sensor state and profile
 * changes; nothing here redirects the driver — the UI presents the best
 * option and the ranked alternatives.
 */
export function useRecommendations(destinationId: string | undefined) {
  const { recommended, open, full, unverified } = useParkingOptions(destinationId)
  const role = useParkSyncStore((state) => state.userRole)
  const vehicle = useParkSyncStore((state) => state.vehicleType)
  return useMemo(() => {
    // Deduplicate: the recommended option also appears in open.
    const seen = new Set<string>()
    const options: ParkingOption[] = []
    for (const o of [recommended, ...open, ...full, ...unverified]) {
      if (o && !seen.has(o.area.id)) {
        seen.add(o.area.id)
        options.push(o)
      }
    }
    return recommend(options, role, vehicle)
  }, [recommended, open, full, unverified, role, vehicle])
}
