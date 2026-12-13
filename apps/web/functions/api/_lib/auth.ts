import { sha256Hex } from './crypto'
import type { Env, HexString } from './env'
import { apiError } from './errors'

export const hashApiKey = (env: Env, apiKey: string) => sha256Hex(`${env.API_KEY_PEPPER}:${apiKey}`)

/** Fail closed if the pepper secret is missing: otherwise keys would hash with "undefined". */
export const misconfigured = (env: Env): Response | null =>
  typeof env.API_KEY_PEPPER === 'string' && env.API_KEY_PEPPER.length >= 32
    ? null
    : apiError('SERVER_MISCONFIGURED', 'Server is missing required configuration.', 500)

/** Resolves the calling device from `Authorization: Bearer <apiKey>`; clients never pass a device id. */
export async function requireDevice(request: Request, env: Env): Promise<{ deviceId: string; fiberPubkey: HexString } | Response> {
  const bad = misconfigured(env)
  if (bad) return bad
  const key = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('Authorization') ?? '')?.[1]
  if (!key) return apiError('UNAUTHORIZED', 'Missing or malformed API key.', 401)
  const row = await env.DB.prepare('SELECT device_id, fiber_pubkey FROM devices WHERE api_key_hash = ?')
    .bind(await hashApiKey(env, key))
    .first<{ device_id: string; fiber_pubkey: HexString }>()
  if (!row) return apiError('UNAUTHORIZED', 'Unknown API key.', 401)
  return { deviceId: row.device_id, fiberPubkey: row.fiber_pubkey }
}
