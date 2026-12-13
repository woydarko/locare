import type { Channel, FiberBrowserNode } from '@fiber-pay/sdk/browser'
import { shannonsToHex, type HexString } from '@locare/shared/amounts'
import { BOTTLE } from './bottle'

export const CHANNEL_FUNDING = 50_000_000_000n // 500 CKB
export type ChannelStage =
  | 'NEGOTIATING_FUNDING' | 'COLLABORATING_FUNDING_TX' | 'SIGNING_COMMITMENT'
  | 'AWAITING_TX_SIGNATURES' | 'AWAITING_CHANNEL_READY' | 'CHANNEL_READY'

const DEAD = new Set(['CLOSED', 'SHUTTING_DOWN', 'STALE'])
const bare = (k: string) => k.replace(/^0x/i, '').toLowerCase()
const stateOf = (c: Channel) => String(c.state.state_name)
const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** Live channel to the peer, preferring one that is already CHANNEL_READY. */
export function findReusableChannel(channels: Channel[], peerPubkey: HexString): Channel | undefined {
  const live = channels.filter((c) => bare(c.pubkey) === bare(peerPubkey) && !DEAD.has(stateOf(c)))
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
export async function ensureChannel(node: FiberBrowserNode, onState: (s: ChannelStage) => void, wait: WaitOptions = DEFAULT_WAIT): Promise<Channel> {
  const started = wait.now()
  await node.connectPeer({ address: BOTTLE.address, pubkey: BOTTLE.pubkey })
  if (!findReusableChannel((await node.listChannels()).channels, BOTTLE.pubkey)) {
    await retryWhilePeerInitPending(
      () => node.openChannel({ pubkey: BOTTLE.pubkey, funding_amount: shannonsToHex(CHANNEL_FUNDING), public: true }),
      { attempts: 15, delayMs: 2_000, sleep: wait.sleep },
    )
  }
  let seen = false
  for (;;) {
    const channels = (await node.listChannels()).channels
    const channel = findReusableChannel(channels, BOTTLE.pubkey)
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
export async function spendable(node: Pick<FiberBrowserNode, 'listChannels'>): Promise<bigint> {
  const ch = findReusableChannel((await node.listChannels()).channels, BOTTLE.pubkey)
  return ch ? BigInt(ch.local_balance) : 0n
}
