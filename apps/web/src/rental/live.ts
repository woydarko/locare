import { api } from '../api/client'
import { validateOwnerInvoice, type LastHop } from '../fiber/invoice'
import { payMinuteInvoice } from '../fiber/payment'
import type { FiberSession } from '../fiber/session'
import { RentalSession, type RentalPlan } from './session'

/** Real dependencies: the renter's browser node pays, the API relays invoices and stores proofs. */
export function createLiveRental(session: FiberSession, plan: RentalPlan, ownerFiberPubkey: string) {
  return new RentalSession(
    {
      now: () => Date.now(),
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      requestTick: (minute) => api.requestTick(plan.rentalId, minute),
      getTick: (minute) => api.getTick(plan.rentalId, minute),
      validate: async (invoice, expected) => {
        const parsed = (await session.node.parseInvoice({ invoice })).invoice
        return validateOwnerInvoice(parsed, { amount: expected.amount, paymentHash: expected.paymentHash as `0x${string}`, payeePubkey: ownerFiberPubkey as `0x${string}`, asset: plan.asset ?? 'ckb' }).ok
      },
      pay: (invoice, lastHop, maxFee) => payMinuteInvoice(session.node, invoice, lastHop as LastHop, maxFee, plan.asset ?? 'ckb'),
      postProof: (minute, paymentHash, preimage) => api.postProof(plan.rentalId, minute, paymentHash, preimage),
    },
    plan,
  )
}
