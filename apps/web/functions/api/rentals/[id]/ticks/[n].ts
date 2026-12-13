import { requireDevice } from '../../../_lib/auth'
import type { Env } from '../../../_lib/env'
import { apiError } from '../../../_lib/errors'
import { expireTick, loadRentalFor } from '../../../_lib/rentals'

/** GET /api/rentals/:id/ticks/:n - renter polls for the owner's invoice. */
export const onRequestGet: PagesFunction<Env, 'id' | 'n'> = async ({ request, env, params }) => {
  const device = await requireDevice(request, env)
  if (device instanceof Response) return device
  const rental = await loadRentalFor(env, String(params.id), device.deviceId)
  const minute = Number(params.n)
  if (!rental || !Number.isInteger(minute)) return apiError('NOT_FOUND', 'Tick not found.', 404)
  await expireTick(env, rental.rental_id, minute)
  const tick = await env.DB.prepare('SELECT status, invoice, last_hop, payment_hash FROM ticks WHERE rental_id = ? AND minute = ?')
    .bind(rental.rental_id, minute).first<{ status: string; invoice: string | null; last_hop: string | null; payment_hash: string | null }>()
  if (!tick) return apiError('NOT_FOUND', 'Tick not found.', 404)
  return Response.json({
    status: tick.status,
    ...(tick.invoice ? { invoice: tick.invoice, paymentHash: tick.payment_hash, lastHop: JSON.parse(tick.last_hop ?? 'null') } : {}),
  })
}
