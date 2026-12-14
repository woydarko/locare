import { requireDevice } from '../_lib/auth'
import { HEX32, strictBody } from '../_lib/body'
import { fetchSpore } from '../_lib/chain'
import type { Env } from '../_lib/env'
import { apiError } from '../_lib/errors'
import { effectiveStatus } from '../_lib/stalls'

/** POST /api/rentals { sporeId, maxMinutes, asset, pricePerMin } - start renting an open listing at the terms the renter saw; the price is fixed for the rental. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const device = await requireDevice(request, env)
  if (device instanceof Response) return device
  const body = await strictBody(request, ['sporeId', 'maxMinutes', 'asset', 'pricePerMin'] as const)
  if (body instanceof Response) return body
  const sporeId = String(body.sporeId).toLowerCase()
  const maxMinutes = body.maxMinutes
  if (!HEX32.test(sporeId)) return apiError('BAD_REQUEST', 'Invalid spore id.', 400)
  if (typeof maxMinutes !== 'number' || !Number.isInteger(maxMinutes) || maxMinutes < 1 || maxMinutes > 10) return apiError('BAD_REQUEST', 'maxMinutes must be 1-10.', 400)

  const stall = await env.DB.prepare(
    `SELECT s.owner_device_id, s.owner_lock_hash, s.price_shannons_per_min, s.asset, s.status, s.owner_fiber_pubkey, d.last_seen_at
     FROM stalls s JOIN devices d ON d.device_id = s.owner_device_id WHERE s.spore_id = ?`,
  ).bind(sporeId).first<{ owner_device_id: string; owner_lock_hash: string; price_shannons_per_min: string; asset: string; status: string; owner_fiber_pubkey: string; last_seen_at: number }>()
  if (!stall) return apiError('NOT_RENTABLE', 'This gear is not listed.', 404)
  if (effectiveStatus(stall.status, stall.last_seen_at) !== 'open') return apiError('OWNER_OFFLINE', 'The owner closed their stall.', 409)
  // The renter agrees to the terms they were shown; a re-list in between (price or asset) must not bind them.
  if (body.asset !== stall.asset || body.pricePerMin !== stall.price_shannons_per_min)
    return apiError('PRICE_CHANGED', 'The owner changed the price. Review and start again.', 409)

  let spore: Awaited<ReturnType<typeof fetchSpore>>
  try { spore = await fetchSpore(env, sporeId) } catch { return apiError('CHAIN_UNAVAILABLE', 'CKB testnet RPC is unavailable. Try again shortly.', 503) }
  if (!spore || spore.lockHash !== stall.owner_lock_hash) return apiError('OWNER_CHANGED', 'This gear changed hands; the listing is no longer valid.', 409)

  const rentalId = crypto.randomUUID()
  await env.DB.prepare(
    // Price and asset are both fixed at rental start.
    `INSERT INTO rentals (rental_id, renter_device_id, spore_id, owner_device_id, price_shannons_per_min, asset, max_minutes, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
  ).bind(rentalId, device.deviceId, sporeId, stall.owner_device_id, stall.price_shannons_per_min, stall.asset, maxMinutes, Date.now()).run()
  return Response.json({
    rentalId,
    asset: stall.asset,
    pricePerMin: stall.price_shannons_per_min,
    maxCost: (BigInt(stall.price_shannons_per_min) * BigInt(maxMinutes)).toString(),
    ownerFiberPubkey: stall.owner_fiber_pubkey,
  })
}
