import type { Asset } from '@locare/shared/cwbtc'
import type { GearId } from '@locare/shared/gear'
import { rentalState } from '../game/rental-state'
import { TUNING } from '../game/tuning'
import { ActiveTimer } from './active-timer'
import { minuteFeeReserve } from './budget'

export type ReceiptRow = { minute: number; status: 'paid' | 'failed' | 'not_charged'; paymentHash?: string; preimage?: string; fee?: bigint; error?: string; proofSynced?: boolean }
type Payment = { status: 'Success' | 'Failed'; paymentHash?: string; preimage?: string; fee?: bigint; error?: string }

export type RentalDeps = {
  now: () => number
  sleep: (ms: number) => Promise<void>
  requestTick: (minute: number) => Promise<{ requestId: string }>
  getTick: (minute: number) => Promise<{ status: string; invoice?: string; paymentHash?: string; lastHop?: unknown }>
  /** Renter's own node parses the invoice: amount, currency, payee and owner-posted hash must match. */
  validate: (invoice: string, expected: { amount: bigint; paymentHash: string }) => Promise<boolean>
  pay: (invoice: string, lastHop: unknown, maxFee: bigint) => Promise<Payment>
  postProof: (minute: number, paymentHash: string, preimage: string) => Promise<unknown>
}
export type RentalPlan = { rentalId: string; gearId: GearId; maxMinutes: number; pricePerMin: bigint; asset?: Asset }

/**
 * Per-minute rental (PRD F-06/F-07): minute 1 is paid at run start, then one minute per 60 s of active play.
 * Gear works only after a paid minute; a later failure keeps the gear until the room is cleared, then it fades.
 */
export class RentalSession {
  private timer = new ActiveTimer(TUNING.rental.maxDeltaMs)
  private rows: ReceiptRow[] = []
  private paidMinutes = 0
  private busy = false
  private inflight: Promise<boolean> | null = null
  private fadeAtMs: number | null = null
  private stopped = false

  constructor(private deps: RentalDeps, private plan: RentalPlan) {
    Object.assign(rentalState, { gearId: plan.gearId, asset: plan.asset ?? 'ckb', active: false, fading: false, minutesPaid: 0, pending: false, spent: 0n, message: null })
  }

  async start() {
    const ok = await (this.inflight = this.payMinute(1))
    if (ok) rentalState.active = true
    else { this.stopped = true; rentalState.message = 'Rental did not start. No charge.' }
  }

  /** Called every frame with the frame delta and whether the run is actually being played. */
  async frame(deltaMs: number, playing: boolean) {
    this.timer.tick(deltaMs, playing)
    // A fading rental ends at room clear or after the grace period, whichever comes first (the boss hall has no room clear).
    if (this.fadeAtMs !== null && rentalState.active && this.timer.elapsedMs - this.fadeAtMs >= TUNING.rental.graceMs) rentalState.active = false
    if (this.stopped || this.busy || !rentalState.active) return
    const minuteNow = Math.floor(this.timer.elapsedMs / TUNING.rental.minuteActiveMs) + 1
    if (minuteNow <= this.paidMinutes) return
    if (this.paidMinutes >= this.plan.maxMinutes) { this.fade('Rental time used'); return }
    this.busy = true
    rentalState.pending = true
    const ok = await (this.inflight = this.payMinute(this.paidMinutes + 1))
    rentalState.pending = false
    this.busy = false
    if (!ok) this.fade('Rental ended: payment failed. No further charges.')
  }

  /** The gear never disappears mid-fight: a fading rental ends when the current room is cleared. */
  onRoomCleared() {
    if (rentalState.fading) rentalState.active = false
  }

  /** Stops further charges and waits for an in-flight minute so the receipt is complete. */
  async end(): Promise<ReceiptRow[]> {
    this.stopped = true
    rentalState.active = false
    await this.inflight
    return [...this.rows]
  }

  private fade(message: string) {
    this.stopped = true
    this.fadeAtMs = this.timer.elapsedMs
    rentalState.fading = true
    rentalState.message = message
  }

  private async payMinute(minute: number): Promise<boolean> {
    const fail = (status: ReceiptRow['status'], error: string, extra: Partial<ReceiptRow> = {}) => { this.rows.push({ minute, status, error, ...extra }); return false }
    try {
      await this.deps.requestTick(minute)
      const deadline = this.deps.now() + TUNING.rental.invoiceWaitMs
      let tick = await this.deps.getTick(minute)
      while (tick.status === 'requested' && this.deps.now() < deadline) {
        await this.deps.sleep(1_000)
        tick = await this.deps.getTick(minute)
      }
      if (tick.status !== 'invoiced' || !tick.invoice || !tick.paymentHash) return fail('not_charged', 'NO_INVOICE')
      const expected = { amount: this.plan.pricePerMin, paymentHash: tick.paymentHash }
      if (!(await this.deps.validate(tick.invoice, expected))) return fail('failed', 'INVOICE_MISMATCH')
      if (this.stopped) return fail('not_charged', 'RUN_ENDED')
      const maxFee = minuteFeeReserve(this.plan.pricePerMin, this.plan.asset ?? 'ckb')
      let p = await this.deps.pay(tick.invoice, tick.lastHop, maxFee)
      if (p.status !== 'Success') p = await this.deps.pay(tick.invoice, tick.lastHop, maxFee) // one immediate retry (Review Focus 4)
      if (p.status !== 'Success' || !p.preimage) return fail('failed', p.error ?? 'PAYMENT_FAILED', { paymentHash: tick.paymentHash })
      // Paid is paid: record it before the best-effort proof post, which must never fail the minute.
      const row: ReceiptRow = { minute, status: 'paid', paymentHash: tick.paymentHash, preimage: p.preimage, fee: p.fee, proofSynced: false }
      this.rows.push(row)
      this.paidMinutes = minute
      rentalState.minutesPaid = minute
      rentalState.spent += this.plan.pricePerMin + (p.fee ?? 0n)
      for (let attempt = 0; attempt < 3 && !row.proofSynced; attempt++) {
        try { await this.deps.postProof(minute, tick.paymentHash, p.preimage); row.proofSynced = true } catch { await this.deps.sleep(500 * (attempt + 1)) }
      }
      return true
    } catch (e) {
      return fail('failed', (e as Error).message)
    }
  }
}
