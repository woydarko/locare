import type { Asset } from '@locare/shared/cwbtc'
import type { InboxRequest } from '../api/client'

export type InboxDeps = {
  fetchInbox: () => Promise<{ heartbeatAt: number; requests: InboxRequest[] }>
  createInvoice: (amount: bigint, rentalId: string, minute: number, asset: Asset) => Promise<{ invoice: string; paymentHash: string; lastHop: unknown }>
  postInvoice: (body: { requestId: string; invoice: string; paymentHash: string; lastHop: unknown }) => Promise<unknown>
  isHidden: () => boolean
}
export type InboxState = { handled: Set<string>; failedOnce: Set<string> }

/** One poll: heartbeat (server side) + answer each new minute request with exactly one invoice. */
export async function pollOnce(d: InboxDeps, s: InboxState): Promise<{ visibilityWarning: boolean; answered: number }> {
  const { requests } = await d.fetchInbox()
  let answered = 0
  for (const r of requests) {
    if (s.handled.has(r.requestId)) continue
    s.handled.add(r.requestId)
    try {
      const inv = await d.createInvoice(BigInt(r.amount), r.rentalId, r.minute, r.asset ?? 'ckb')
      await d.postInvoice({ requestId: r.requestId, ...inv })
      answered++
    } catch {
      // Retry once on the next poll; after that the renter's 10 s wait expires and the minute is not charged.
      if (!s.failedOnce.has(r.requestId)) { s.failedOnce.add(r.requestId); s.handled.delete(r.requestId) }
    }
  }
  return { visibilityWarning: d.isHidden(), answered }
}

/**
 * Runs the 2 s inbox loop on a Worker clock: hidden-tab main-thread timers are throttled,
 * which would close the stall mid-rental (Review Focus 1).
 */
export function startInboxLoop(d: InboxDeps, onState: (r: { visibilityWarning: boolean; answered: number; error?: string }) => void): { stop(): void } {
  const state: InboxState = { handled: new Set(), failedOnce: new Set() }
  const worker = new Worker(new URL('./inbox-timer.worker.ts', import.meta.url), { type: 'module' })
  let running = false
  worker.onmessage = async () => {
    if (running) return
    running = true
    try { onState(await pollOnce(d, state)) } catch (e) { onState({ visibilityWarning: d.isHidden(), answered: 0, error: (e as Error).message }) } finally { running = false }
  }
  worker.postMessage({ intervalMs: 2_000 })
  return { stop: () => worker.terminate() }
}
