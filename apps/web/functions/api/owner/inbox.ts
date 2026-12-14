import { requireDevice } from '../_lib/auth'
import type { Env } from '../_lib/env'

/** GET /api/owner/inbox - heartbeat for all of this device's stalls + pending minute-invoice requests. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const device = await requireDevice(request, env)
  if (device instanceof Response) return device
  const now = Date.now()
  // One row per device, and only when older than 5 s: keeps D1 writes far below the free-tier daily limit.
  await env.DB.prepare('UPDATE devices SET last_seen_at = ?1 WHERE device_id = ?2 AND last_seen_at < ?1 - 5000').bind(now, device.deviceId).run()
  const { results } = await env.DB.prepare(
    `SELECT t.request_id AS requestId, t.rental_id AS rentalId, t.minute AS minute, r.price_shannons_per_min AS amount, r.asset
     FROM ticks t JOIN rentals r ON r.rental_id = t.rental_id
     WHERE r.owner_device_id = ? AND t.status = 'requested' AND t.requested_at > ?`,
  ).bind(device.deviceId, now - 10_000).all()
  return Response.json({ heartbeatAt: now, requests: results })
}
