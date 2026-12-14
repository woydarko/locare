import type { Channel, FiberBrowserNode } from '@fiber-pay/sdk/browser'
import { shannonsToHex, type HexString } from '@locare/shared/amounts'
import { CWBTC_TYPE_SCRIPT, isUdtOf, type Asset, type FiberScript } from '@locare/shared/cwbtc'
import { BOTTLE } from './bottle'

export const CHANNEL_FUNDING = 50_000_000_000n // 500 CKB
export const CWBTC_CHANNEL_FUNDING = 1_000_000_000n // 10 cWBTC (needs ~185 CKB reserve per side on chain)
export type ChannelStage =
  | 'NEGOTIATING_FUNDING' | 'COLLABORATING_FUNDING_TX' | 'SIGNING_COMMITMENT'
  | 'AWAITING_TX_SIGNATURES' | 'AWAITING_CHANNEL_READY' | 'CHANNEL_READY'

const DEAD = new Set(['CLOSED', 'SHUTTING_DOWN', 'STALE'])
const bare = (k: string) => k.replace(/^0x/i, '').toLowerCase()
const stateOf = (c: Channel) => String(c.state.state_name)
const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const udtOf = (c: Channel) => (c as { funding_udt_type_script?: FiberScript | null }).funding_udt_type_script ?? null
/** A channel's asset: CKB channels have no funding UDT script. */
const assetMatches = (c: Channel, asset: Asset) => (asset === 'ckb' ? udtOf(c) === null : isUdtOf(udtOf(c), CWBTC_TYPE_SCRIPT))

/** Live channel to the peer for one asset, preferring one that is already CHANNEL_READY. */
export function findReusableChannel(channels: Channel[], peerPubkey: HexString, asset: Asset = 'ckb'): Channel | undefined {
  const live = channels.filter((c) => bare(c.pubkey) === bare(peerPubkey) && !DEAD.has(stateOf(c)) && assetMatches(c, asset))
  return live.find((c) => stateOf(c) === 'CHANNEL_READY') ?? live[0]
}

/** connectPeer resolves before the peer's Init message arrives; channel RPCs fail until it does. */
export async function retryWhilePeerInitPending<T>(
  fn: () => Promise<T>,
  opts: { attempts: number; delayMs: number; sleep?: (ms: number) => Promise<void> } = { attempts: 15, delayMs: 2_000 },
): Promise<T> {
  const sleep = opts.sleep ?? realSleep
  for (let i = 1; ; i++) {
    try {
      return await fn()
    } catch (e) {
      if (i >= opts.attempts || !/waiting for peer to send Init message/i.test((e as Error).message)) throw e
      await sleep(opts.delayMs)
    }
  }
}

type WaitOptions = { deadlineMs: number; now: () => number; sleep: (ms: number) => Promise<void> }
const DEFAULT_WAIT: WaitOptions = { deadlineMs: 180_000, now: () => Date.now(), sleep: realSleep }

/**
 * Connect to Bottle, reuse or open a 500 CKB public channel, and poll until CHANNEL_READY.
 * Throws CHANNEL_TIMEOUT after the deadline and CHANNEL_FAILED if an opened channel dies.
 */
export async function ensureChannel(node: FiberBrowserNode, onState: (s: ChannelStage) => void, wait: WaitOptions = DEFAULT_WAIT, asset: Asset = 'ckb'): Promise<Channel> {
  const started = wait.now()
  await node.connectPeer({ address: BOTTLE.address, pubkey: BOTTLE.pubkey })
  if (!findReusableChannel((await node.listChannels()).channels, BOTTLE.pubkey, asset)) {
    const funding = asset === 'cwbtc'
      ? { funding_amount: shannonsToHex(CWBTC_CHANNEL_FUNDING), funding_udt_type_script: CWBTC_TYPE_SCRIPT }
      : { funding_amount: shannonsToHex(CHANNEL_FUNDING) }
    await retryWhilePeerInitPending(
      () => node.openChannel({ pubkey: BOTTLE.pubkey, ...funding, public: true }),
      { attempts: 15, delayMs: 2_000, sleep: wait.sleep },
    )
  }
  let seen = false
  for (;;) {
    const channels = (await node.listChannels()).channels
    const channel = findReusableChannel(channels, BOTTLE.pubkey, asset)
    if (channel) {
      seen = true
      onState(stateOf(channel) as ChannelStage)
      if (stateOf(channel) === 'CHANNEL_READY') return channel
    } else if (seen) {
      throw new Error('CHANNEL_FAILED')
    }
    if (wait.now() - started > wait.deadlineMs) throw new Error('CHANNEL_TIMEOUT')
    await wait.sleep(3_000)
  }
}

/** Spendable outbound balance on the Bottle channel (shannons). Type-only SDK import keeps the WASM out of the main bundle. */
export async function spendable(node: Pick<FiberBrowserNode, 'listChannels'>, asset: Asset = 'ckb'): Promise<bigint> {
  const ch = findReusableChannel((await node.listChannels()).channels, BOTTLE.pubkey, asset)
  return ch ? BigInt(ch.local_balance) : 0n
}

export const CWBTC_INBOUND_SEED = 100_000_000n // 1 cWBTC

/** Bottle funds 0 on its side of a new cWBTC channel (measured live), so the owner cannot receive. Keysend some to Bottle to create inbound. */
export async function seedInbound(node: Pick<FiberBrowserNode, 'sendPayment' | 'waitForPayment'>, amount: bigint = CWBTC_INBOUND_SEED): Promise<void> {
  const sent = await node.sendPayment({ target_pubkey: BOTTLE.pubkey, amount: shannonsToHex(amount), keysend: true, udt_type_script: CWBTC_TYPE_SCRIPT })
  const done = sent.status === 'Success' || sent.status === 'Failed' ? sent : await node.waitForPayment(sent.payment_hash, { timeout: 60_000, interval: 1_000 })
  if (done.status !== 'Success') throw new Error(`Could not send to Bottle: ${done.failed_error ?? done.status}`)
}
