import type { FiberBrowserNode } from '@fiber-pay/sdk/browser'
import type { CkbInvoice, HopHint } from '@fiber-pay/sdk'
import { hexToShannons, shannonsToHex, type HexString } from '@locare/shared/amounts'
import { packScript } from '@locare/shared/ckb'
import { CWBTC_TYPE_SCRIPT, type Asset } from '@locare/shared/cwbtc'
import { BOTTLE } from './bottle'
import { findReusableChannel } from './channel'
import { toHex } from './profile'

export type LastHop = HopHint

/** Owner side: one invoice per rental minute; the node keeps the preimage and settles on receipt. */
export async function createMinuteInvoice(node: FiberBrowserNode, amount: bigint, rentalId: string, minute: number, asset: Asset = 'ckb') {
  const channel = findReusableChannel((await node.listChannels()).channels, BOTTLE.pubkey, asset)
  if (!channel?.channel_outpoint || String(channel.state.state_name) !== 'CHANNEL_READY') throw new Error('NO_READY_CHANNEL')
  const result = await node.newInvoice({
    amount: shannonsToHex(amount),
    currency: 'Fibt',
    payment_preimage: toHex(crypto.getRandomValues(new Uint8Array(32))),
    hash_algorithm: 'sha256',
    allow_trampoline_routing: true,
    expiry: '0x258',
    description: `Locare ${rentalId} min ${minute}`,
    ...(asset === 'cwbtc' ? { udt_type_script: CWBTC_TYPE_SCRIPT } : {}),
  })
  const lastHop: LastHop = {
    pubkey: BOTTLE.pubkey,
    channel_outpoint: channel.channel_outpoint,
    fee_rate: channel.tlc_fee_proportional_millionths,
    tlc_expiry_delta: channel.tlc_expiry_delta,
  }
  return { invoice: result.invoice_address, paymentHash: result.invoice.data.payment_hash as HexString, lastHop }
}

const bare = (k: string) => k.replace(/^0x/i, '').toLowerCase()

const attr = <K extends string>(inv: CkbInvoice, key: K) =>
  (inv.data.attrs.find((a: object) => key in a) as Record<K, string> | undefined)?.[key]

/** Renter side: refuse to pay anything but the expected minute from the listed owner. */
export function validateOwnerInvoice(
  parsed: CkbInvoice,
  expected: { amount: bigint; payeePubkey: HexString; paymentHash: HexString; asset?: Asset },
): { ok: true } | { ok: false; code: 'INVOICE_MISMATCH' } {
  const fail = { ok: false, code: 'INVOICE_MISMATCH' } as const
  if (parsed.currency !== 'Fibt' || !parsed.amount) return fail
  if (hexToShannons(parsed.amount) !== expected.amount) return fail
  if (bare(parsed.data.payment_hash) !== bare(expected.paymentHash)) return fail
  const payee = attr(parsed, 'payee_public_key')
  if (!payee || bare(payee) !== bare(expected.payeePubkey)) return fail
  // The asset is part of the deal: a CKB minute carries no udt_script, a cWBTC minute carries exactly cWBTC's.
  const udt = attr(parsed, 'udt_script')
  if ((expected.asset ?? 'ckb') === 'ckb' ? udt !== undefined : !udt || bare(udt) !== bare(packScript(CWBTC_TYPE_SCRIPT))) return fail
  return { ok: true }
}
