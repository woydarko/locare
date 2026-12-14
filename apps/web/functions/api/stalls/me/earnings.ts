import { requireDevice } from '../../_lib/auth'
import type { Env } from '../../_lib/env'

/** GET /api/stalls/me/earnings - paid minutes for this owner's stalls. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const device = await requireDevice(request, env)
  if (device instanceof Response) return device
  const { results } = await env.DB.prepare(
    `SELECT t.rental_id AS rentalId, t.minute, t.payment_hash AS paymentHash, t.updated_at AS paidAt, r.price_shannons_per_min AS amount, r.asset, r.spore_id AS sporeId
     FROM ticks t JOIN rentals r ON r.rental_id = t.rental_id
     WHERE r.owner_device_id = ? AND t.status = 'paid' ORDER BY t.updated_at DESC LIMIT 200`,
  ).bind(device.deviceId).all<{ amount: string }>()
  const sums = await env.DB.prepare(
    `SELECT r.asset, COUNT(*) AS n, COALESCE(SUM(CAST(r.price_shannons_per_min AS INTEGER)), 0) AS total
     FROM ticks t JOIN rentals r ON r.rental_id = t.rental_id WHERE r.owner_device_id = ? AND t.status = 'paid' GROUP BY r.asset`,
  ).bind(device.deviceId).all<{ asset: string; n: number; total: number }>()
  // Amounts in different assets are never added together.
  const totals: Record<string, string> = { ckb: '0', cwbtc: '0' }
  for (const s of sums.results) totals[s.asset] = String(s.total)
  const paidMinutes = sums.results.reduce((n, s) => n + s.n, 0)
  return Response.json({ paidMinutes, total: totals.ckb, totals, ticks: results })
}
