import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { getPlatformProxy } from 'wrangler'
import { onRequestGet } from './health'

type Env = { DB: D1Database }
let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>

beforeAll(async () => {
  proxy = await getPlatformProxy<Env>({ persist: false })
  // D1 exec runs one statement per line: collapse each statement onto one line.
  const schema = readFileSync(new URL('../../schema.sql', import.meta.url), 'utf8')
    .split('\n').filter((l: string) => !l.trim().startsWith('--')).join(' ')
    .split(';').map((s: string) => s.trim()).filter(Boolean)
  for (const stmt of schema) await proxy.env.DB.prepare(stmt).run()
})
afterAll(async () => {
  await proxy.dispose()
})

describe('schema.sql', () => {
  it('creates all tables', async () => {
    const rows = await proxy.env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite_%' ORDER BY name").all<{ name: string }>()
    expect(rows.results.map((r) => r.name)).toEqual(['devices', 'rate_limits', 'rentals', 'stalls', 'ticks'])
  })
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
