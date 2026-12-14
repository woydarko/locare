import { describe, expect, it, vi } from 'vitest'
import { pollOnce, type InboxDeps } from './inbox-loop'

const req = (id: string, amount = '100000000', asset: 'ckb' | 'cwbtc' = 'ckb') => ({ requestId: id, rentalId: 'r1', minute: 1, amount, asset })

function deps(over: Partial<InboxDeps> = {}): InboxDeps & { invoices: Array<{ amount: bigint; asset?: string }> } {
  const invoices: Array<{ amount: bigint; asset?: string }> = []
  return {
    invoices,
    fetchInbox: async () => ({ heartbeatAt: 0, requests: [req('a')] }),
    createInvoice: async (amount: bigint, _r: string, _m: number, asset: string) => { invoices.push({ amount, asset }); return { invoice: 'fibt1x', paymentHash: `0x${'ab'.repeat(32)}`, lastHop: {} } },
    postInvoice: async () => {},
    isHidden: () => false,
    ...over,
  }
}

describe('owner inbox loop', () => {
  it('creates exactly one invoice per requestId across polls, for the requested amount', async () => {
    const d = deps()
    const state = { handled: new Set<string>(), failedOnce: new Set<string>() }
    await pollOnce(d, state)
    await pollOnce(d, state)
    expect(d.invoices).toEqual([{ amount: 100_000_000n, asset: 'ckb' }])
  })

  it('creates the invoice in the rental asset (cWBTC stays cWBTC)', async () => {
    const d = deps({ fetchInbox: async () => ({ heartbeatAt: 0, requests: [req('c', '1000000', 'cwbtc')] }) })
    await pollOnce(d, { handled: new Set<string>(), failedOnce: new Set<string>() })
    expect(d.invoices).toEqual([{ amount: 1_000_000n, asset: 'cwbtc' }])
  })

  it('retries a failed post once on the next poll, then gives up', async () => {
    const post = vi.fn(async () => { throw new Error('net') })
    const d = deps({ postInvoice: post })
    const state = { handled: new Set<string>(), failedOnce: new Set<string>() }
    await pollOnce(d, state)
    await pollOnce(d, state)
    await pollOnce(d, state)
    expect(post).toHaveBeenCalledTimes(2)
  })

  it('reports a visibility warning while the tab is hidden', async () => {
    const d = deps({ isHidden: () => true })
    const r = await pollOnce(d, { handled: new Set(), failedOnce: new Set() })
    expect(r.visibilityWarning).toBe(true)
  })
})
