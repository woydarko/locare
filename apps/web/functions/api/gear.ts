import type { Env } from './_lib/env'
import { effectiveStatus } from './_lib/stalls'

type Row = { spore_id: string; gear_id: string; rarity: string; price_shannons_per_min: string; status: string; last_heartbeat_at: number; owner_fiber_pubkey: string }

/** GET /api/gear - public listings (no device ids). Chain data is joined on the client. */
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const { results } = await env.DB.prepare(
    'SELECT spore_id, gear_id, rarity, price_shannons_per_min, status, last_heartbeat_at, owner_fiber_pubkey FROM stalls ORDER BY updated_at DESC LIMIT 200',
  ).all<Row>()
  const now = Date.now()
  return Response.json(results.map((r) => ({
    sporeId: r.spore_id,
    gearId: r.gear_id,
    rarity: r.rarity,
    pricePerMin: r.price_shannons_per_min,
    status: effectiveStatus(r.status, r.last_heartbeat_at, now),
    ownerFiberPubkey: r.owner_fiber_pubkey,
  })))
}
