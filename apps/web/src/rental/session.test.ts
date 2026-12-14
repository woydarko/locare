import { beforeEach, describe, expect, it } from 'vitest'
import { rentalState, resetRentalState } from '../game/rental-state'
import { RentalSession, type RentalDeps } from './session'

const HASH = `0x${'aa'.repeat(32)}`
const PRE = `0x${'bb'.repeat(32)}`

type Script = { invoiceReady?: (minute: number) => boolean; pay?: (minute: number, attempt: number) => 'Success' | 'Failed'; valid?: boolean; proofFails?: boolean; onGetTick?: () => void }

function setup(script: Script = {}, maxMinutes = 3) {
  let now = 0
  const calls = { pay: [] as number[], proof: [] as number[], requested: [] as number[] }
  const minuteOf = (invoice: string) => Number(invoice.split('-')[1])
  const attempts = new Map<number, number>()
  const deps: RentalDeps = {
    now: () => now,
    sleep: async (ms) => { now += ms },
    requestTick: async (minute) => { calls.requested.push(minute); return { requestId: `r${minute}` } },
    getTick: async (minute) => { script.onGetTick?.(); return (script.invoiceReady?.(minute) ?? true)
      ? { status: 'invoiced', invoice: `fibt1-${minute}`, paymentHash: HASH, lastHop: {} }
      : { status: 'requested' } },
    validate: async () => script.valid ?? true,
    pay: async (invoice) => {
      const m = minuteOf(invoice)
      const a = (attempts.get(m) ?? 0) + 1
      attempts.set(m, a)
      calls.pay.push(m)
      const r = script.pay?.(m, a) ?? 'Success'
      return r === 'Success' ? { status: 'Success', paymentHash: HASH, preimage: PRE, fee: 500_000n } : { status: 'Failed', paymentHash: HASH, error: 'no route' }
    },
    postProof: async (minute) => { calls.proof.push(minute); if (script.proofFails) throw new Error('503') },
  }
  const session = new RentalSession(deps, { rentalId: 'x', gearId: 'storm-spear', maxMinutes, pricePerMin: 100_000_000n })
  const play = async (ms: number) => { for (let t = 0; t < ms; t += 500) { await session.frame(500, true); now += 500 } }
  return { session, calls, play, advance: (ms: number) => { now += ms } }
}

beforeEach(() => resetRentalState())

describe('RentalSession', () => {
  it('pays minute 1 at start and minute 2 after 60 s of active play', async () => {
    const { session, calls, play } = setup()
    await session.start()
    expect(calls.pay).toEqual([1])
    expect(rentalState.active).toBe(true)
    await play(59_500)
    expect(calls.pay).toEqual([1])
    await play(1_000)
    expect(calls.pay).toEqual([1, 2])
    expect(rentalState.minutesPaid).toBe(2)
  })

  it('charges nothing during a 2 minute pause', async () => {
    const { session, calls } = setup()
    await session.start()
    for (let i = 0; i < 240; i++) await session.frame(500, false)
    expect(calls.pay).toEqual([1])
  })

  it('never pays more than maxMinutes (3 minutes over 150 s and beyond)', async () => {
    const { session, calls, play } = setup({}, 3)
    await session.start()
    await play(200_000)
    expect(calls.pay).toEqual([1, 2, 3])
  })

  it('never enables the gear if minute 1 fails', async () => {
    const { session } = setup({ invoiceReady: () => false })
    await session.start()
    expect(rentalState.active).toBe(false)
    const rows = await session.end()
    expect(rows[0]).toMatchObject({ minute: 1, status: 'not_charged' })
  })

  it('later minute with no invoice: no payment, pending, gear stays until the room is cleared, then fades', async () => {
    const { session, calls, play } = setup({ invoiceReady: (m) => m === 1 })
    await session.start()
    await play(60_500)
    expect(calls.pay).toEqual([1])
    expect(rentalState.active).toBe(true)
    expect(rentalState.fading).toBe(true)
    session.onRoomCleared()
    expect(rentalState.active).toBe(false)
    await play(120_000)
    expect(calls.requested).toEqual([1, 2])
  })

  it('a failed payment retries once immediately, then fades without a retry loop', async () => {
    const { session, calls, play } = setup({ pay: (m) => (m === 1 ? 'Success' : 'Failed') })
    await session.start()
    await play(60_500)
    expect(calls.pay).toEqual([1, 2, 2])
    expect(rentalState.fading).toBe(true)
    session.onRoomCleared()
    await play(60_000)
    expect(calls.pay).toEqual([1, 2, 2])
  })

  it('refuses to pay an invoice that fails validation', async () => {
    const { session, calls } = setup({ valid: false })
    await session.start()
    expect(calls.pay).toEqual([])
    expect((await session.end())[0]).toMatchObject({ status: 'failed' })
  })

  it('posts the proof after each successful payment', async () => {
    const { session, calls } = setup()
    await session.start()
    expect(calls.proof).toEqual([1])
    expect(rentalState.spent).toBe(100_500_000n)
  })

  it('keeps a paid minute paid when posting the proof fails', async () => {
    const { session } = setup({ proofFails: true })
    await session.start()
    expect(rentalState.active).toBe(true)
    expect((await session.end())[0]).toMatchObject({ minute: 1, status: 'paid' })
  })

  it('never pays after the run ended during the invoice wait, and end() returns that minute', async () => {
    let session!: RentalSession
    let ended: Promise<unknown> | null = null
    const h = setup({ onGetTick: () => { ended ??= session.end() } })
    session = h.session
    await session.start()
    const rows = (await ended) as unknown as Awaited<ReturnType<RentalSession['end']>>
    expect(h.calls.pay).toEqual([])
    expect(rows[0]).toMatchObject({ minute: 1, status: 'not_charged', error: 'RUN_ENDED' })
  })

  it('a fading rental ends after 20 s of active play even if the room is never cleared (boss hall)', async () => {
    const { session, play } = setup({ invoiceReady: (m) => m === 1 })
    await session.start()
    await play(60_500)
    expect(rentalState.fading).toBe(true)
    await play(19_000)
    expect(rentalState.active).toBe(true)
    await play(1_500)
    expect(rentalState.active).toBe(false)
  })
})
