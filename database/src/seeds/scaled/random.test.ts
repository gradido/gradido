// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import { SeedRandom } from './random'

describe('SeedRandom', () => {
  it('gives the same numbers for the same seed', () => {
    const a = new SeedRandom(42)
    const b = new SeedRandom(42)
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()])
  })

  it('keeps next() in [0, 1) and int() within its bounds', () => {
    const random = new SeedRandom(1)
    for (let i = 0; i < 10_000; i++) {
      const value = random.next()
      expect(value >= 0 && value < 1).toBe(true)
      const int = random.int(3, 5)
      expect(int >= 3 && int <= 5).toBe(true)
    }
  })

  it('counts with the mean it is given', () => {
    const random = new SeedRandom(7)
    let sum = 0
    for (let i = 0; i < 20_000; i++) {
      sum += random.count(2.5)
    }
    expect(sum / 20_000).toBeCloseTo(2.5, 1)
  })

  it('draws heavy-tailed weights with mean 1', () => {
    const random = new SeedRandom(9)
    let sum = 0
    for (let i = 0; i < 50_000; i++) {
      sum += random.heavyTail(1)
    }
    expect(sum / 50_000).toBeCloseTo(1, 1)
  })

  it('draws amounts from the buckets, to the cent', () => {
    const random = new SeedRandom(3)
    for (let i = 0; i < 1000; i++) {
      const amount = random.amount([
        [10, 50, 1],
        [1000, 1000, 1],
      ])
      expect(amount === 1000 || (amount >= 10 && amount <= 50)).toBe(true)
      expect(Math.abs(amount * 100 - Math.round(amount * 100))).toBeLessThan(1e-6)
    }
  })
})
