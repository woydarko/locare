import { describe, expect, it } from 'vitest'
import { ckbToShannons, formatCkb, hexToShannons, shannonsToHex } from './amounts'

describe('amounts', () => {
  it('converts CKB strings to shannons exactly', () => {
    expect(ckbToShannons('500')).toBe(50_000_000_000n)
    expect(ckbToShannons('0.1')).toBe(10_000_000n)
  })

  it('encodes shannons as Fiber RPC hex', () => {
    expect(shannonsToHex(50_000_000_000n)).toBe('0xba43b7400')
    expect(hexToShannons('0x5f5e100')).toBe(100_000_000n)
  })

  it('rejects more than 8 decimals and negative amounts', () => {
    expect(() => ckbToShannons('1.123456789')).toThrow()
    expect(() => ckbToShannons('-1')).toThrow()
  })

  it('formats shannons as CKB without trailing zeros', () => {
    expect(formatCkb(150_000_000n)).toBe('1.5')
  })
})
