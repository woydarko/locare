import type { FiberBrowserNode } from '@fiber-pay/sdk/browser'
import { BOTTLE } from './bottle'
import { findReusableChannel } from './channel'

type Clock = { now: () => number; sleep: (ms: number) => Promise<void> }

/**
 * Cooperative close of the Bottle channel (PRD F-14): never during a rental, never forced.
 * Resolves with the shutdown (refund) transaction once the channel is CLOSED.
 */
export async function closeChannel(
  node: Pick<FiberBrowserNode, 'listChannels' | 'shutdownChannel'>,
  opts: { rentalActive: boolean; deadlineMs?: number } & Clock,
): Promise<{ txHash: string }> {
  if (opts.rentalActive) throw new Error('RENTAL_ACTIVE')
  const channel = findReusableChannel((await node.listChannels()).channels, BOTTLE.pubkey)
  if (!channel) throw new Error('NO_CHANNEL')
  // close_script omitted: the node refunds to its own default funding lock (the player's address).
  await node.shutdownChannel({ channel_id: channel.channel_id, force: false })
  const deadline = opts.now() + (opts.deadlineMs ?? 300_000)
  while (opts.now() < deadline) {
    await opts.sleep(3_000)
    const c = (await node.listChannels({ include_closed: true })).channels.find((x) => x.channel_id === channel.channel_id)
    if (c && String(c.state.state_name) === 'CLOSED' && c.shutdown_transaction_hash) return { txHash: c.shutdown_transaction_hash }
  }
  throw new Error('CLOSE_TIMEOUT')
}
