import { describe, expect, it } from 'vitest'
import { summarizeReceipt } from './receipt'

const PRE = `0x${'42'.repeat(32)}`
async function sha(hex: string) {
  const d = await crypto.subtle.digest('SHA-256', Uint8Array.from(hex.slice(2).match(/../g)!, (b) => parseInt(b, 16)))
  return `0x${Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('')}`
}

describe('summarizeReceipt', () => {
  it('totals paid minutes, spend and fees and verifies every proof', async () => {
    const hash = await sha(PRE)
    const rows = [1, 2, 3].map((minute) => ({ minute, status: 'paid' as const, paymentHash: hash, preimage: PRE, fee: 1_000_000n }))
    expect(await summarizeReceipt(rows, 100_000_000n)).toEqual({ paidMinutes: 3, spent: 300_000_000n, fees: 3_000_000n, allProofsValid: true })
  })
  it('flags a preimage that does not hash to its payment hash', async () => {
    const rows = [{ minute: 1, status: 'paid' as const, paymentHash: `0x${'00'.repeat(32)}`, preimage: PRE, fee: 0n }]
    expect((await summarizeReceipt(rows, 100_000_000n)).allProofsValid).toBe(false)
  })
  it('adds nothing for minutes that were not charged', async () => {
    const r = await summarizeReceipt([{ minute: 1, status: 'not_charged' as const }], 100_000_000n)
    expect(r).toEqual({ paidMinutes: 0, spent: 0n, fees: 0n, allProofsValid: true })
  })
})
