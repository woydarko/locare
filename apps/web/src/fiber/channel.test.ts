import { describe, expect, it } from 'vitest'
import { findReusableChannel } from './channel'
import { BOTTLE } from './bottle'
import { CWBTC_TYPE_SCRIPT } from '@locare/shared/cwbtc'

const ch = (pubkey: string, state: string) => ({ channel_id: `0x${state}`, pubkey, state: { state_name: state } }) as never

describe('findReusableChannel', () => {
  it('keeps assets apart: a cWBTC channel is never the CKB channel, and vice versa', () => {
    const ckb = { ...(ch(BOTTLE.pubkey, 'CHANNEL_READY') as object), channel_id: '0xckb', funding_udt_type_script: null } as never
    const cw = { ...(ch(BOTTLE.pubkey, 'CHANNEL_READY') as object), channel_id: '0xcw', funding_udt_type_script: CWBTC_TYPE_SCRIPT } as never
    expect((findReusableChannel([cw, ckb], BOTTLE.pubkey) as { channel_id: string }).channel_id).toBe('0xckb')
    expect((findReusableChannel([ckb, cw], BOTTLE.pubkey, 'cwbtc') as { channel_id: string }).channel_id).toBe('0xcw')
    expect(findReusableChannel([cw], BOTTLE.pubkey)).toBeUndefined()
  })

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

import { retryWhilePeerInitPending } from './channel'

describe('retryWhilePeerInitPending', () => {
  const initError = new Error("Invalid parameter: Peer Pubkey(02b6)'s feature not found, waiting for peer to send Init message")

  it('retries while the peer Init handshake is pending, then returns', async () => {
    let calls = 0
    const result = await retryWhilePeerInitPending(async () => { calls++; if (calls < 3) throw initError; return 'opened' }, { attempts: 5, delayMs: 1 })
    expect(result).toBe('opened')
    expect(calls).toBe(3)
  })

  it('gives up after the attempt limit', async () => {
    await expect(retryWhilePeerInitPending(async () => { throw initError }, { attempts: 3, delayMs: 1 })).rejects.toThrow(/Init message/)
  })

  it('does not retry other errors', async () => {
    let calls = 0
    await expect(retryWhilePeerInitPending(async () => { calls++; throw new Error('insufficient capacity') }, { attempts: 5, delayMs: 1 })).rejects.toThrow('insufficient capacity')
    expect(calls).toBe(1)
  })
})
