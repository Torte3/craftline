import { describe, expect, it } from 'vitest'
import { hashSeed, random01 } from './rng'

describe('乱数', () => {
  it('random01 は同じ種から同じ値を返し、値は [0, 1)', () => {
    expect(random01(12345)).toBe(random01(12345))
    expect(random01(12345)).toBeGreaterThanOrEqual(0)
    expect(random01(12345)).toBeLessThan(1)
  })

  it('hashSeed は id ごとに違う種を返す', () => {
    expect(hashSeed(42, 1)).not.toBe(hashSeed(42, 2))
    expect(hashSeed(42, 1)).toBe(hashSeed(42, 1))
  })
})
