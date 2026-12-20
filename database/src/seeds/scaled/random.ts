// AI-GENERATED — not an architecture reference

/**
 * A seeded source of random numbers (mulberry32): the same seed gives a database of the same
 * shape, so two runs of a performance test compare like with like.
 */
export class SeedRandom {
  private state: number

  constructor(seed: number) {
    this.state = seed >>> 0
  }

  /** A number in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = this.state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  chance(probability: number): boolean {
    return this.next() < probability
  }

  /** An integer from min to max, both included. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1))
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)]
  }

  /** One of the values, each as likely as its weight. */
  weighted<T>(table: readonly (readonly [T, number])[]): T {
    const total = table.reduce((sum, [, weight]) => sum + weight, 0)
    let rest = this.next() * total
    for (const [value, weight] of table) {
      rest -= weight
      if (rest < 0) {
        return value
      }
    }
    return table[table.length - 1][0]
  }

  /** How many times something happens that happens `mean` times on average (Poisson). */
  count(mean: number): number {
    if (mean <= 0) {
      return 0
    }
    // Knuth's method needs exp(-mean) to stay above zero; no member here comes near this.
    const limit = Math.exp(-Math.min(mean, 500))
    let count = 0
    let product = this.next()
    while (product > limit) {
      count++
      product *= this.next()
    }
    return count
  }

  /**
   * A weight with mean 1 and a long tail (log-normal): many members do little, a few a lot, as
   * the histograms per member in production show. `spread` is the sigma of the log.
   */
  heavyTail(spread: number): number {
    const u = 1 - this.next()
    const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * this.next())
    return Math.exp(spread * z - (spread * spread) / 2)
  }

  /** A moment from `from` (included) to `to` (excluded). */
  dateBetween(from: Date, to: Date): Date {
    return new Date(from.getTime() + this.next() * (to.getTime() - from.getTime()))
  }

  /** An amount in GDD out of a table of [from, to, weight], to the cent. */
  amount(table: readonly (readonly [number, number, number])[]): number {
    const [from, to] = this.weighted(table.map((bucket) => [bucket, bucket[2]] as const))
    return Math.round((from + this.next() * (to - from)) * 100) / 100
  }
}
