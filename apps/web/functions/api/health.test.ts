import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import { onRequestGet } from './health'

type Env = { DB: D1Database }
let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>

beforeAll(async () => {
  proxy = await getPlatformProxy<Env>({ persist: false })
})
afterAll(async () => {
  await proxy.dispose()
})

describe('GET /api/health', () => {
  it('reports api and db ok with a local D1', async () => {
    const res = await onRequestGet({ env: proxy.env } as never)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ api: 'ok', db: 'ok' })
  })

  it('reports db error when the database fails', async () => {
    const broken = { prepare: () => { throw new Error('down') } } as unknown as D1Database
    const res = await onRequestGet({ env: { DB: broken } } as never)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ api: 'ok', db: 'error' })
  })
})
