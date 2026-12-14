import { ccc } from '@ckb-ccc/core'
import { packRawSporeData } from '@ckb-ccc/spore/advanced'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { call, createTestEnv, type TestEnv } from '../test/d1'
import { onRequestPost as registerDevice } from './devices'
import { onRequestGet as listGear } from './gear'
import { onRequestGet as inbox } from './owner/inbox'
import { onRequestPut as putStall } from './stalls/[sporeId]'

let env: TestEnv
let dispose: () => Promise<void>
const client = new ccc.ClientPublicTestnet()
const owner = new ccc.SignerCkbPrivateKey(client, `0x${'11'.repeat(32)}`)
const stranger = new ccc.SignerCkbPrivateKey(client, `0x${'22'.repeat(32)}`)
const SPORE = `0x${'5a'.repeat(32)}`
const FIBER = `0x02${'ab'.repeat(32)}`
let apiKey = ''
let nonce = 0

beforeAll(async () => {
  ;({ env, dispose } = await createTestEnv())
  const res = await call(registerDevice, env, new Request('https://x', { method: 'POST', headers: { 'CF-Connecting-IP': '5.5.5.5' }, body: JSON.stringify({ fiberPubkey: FIBER }) }))
  apiKey = ((await res.json()) as { apiKey: string }).apiKey
})
afterAll(() => dispose())
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

/** Stub the CKB indexer: the Spore is held by `holder` and belongs to `clusterId`. */
async function stubSpore(holder: ccc.Signer, clusterId = env.LOCARE_CLUSTER_ID) {
  const lock = (await holder.getRecommendedAddressObj()).script
  const data = ccc.hexFrom(packRawSporeData({ contentType: 'application/json', content: ccc.bytesFrom('{"game":"locare","gear":"storm-spear","v":1,"rarity":"epic","slot":"weapon","edition":1}', 'utf8'), clusterId }))
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ jsonrpc: '2.0', id: 1, result: { objects: [{ output: { lock: { code_hash: lock.codeHash, hash_type: lock.hashType, args: lock.args }, type: { code_hash: '0x685a60219309029d01310311dba953d67029170ca4848a4ff638e57002130a0d', hash_type: 'data1', args: SPORE } }, output_data: data }], last_cursor: '0x' } })))
}

async function stallBody(signer: ccc.Signer, over: Partial<{ asset: string; pricePerMin: string; status: string; nonce: number }> = {}) {
  const body = { asset: 'ckb', pricePerMin: '100000000', status: 'open', fiberPubkey: FIBER, nonce: ++nonce, ...over }
  const msg = `locare:stall:${SPORE}:${body.asset}:${body.pricePerMin}:${body.status}:${body.fiberPubkey}:${body.nonce}`
  const sig = await signer.signMessage(msg)
  return { ...body, ownerPubkey: sig.identity, signature: sig.signature }
}
const put = (body: unknown) =>
  call(putStall, env, new Request(`https://x/api/stalls/${SPORE}`, { method: 'PUT', headers: { Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(body) }), { sporeId: SPORE })

describe('PUT /api/stalls/:sporeId', () => {
  it('rejects a signature from someone who does not hold the Spore', async () => {
    await stubSpore(owner)
    const res = await put(await stallBody(stranger))
    expect(res.status).toBe(403)
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('NOT_OWNER')
  })

  it('rejects a Spore outside the Locare cluster', async () => {
    await stubSpore(owner, `0x${'dd'.repeat(32)}`)
    const res = await put(await stallBody(owner))
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('NOT_LOCARE_GEAR')
  })

  it('rejects prices outside 0.1-10 CKB or not a multiple of 0.1 CKB', async () => {
    await stubSpore(owner)
    for (const pricePerMin of ['5000000', '1010000000', '15000000']) {
      const res = await put(await stallBody(owner, { pricePerMin }))
      expect(res.status).toBe(400)
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe('INVALID_PRICE')
    }
  })

  it('lists in cWBTC (0.001-1 cWBTC per minute) and shows the asset in the public listing', async () => {
    await stubSpore(owner)
    const bad = await put(await stallBody(owner, { asset: 'cwbtc', pricePerMin: '150000' }))
    expect(((await bad.json()) as { error: { code: string } }).error.code).toBe('INVALID_PRICE')
    expect((await put(await stallBody(owner, { asset: 'doge' }))).status).toBe(400)
    expect((await put(await stallBody(owner, { asset: 'cwbtc', pricePerMin: '1000000' }))).status).toBe(200)
    const listing = ((await (await call(listGear, env, new Request('https://x/api/gear'))).json()) as { sporeId: string; asset: string; pricePerMin: string }[]).find((l) => l.sporeId === SPORE)
    expect(listing).toMatchObject({ asset: 'cwbtc', pricePerMin: '1000000' })
    // A signature over a CKB listing cannot be replayed as cWBTC: the asset is signed.
    const ckbBody = await stallBody(owner)
    expect((await put({ ...ckbBody, asset: 'cwbtc', pricePerMin: '1000000' })).status).toBe(400)
  })

  it('accepts the holder, then rejects a replayed nonce', async () => {
    await stubSpore(owner)
    const body = await stallBody(owner)
    expect((await put(body)).status).toBe(200)
    const replay = await put(body)
    expect(replay.status).toBe(409)
    expect(((await replay.json()) as { error: { code: string } }).error.code).toBe('STALE_NONCE')
  })
})

describe('PUT /api/stalls failure modes', () => {
  it('returns 503 CHAIN_UNAVAILABLE when the CKB RPC fails (not 404)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>bad gateway</html>', { status: 502 })))
    const res = await put(await stallBody(owner))
    expect(res.status).toBe(503)
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('CHAIN_UNAVAILABLE')
  })

  it('returns 500 SERVER_MISCONFIGURED when the cluster id is not configured', async () => {
    await stubSpore(owner)
    const body = await stallBody(owner)
    const res = await call(putStall, { ...env, LOCARE_CLUSTER_ID: '' }, new Request(`https://x/api/stalls/${SPORE}`, { method: 'PUT', headers: { Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(body) }), { sporeId: SPORE })
    expect(res.status).toBe(500)
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('SERVER_MISCONFIGURED')
  })

  it('normalizes the stored price (no leading zeros)', async () => {
    await stubSpore(owner)
    const res = await put(await stallBody(owner, { pricePerMin: '0200000000' }))
    expect(res.status).toBe(200)
    const row = await env.DB.prepare('SELECT price_shannons_per_min AS p FROM stalls WHERE spore_id = ?').bind(SPORE).first<{ p: string }>()
    expect(row?.p).toBe('200000000')
  })
})

describe('GET /api/owner/inbox', () => {
  it('requires an API key', async () => {
    const res = await call(inbox, env, new Request('https://x'))
    expect(res.status).toBe(401)
  })

  it('heartbeats only the calling device', async () => {
    const other = (await (await call(registerDevice, env, new Request('https://x', { method: 'POST', headers: { 'CF-Connecting-IP': '6.6.6.6' }, body: JSON.stringify({ fiberPubkey: FIBER }) }))).json()) as { apiKey: string }
    const later = Date.now() + 60_000
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(later)
    await call(inbox, env, new Request('https://x', { headers: { Authorization: `Bearer ${other.apiKey}` } }))
    const rows = (await (await call(listGear, env, new Request('https://x'))).json()) as Array<Record<string, unknown>>
    expect(rows.find((r) => r.sporeId === SPORE)?.status).toBe('closed')
  })
})

describe('GET /api/gear and heartbeat', () => {
  it('shows the stall open within 15 s of the last heartbeat and closed after', async () => {
    const base = Date.now() + 600_000
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(base)
    await call(inbox, env, new Request('https://x', { headers: { Authorization: `Bearer ${apiKey}` } }))
    vi.setSystemTime(base + 14_000)
    let rows = (await (await call(listGear, env, new Request('https://x'))).json()) as Array<Record<string, unknown>>
    expect(rows.find((r) => r.sporeId === SPORE)?.status).toBe('open')
    vi.setSystemTime(base + 16_000)
    rows = (await (await call(listGear, env, new Request('https://x'))).json()) as Array<Record<string, unknown>>
    expect(rows.find((r) => r.sporeId === SPORE)?.status).toBe('closed')
  })

  it('never exposes internal device ids', async () => {
    const rows = (await (await call(listGear, env, new Request('https://x'))).json()) as Array<Record<string, unknown>>
    expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) expect(Object.keys(r).sort()).toEqual(['asset', 'gearId', 'ownerFiberPubkey', 'pricePerMin', 'rarity', 'sporeId', 'status'])
  })
})
