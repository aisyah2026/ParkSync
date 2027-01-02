import { describe, expect, it } from 'vitest'
import { createSeededRandom } from '../random'

describe('seeded randomness', () => {
  it('produces identical sequences for identical seeds', () => {
    const a = createSeededRandom(42)
    const b = createSeededRandom(42)
    const seqA = Array.from({ length: 20 }, () => a.next())
    const seqB = Array.from({ length: 20 }, () => b.next())
    expect(seqA).toEqual(seqB)
  })

  it('produces different sequences for different seeds', () => {
    const a = createSeededRandom(1)
    const b = createSeededRandom(2)
    const seqA = Array.from({ length: 10 }, () => a.next())
    const seqB = Array.from({ length: 10 }, () => b.next())
    expect(seqA).not.toEqual(seqB)
  })

  it('keeps every value in [0, 1)', () => {
    const r = createSeededRandom(7)
    for (let i = 0; i < 1000; i++) {
      const value = r.next()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })

  it('resuming from a saved state reproduces the remaining sequence', () => {
    const a = createSeededRandom(99)
    Array.from({ length: 5 }, () => a.next())
    const resumed = createSeededRandom(a.state())
    expect(Array.from({ length: 10 }, () => a.next())).toEqual(Array.from({ length: 10 }, () => resumed.next()))
  })

  it('int() stays within bounds and chance() honours probability', () => {
    const r = createSeededRandom(5)
    for (let i = 0; i < 200; i++) {
      const value = r.int(3, 10)
      expect(value).toBeGreaterThanOrEqual(3)
      expect(value).toBeLessThan(10)
    }
    expect(r.chance(1)).toBe(true)
    expect(r.chance(0)).toBe(false)
  })
})
