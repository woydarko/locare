import type { Env } from './env'

export const INVOICE_WAIT_MS = 15_000 // a backgrounded owner tab answered in up to ~15-20 s live; keep in step with TUNING.rental.invoiceWaitMs

export type RentalRow = { rental_id: string; renter_device_id: string; owner_device_id: string; spore_id: string; price_shannons_per_min: string; max_minutes: number; status: string }

export const loadRentalFor = (env: Env, rentalId: string, renterDeviceId: string) =>
  env.DB.prepare('SELECT * FROM rentals WHERE rental_id = ? AND renter_device_id = ?').bind(rentalId, renterDeviceId).first<RentalRow>()

/** A requested tick older than the invoice wait is final: the renter is never charged for it. */
export async function expireTick(env: Env, rentalId: string, minute: number, now = Date.now()) {
  await env.DB.prepare(`UPDATE ticks SET status = 'not_charged', updated_at = ?1 WHERE rental_id = ?2 AND minute = ?3 AND status = 'requested' AND requested_at < ?1 - ${INVOICE_WAIT_MS}`)
    .bind(now, rentalId, minute).run()
}
