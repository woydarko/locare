import { requireDevice } from '../_lib/auth'
import type { Env } from '../_lib/env'

/** GET /api/owner/inbox - heartbeat for all of this device's stalls + pending minute-invoice requests. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const device = await requireDevice(request, env)
  if (device instanceof Response) return device
  const now = Date.now()
  await env.DB.prepare('UPDATE stalls SET last_heartbeat_at = ? WHERE owner_device_id = ?').bind(now, device.deviceId).run()
  const { results } = await env.DB.prepare(
    `SELECT t.request_id AS requestId, t.rental_id AS rentalId, t.minute AS minute, r.price_shannons_per_min AS amount
     FROM ticks t JOIN rentals r ON r.rental_id = t.rental_id
     WHERE r.owner_device_id = ? AND t.status = 'requested' AND t.requested_at > ?`,
  ).bind(device.deviceId, now - 10_000).all()
  return Response.json({ heartbeatAt: now, requests: results })
}
