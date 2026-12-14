// Spike S-1..S-3 (plan Task 2), S4 cWBTC and S6 keysend. Dev server only (main.tsx); not in production builds.
import { useRef, useState } from 'react'
import { formatCkb, ckbToShannons } from '@locare/shared/amounts'
import { loadOrCreateProfile } from '../fiber/profile'
import { startNode, type StartedNode } from '../fiber/node'
import { ensureChannel } from '../fiber/channel'
import { getCapacity, getCwbtcBalance } from '../fiber/balance'
import { cwbtcToHex, formatCwbtc, CWBTC_TYPE_SCRIPT } from '@locare/shared/cwbtc'
import { BOTTLE } from '@locare/shared/bottle'
import { createMinuteInvoice, validateOwnerInvoice, type LastHop } from '../fiber/invoice'
import { payMinuteInvoice } from '../fiber/payment'

async function sha256Hex(hex: string) {
  const bytes = Uint8Array.from(hex.replace(/^0x/, '').match(/../g)!, (b) => parseInt(b, 16))
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return `0x${Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('')}`
}

function Panel({ id, role, shared, setShared }: {
  id: 'A' | 'B'; role: string
  shared: { invoice?: string; paymentHash?: string; lastHop?: LastHop; payee?: string; asset?: 'ckb' | 'cwbtc' }
  setShared: (s: { invoice: string; paymentHash: string; lastHop: LastHop; payee: string; asset: 'ckb' | 'cwbtc' }) => void
}) {
  const started = useRef<StartedNode | null>(null)
  const [log, setLog] = useState<string[]>([])
  const say = (m: string) => setLog((l) => [`${new Date().toLocaleTimeString()} ${m}`, ...l].slice(0, 40))
  const run = (label: string, fn: () => Promise<void>) => async () => {
    const t0 = performance.now()
    try { await fn(); say(`${label} ok (${Math.round(performance.now() - t0)} ms)`) } catch (e) { say(`${label} FAILED: ${(e as Error).message}`) }
  }
  const node = () => { if (!started.current) throw new Error('start node first'); return started.current }

  return (
    <section style={{ flex: 1, border: '2px solid #3a3547', padding: 12 }}>
      <h2>{id}: {role}</h2>
      <button onClick={run('start', async () => {
        started.current = await startNode(loadOrCreateProfile(`locare-spike-${id}`))
        say(`pubkey ${started.current.pubkey}`); say(`fund this address: ${started.current.fundingAddress}`)
      })}>Start node</button>{' '}
      <button onClick={run('balance', async () => say(`on-chain ${formatCkb(await getCapacity(node().fundingLock))} CKB`))}>Balance</button>{' '}
      <button onClick={run('channel', async () => {
        const c = await ensureChannel(node().node, (s) => say(`channel ${s}`))
        say(`ready: local ${formatCkb(BigInt(c.local_balance))} / remote ${formatCkb(BigInt(c.remote_balance))} CKB, outpoint ${JSON.stringify(c.channel_outpoint)}`)
      })}>Ensure channel to Bottle</button>{' '}
      <br />
      <button onClick={run('cwbtc-balance', async () => say(`on-chain ${formatCwbtc(await getCwbtcBalance(node().fundingLock))} cWBTC`))}>cWBTC balance</button>{' '}
      <button onClick={run('cwbtc-channel', async () => {
        const c = await ensureChannel(node().node, (s) => say(`cWBTC channel ${s}`), undefined, 'cwbtc')
        say(`cWBTC ready: local ${formatCwbtc(BigInt(c.local_balance))} / remote ${formatCwbtc(BigInt(c.remote_balance))} cWBTC, outpoint ${JSON.stringify(c.channel_outpoint)}`)
      })}>Ensure cWBTC channel</button>{' '}
      <button onClick={run('cwbtc-push', async () => {
        // S4: Bottle funds 0 cWBTC on its side, so the payee has no inbound. Keysend 1 cWBTC to Bottle to create it.
        const sent = await node().node.sendPayment({ target_pubkey: BOTTLE.pubkey as `0x${string}`, amount: cwbtcToHex('1') as `0x${string}`, keysend: true, udt_type_script: CWBTC_TYPE_SCRIPT })
        const done = sent.status === 'Success' || sent.status === 'Failed' ? sent : await node().node.waitForPayment(sent.payment_hash, { timeout: 60_000, interval: 1_000 })
        say(`push ${done.status} ${done.failed_error ?? ''} fee=${done.fee}`)
      })}>Push 1 cWBTC to Bottle</button>{' '}
      {id === 'B' && <button onClick={run('cwbtc-invoice', async () => {
        const inv = await createMinuteInvoice(node().node, BigInt(cwbtcToHex('0.01')), 'spike', 1, 'cwbtc')
        setShared({ ...inv, payee: node().pubkey, asset: 'cwbtc' }); say(`cWBTC invoice ${inv.paymentHash}`)
      })}>Create 0.01 cWBTC invoice</button>}
      <br />
      {id === 'B' && <button onClick={run('invoice', async () => {
        const inv = await createMinuteInvoice(node().node, ckbToShannons('1'), 'spike', 1)
        setShared({ ...inv, payee: node().pubkey, asset: 'ckb' }); say(`invoice ${inv.paymentHash}`)
      })}>Create 1 CKB invoice</button>}
      {id === 'A' && <button disabled={!shared.invoice} onClick={run('pay', async () => {
        const parsed = (await node().node.parseInvoice({ invoice: shared.invoice! })).invoice
        const asset = shared.asset ?? 'ckb'
        const amount = asset === 'cwbtc' ? BigInt(cwbtcToHex('0.01')) : ckbToShannons('1')
        const check = validateOwnerInvoice(parsed, { amount, payeePubkey: shared.payee as `0x${string}`, paymentHash: shared.paymentHash as `0x${string}`, asset })
        say(`validate: ${JSON.stringify(check)} attrs=${JSON.stringify(parsed.data.attrs)}`)
        const p = await payMinuteInvoice(node().node, shared.invoice!, shared.lastHop!, asset === 'cwbtc' ? amount : ckbToShannons('1'), asset)
        say(`payment ${p.status} (${asset}) fee=${p.fee !== undefined ? (asset === 'cwbtc' ? formatCwbtc(p.fee) : formatCkb(p.fee)) : '?'} preimage=${p.preimage ?? 'none'} ${p.error ?? ''}`)
        if (p.preimage) say(`proof sha256(preimage)==hash: ${(await sha256Hex(p.preimage)) === p.paymentHash}`)
      })}>Pay B's invoice{shared.asset === 'cwbtc' ? ' (cWBTC)' : ''}</button>}
      {id === 'A' && <button disabled={!shared.lastHop} onClick={run('keysend', async () => {
        // S6: keysend through Bottle with custom_records (could replace the invoice relay if the payee can read the record).
        const record = `0x${Array.from(new TextEncoder().encode('locare:rental:spike:min1'), (b) => b.toString(16).padStart(2, '0')).join('')}`
        const sent = await node().node.sendPayment({
          target_pubkey: shared.payee as `0x${string}`, amount: '0x989680', keysend: true, // 0.1 CKB
          trampoline_hops: [shared.lastHop!.pubkey], hop_hints: [shared.lastHop!], max_fee_amount: '0xf4240', custom_records: { '0x1000': record as `0x${string}` },
        })
        const done = sent.status === 'Success' || sent.status === 'Failed' ? sent : await node().node.waitForPayment(sent.payment_hash, { timeout: 60_000, interval: 1_000 })
        say(`keysend ${done.status} ${done.failed_error ?? ''} hash=${sent.payment_hash} records=${JSON.stringify(done.custom_records ?? null)}`)
      })}>Keysend 0.1 CKB + record (S6)</button>}
      {id === 'B' && <button onClick={run('payments', async () => {
        const list = await node().node.listPayments({})
        say(`payments seen by B: ${JSON.stringify(list).slice(0, 600)}`)
      })}>List payments (S6)</button>}
      <pre style={{ fontSize: 12, whiteSpace: 'pre-wrap', maxHeight: 360, overflow: 'auto' }}>{log.join('\n')}</pre>
    </section>
  )
}

export default function SpikePage() {
  const [shared, setShared] = useState<{ invoice?: string; paymentHash?: string; lastHop?: LastHop; payee?: string; asset?: 'ckb' | 'cwbtc' }>({})
  return (
    <main style={{ fontFamily: 'monospace', padding: 16 }}>
      <h1>Locare spike S-1..S-3 (testnet)</h1>
      <p>crossOriginIsolated: {String(self.crossOriginIsolated)}. Faucet: https://faucet.nervos.org/ (each node needs more than 501 CKB).</p>
      <div style={{ display: 'flex', gap: 12 }}>
        <Panel id="A" role="renter (payer)" shared={shared} setShared={setShared} />
        <Panel id="B" role="owner (payee)" shared={shared} setShared={setShared} />
      </div>
    </main>
  )
}
