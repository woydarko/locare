import { describe, expect, it } from 'vitest'
import { BOTTLE } from './bottle'
import { closeChannel } from './close'

const ch = (state: string, tx: string | null = null) => ({ channel_id: '0xc1', pubkey: BOTTLE.pubkey, state: { state_name: state }, shutdown_transaction_hash: tx }) as never

function fakeNode(sequence: unknown[][]) {
  let i = 0
  const calls: unknown[] = []
  return {
    calls,
    node: {
      listChannels: async (p?: unknown) => { calls.push(['list', p]); return { channels: sequence[Math.min(i++, sequence.length - 1)] } },
      shutdownChannel: async (p: unknown) => { calls.push(['shutdown', p]) },
    } as never,
  }
}
const clock = () => { let now = 0; return { now: () => now, sleep: async (ms: number) => { now += ms } } }

describe('closeChannel', () => {
  it('is blocked while a rental is active', async () => {
    const { node, calls } = fakeNode([[ch('CHANNEL_READY')]])
    await expect(closeChannel(node, { rentalActive: true, ...clock() })).rejects.toThrow('RENTAL_ACTIVE')
    expect(calls).toEqual([])
  })

  it('closes cooperatively and returns the refund tx once CLOSED', async () => {
    const { node, calls } = fakeNode([[ch('CHANNEL_READY')], [ch('SHUTTING_DOWN', '0xabc')], [ch('CLOSED', '0xabc')]])
    await expect(closeChannel(node, { rentalActive: false, ...clock() })).resolves.toEqual({ txHash: '0xabc' })
    expect(calls[1]).toEqual(['shutdown', { channel_id: '0xc1', force: false }])
    expect(calls.slice(2).every((c) => (c as [string, { include_closed?: boolean }])[1]?.include_closed === true)).toBe(true)
  })

  it('resumes waiting on a channel already shutting down (after a reload) without a second shutdown', async () => {
    const { node, calls } = fakeNode([[ch('SHUTTING_DOWN')], [ch('SHUTTING_DOWN')], [ch('CLOSED', '0xdef')]])
    await expect(closeChannel(node, { rentalActive: false, ...clock() })).resolves.toEqual({ txHash: '0xdef' })
    expect(calls.some((c) => (c as [string])[0] === 'shutdown')).toBe(false)
  })

  it('counts CLOSED without a shutdown hash, or a channel that left the list, as closed', async () => {
    const a = fakeNode([[ch('CHANNEL_READY')], [ch('CLOSED')]])
    await expect(closeChannel(a.node, { rentalActive: false, ...clock() })).resolves.toEqual({ txHash: null })
    const b = fakeNode([[ch('CHANNEL_READY')], [ch('SHUTTING_DOWN')], []])
    await expect(closeChannel(b.node, { rentalActive: false, ...clock() })).resolves.toEqual({ txHash: null })
  })

  it('does not count one empty channel list as closed', async () => {
    const { node } = fakeNode([[ch('CHANNEL_READY')], [ch('SHUTTING_DOWN')], [], [ch('SHUTTING_DOWN')], [ch('CLOSED', '0x99')]])
    await expect(closeChannel(node, { rentalActive: false, ...clock() })).resolves.toEqual({ txHash: '0x99' })
  })

  it('fails with NO_CHANNEL when there is nothing to close', async () => {
    const { node } = fakeNode([[]])
    await expect(closeChannel(node, { rentalActive: false, ...clock() })).rejects.toThrow('NO_CHANNEL')
  })

  it('times out with CLOSE_TIMEOUT', async () => {
    const { node } = fakeNode([[ch('CHANNEL_READY')], [ch('SHUTTING_DOWN')]])
    await expect(closeChannel(node, { rentalActive: false, ...clock(), deadlineMs: 10_000 })).rejects.toThrow('CLOSE_TIMEOUT')
  })
})
