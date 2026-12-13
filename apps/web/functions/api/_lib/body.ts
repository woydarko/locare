import { apiError } from './errors'

/** Parse a JSON body that must have exactly these keys (SECURITY.md: reject unknown fields). */
export async function strictBody<K extends string>(request: Request, keys: readonly K[]): Promise<Record<K, unknown> | Response> {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object' || Object.keys(body).sort().join() !== [...keys].sort().join())
    return apiError('BAD_REQUEST', `Body must be exactly { ${[...keys].sort().join(', ')} }.`, 400)
  return body as Record<K, unknown>
}

export const HEX32 = /^0x[0-9a-f]{64}$/
