import { describe, expect, it } from 'vitest'
import { maxAffordableMinutes, maxCost, minuteFeeReserve } from './budget'

describe('cWBTC budget', () => {
  it('reserves 1% with a 0.00001 cWBTC floor, never the CKB floor', () => {
    expect(minuteFeeReserve(1_000_000n, 'cwbtc')).toBe(10_000n)
    expect(minuteFeeReserve(100_000n, 'cwbtc')).toBe(1_000n)
    expect(maxAffordableMinutes(1_000_000_000n, 1_000_000n, 'cwbtc')).toBe(10)
  })
})

describe('budget', () => {
  it('multiplies price by minutes', () => {
    expect(maxCost(100_000_000n, 5)).toBe(500_000_000n)
  })
  it('reserves 1% of the minute price for routing fees (measured 0.5%), at least 0.01 CKB', () => {
    expect(minuteFeeReserve(100_000_000n)).toBe(1_000_000n)
    expect(minuteFeeReserve(10_000_000n)).toBe(1_000_000n)
  })
  it('caps minutes by spendable balance and never above 10', () => {
    expect(maxAffordableMinutes(350_000_000n, 100_000_000n)).toBe(3)
    expect(maxAffordableMinutes(400_000_000_000n, 100_000_000n)).toBe(10)
  })
  it('returns 0 when one minute is unaffordable', () => {
    expect(maxAffordableMinutes(100_000_000n, 100_000_000n)).toBe(0)
  })
})
