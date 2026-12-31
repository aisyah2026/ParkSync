/**
 * Simulation configuration constants. Values here are structural (clock,
 * aggregation) rather than parking data — capacities and permissions come
 * only from the approved demo dataset.
 */
import { BASELINE_MINUTES, MILLIS_PER_MINUTE } from './clock'

/** Initial campus time, matching the existing DEMO_NOW of 10:20 AM. */
export const INITIAL_CLOCK_MILLIS = BASELINE_MINUTES * MILLIS_PER_MINUTE

/**
 * Campus-wide availability aggregates only areas with a verified reading.
 * Areas whose status is 'unverified' are excluded, matching the existing
 * campus summary ("1 without a verified reading is not counted").
 */
export const EXCLUDE_UNVERIFIED_FROM_TOTALS = true
