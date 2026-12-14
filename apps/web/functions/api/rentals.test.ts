import { ccc } from '@ckb-ccc/core'
import { packRawSporeData } from '@ckb-ccc/spore/advanced'
import { scriptHash } from '@locare/shared/ckb'
import { BOTTLE } from '@locare/shared/bottle'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { call, createTestEnv, type TestEnv } from '../test/d1'
import { onRequestPost as registerDevice } from './devices'
import { onRequestPost as postInvoice } from './owner/invoices'
import { onRequestPost as createRental } from './rentals/index'
import { onRequestPost as requestTick } from './rentals/[id]/ticks/index'
import { onRequestGet as getTick } from './rentals/[id]/ticks/[n]'
import { onRequestPost as postProof } from './rentals/[id]/ticks/[n]/proof'
import { onRequestGet as earnings } from './stalls/me/earnings'

let env: TestEnv
let dispose: () => Promise<void>
const LOCK = { code_hash: `0x${'9b'.repeat(32)}`, hash_type: 'type' as const, args: `0x${'01'.repeat(20)}` }
const SPORE = `0x${'7e'.repeat(32)}`
const PREIMAGE = `0x${'42'.repeat(32)}`
const SPORE_DATA = ccc.hexFrom(packRawSporeData({ contentType: 'application/json', content: ccc.bytesFrom('{"game":"locare","gear":"storm-spear","v":1,"rarity":"epic","slot":"weapon","edition":1}', 'utf8'), clusterId: `0x${'cc'.repeat(32)}` }))
let PAYMENT_HASH = ''
const keys: Record<string, string> = {}
let ip = 10

async function device(name: string) {
  const res = await call(registerDevice, env, new Request('https://x', { method: 'POST', headers: { 'CF-Connecting-IP': `9.9.9.${ip++}` }, body: JSON.stringify({ fiberPubkey: `0x02${'cd'.repeat(32)}` }) }))
  keys[name] = ((await res.json()) as { apiKey: string }).apiKey
}
const auth = (name: string) => ({ Authorization: `Bearer ${keys[name]}` })
const post = (h: Parameters<typeof call>[0], name: string, body: unknown, params: Record<string, string> = {}) =>
  call(h, env, new Request('https://x', { method: 'POST', headers: auth(name), body: JSON.stringify(body) }), params)
const get = (h: Parameters<typeof call>[0], name: string, params: Record<string, string> = {}) => call(h, env, new Request('https://x', { headers: auth(name) }), params)
const code = async (res: Response) => ((await res.json()) as { error: { code: string } }).error.code

async function ownerOnline(lastSeen = Date.now()) {
  await env.DB.prepare(`UPDATE devices SET last_seen_at = ? WHERE device_id = (SELECT owner_device_id FROM stalls WHERE spore_id = ?)`).bind(lastSeen, SPORE).run()
}
function stubChain(lock = LOCK) {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ jsonrpc: '2.0', id: 1, result: { objects: [{ output: { lock, type: { code_hash: '0x685a60219309029d01310311dba953d67029170ca4848a4ff638e57002130a0d', hash_type: 'data1', args: SPORE } }, output_data: SPORE_DATA }] } })))
}

beforeAll(async () => {
  ;({ env, dispose } = await createTestEnv())
  const digest = await crypto.subtle.digest('SHA-256', Uint8Array.from(PREIMAGE.slice(2).match(/../g)!, (b) => parseInt(b, 16)))
  PAYMENT_HASH = `0x${Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')}`
  for (const n of ['owner', 'renter', 'renterB', 'ownerB']) await device(n)
  const ownerId = (await env.DB.prepare('SELECT device_id FROM devices ORDER BY created_at LIMIT 1').first<{ device_id: string }>())!.device_id
  await env.DB.prepare(
    `INSERT INTO stalls (spore_id, gear_id, rarity, owner_device_id, owner_lock_hash, owner_fiber_pubkey, price_shannons_per_min, status, last_owner_check_at, last_nonce, updated_at)
     VALUES (?, 'storm-spear', 'epic', ?, ?, ?, '100000000', 'open', 0, 1, 0)`,
  ).bind(SPORE, ownerId, scriptHash(LOCK), `0x02${'cd'.repeat(32)}`).run()
})
afterAll(() => dispose())
beforeEach(async () => { stubChain(); await ownerOnline() })
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

async function newRental(maxMinutes = 3) {
  const res = await post(createRental, 'renter', { sporeId: SPORE, maxMinutes, asset: 'ckb', pricePerMin: '100000000' })
  expect(res.status).toBe(200)
  return ((await res.json()) as { rentalId: string }).rentalId
}
async function invoiceFor(rentalId: string, minute: number) {
  const { requestId } = (await (await post(requestTick, 'renter', { minute }, { id: rentalId })).json()) as { requestId: string }
  return post(postInvoice, 'owner', { requestId, invoice: 'fibt1example', paymentHash: PAYMENT_HASH, lastHop: { pubkey: BOTTLE.pubkey, channel_outpoint: '0x00', fee_rate: '0x3e8', tlc_expiry_delta: '0x1' } })
}

describe('POST /api/rentals', () => {
  it('refuses when the owner is offline (stale heartbeat)', async () => {
    await ownerOnline(Date.now() - 20_000)
    const res = await post(createRental, 'renter', { sporeId: SPORE, maxMinutes: 3, asset: 'ckb', pricePerMin: '100000000' })
    expect(res.status).toBe(409)
    expect(await code(res)).toBe('OWNER_OFFLINE')
  })

  it('refuses when the Spore moved to another lock', async () => {
    stubChain({ ...LOCK, args: `0x${'02'.repeat(20)}` })
    const res = await post(createRental, 'renter', { sporeId: SPORE, maxMinutes: 3, asset: 'ckb', pricePerMin: '100000000' })
    expect(await code(res)).toBe('OWNER_CHANGED')
  })

  it('refuses with PRICE_CHANGED when the shown terms differ from the stall (same digits, other asset)', async () => {
    const shown = { sporeId: SPORE, maxMinutes: 3, asset: 'ckb', pricePerMin: '100000000' }
    await env.DB.prepare(`UPDATE stalls SET asset = 'cwbtc' WHERE spore_id = ?`).bind(SPORE).run()
    const res = await post(createRental, 'renter', shown)
    await env.DB.prepare(`UPDATE stalls SET asset = 'ckb' WHERE spore_id = ?`).bind(SPORE).run()
    expect(res.status).toBe(409)
    expect(await code(res)).toBe('PRICE_CHANGED')
    expect((await post(createRental, 'renter', { ...shown, pricePerMin: '200000000' })).status).toBe(409)
  })

  it('rejects maxMinutes outside 1-10', async () => {
    expect((await post(createRental, 'renter', { sporeId: SPORE, maxMinutes: 11, asset: 'ckb', pricePerMin: '100000000' })).status).toBe(400)
  })
})

describe('ticks', () => {
  it('must be sequential and within the budget', async () => {
    const id = await newRental(1)
    expect((await post(requestTick, 'renter', { minute: 2 }, { id })).status).toBe(400)
    expect((await post(requestTick, 'renter', { minute: 1 }, { id })).status).toBe(200)
    const over = await post(requestTick, 'renter', { minute: 2 }, { id })
    expect(over.status).toBe(409)
    expect(await code(over)).toBe('BUDGET_REACHED')
  })

  it('is idempotent per minute (page reload never double-charges)', async () => {
    const id = await newRental()
    const a = (await (await post(requestTick, 'renter', { minute: 1 }, { id })).json()) as { requestId: string }
    const b = (await (await post(requestTick, 'renter', { minute: 1 }, { id })).json()) as { requestId: string }
    expect(b.requestId).toBe(a.requestId)
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM ticks WHERE rental_id = ?').bind(id).first<{ n: number }>()
    expect(n?.n).toBe(1)
  })

  it('reads as not_charged when no invoice arrives within 10 s', async () => {
    const id = await newRental()
    await post(requestTick, 'renter', { minute: 1 }, { id })
    const later = Date.now() + 11_000
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(later)
    const res = (await (await get(getTick, 'renter', { id, n: '1' })).json()) as { status: string }
    expect(res.status).toBe('not_charged')
  })

  it('is invisible to other renters', async () => {
    const id = await newRental()
    await post(requestTick, 'renter', { minute: 1 }, { id })
    expect((await get(getTick, 'renterB', { id, n: '1' })).status).toBe(404)
  })
})

describe('owner invoices and proofs', () => {
  it('only the stall owner can answer a request', async () => {
    const id = await newRental()
    const { requestId } = (await (await post(requestTick, 'renter', { minute: 1 }, { id })).json()) as { requestId: string }
    const res = await post(postInvoice, 'ownerB', { requestId, invoice: 'fibt1x', paymentHash: PAYMENT_HASH, lastHop: { pubkey: BOTTLE.pubkey, channel_outpoint: '0x00', fee_rate: '0x1', tlc_expiry_delta: '0x1' } })
    expect(res.status).toBe(404)
  })

  it('rejects a hop hint that does not route via Bottle', async () => {
    const id = await newRental()
    const { requestId } = (await (await post(requestTick, 'renter', { minute: 1 }, { id })).json()) as { requestId: string }
    const res = await post(postInvoice, 'owner', { requestId, invoice: 'fibt1x', paymentHash: PAYMENT_HASH, lastHop: { pubkey: `0x03${'99'.repeat(32)}`, channel_outpoint: '0x00', fee_rate: '0x1', tlc_expiry_delta: '0x1' } })
    expect(await code(res)).toBe('INVOICE_MISMATCH')
  })

  it('accepts only the preimage of the hash the owner posted', async () => {
    const id = await newRental()
    expect((await invoiceFor(id, 1)).status).toBe(200)
    const tick = (await (await get(getTick, 'renter', { id, n: '1' })).json()) as { status: string; invoice: string }
    expect(tick).toMatchObject({ status: 'invoiced', invoice: 'fibt1example' })
    const forged = await post(postProof, 'renter', { paymentHash: `0x${'ee'.repeat(32)}`, preimage: `0x${'ee'.repeat(32)}` }, { id, n: '1' })
    expect(await code(forged)).toBe('BAD_PROOF')
    const wrong = await post(postProof, 'renter', { paymentHash: PAYMENT_HASH, preimage: `0x${'43'.repeat(32)}` }, { id, n: '1' })
    expect(await code(wrong)).toBe('BAD_PROOF')
    const ok = await post(postProof, 'renter', { paymentHash: PAYMENT_HASH, preimage: PREIMAGE }, { id, n: '1' })
    expect(await ok.json()).toEqual({ status: 'paid' })
  })

  it('keeps the price fixed at rental start and reports earnings to the owner', async () => {
    const id = await newRental()
    await env.DB.prepare(`UPDATE stalls SET price_shannons_per_min = '500000000' WHERE spore_id = ?`).bind(SPORE).run()
    const { requestId } = (await (await post(requestTick, 'renter', { minute: 1 }, { id })).json()) as { requestId: string }
    const inbox = await env.DB.prepare('SELECT r.price_shannons_per_min AS p FROM ticks t JOIN rentals r USING (rental_id) WHERE t.request_id = ?').bind(requestId).first<{ p: string }>()
    expect(inbox?.p).toBe('100000000')
    await env.DB.prepare(`UPDATE stalls SET price_shannons_per_min = '100000000' WHERE spore_id = ?`).bind(SPORE).run()
    const e = (await (await get(earnings, 'owner')).json()) as { paidMinutes: number; total: string }
    expect(e.paidMinutes).toBeGreaterThanOrEqual(1)
    expect(e.total).toBe(String(e.paidMinutes * 100_000_000))
  })

  it('locks the asset with the price: a cWBTC rental stays cWBTC for its requests and earnings', async () => {
    await env.DB.prepare(`UPDATE stalls SET asset = 'cwbtc', price_shannons_per_min = '1000000' WHERE spore_id = ?`).bind(SPORE).run()
    const res = await post(createRental, 'renter', { sporeId: SPORE, maxMinutes: 2, asset: 'cwbtc', pricePerMin: '1000000' })
    const rental = (await res.json()) as { rentalId: string; asset: string; pricePerMin: string }
    expect(rental).toMatchObject({ asset: 'cwbtc', pricePerMin: '1000000' })
    await env.DB.prepare(`UPDATE stalls SET asset = 'ckb', price_shannons_per_min = '100000000' WHERE spore_id = ?`).bind(SPORE).run()
    const { requestId } = (await (await post(requestTick, 'renter', { minute: 1 }, { id: rental.rentalId })).json()) as { requestId: string }
    const row = await env.DB.prepare('SELECT r.asset AS a FROM ticks t JOIN rentals r USING (rental_id) WHERE t.request_id = ?').bind(requestId).first<{ a: string }>()
    expect(row?.a).toBe('cwbtc')
    const e = (await (await get(earnings, 'owner')).json()) as { totals: Record<string, string> }
    expect(Object.keys(e.totals).sort()).toEqual(['ckb', 'cwbtc'])
  })
})
