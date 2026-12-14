import type { FiberBrowserNode } from '@fiber-pay/sdk/browser'
import { hexToShannons, shannonsToHex, type HexString } from '@locare/shared/amounts'
import { CWBTC_TYPE_SCRIPT, type Asset } from '@locare/shared/cwbtc'
import { BOTTLE } from './bottle'
import type { LastHop } from './invoice'

export type MinutePayment = { status: 'Success' | 'Failed'; paymentHash?: HexString; preimage?: HexString; fee?: bigint; error?: string }

const bare = (k: string) => k.replace(/^0x/i, '').toLowerCase()

/**
 * Renter side: pay through Bottle (trampoline) with a last-hop hint so a fresh owner channel needs no gossip.
 * Never throws: every failure comes back as { status: 'Failed' } (single failure path for the rental runtime).
 */
export async function payMinuteInvoice(node: FiberBrowserNode, invoice: string, lastHop: LastHop, maxFee: bigint, asset: Asset = 'ckb'): Promise<MinutePayment> {
  // The hop hint arrives from the owner through our API: only accept one that routes via Bottle.
  if (bare(lastHop.pubkey) !== bare(BOTTLE.pubkey)) return { status: 'Failed', error: 'UNTRUSTED_HOP_HINT' }
  let paymentHash: HexString | undefined
  try {
    const sent = await node.sendPayment({
      invoice,
      trampoline_hops: [BOTTLE.pubkey],
      max_fee_amount: shannonsToHex(maxFee),
      hop_hints: [lastHop],
      // Same asset on the payment so routing uses cWBTC liquidity, not the CKB channel.
      ...(asset === 'cwbtc' ? { udt_type_script: CWBTC_TYPE_SCRIPT } : {}),
    })
    paymentHash = sent.payment_hash as HexString
    const done = sent.status === 'Success' || sent.status === 'Failed'
      ? sent
      : await node.waitForPayment(sent.payment_hash, { timeout: 60_000, interval: 1_000 })
    return {
      status: done.status === 'Success' ? 'Success' : 'Failed',
      paymentHash,
      preimage: done.payment_preimage as HexString | undefined,
      fee: done.fee ? hexToShannons(done.fee) : undefined,
      error: done.failed_error,
    }
  } catch (e) {
    return { status: 'Failed', paymentHash, error: (e as Error).message }
  }
}
