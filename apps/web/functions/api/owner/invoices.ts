import { BOTTLE } from '@locare/shared/bottle'
import { requireDevice } from '../_lib/auth'
import { HEX32, strictBody } from '../_lib/body'
import type { Env } from '../_lib/env'
import { apiError } from '../_lib/errors'
import { INVOICE_WAIT_MS } from '../_lib/rentals'

const bare = (k: string) => k.replace(/^0x/i, '').toLowerCase()

/** POST /api/owner/invoices { requestId, invoice, paymentHash, lastHop } - owner answers a renter's minute request. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const device = await requireDevice(request, env)
  if (device instanceof Response) return device
  const body = await strictBody(request, ['requestId', 'invoice', 'paymentHash', 'lastHop'] as const)
  if (body instanceof Response) return body
  const paymentHash = String(body.paymentHash).toLowerCase()
  const invoice = String(body.invoice)
  const lastHop = body.lastHop as { pubkey?: unknown } | null
  if (!HEX32.test(paymentHash) || !/^fibt1[0-9a-z]+$/.test(invoice) || invoice.length > 4096) return apiError('INVOICE_MISMATCH', 'Malformed invoice.', 400)
  if (!lastHop || typeof lastHop.pubkey !== 'string' || bare(lastHop.pubkey) !== bare(BOTTLE.pubkey)) return apiError('INVOICE_MISMATCH', 'Hop hint must route via Bottle.', 400)

  const now = Date.now()
  let result: D1Result
  try {
    result = await env.DB.prepare(
    `UPDATE ticks SET status = 'invoiced', invoice = ?1, payment_hash = ?2, last_hop = ?3, updated_at = ?4
     WHERE request_id = ?5 AND status = 'requested' AND requested_at >= ?4 - ${INVOICE_WAIT_MS}
       AND rental_id IN (SELECT rental_id FROM rentals WHERE owner_device_id = ?6)`,
  ).bind(invoice, paymentHash, JSON.stringify(lastHop), now, String(body.requestId), device.deviceId).run()
  } catch {
    // UNIQUE(payment_hash): one payment hash can settle only one minute.
    return apiError('INVOICE_MISMATCH', 'Payment hash already used.', 400)
  }
  if (result.meta.changes === 0) return apiError('UNKNOWN_REQUEST', 'No open request with this id for your stall.', 404)
  return Response.json({ ok: true })
}
