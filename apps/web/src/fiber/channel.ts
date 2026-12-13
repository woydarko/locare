import type { Channel, FiberBrowserNode } from '@fiber-pay/sdk/browser'
import { shannonsToHex, type HexString } from '@locare/shared/amounts'
import { BOTTLE } from './bottle'

export const CHANNEL_FUNDING = 50_000_000_000n // 500 CKB
export type ChannelStage =
  | 'NEGOTIATING_FUNDING' | 'COLLABORATING_FUNDING_TX' | 'SIGNING_COMMITMENT'
  | 'AWAITING_TX_SIGNATURES' | 'AWAITING_CHANNEL_READY' | 'CHANNEL_READY'

const DEAD = new Set(['CLOSED', 'SHUTTING_DOWN', 'STALE'])
const bare = (k: string) => k.replace(/^0x/, '').toLowerCase()

export function findReusableChannel(channels: Channel[], peerPubkey: HexString): Channel | undefined {
  return channels.find((c) => bare(c.pubkey) === bare(peerPubkey) && !DEAD.has(String(c.state.state_name)))
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** connectPeer resolves before the peer's Init message arrives; channel RPCs fail until it does. */
export async function retryWhilePeerInitPending<T>(fn: () => Promise<T>, opts = { attempts: 15, delayMs: 2_000 }): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn()
    } catch (e) {
      if (i >= opts.attempts || !/waiting for peer to send Init message/i.test((e as Error).message)) throw e
      await sleep(opts.delayMs)
    }
  }
}

/** Connect to Bottle, reuse or open a 500 CKB public channel, and poll until CHANNEL_READY. */
export async function ensureChannel(node: FiberBrowserNode, onState: (s: ChannelStage) => void): Promise<Channel> {
  await node.connectPeer({ address: BOTTLE.address, pubkey: BOTTLE.pubkey })
  if (!findReusableChannel((await node.listChannels()).channels, BOTTLE.pubkey)) {
    await retryWhilePeerInitPending(() =>
      node.openChannel({ pubkey: BOTTLE.pubkey, funding_amount: shannonsToHex(CHANNEL_FUNDING), public: true }),
    )
  }
  for (;;) {
    const channel = findReusableChannel((await node.listChannels()).channels, BOTTLE.pubkey)
    if (channel) {
      onState(String(channel.state.state_name) as ChannelStage)
      if (String(channel.state.state_name) === 'CHANNEL_READY') return channel
    }
    await sleep(3_000)
  }
}
