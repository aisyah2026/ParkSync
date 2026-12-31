/**
 * Seeded deterministic pseudorandom number generator (mulberry32). No
 * dependency on Math.random() or the system clock, so a scenario with the
 * same seed always plays the same way — the requirement for repeatable
 * recordings in Director Mode.
 */

export interface SeededRandom {
  /** Next float in [0, 1). */
  next(): number
  /** Integer in [minInclusive, maxExclusive). */
  int(minInclusive: number, maxExclusive: number): number
  /** True with probability p (0..1). */
  chance(p: number): boolean
  /** Current internal state, so a run can be resumed or rebuilt. */
  state(): number
}

/** Create a generator from a 32-bit seed. The same seed yields the same sequence. */
export function createSeededRandom(seed: number): SeededRandom {
  let state = seed >>> 0
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    int: (minInclusive, maxExclusive) => minInclusive + Math.floor(next() * (maxExclusive - minInclusive)),
    chance: (p) => next() < p,
    state: () => state,
  }
}

export const DEFAULT_SEED = 20261230
