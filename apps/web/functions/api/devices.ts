import { hashApiKey, misconfigured } from './_lib/auth'
import { randomHex } from './_lib/crypto'
import type { Env } from './_lib/env'
import { apiError } from './_lib/errors'
import { clientIp, rateLimit } from './_lib/rate-limit'

const PUBKEY = /^(0x)?0[23][0-9a-f]{64}$/

/**
 * POST /api/devices { fiberPubkey } -> { apiKey }. The raw key is returned once and never stored.
 * Every call creates a new device row: the pubkey is public and unverified, so it is informational only
 * and never used for authorization (payee identity comes from the CKB-signed stall listing).
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const bad = misconfigured(env)
  if (bad) return bad
  if (!(await rateLimit(env, `register:${clientIp(request)}`, 5, 3600))) return apiError('RATE_LIMITED', 'Too many registrations. Try again later.', 429)
  const body = (await request.json().catch(() => null)) as { fiberPubkey?: unknown } | null
  if (!body || typeof body !== 'object' || Object.keys(body).join() !== 'fiberPubkey') return apiError('BAD_REQUEST', 'Body must be exactly { fiberPubkey }.', 400)
  const raw = typeof body?.fiberPubkey === 'string' ? body.fiberPubkey.toLowerCase() : ''
  if (!PUBKEY.test(raw)) return apiError('BAD_PUBKEY', 'fiberPubkey must be a compressed secp256k1 public key in hex.', 400)
  const fiberPubkey = raw.startsWith('0x') ? raw : `0x${raw}`
  const apiKey = randomHex(32)
  await env.DB.prepare('INSERT INTO devices (device_id, fiber_pubkey, api_key_hash, created_at) VALUES (?, ?, ?, ?)')
    .bind(crypto.randomUUID(), fiberPubkey, await hashApiKey(env, apiKey), Date.now()).run()
  return Response.json({ apiKey })
}
