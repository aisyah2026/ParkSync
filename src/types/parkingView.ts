/**
 * View models for the parking screens. They extend the domain types with what a
 * driver needs to see. Components depend on these shapes only, so the
 * simulation engine (Part 6B) can supply them later.
 */
import type { CampusLocation, ParkingBay, ParkingZone, VehicleType } from './index'

export interface CampusDestination extends CampusLocation {
  /** Label for map markers and tight spaces. */
  shortName: string
  /** Other names people search for. */
  keywords: string[]
}

export interface BaySection {
  id: string
  label: string
  /** Two facing rows, on either side of the driving lane. */
  rows: [ParkingBay[], ParkingBay[]]
}

export interface BayLayout {
  /** `rows` for angled or square-on bays, `kerbside` for bays along a road. */
  arrangement: 'rows' | 'kerbside'
  sections: BaySection[]
  recommendedBayId: string | null
}

/** Share of spaces taken, 0 to 1, at a full hour. */
export interface HourlyOccupancy {
  hour: number
  occupancy: number
}

/** Expected free spaces some minutes from now, with the likely range. */
export interface ForecastPoint {
  minutesFromNow: number
  free: number
  low: number
  high: number
}

export interface ParkingArea extends ParkingZone {
  vehicleTypes: VehicleType[]
  /** Minutes since the last reading. */
  updatedMinutesAgo: number
  /** Plain-language access rule. */
  accessNote: string
  image: { src: string; srcSet?: string; width: number; height: number }
  /** Absent when the area reports only a total. */
  layout?: BayLayout
  typicalDay: HourlyOccupancy[]
  forecast: ForecastPoint[]
}

/** A parking area seen from one destination. */
export interface ParkingOption {
  area: ParkingArea
  walkMetres: number
  walkMinutes: number
  driveMinutes: number
  recommended: boolean
}
