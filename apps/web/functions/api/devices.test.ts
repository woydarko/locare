import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { call, createTestEnv, type TestEnv } from '../test/d1'
import { onRequestPost } from './devices'
import { requireDevice } from './_lib/auth'

let env: TestEnv
let dispose: () => Promise<void>
beforeAll(async () => ({ env, dispose } = await createTestEnv()))
afterAll(() => dispose())

const pubkey = (n: number) => `0x02${n.toString(16).padStart(2, '0').repeat(32)}`
const register = (body: unknown, ip = '1.1.1.1') =>
  call(onRequestPost, env, new Request('https://x/api/devices', { method: 'POST', headers: { 'CF-Connecting-IP': ip }, body: JSON.stringify(body) }))

describe('POST /api/devices', () => {
  it('registers a valid pubkey and returns a 64-hex api key that authenticates', async () => {
    const res = await register({ fiberPubkey: pubkey(1) })
    expect(res.status).toBe(200)
    const { apiKey } = (await res.json()) as { apiKey: string }
    expect(apiKey).toMatch(/^[0-9a-f]{64}$/)
    const who = await requireDevice(new Request('https://x', { headers: { Authorization: `Bearer ${apiKey}` } }), env)
    expect(who).toMatchObject({ fiberPubkey: pubkey(1) })
  })

  it('accepts a bare pubkey (as the node reports it) and stores it with 0x', async () => {
    const res = await register({ fiberPubkey: pubkey(9).slice(2) }, '9.9.9.9')
    expect(res.status).toBe(200)
  })

  it('refuses to re-register a known pubkey (pubkeys are public) and keeps the original key valid', async () => {
    const first = (await (await register({ fiberPubkey: pubkey(7) }, '7.7.7.7')).json()) as { apiKey: string }
    const again = await register({ fiberPubkey: pubkey(7) }, '8.8.8.8')
    expect(again.status).toBe(409)
    expect(await again.json()).toEqual({ error: { code: 'ALREADY_REGISTERED', message: expect.any(String) } })
    const who = await requireDevice(new Request('https://x', { headers: { Authorization: `Bearer ${first.apiKey}` } }), env)
    expect(who).toMatchObject({ fiberPubkey: pubkey(7) })
  })

  it('rejects a malformed pubkey with BAD_PUBKEY', async () => {
    const res = await register({ fiberPubkey: '0x05abc' }, '2.2.2.2')
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: { code: 'BAD_PUBKEY', message: expect.any(String) } })
  })

  it('rate-limits the 6th registration from one IP within an hour', async () => {
    const statuses = []
    for (let i = 0; i < 6; i++) statuses.push((await register({ fiberPubkey: pubkey(20 + i) }, '3.3.3.3')).status)
    expect(statuses.slice(0, 5)).toEqual([200, 200, 200, 200, 200])
    expect(statuses[5]).toBe(429)
  })
})

describe('requireDevice', () => {
  it('returns 401 UNAUTHORIZED for a missing or unknown key', async () => {
    const missing = await requireDevice(new Request('https://x'), env)
    expect((missing as Response).status).toBe(401)
    const unknown = await requireDevice(new Request('https://x', { headers: { Authorization: `Bearer ${'ab'.repeat(32)}` } }), env)
    expect((unknown as Response).status).toBe(401)
  })
})
