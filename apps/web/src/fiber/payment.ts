import type { FiberBrowserNode } from '@fiber-pay/sdk/browser'
import { hexToShannons, shannonsToHex, type HexString } from '@locare/shared/amounts'
import { BOTTLE } from './bottle'
import type { LastHop } from './invoice'

export type MinutePayment = { status: 'Success' | 'Failed'; paymentHash: HexString; preimage?: HexString; fee?: bigint; error?: string }

/** Renter side: pay through Bottle (trampoline) with a last-hop hint so a fresh owner channel needs no gossip. */
export async function payMinuteInvoice(node: FiberBrowserNode, invoice: string, lastHop: LastHop, maxFee: bigint): Promise<MinutePayment> {
  const sent = await node.sendPayment({
    invoice,
    trampoline_hops: [BOTTLE.pubkey],
    max_fee_amount: shannonsToHex(maxFee),
    hop_hints: [lastHop],
  })
  const done = sent.status === 'Success' || sent.status === 'Failed'
    ? sent
    : await node.waitForPayment(sent.payment_hash, { timeout: 60_000, interval: 1_000 })
  return {
    status: done.status === 'Success' ? 'Success' : 'Failed',
    paymentHash: done.payment_hash as HexString,
    preimage: done.payment_preimage as HexString | undefined,
    fee: done.fee ? hexToShannons(done.fee) : undefined,
    error: done.failed_error,
  }
}
