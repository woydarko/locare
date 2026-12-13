import { requireDevice } from '../../_lib/auth'
import type { Env } from '../../_lib/env'

/** GET /api/stalls/me/earnings - paid minutes for this owner's stalls. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const device = await requireDevice(request, env)
  if (device instanceof Response) return device
  const { results } = await env.DB.prepare(
    `SELECT t.rental_id AS rentalId, t.minute, t.payment_hash AS paymentHash, t.updated_at AS paidAt, r.price_shannons_per_min AS amount, r.spore_id AS sporeId
     FROM ticks t JOIN rentals r ON r.rental_id = t.rental_id
     WHERE r.owner_device_id = ? AND t.status = 'paid' ORDER BY t.updated_at DESC LIMIT 200`,
  ).bind(device.deviceId).all<{ amount: string }>()
  const sum = await env.DB.prepare(
    `SELECT COUNT(*) AS n, COALESCE(SUM(CAST(r.price_shannons_per_min AS INTEGER)), 0) AS total
     FROM ticks t JOIN rentals r ON r.rental_id = t.rental_id WHERE r.owner_device_id = ? AND t.status = 'paid'`,
  ).bind(device.deviceId).first<{ n: number; total: number }>()
  return Response.json({ paidMinutes: sum?.n ?? 0, total: String(sum?.total ?? 0), ticks: results })
}
