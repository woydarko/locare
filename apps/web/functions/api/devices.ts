import { hashApiKey } from './_lib/auth'
import { randomHex } from './_lib/crypto'
import type { Env } from './_lib/env'
import { apiError } from './_lib/errors'
import { clientIp, rateLimit } from './_lib/rate-limit'

const PUBKEY = /^(0x)?0[23][0-9a-f]{64}$/

/** POST /api/devices { fiberPubkey } -> { apiKey }. The raw key is returned once and never stored. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!(await rateLimit(env, `register:${clientIp(request)}`, 5, 3600))) return apiError('RATE_LIMITED', 'Too many registrations. Try again later.', 429)
  const body = (await request.json().catch(() => null)) as { fiberPubkey?: unknown } | null
  const raw = typeof body?.fiberPubkey === 'string' ? body.fiberPubkey.toLowerCase() : ''
  if (!PUBKEY.test(raw)) return apiError('BAD_PUBKEY', 'fiberPubkey must be a compressed secp256k1 public key in hex.', 400)
  const fiberPubkey = raw.startsWith('0x') ? raw : `0x${raw}`
  const apiKey = randomHex(32)
  // Pubkeys are public: never let a second caller replace the key of an existing device.
  const inserted = await env.DB.prepare(
    `INSERT INTO devices (device_id, fiber_pubkey, api_key_hash, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (fiber_pubkey) DO NOTHING RETURNING device_id`,
  ).bind(crypto.randomUUID(), fiberPubkey, await hashApiKey(env, apiKey), Date.now()).first()
  if (!inserted) return apiError('ALREADY_REGISTERED', 'This Fiber node is already registered on another device.', 409)
  return Response.json({ apiKey })
}
