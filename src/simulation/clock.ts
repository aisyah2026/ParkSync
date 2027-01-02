/**
 * Deterministic simulation clock. All simulated time is milliseconds after
 * midnight of an abstract campus day; the real system clock is never read.
 * The initial campus time is 10:20 AM, matching the demonstration baseline
 * (DEMO_NOW = 620 minutes after midnight in the existing interface).
 */

/** Minutes after midnight of the approved demonstration baseline: 10:20 AM. */
export const BASELINE_MINUTES = 10 * 60 + 20

export const MINUTES_PER_DAY = 24 * 60
export const MILLIS_PER_MINUTE = 60_000
export const MILLIS_PER_DAY = MINUTES_PER_DAY * MILLIS_PER_MINUTE

/** The simulation origin: campus midnight, in simulated epoch-like millis. */
export const SIMULATION_ORIGIN_MILLIS = 0

/** Minutes after midnight -> milliseconds after the simulation origin. */
export const millisForMinutes = (minutes: number): number =>
  ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY * MILLIS_PER_MINUTE

/** Milliseconds after the origin -> minutes after midnight, rolling over at 24 h. */
export const minutesAfterMidnight = (millis: number): number => {
  const day = Math.floor(millis / MILLIS_PER_DAY)
  return Math.round((millis - day * MILLIS_PER_DAY) / MILLIS_PER_MINUTE) % MINUTES_PER_DAY
}

/** Milliseconds after the origin -> the existing interface clock, e.g. "10:20 AM". */
export function formatSimulatedClock(millis: number): string {
  const minutes = minutesAfterMidnight(millis)
  const hour = Math.floor(minutes / 60) % 24
  const suffix = hour >= 12 ? 'PM' : 'AM'
  return `${hour % 12 || 12}:${String(Math.floor(minutes % 60)).padStart(2, '0')} ${suffix}`
}

/** Advance a millis value, rolling over midnight, clamping at zero. */
export const advanceMillis = (millis: number, delta: number): number =>
  Math.max(0, millis + delta)

export interface SimulationClock {
  /** Milliseconds after the simulation origin (campus midnight). */
  readonly millis: number
  /** Minutes after midnight, for the existing minutes-based UI. */
  readonly minutes: number
  /** The interface clock text, e.g. "10:20 AM". */
  readonly label: string
}

export const clockFromMillis = (millis: number): SimulationClock => ({
  millis,
  minutes: minutesAfterMidnight(millis),
  label: formatSimulatedClock(millis),
})

/** The approved baseline clock: 10:20 AM. */
export const BASELINE_CLOCK = clockFromMillis(millisForMinutes(BASELINE_MINUTES))
