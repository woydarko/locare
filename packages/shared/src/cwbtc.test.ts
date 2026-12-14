import { describe, expect, it } from 'vitest'
import { CWBTC_TYPE_SCRIPT, cwbtcToHex, decodeUdtAmount, formatAsset, isUdtOf, toBaseUnits, validPrice } from './cwbtc'

describe('cwbtcToHex', () => {
  it('converts a decimal amount to base units (8 decimals)', () => {
    expect(cwbtcToHex('10')).toBe('0x3b9aca00')
    expect(cwbtcToHex('0.01')).toBe('0xf4240')
  })
  it('rejects more than 8 decimals, non-positive and >= 2^128 values', () => {
    expect(() => cwbtcToHex('0.000000001')).toThrow()
    expect(() => cwbtcToHex('0')).toThrow()
    expect(() => cwbtcToHex('-1')).toThrow()
    expect(() => cwbtcToHex(String(2n ** 128n))).toThrow()
  })
})

describe('decodeUdtAmount', () => {
  it('reads a little-endian u128 from cell data', () => {
    expect(decodeUdtAmount(`0x00e1f505${'00'.repeat(12)}`)).toBe(100_000_000n)
  })
})

describe('validPrice', () => {
  it('keeps the CKB rule (0.1-10 CKB in 0.1 steps)', () => {
    expect(validPrice('ckb', 100_000_000n)).toBe(true)
    expect(validPrice('ckb', 5_000_000n)).toBe(false)
  })
  it('accepts cWBTC prices from 0.001 to 1 cWBTC in 0.001 steps', () => {
    expect(validPrice('cwbtc', 1_000_000n)).toBe(true) // 0.01
    expect(validPrice('cwbtc', 100_000n)).toBe(true) // 0.001
    expect(validPrice('cwbtc', 150_000n)).toBe(false)
    expect(validPrice('cwbtc', 200_000_000n)).toBe(false)
  })
})

describe('formatAsset / isUdtOf', () => {
  it('formats both assets', () => {
    expect(formatAsset('cwbtc', 1_000_000n)).toBe('0.01 cWBTC')
    expect(formatAsset('ckb', 100_000_000n)).toBe('1 CKB')
  })
  it('matches the cWBTC type script exactly', () => {
    expect(isUdtOf({ ...CWBTC_TYPE_SCRIPT }, CWBTC_TYPE_SCRIPT)).toBe(true)
    expect(isUdtOf({ ...CWBTC_TYPE_SCRIPT, args: '0x00' }, CWBTC_TYPE_SCRIPT)).toBe(false)
    expect(isUdtOf(null, CWBTC_TYPE_SCRIPT)).toBe(false)
  })
})

describe('toBaseUnits', () => {
  it('parses decimal text for both assets', () => {
    expect(toBaseUnits('ckb', '1.5')).toBe(150_000_000n)
    expect(toBaseUnits('cwbtc', '0.01')).toBe(1_000_000n)
  })
})
