import { requireDevice } from '../../../../_lib/auth'
import { HEX32, strictBody } from '../../../../_lib/body'
import type { Env } from '../../../../_lib/env'
import { apiError } from '../../../../_lib/errors'
import { loadRentalFor } from '../../../../_lib/rentals'

const hexToBytes = (h: string) => Uint8Array.from(h.slice(2).match(/../g) ?? [], (b) => parseInt(b, 16))
const toHex = (b: ArrayBuffer) => `0x${Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')}`

/** POST /api/rentals/:id/ticks/:n/proof { paymentHash, preimage } - preimage must hash to the hash the OWNER posted. */
export const onRequestPost: PagesFunction<Env, 'id' | 'n'> = async ({ request, env, params }) => {
  const device = await requireDevice(request, env)
  if (device instanceof Response) return device
  const rental = await loadRentalFor(env, String(params.id), device.deviceId)
  const minute = Number(params.n)
  if (!rental || !Number.isInteger(minute)) return apiError('NOT_FOUND', 'Tick not found.', 404)
  const body = await strictBody(request, ['paymentHash', 'preimage'] as const)
  if (body instanceof Response) return body
  const paymentHash = String(body.paymentHash).toLowerCase()
  const preimage = String(body.preimage).toLowerCase()
  if (!HEX32.test(paymentHash) || !HEX32.test(preimage)) return apiError('BAD_PROOF', 'Malformed proof.', 400)

  const tick = await env.DB.prepare('SELECT status, payment_hash FROM ticks WHERE rental_id = ? AND minute = ?')
    .bind(rental.rental_id, minute).first<{ status: string; payment_hash: string | null }>()
  if (!tick) return apiError('NOT_FOUND', 'Tick not found.', 404)
  if (tick.status === 'paid') return Response.json({ status: 'paid' })
  if (tick.status !== 'invoiced' || paymentHash !== tick.payment_hash) return apiError('BAD_PROOF', 'Proof does not match the owner invoice.', 400)
  if (toHex(await crypto.subtle.digest('SHA-256', hexToBytes(preimage))) !== tick.payment_hash) return apiError('BAD_PROOF', 'Preimage does not hash to the payment hash.', 400)

  await env.DB.prepare(`UPDATE ticks SET status = 'paid', preimage = ?, updated_at = ? WHERE rental_id = ? AND minute = ? AND status = 'invoiced'`)
    .bind(preimage, Date.now(), rental.rental_id, minute).run()
  return Response.json({ status: 'paid' })
}
