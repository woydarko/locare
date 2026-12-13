import { describe, expect, it } from 'vitest'
import { payMinuteInvoice } from './payment'
import { BOTTLE } from './bottle'

const hop = { pubkey: BOTTLE.pubkey, channel_outpoint: '0x00', fee_rate: '0x3e8', tlc_expiry_delta: '0x1' } as never

describe('payMinuteInvoice', () => {
  it('returns Failed instead of throwing when sendPayment throws', async () => {
    const node = { sendPayment: async () => { throw new Error('no route') } } as never
    const r = await payMinuteInvoice(node, 'fibt1x', hop, 1_000_000n)
    expect(r.status).toBe('Failed')
    expect(r.error).toMatch('no route')
  })

  it('refuses a hop hint that does not point at Bottle', async () => {
    let called = false
    const node = { sendPayment: async () => { called = true; return {} } } as never
    const r = await payMinuteInvoice(node, 'fibt1x', { ...(hop as object), pubkey: `0x03${'99'.repeat(32)}` } as never, 1_000_000n)
    expect(r).toMatchObject({ status: 'Failed', error: 'UNTRUSTED_HOP_HINT' })
    expect(called).toBe(false)
  })
})
