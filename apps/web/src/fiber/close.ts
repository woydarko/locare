import type { FiberBrowserNode } from '@fiber-pay/sdk/browser'
import { BOTTLE } from './bottle'
import { findReusableChannel } from './channel'

type Clock = { now: () => number; sleep: (ms: number) => Promise<void> }
type Node = Pick<FiberBrowserNode, 'listChannels' | 'shutdownChannel'>
export class CloseTimeout extends Error {
  constructor(readonly channelId: string, readonly lastState: string) { super('CLOSE_TIMEOUT') }
}

/** Polls one channel (closed ones included) until CLOSED with its shutdown tx; reports each state seen. */
export async function waitClosed(node: Pick<Node, 'listChannels'>, channelId: string, opts: { deadlineMs?: number; onState?: (s: string) => void } & Clock) {
  const deadline = opts.now() + (opts.deadlineMs ?? 300_000)
  let last = 'UNKNOWN'
  let missing = 0
  while (opts.now() < deadline) {
    await opts.sleep(3_000)
    const c = (await node.listChannels({ include_closed: true })).channels.find((x) => x.channel_id === channelId)
    // Seen live on testnet: the node can report CLOSED without a shutdown hash, or drop the channel from the list.
    // A single empty list can be a node still loading after reload, so require two misses in a row.
    if (!c) { if (++missing >= 2) return { txHash: null }; continue }
    missing = 0
    last = String(c.state.state_name)
    opts.onState?.(last)
    if (last === 'CLOSED') return { txHash: c.shutdown_transaction_hash ?? null }
  }
  throw new CloseTimeout(channelId, last)
}

/**
 * Cooperative close of the Bottle channel (PRD F-14): never during a rental, never forced.
 * Resolves with the shutdown (refund) transaction once the channel is CLOSED.
 */
export async function closeChannel(node: Node, opts: { rentalActive: boolean; deadlineMs?: number; onState?: (s: string) => void } & Clock): Promise<{ txHash: string | null }> {
  if (opts.rentalActive) throw new Error('RENTAL_ACTIVE')
  const channels = (await node.listChannels()).channels
  const closing = channels.find((c) => c.pubkey.replace(/^0x/, '').toLowerCase() === BOTTLE.pubkey.replace(/^0x/, '').toLowerCase() && String(c.state.state_name) === 'SHUTTING_DOWN')
  const channel = findReusableChannel(channels, BOTTLE.pubkey)
  if (!channel && closing) return waitClosed(node, closing.channel_id, opts) // already closing (e.g. after a reload): keep waiting, never shut down twice
  if (!channel) throw new Error('NO_CHANNEL')
  // close_script omitted: the node refunds to its own default funding lock (the player's address).
  await node.shutdownChannel({ channel_id: channel.channel_id, force: false })
  return waitClosed(node, channel.channel_id, opts)
}
