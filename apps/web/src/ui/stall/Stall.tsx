import { useEffect, useState } from 'react'
import { ckbPubkey, signCkbMessage, type RpcScript } from '@locare/shared/ckb'
import { ASSET_LABEL, formatAmount, formatAsset, toBaseUnits, type Asset } from '@locare/shared/cwbtc'
import { GEAR_CATALOG } from '@locare/shared/gear'
import { api, ApiError, type Listing } from '../../api/client'
import { listOwnerGear, type GearItem } from '../../chain/gear'
import { BOTTLE } from '../../fiber/bottle'
import { ensureChannel, findReusableChannel, seedInbound } from '../../fiber/channel'
import type { FiberSession } from '../../fiber/session'
import { ensureOwnerLoop, onOwnerLoop } from '../../owner/runtime'
import { Button } from '../components/Button'
import { GearIcon } from '../components/GearIcon'
import { Panel } from '../components/Panel'
import { Select } from '../components/Select'
import { StatusPill } from '../components/StatusPill'

type Earnings = Awaited<ReturnType<typeof api.earnings>>
const DEFAULT_PRICE: Record<Asset, string> = { ckb: '1', cwbtc: '0.01' }

/** My Stall (PRD F-08/F-09, F-16): list owned gear in CKB or cWBTC, set price, open/close; this tab answers rentals while open. */
export function Stall({ session, onClose }: { session: FiberSession; onClose: () => void }) {
  const [gear, setGear] = useState<GearItem[] | null>(null)
  const [listings, setListings] = useState<Record<string, Listing>>({})
  const [prices, setPrices] = useState<Record<string, string>>({})
  const [assets, setAssets] = useState<Record<string, Asset>>({})
  const [earnings, setEarnings] = useState<Earnings | null>(null)
  const [canReceive, setCanReceive] = useState<Record<Asset, bigint | null> | null>(null)
  const [cwStage, setCwStage] = useState<string | null>(null)
  const [hidden, setHidden] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const refresh = async () => {
    try {
      const [owned, all, earned, channels] = await Promise.all([
        listOwnerGear(session.fundingLock as RpcScript),
        api.listGear(),
        api.earnings(),
        session.node.listChannels(),
      ])
      setGear(owned)
      setListings(Object.fromEntries(all.map((l) => [l.sporeId, l])))
      setEarnings(earned)
      const remote = (asset: Asset) => { const ch = findReusableChannel(channels.channels, BOTTLE.pubkey, asset); return ch ? BigInt(ch.remote_balance) : null }
      setCanReceive({ ckb: remote('ckb') ?? 0n, cwbtc: remote('cwbtc') })
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Cannot reach the chain or the Locare API. Retrying...') }
  }

  useEffect(() => {
    ensureOwnerLoop(session)
    const off = onOwnerLoop((s) => { setHidden(s.visibilityWarning); setError(s.error ? `Stall offline: ${s.error}` : null); if (s.answered) void refresh() })
    void refresh()
    const id = setInterval(refresh, 10_000)
    return () => { off(); clearInterval(id) }
  }, [session])

  const assetOf = (sporeId: string): Asset => assets[sporeId] ?? listings[sporeId]?.asset ?? 'ckb'
  const priceText = (sporeId: string) => {
    const l = listings[sporeId]
    const asset = assetOf(sporeId)
    return prices[sporeId] ?? (l && l.asset === asset ? formatAmount(asset, BigInt(l.pricePerMin)) : DEFAULT_PRICE[asset])
  }

  const setStall = async (g: GearItem, status: 'open' | 'closed') => {
    setBusy(g.sporeId); setError(null)
    try {
      const asset = assetOf(g.sporeId)
      if (status === 'open' && asset === 'cwbtc' && canReceive?.cwbtc == null) throw new Error('Open a cWBTC channel first so you can receive cWBTC.')
      const pricePerMin = toBaseUnits(asset, priceText(g.sporeId)).toString()
      const nonce = Date.now()
      const fiberPubkey = session.pubkey.startsWith('0x') ? session.pubkey : `0x${session.pubkey}`
      const message = `locare:stall:${g.sporeId}:${asset}:${pricePerMin}:${status}:${fiberPubkey}:${nonce}`
      await api.putStall(g.sporeId, { asset, pricePerMin, status, fiberPubkey, nonce, ownerPubkey: ckbPubkey(session.ckbKey), signature: signCkbMessage(message, session.ckbKey) })
      await refresh()
    } catch (e) { setError(e instanceof ApiError ? `${e.code}: ${e.message}` : (e as Error).message) } finally { setBusy(null) }
  }

  const openCwbtc = async () => {
    setError(null)
    try {
      const ch = await ensureChannel(session.node, (s) => setCwStage(s), undefined, 'cwbtc')
      if (BigInt(ch.remote_balance) === 0n) { setCwStage('SENDING_TO_BOTTLE'); await seedInbound(session.node) }
      setCwStage(null)
      await refresh()
    } catch (e) { setCwStage(null); setError(`cWBTC channel: ${(e as Error).message}`) }
  }

  return (
    <Panel title="My Stall" person="merchant" width={60} onClose={onClose}>
      <p className="note">Keep this tab open to earn: renters pay you live, minute by minute.{hidden ? ' This tab is in the background; keep it visible so your stall stays open.' : ''}</p>
      {error && <p className="alert" role="alert">{error}</p>}
      {canReceive?.ckb === 0n && <p className="alert">Receiving full: your channel cannot accept more payments.</p>}
      <div className="counter">
        <div>
          <div className="figures">
            <div className="inset figure">
              <span className="muted">Can receive:</span>{' '}
              <span className="big">{canReceive === null ? '...' : formatAsset('ckb', canReceive.ckb ?? 0n)}</span>
              {canReceive?.cwbtc != null && <span> {formatAsset('cwbtc', canReceive.cwbtc)}</span>}
            </div>
            <div className="inset figure figure-earned">
              <span className="muted">Earned:</span>{' '}
              <span className="big">{earnings ? formatAsset('ckb', BigInt(earnings.totals.ckb)) : '...'}</span>
              {earnings && <span>{earnings.totals.cwbtc !== '0' ? ` + ${formatAsset('cwbtc', BigInt(earnings.totals.cwbtc))}` : ''} ({earnings.paidMinutes} min)</span>}
            </div>
          </div>
          {gear === null && <p className="waiting">Loading your gear from CKB...</p>}
          {gear?.length === 0 && <p className="note">You don't own Locare gear yet.</p>}
          <div className="goods">
            {gear?.map((g) => {
              const l = listings[g.sporeId]
              const asset = assetOf(g.sporeId)
              const { name, rarity } = GEAR_CATALOG[g.gear]
              return (
                <article key={g.sporeId} className="inset good">
                  <GearIcon gearId={g.gear} small />
                  <div className="card-title">
                    <h3>{name}</h3>
                    <span className={`rarity-${rarity}`}>{rarity.toUpperCase()}</span>
                  </div>
                  <div className="card-title good-now">
                    <StatusPill status={l?.status ?? 'closed'} />
                    {l ? <span className="price">{formatAsset(l.asset ?? 'ckb', BigInt(l.pricePerMin))} / min</span> : <span className="badge" title="Verified on CKB: Locare collection">Authentic</span>}
                  </div>
                  <div className="good-form">
                    <label>{ASSET_LABEL[asset]}/min <input className="field" type="number" min={asset === 'ckb' ? 0.1 : 0.001} max={asset === 'ckb' ? 10 : 1} step={asset === 'ckb' ? 0.1 : 0.001}
                      value={priceText(g.sporeId)}
                      onChange={(e) => setPrices((p) => ({ ...p, [g.sporeId]: e.target.value }))} /></label>
                    <Select aria-label="Price asset" value={asset} onChange={(e) => {
                      setAssets((a) => ({ ...a, [g.sporeId]: e.target.value as Asset }))
                      setPrices((p) => { const next = { ...p }; delete next[g.sporeId]; return next })
                    }}>
                      <option value="ckb">CKB</option>
                      <option value="cwbtc">cWBTC</option>
                    </Select>
                    <Button loading={busy === g.sporeId} onClick={() => setStall(g, 'open')}>{l?.status === 'open' ? 'Update' : 'Open'}</Button>
                    {l && <Button variant="secondary" disabled={busy === g.sporeId} onClick={() => setStall(g, 'closed')}>Close</Button>}
                  </div>
                </article>
              )
            })}
          </div>
          {canReceive !== null && canReceive.cwbtc == null && (
            <div className="offer">
              <Button variant="secondary" loading={cwStage !== null} onClick={() => void openCwbtc()}>Open cWBTC channel (10 cWBTC)</Button>
              <p className={cwStage ? 'waiting' : 'muted'}>{cwStage ? `Channel: ${cwStage}` : 'Optional: also accept testnet cWBTC. Needs 11 cWBTC and about 185 CKB on your address; 1 cWBTC goes to Bottle so renters can pay you.'}</p>
            </div>
          )}
          {canReceive?.cwbtc === 0n && (
            <div className="offer">
              <Button variant="secondary" loading={cwStage !== null} onClick={() => void openCwbtc()}>Send 1 cWBTC to Bottle to receive cWBTC</Button>
              <p className="muted">Bottle starts with 0 cWBTC on its side, so you cannot receive yet. This sends 1 testnet cWBTC to Bottle.</p>
            </div>
          )}
        </div>
        {earnings && earnings.ticks.length > 0 && (
          <section className="paper ledger" aria-label="Payments">
            <h3>Payments</h3>
            <ul>{earnings.ticks.slice(0, 8).map((t) => <li key={t.paymentHash}><span>{new Date(t.paidAt).toLocaleTimeString()}</span> <span>min {t.minute}</span> <span>Paid</span> <span>{formatAsset(t.asset ?? 'ckb', BigInt(t.amount))}</span></li>)}</ul>
          </section>
        )}
      </div>
    </Panel>
  )
}
