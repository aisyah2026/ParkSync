import { describe, expect, it } from 'vitest'
import { BASELINE_CLOCK, BASELINE_MINUTES, formatSimulatedClock, advanceMillis, clockFromMillis, millisForMinutes, minutesAfterMidnight } from '../clock'
import { MILLIS_PER_DAY, MILLIS_PER_MINUTE } from '../clock'

describe('simulation clock', () => {
  it('initialises campus time at 10:20 AM', () => {
    expect(BASELINE_CLOCK.minutes).toBe(BASELINE_MINUTES)
    expect(BASELINE_CLOCK.minutes).toBe(620)
    expect(BASELINE_CLOCK.label).toBe('10:20 AM')
  })

  it('converts minutes to millis and back consistently', () => {
    for (const minutes of [0, 1, 620, 719, 1439]) {
      expect(minutesAfterMidnight(millisForMinutes(minutes))).toBe(minutes)
    }
  })

  it('formats times in the existing interface format', () => {
    expect(formatSimulatedClock(millisForMinutes(0))).toBe('12:00 AM')
    expect(formatSimulatedClock(millisForMinutes(60))).toBe('1:00 AM')
    expect(formatSimulatedClock(millisForMinutes(720))).toBe('12:00 PM')
    expect(formatSimulatedClock(millisForMinutes(1020))).toBe('5:00 PM')
    expect(formatSimulatedClock(millisForMinutes(1439))).toBe('11:59 PM')
  })

  it('rolls over midnight consistently', () => {
    const beforeMidnight = millisForMinutes(23 * 60 + 59)
    const after = advanceMillis(beforeMidnight, 2 * MILLIS_PER_MINUTE)
    expect(minutesAfterMidnight(after)).toBe(1)
    // A full day returns to the same wall time.
    expect(minutesAfterMidnight(BASELINE_CLOCK.millis + MILLIS_PER_DAY)).toBe(BASELINE_MINUTES)
  })

  it('never advances below zero', () => {
    expect(advanceMillis(1000, -5000)).toBe(0)
  })

  it('derives clock projections from millis', () => {
    const clock = clockFromMillis(millisForMinutes(BASELINE_MINUTES))
    expect(clock.label).toBe('10:20 AM')
    expect(clock.millis).toBe(BASELINE_CLOCK.millis)
  })
})
