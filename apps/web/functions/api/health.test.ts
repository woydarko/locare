import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestEnv, type TestEnv } from '../test/d1'
import { onRequestGet } from './health'

let env: TestEnv
let dispose: () => Promise<void>
beforeAll(async () => ({ env, dispose } = await createTestEnv()))
afterAll(() => dispose())

describe('schema.sql', () => {
  it('creates all tables', async () => {
    const rows = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite_%' ORDER BY name").all<{ name: string }>()
    expect(rows.results.map((r) => r.name)).toEqual(['devices', 'rate_limits', 'rentals', 'stalls', 'ticks'])
  })
})

describe('GET /api/health', () => {
  it('reports api and db ok with a local D1', async () => {
    const res = await onRequestGet({ env } as never)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ api: 'ok', db: 'ok' })
  })

  it('reports db error when the database fails', async () => {
    const broken = { prepare: () => { throw new Error('down') } } as unknown as D1Database
    const res = await onRequestGet({ env: { DB: broken } } as never)
    expect(await res.json()).toEqual({ api: 'ok', db: 'error' })
  })
})
