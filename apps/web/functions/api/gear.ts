import type { Env } from './_lib/env'
import { effectiveStatus } from './_lib/stalls'

type Row = { spore_id: string; gear_id: string; rarity: string; price_shannons_per_min: string; asset: string; status: string; last_seen_at: number; owner_fiber_pubkey: string }

/** GET /api/gear - public listings (no device ids). Chain data is joined on the client. */
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const { results } = await env.DB.prepare(
    `SELECT s.spore_id, s.gear_id, s.rarity, s.price_shannons_per_min, s.asset, s.status, d.last_seen_at, s.owner_fiber_pubkey
     FROM stalls s JOIN devices d ON d.device_id = s.owner_device_id ORDER BY s.updated_at DESC LIMIT 200`,
  ).all<Row>()
  const now = Date.now()
  return Response.json(results.map((r) => ({
    sporeId: r.spore_id,
    gearId: r.gear_id,
    rarity: r.rarity,
    asset: r.asset,
    pricePerMin: r.price_shannons_per_min,
    status: effectiveStatus(r.status, r.last_seen_at, now),
    ownerFiberPubkey: r.owner_fiber_pubkey,
  })))
}
