import { parseGearContent } from '@locare/shared/gear'
import { requireDevice } from '../_lib/auth'
import { fetchSpore } from '../_lib/chain'
import { lockHashFromPubkey, verifyCkbMessage } from '@locare/shared/ckb'
import { isAsset, validPrice } from '@locare/shared/cwbtc'
import type { Env } from '../_lib/env'
import { apiError } from '../_lib/errors'

const KEYS = ['asset', 'fiberPubkey', 'nonce', 'ownerPubkey', 'pricePerMin', 'signature', 'status'].join()
const HEX32 = /^0x[0-9a-f]{64}$/
const PUBKEY = /^(0x)?0[23][0-9a-f]{64}$/

/**
 * PUT /api/stalls/:sporeId - the Spore holder lists (or closes) their gear.
 * Ownership = CKB signature by the key whose secp256k1 lock currently holds the Spore; the Spore must be in the Locare cluster.
 */
export const onRequestPut: PagesFunction<Env, 'sporeId'> = async ({ request, env, params }) => {
  const device = await requireDevice(request, env)
  if (device instanceof Response) return device
  if (!/^0x[0-9a-f]{64}$/.test(String(env.LOCARE_CLUSTER_ID))) return apiError('SERVER_MISCONFIGURED', 'Server is missing required configuration.', 500)
  const sporeId = String(params.sporeId).toLowerCase()
  if (!HEX32.test(sporeId)) return apiError('BAD_REQUEST', 'Invalid spore id.', 400)
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || Object.keys(body).sort().join() !== KEYS) return apiError('BAD_REQUEST', `Body must be exactly { ${KEYS} }.`, 400)
  const { asset, pricePerMin, status, fiberPubkey, nonce, ownerPubkey, signature } = body
  if (!isAsset(asset)) return apiError('BAD_REQUEST', 'asset must be ckb or cwbtc.', 400)
  if (typeof pricePerMin !== 'string' || !/^\d+$/.test(pricePerMin)) return apiError('INVALID_PRICE', 'Price must be whole base units.', 400)
  const price = BigInt(pricePerMin)
  if (!validPrice(asset, price))
    return apiError('INVALID_PRICE', asset === 'ckb' ? 'Price must be 0.1 to 10 CKB per minute in steps of 0.1 CKB.' : 'Price must be 0.001 to 1 cWBTC per minute in steps of 0.001 cWBTC.', 400)
  if (status !== 'open' && status !== 'closed') return apiError('BAD_REQUEST', 'status must be open or closed.', 400)
  if (typeof fiberPubkey !== 'string' || !PUBKEY.test(fiberPubkey.toLowerCase())) return apiError('BAD_PUBKEY', 'Invalid fiberPubkey.', 400)
  if (typeof nonce !== 'number' || !Number.isSafeInteger(nonce) || nonce < 1) return apiError('BAD_REQUEST', 'nonce must be a positive integer.', 400)
  if (typeof ownerPubkey !== 'string' || typeof signature !== 'string') return apiError('BAD_SIGNATURE', 'Missing signature.', 400)

  const message = `locare:stall:${sporeId}:${asset}:${pricePerMin}:${status}:${fiberPubkey}:${nonce}`
  if (!verifyCkbMessage(message, signature, ownerPubkey)) return apiError('BAD_SIGNATURE', 'Signature does not match the listing.', 400)

  let spore: Awaited<ReturnType<typeof fetchSpore>>
  try {
    spore = await fetchSpore(env, sporeId)
  } catch {
    return apiError('CHAIN_UNAVAILABLE', 'CKB testnet RPC is unavailable. Try again shortly.', 503)
  }
  if (!spore) return apiError('NOT_FOUND', 'Spore not found on chain.', 404)
  if (spore.clusterId?.toLowerCase() !== env.LOCARE_CLUSTER_ID.toLowerCase()) return apiError('NOT_LOCARE_GEAR', 'Only Locare gear can be listed.', 403)
  const gear = parseGearContent(spore.content)
  if (!gear) return apiError('NOT_LOCARE_GEAR', 'Spore content is not Locare gear.', 403)
  const ownerLockHash = lockHashFromPubkey(ownerPubkey)
  if (ownerLockHash !== spore.lockHash) return apiError('NOT_OWNER', 'This key does not hold the gear.', 403)

  const now = Date.now()
  const pubkey = fiberPubkey.toLowerCase().startsWith('0x') ? fiberPubkey.toLowerCase() : `0x${fiberPubkey.toLowerCase()}`
  const priceText = price.toString()
  // Nonce check inside the upsert so two concurrent PUTs with the same nonce cannot both win.
  const result = await env.DB.prepare(
    `INSERT INTO stalls (spore_id, gear_id, rarity, owner_device_id, owner_lock_hash, owner_fiber_pubkey, price_shannons_per_min, status, last_owner_check_at, last_nonce, updated_at, asset)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?9, ?11)
     ON CONFLICT (spore_id) DO UPDATE SET owner_device_id = ?4, owner_lock_hash = ?5, owner_fiber_pubkey = ?6, price_shannons_per_min = ?7,
       status = ?8, asset = ?11, last_owner_check_at = ?9, last_nonce = ?10, updated_at = ?9
     WHERE excluded.last_nonce > stalls.last_nonce`,
  ).bind(sporeId, gear.gear, gear.rarity, device.deviceId, ownerLockHash, pubkey, priceText, status, now, nonce, asset).run()
  if (result.meta.changes === 0) return apiError('STALE_NONCE', 'Nonce already used.', 409)
  await env.DB.prepare('UPDATE devices SET last_seen_at = ? WHERE device_id = ?').bind(now, device.deviceId).run()
  return Response.json({ sporeId, gearId: gear.gear, asset, pricePerMin: priceText, status })
}
