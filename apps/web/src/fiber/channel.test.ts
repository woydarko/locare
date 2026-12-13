import { describe, expect, it } from 'vitest'
import { findReusableChannel } from './channel'
import { BOTTLE } from './bottle'

const ch = (pubkey: string, state: string) => ({ channel_id: `0x${state}`, pubkey, state: { state_name: state } }) as never

describe('findReusableChannel', () => {
  it('reuses an open channel to Bottle with or without 0x prefix', () => {
    const bare = BOTTLE.pubkey.slice(2)
    expect(findReusableChannel([ch(bare, 'CHANNEL_READY')], BOTTLE.pubkey)).toBeTruthy()
    expect(findReusableChannel([ch(BOTTLE.pubkey, 'AWAITING_CHANNEL_READY')], BOTTLE.pubkey)).toBeTruthy()
  })

  it('ignores closed, shutting-down and foreign channels', () => {
    expect(findReusableChannel([ch(BOTTLE.pubkey, 'CLOSED'), ch(BOTTLE.pubkey, 'SHUTTING_DOWN')], BOTTLE.pubkey)).toBeUndefined()
    expect(findReusableChannel([ch('0x03' + 'ab'.repeat(32), 'CHANNEL_READY')], BOTTLE.pubkey)).toBeUndefined()
  })
})
