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

async function stallBody(signer: ccc.Signer, over: Partial<{ pricePerMin: string; status: string; nonce: number }> = {}) {
  const body = { pricePerMin: '100000000', status: 'open', fiberPubkey: FIBER, nonce: ++nonce, ...over }
  const msg = `locare:stall:${SPORE}:${body.pricePerMin}:${body.status}:${body.fiberPubkey}:${body.nonce}`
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

  it('accepts the holder, then rejects a replayed nonce', async () => {
    await stubSpore(owner)
    const body = await stallBody(owner)
    expect((await put(body)).status).toBe(200)
    const replay = await put(body)
    expect(replay.status).toBe(409)
    expect(((await replay.json()) as { error: { code: string } }).error.code).toBe('STALE_NONCE')
  })
})

describe('GET /api/gear and heartbeat', () => {
  it('shows the stall open within 15 s of the last heartbeat and closed after', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(1_000_000)
    await call(inbox, env, new Request('https://x', { headers: { Authorization: `Bearer ${apiKey}` } }))
    vi.setSystemTime(1_014_000)
    let rows = (await (await call(listGear, env, new Request('https://x'))).json()) as Array<Record<string, unknown>>
    expect(rows.find((r) => r.sporeId === SPORE)?.status).toBe('open')
    vi.setSystemTime(1_016_000)
    rows = (await (await call(listGear, env, new Request('https://x'))).json()) as Array<Record<string, unknown>>
    expect(rows.find((r) => r.sporeId === SPORE)?.status).toBe('closed')
  })

  it('never exposes internal device ids', async () => {
    const rows = (await (await call(listGear, env, new Request('https://x'))).json()) as Array<Record<string, unknown>>
    expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) expect(Object.keys(r).sort()).toEqual(['gearId', 'ownerFiberPubkey', 'pricePerMin', 'rarity', 'sporeId', 'status'])
  })
})
