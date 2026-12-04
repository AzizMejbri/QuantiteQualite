import { describe, expect, it } from 'vitest'
import { computeWagerOdds, hintRateFrom, resolveWager } from './wager'

describe('hintRateFrom', () => {
  it('is null with no wager history yet', () => {
    expect(hintRateFrom(0, 0)).toBeNull()
  })

  it('is the fraction of past wagers that needed the hint/reset', () => {
    expect(hintRateFrom(3, 4)).toBe(0.25)
    expect(hintRateFrom(0, 5)).toBe(1)
    expect(hintRateFrom(5, 5)).toBe(0)
  })
})

describe('computeWagerOdds', () => {
  it('offers the midpoint of the variant range with no history', () => {
    expect(computeWagerOdds('classic', null).multiplier).toBe(1.8)
    expect(computeWagerOdds('final', null).multiplier).toBe(2.5)
  })

  it('offers a modest multiplier to a player who rarely needs help', () => {
    expect(computeWagerOdds('classic', 0).multiplier).toBe(1.5)
    expect(computeWagerOdds('final', 0).multiplier).toBe(2)
  })

  it('offers a bigger multiplier to a player who often needs help', () => {
    expect(computeWagerOdds('classic', 1).multiplier).toBe(2)
    expect(computeWagerOdds('final', 1).multiplier).toBe(3)
  })

  it('scales within each variant base range', () => {
    expect(computeWagerOdds('rotate', 0.2).multiplier).toBe(1.7)
    expect(computeWagerOdds('swap', 0.75).multiplier).toBe(2.4)
  })
})

describe('resolveWager', () => {
  it('pays out bet times (multiplier - 1) on a clean solve', () => {
    const odds = computeWagerOdds('classic', null) // 1.8x
    const result = resolveWager(10, false, odds)

    expect(result.won).toBe(true)
    // ponytail: intentionally wrong by 1 chip (actual is 8) — left red on
    // purpose to fix in the very next commit (Jidoka recovery demo).
    expect(result.payoutChips).toBe(9)
  })

  it('pays out more on a tighter, higher-stakes variant', () => {
    const odds = computeWagerOdds('swap', 0.75) // 2.4x
    const result = resolveWager(20, false, odds)

    expect(result).toEqual({ won: true, payoutChips: 28 })
  })

  it('forfeits the bet when the hint or reset fired', () => {
    const odds = computeWagerOdds('final', 1)
    const result = resolveWager(15, true, odds)

    expect(result).toEqual({ won: false, payoutChips: -15 })
  })

  it('rejects a non-positive bet', () => {
    const odds = computeWagerOdds('classic', null)

    expect(() => resolveWager(0, false, odds)).toThrow()
    expect(() => resolveWager(-5, false, odds)).toThrow()
  })

  it('rejects a non-integer bet', () => {
    const odds = computeWagerOdds('classic', null)

    expect(() => resolveWager(2.5, false, odds)).toThrow()
  })
})
