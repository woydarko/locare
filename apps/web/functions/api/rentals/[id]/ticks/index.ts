import { requireDevice } from '../../../_lib/auth'
import { strictBody } from '../../../_lib/body'
import type { Env } from '../../../_lib/env'
import { apiError } from '../../../_lib/errors'
import { loadRentalFor } from '../../../_lib/rentals'
import { effectiveStatus } from '../../../_lib/stalls'

/** POST /api/rentals/:id/ticks { minute } - ask the owner for this minute's invoice. Idempotent per minute. */
export const onRequestPost: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const device = await requireDevice(request, env)
  if (device instanceof Response) return device
  const rental = await loadRentalFor(env, String(params.id), device.deviceId)
  if (!rental) return apiError('NOT_FOUND', 'Rental not found.', 404)
  const body = await strictBody(request, ['minute'] as const)
  if (body instanceof Response) return body
  const minute = body.minute
  if (typeof minute !== 'number' || !Number.isInteger(minute) || minute < 1) return apiError('BAD_REQUEST', 'minute must be a positive integer.', 400)

  const existing = await env.DB.prepare('SELECT request_id FROM ticks WHERE rental_id = ? AND minute = ?').bind(rental.rental_id, minute).first<{ request_id: string }>()
  if (existing) return Response.json({ requestId: existing.request_id })
  const last = await env.DB.prepare('SELECT MAX(minute) AS m FROM ticks WHERE rental_id = ?').bind(rental.rental_id).first<{ m: number | null }>()
  if (minute !== (last?.m ?? 0) + 1) return apiError('BAD_REQUEST', 'Minutes must be requested in order.', 400)
  if (minute > rental.max_minutes) return apiError('BUDGET_REACHED', 'Rental time used.', 409)

  const owner = await env.DB.prepare(
    `SELECT s.status, d.last_seen_at FROM stalls s JOIN devices d ON d.device_id = s.owner_device_id WHERE s.spore_id = ?`,
  ).bind(rental.spore_id).first<{ status: string; last_seen_at: number }>()
  if (!owner || effectiveStatus(owner.status, owner.last_seen_at) !== 'open') return apiError('OWNER_OFFLINE', 'The owner closed their stall.', 409)

  const now = Date.now()
  // Atomic: a concurrent request for the same minute gets the same requestId (never a 500, never two rows).
  await env.DB.prepare(`INSERT INTO ticks (rental_id, minute, request_id, status, requested_at, updated_at) VALUES (?, ?, ?, 'requested', ?, ?) ON CONFLICT (rental_id, minute) DO NOTHING`)
    .bind(rental.rental_id, minute, crypto.randomUUID(), now, now).run()
  const row = await env.DB.prepare('SELECT request_id FROM ticks WHERE rental_id = ? AND minute = ?').bind(rental.rental_id, minute).first<{ request_id: string }>()
  return Response.json({ requestId: row!.request_id })
}
