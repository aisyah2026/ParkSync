import type { ParkingArea } from '../types/parkingView'
import { availabilityLevel, freeSpaces } from '../utils/availability'

/** Free spaces across the campus. Areas without a verified reading are named, not counted. */
export function campusTotals(areas: ParkingArea[]) {
  const verified = areas.filter((area) => availabilityLevel(area) !== 'unverified')
  return {
    free: verified.reduce((sum, area) => sum + freeSpaces(area), 0),
    total: verified.reduce((sum, area) => sum + area.totalBays, 0),
    unverified: areas.length - verified.length,
  }
}
