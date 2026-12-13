import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { getPlatformProxy } from 'wrangler'

export type TestEnv = { DB: D1Database; API_KEY_PEPPER: string }

/** Local D1 (Miniflare) with schema.sql applied; handlers are called directly with this env. */
export async function createTestEnv() {
  const proxy = await getPlatformProxy<{ DB: D1Database }>({ persist: false })
  const statements = readFileSync(fileURLToPath(new URL('../../schema.sql', import.meta.url).href), 'utf8')
    .split('\n').filter((l: string) => !l.trim().startsWith('--')).join(' ')
    .split(';').map((s: string) => s.trim()).filter(Boolean)
  for (const stmt of statements) await proxy.env.DB.prepare(stmt).run()
  const env: TestEnv = { DB: proxy.env.DB, API_KEY_PEPPER: 'test-pepper-0123456789abcdef0123456789' }
  return { env, dispose: () => proxy.dispose() }
}

export const call = (handler: (ctx: never) => Promise<Response> | Response, env: TestEnv, request: Request, params: Record<string, string> = {}) =>
  handler({ env, request, params } as never)
