import type { ForecastPoint } from '../../../../types/parkingView'

/** Reads the forecast between two of its points. */
export function forecastAt(data: ForecastPoint[], minutes: number): ForecastPoint {
  const after = data.find((item) => item.minutesFromNow >= minutes) ?? data[data.length - 1]!
  const before = [...data].reverse().find((item) => item.minutesFromNow <= minutes) ?? data[0]!
  const span = after.minutesFromNow - before.minutesFromNow
  const share = span ? (minutes - before.minutesFromNow) / span : 0
  const mix = (key: 'free' | 'low' | 'high') => Math.round(before[key] + (after[key] - before[key]) * share)
  return { minutesFromNow: minutes, free: mix('free'), low: mix('low'), high: mix('high') }
}
