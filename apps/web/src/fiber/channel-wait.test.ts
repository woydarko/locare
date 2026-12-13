import { describe, expect, it } from 'vitest'
import { ensureChannel, findReusableChannel } from './channel'
import { BOTTLE } from './bottle'

const ch = (state: string, id = state) => ({ channel_id: `0x${id}`, pubkey: BOTTLE.pubkey, state: { state_name: state }, channel_outpoint: null }) as never

function fakeNode(listSequence: unknown[][]) {
  let i = 0
  return {
    connectPeer: async () => {},
    openChannel: async () => ({ temporary_channel_id: '0x1' }),
    listChannels: async () => ({ channels: listSequence[Math.min(i++, listSequence.length - 1)] }),
  } as never
}

describe('ensureChannel', () => {
  it('rejects with CHANNEL_TIMEOUT when no channel appears before the deadline', async () => {
    let now = 0
    const clock = { now: () => now, sleep: async (ms: number) => { now += ms } }
    await expect(ensureChannel(fakeNode([[]]), () => {}, { ...clock, deadlineMs: 10_000 })).rejects.toThrow('CHANNEL_TIMEOUT')
  })

  it('rejects with CHANNEL_FAILED when the opened channel turns dead', async () => {
    const clock = { now: () => 0, sleep: async () => {} }
    const node = fakeNode([[], [ch('NEGOTIATING_FUNDING')], [ch('CLOSED')]])
    await expect(ensureChannel(node, () => {}, { ...clock, deadlineMs: 10_000 })).rejects.toThrow('CHANNEL_FAILED')
  })
})

describe('findReusableChannel prefers a ready channel', () => {
  it('returns CHANNEL_READY over a pending one', () => {
    const found = findReusableChannel([ch('NEGOTIATING_FUNDING', 'a'), ch('CHANNEL_READY', 'b')], BOTTLE.pubkey) as unknown as { channel_id: string }
    expect(found.channel_id).toBe('0xb')
  })
})
