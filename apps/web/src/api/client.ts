import type { Asset } from '@locare/shared/cwbtc'
// Thin typed client for the Locare API (docs/ARCHITECTURE.md "Interfaces"). Same origin; amounts are decimal strings.
export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number) { super(message) }
}

let apiKey: string | null = null
let reRegister: (() => Promise<string>) | null = null
let reRegistering: Promise<string> | null = null
export const setApiKey = (key: string | null) => { apiKey = key }
export const setReRegister = (fn: (() => Promise<string>) | null) => { reRegister = fn }

async function req<T>(method: string, path: string, body?: unknown, retried = false): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const e = (json as { error?: { code: string; message: string } }).error
    if (res.status === 401 && e?.code === 'UNAUTHORIZED' && reRegister && !retried && path !== '/api/devices') {
      // Concurrent 401s share one re-registration (one new device row).
      await (reRegistering ??= reRegister().finally(() => { reRegistering = null }))
      return req<T>(method, path, body, true)
    }
    throw new ApiError(e?.code ?? 'HTTP_ERROR', e?.message ?? `Request failed (${res.status})`, res.status)
  }
  return json as T
}

export type Listing = { sporeId: string; gearId: string; rarity: string; asset: Asset; pricePerMin: string; status: 'open' | 'closed'; ownerFiberPubkey: string }
export type InboxRequest = { requestId: string; rentalId: string; minute: number; amount: string; asset: Asset }
export type TickView = { status: 'requested' | 'invoiced' | 'paid' | 'failed' | 'not_charged'; invoice?: string; paymentHash?: string; lastHop?: unknown }

export const api = {
  registerDevice: (fiberPubkey: string) => req<{ apiKey: string }>('POST', '/api/devices', { fiberPubkey }),
  listGear: () => req<Listing[]>('GET', '/api/gear'),
  putStall: (sporeId: string, body: { asset: Asset; pricePerMin: string; status: 'open' | 'closed'; fiberPubkey: string; nonce: number; ownerPubkey: string; signature: string }) =>
    req<{ sporeId: string; gearId: string; pricePerMin: string; status: string }>('PUT', `/api/stalls/${sporeId}`, body),
  inbox: () => req<{ heartbeatAt: number; requests: InboxRequest[] }>('GET', '/api/owner/inbox'),
  postInvoice: (body: { requestId: string; invoice: string; paymentHash: string; lastHop: unknown }) => req<{ ok: true }>('POST', '/api/owner/invoices', body),
  earnings: () => req<{ paidMinutes: number; total: string; totals: Record<Asset, string>; ticks: Array<{ minute: number; amount: string; asset: Asset; paidAt: number; paymentHash: string }> }>('GET', '/api/stalls/me/earnings'),
  createRental: (sporeId: string, maxMinutes: number, asset: Asset, pricePerMin: string) => req<{ rentalId: string; asset: Asset; pricePerMin: string; maxCost: string; ownerFiberPubkey: string }>('POST', '/api/rentals', { sporeId, maxMinutes, asset, pricePerMin }),
  requestTick: (rentalId: string, minute: number) => req<{ requestId: string }>('POST', `/api/rentals/${rentalId}/ticks`, { minute }),
  getTick: (rentalId: string, minute: number) => req<TickView>('GET', `/api/rentals/${rentalId}/ticks/${minute}`),
  postProof: (rentalId: string, minute: number, paymentHash: string, preimage: string) =>
    req<{ status: 'paid' }>('POST', `/api/rentals/${rentalId}/ticks/${minute}/proof`, { paymentHash, preimage }),
}
