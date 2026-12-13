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
  const total = results.reduce((sum, r) => sum + BigInt(r.amount), 0n)
  return Response.json({ paidMinutes: results.length, total: total.toString(), ticks: results })
}
