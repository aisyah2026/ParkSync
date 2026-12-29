import type { ParkingZoneKind } from '../../types'
import type { ForecastPoint, HourlyOccupancy } from '../../types/parkingView'

/** The demonstration always takes place at this time, in minutes after midnight. */
export const DEMO_NOW = 10 * 60 + 20

/** Invented occupancy from 7 AM to 9 PM, in percent, for each kind of area. */
const typicalDays: Record<ParkingZoneKind, number[]> = {
  faculty: [18, 46, 74, 82, 78, 64, 70, 80, 76, 58, 36, 22, 16, 12, 8],
  'outdoor-lot': [14, 34, 58, 70, 78, 88, 82, 68, 62, 56, 48, 44, 36, 24, 14],
  roadside: [22, 52, 78, 86, 84, 76, 74, 80, 72, 54, 38, 30, 26, 18, 12],
  'residential-college': [88, 72, 56, 48, 46, 50, 48, 46, 52, 64, 76, 84, 88, 92, 94],
  motorcycle: [20, 48, 72, 80, 76, 66, 70, 74, 66, 46, 30, 22, 18, 14, 10],
}

export const typicalDay = (kind: ParkingZoneKind): HourlyOccupancy[] =>
  typicalDays[kind].map((value, index) => ({ hour: 7 + index, occupancy: value / 100 }))

/** A straight demonstration curve with a widening range. It is not a model. */
export function forecast(free: number, total: number, perHour: number): ForecastPoint[] {
  return Array.from({ length: 13 }, (_, index) => {
    const minutesFromNow = index * 5
    const value = Math.max(0, Math.min(total, free + (perHour * minutesFromNow) / 60))
    const spread = (minutesFromNow / 60) ** 0.7 * total * 0.12
    return {
      minutesFromNow,
      free: Math.round(value),
      low: Math.max(0, Math.round(value - spread)),
      high: Math.min(total, Math.round(value + spread)),
    }
  })
}
