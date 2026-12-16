import type { ReactNode } from 'react'
import { GEAR_CATALOG, buildGearContent, type GearId } from '@locare/shared/gear'
import type { Listing } from '../api/client'
import { LOCARE_CLUSTER_ID } from '../chain/gear'
import { BOTTLE } from '../fiber/bottle'
import { CWBTC_TYPE_SCRIPT } from '@locare/shared/cwbtc'
import type { FiberSession } from '../fiber/session'
import type { ReceiptRow } from '../rental/session'
import { Armory } from '../ui/armory/Armory'
import { Budget } from '../ui/armory/Budget'
import { OnboardingView } from '../ui/onboarding/Onboarding'
import { Starting } from '../ui/onboarding/Starting'
import { initialOnboarding, type OnboardingState } from '../ui/onboarding/onboarding-machine'
import { Settings } from '../ui/settings/Settings'
import { Stall } from '../ui/stall/Stall'
import { Summary } from '../ui/summary/Summary'

// Dev server only: every panel in every state with made-up data, no wallet, no money, no network.
// Open /?panels=<name>, names below. All fetches of the page are answered here.
const name = new URLSearchParams(location.search).get('panels') ?? ''
const [panel, state = ''] = name.split('-')

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
const u32 = (n: number) => hex(new Uint8Array(new Uint32Array([n]).buffer))
const spore = (gear: GearId, i: number) => {
  const g = GEAR_CATALOG[gear]
  const field = (h: string) => u32(h.length / 2) + h
  const parts = [field(hex(new TextEncoder().encode('application/json'))), field(hex(new TextEncoder().encode(buildGearContent({ gear, v: 1, rarity: g.rarity, slot: g.slot, edition: i + 1 })))), field(LOCARE_CLUSTER_ID.slice(2))]
  const sizes = parts.map((p) => p.length / 2)
  const offsets = [16, 16 + sizes[0], 16 + sizes[0] + sizes[1]]
  return { output: { lock, type: { code_hash: '0x00', hash_type: 'data1', args: id(i) } }, output_data: `0x${u32(16 + sizes[0] + sizes[1] + sizes[2])}${offsets.map(u32).join('')}${parts.join('')}` }
}
const lock = { code_hash: `0x${'11'.repeat(32)}`, hash_type: 'type', args: `0x${'22'.repeat(20)}` }
const id = (i: number) => `0x${String(i + 1).padStart(64, '0')}`
const OWNER = `0x02${'ab'.repeat(32)}`
const order: GearId[] = ['storm-spear', 'ember-keris', 'rattan-ward', 'wind-sandals', 'lantern-of-echoes']
const listing = (i: number, over: Partial<Listing> = {}): Listing => ({ sporeId: id(i), gearId: order[i], rarity: GEAR_CATALOG[order[i]].rarity, asset: 'ckb', pricePerMin: '100000000', status: 'open', ownerFiberPubkey: panel === 'settings' && state !== 'stallopen' ? `0x03${'cd'.repeat(32)}` : OWNER, ...over })
const many = [listing(0), listing(1, { asset: 'cwbtc', pricePerMin: '1000000' }), listing(2, { status: 'closed', pricePerMin: '50000000' }), listing(3, { pricePerMin: '150000000' }), listing(4, { pricePerMin: '30000000' })]
const listings = state === 'empty' ? [] : panel === 'armory' && state === '' ? many.slice(0, 3) : state === 'one' ? many.slice(0, 1) : many
const ticks = state === 'empty' ? [] : Array.from({ length: 8 }, (_, i) => ({ minute: 8 - i, amount: i === 2 ? '1000000' : '100000000', asset: i === 2 ? 'cwbtc' : 'ckb', paidAt: Date.now() - i * 60_000, paymentHash: `0x${i}` }))
const answer = (url: string, body: string): unknown => {
  if (url.endsWith('/api/gear')) return listings
  if (url.endsWith('/earnings')) return { paidMinutes: state === 'empty' ? 0 : 16, total: '0', totals: { ckb: state === 'empty' ? '0' : '1250000000', cwbtc: state === 'empty' ? '0' : '4000000' }, ticks }
  if (url.endsWith('/inbox')) return { heartbeatAt: Date.now(), requests: [] }
  const owned = state === 'empty' ? [] : panel === 'stall' ? [0, 1, 4] : [0, 1, 2, 3, 4].filter((i) => body.includes(id(i)))
  return { result: { objects: owned.map((i) => spore(order[i], i)) } }
}
window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  if (state === 'loading') return new Promise(() => {})
  if (state === 'error') return Response.json({ error: { code: 'DOWN', message: 'Locare API is not answering.' } }, { status: 503 })
  return Response.json(answer(String(input), String(init?.body ?? '')))
}) as typeof fetch

const channel = (remote: bigint, local: bigint, udt: unknown = null) => ({ channel_id: '0x1', pubkey: BOTTLE.pubkey, state: { state_name: 'CHANNEL_READY' }, remote_balance: `0x${remote.toString(16)}`, local_balance: `0x${local.toString(16)}`, funding_udt_type_script: udt })
const ckb = channel(state === 'full' ? 0n : 14_700_000_000n, state === 'poor' ? 0n : 39_950_000_000n)
let closing = 0 // settings-channel: SHUTTING_DOWN once, then CLOSED
const session = {
  pubkey: OWNER, fundingLock: lock, ckbKey: `0x${'01'.repeat(32)}`,
  fundingAddress: 'ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqfzyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3qqqqqq',
  node: {
    listChannels: async () => closing ? { channels: [{ ...ckb, state: { state_name: closing++ > 1 ? 'CLOSED' : 'SHUTTING_DOWN' }, shutdown_transaction_hash: `0x${'5e'.repeat(32)}` }] } : ({ channels: state === 'nochannel' ? [] : [ckb, ...(panel === 'stall' && state !== 'empty' ? [channel(100_000_000n, 900_000_000n, CWBTC_TYPE_SCRIPT)] : [])] }),
    shutdownChannel: async () => { closing = 1 },
  },
} as unknown as FiberSession

const join: Record<string, Partial<OnboardingState>> = {
  wallet: {}, funds: { step: 'funds', balance: 12_300_000_000n }, channel: { step: 'channel', channelProgress: 3 },
  register: { step: 'register', channelProgress: 6 }, error: { step: 'channel', channelProgress: 4, error: 'CHANNEL_TIMEOUT' }, locked: { error: 'TAB_LOCKED' },
}
const preimage = `0x${'07'.repeat(32)}`
const hash = async (h: string) => `0x${hex(new Uint8Array(await crypto.subtle.digest('SHA-256', Uint8Array.from(h.slice(2).match(/../g)!, (b) => parseInt(b, 16)))))}`
const paymentHash = await hash(preimage)
const paid = (minute: number): ReceiptRow => ({ minute, status: 'paid', paymentHash: state === 'broken' ? `0x${'9f'.repeat(32)}` : paymentHash, preimage, fee: 500_000n })
const rows: ReceiptRow[] = state === 'long' ? Array.from({ length: 10 }, (_, i) => paid(i + 1)) : [paid(1), paid(2), paid(3), { minute: 4, status: 'failed', paymentHash, error: 'No route to the owner' }, { minute: 5, status: 'not_charged' }]
const noop = () => {}

const PANELS: Record<string, () => ReactNode> = {
  settings: () => <Settings session={state ? session : null} onClose={noop} />,
  armory: () => <Armory onRent={noop} onClose={noop} />,
  budget: () => <Budget listing={state === 'cwbtc' ? many[1] : state === 'long' ? many[4] : many[0]} session={session} onStart={noop} onClose={noop} />,
  join: () => <OnboardingView state={{ ...initialOnboarding, ...join[state || 'wallet'] }} address={session.fundingAddress} onRetry={noop} onClose={noop} />,
  paying: () => <Starting onSkip={noop} />,
  stall: () => <Stall session={session} onClose={noop} />,
  summary: () => <Summary gearId={state === 'free' ? null : 'storm-spear'} pricePerMin={100_000_000n} rows={state === 'free' ? [] : rows} pending={state === 'pending'} onAgain={noop} onArmory={noop} />,
  loading: () => <div className="loading"><p className="sign"><span className="waiting">Loading...</span></p></div>,
}

export default function PanelsPage() {
  const Show = PANELS[panel]
  return Show ? <div className={panel === 'loading' ? undefined : 'overlay'}>{Show()}</div> : <p>Panels: {Object.keys(PANELS).join(', ')}</p>
}
