import { useEffect, useState } from 'react'
import { ckbToShannons, formatCkb } from '@locare/shared/amounts'
import { ckbPubkey, signCkbMessage, type RpcScript } from '@locare/shared/ckb'
import { api, ApiError, type Listing } from '../../api/client'
import { listOwnerGear, type GearItem } from '../../chain/gear'
import { BOTTLE } from '../../fiber/bottle'
import { findReusableChannel } from '../../fiber/channel'
import type { FiberSession } from '../../fiber/session'
import { ensureOwnerLoop, onOwnerLoop } from '../../owner/runtime'
import { Button } from '../components/Button'
import { GearCard } from '../components/GearCard'
import { Panel } from '../components/Panel'

type Earnings = Awaited<ReturnType<typeof api.earnings>>

/** My Stall (PRD F-08/F-09): list owned gear, set price, open/close; this tab answers rentals while open. */
export function Stall({ session, onClose }: { session: FiberSession; onClose: () => void }) {
  const [gear, setGear] = useState<GearItem[] | null>(null)
  const [listings, setListings] = useState<Record<string, Listing>>({})
  const [prices, setPrices] = useState<Record<string, string>>({})
  const [earnings, setEarnings] = useState<Earnings | null>(null)
  const [canReceive, setCanReceive] = useState<bigint | null>(null)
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
      const ch = findReusableChannel(channels.channels, BOTTLE.pubkey)
      setCanReceive(ch ? BigInt(ch.remote_balance) : 0n)
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Cannot reach the chain or the Locare API. Retrying...') }
  }

  useEffect(() => {
    ensureOwnerLoop(session)
    const off = onOwnerLoop((s) => { setHidden(s.visibilityWarning); setError(s.error ? `Stall offline: ${s.error}` : null); if (s.answered) void refresh() })
    void refresh()
    const id = setInterval(refresh, 10_000)
    return () => { off(); clearInterval(id) }
  }, [session])

  const setStall = async (g: GearItem, status: 'open' | 'closed') => {
    setBusy(g.sporeId); setError(null)
    try {
      const pricePerMin = ckbToShannons(prices[g.sporeId] ?? (listings[g.sporeId] ? formatCkb(BigInt(listings[g.sporeId].pricePerMin)) : '1')).toString()
      const nonce = Date.now()
      const fiberPubkey = session.pubkey.startsWith('0x') ? session.pubkey : `0x${session.pubkey}`
      const message = `locare:stall:${g.sporeId}:${pricePerMin}:${status}:${fiberPubkey}:${nonce}`
      await api.putStall(g.sporeId, { pricePerMin, status, fiberPubkey, nonce, ownerPubkey: ckbPubkey(session.ckbKey), signature: signCkbMessage(message, session.ckbKey) })
      await refresh()
    } catch (e) { setError(e instanceof ApiError ? `${e.code}: ${e.message}` : (e as Error).message) } finally { setBusy(null) }
  }

  return (
    <Panel title="My Stall" onClose={onClose}>
      <p className="banner">Keep this tab open to earn: renters pay you live, minute by minute.{hidden ? ' This tab is in the background; keep it visible so your stall stays open.' : ''}</p>
      <p className="row">
        <span>Can receive: {canReceive === null ? '...' : `${formatCkb(canReceive)} CKB`}</span>
        <span>Earned: {earnings ? `${formatCkb(BigInt(earnings.total))} CKB (${earnings.paidMinutes} min)` : '...'}</span>
      </p>
      {canReceive === 0n && <p className="error">Receiving full: your channel cannot accept more payments.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {gear === null && <p className="muted">Loading your gear from CKB...</p>}
      {gear?.length === 0 && <p>You don't own Locare gear yet.</p>}
      <div className="grid">
        {gear?.map((g) => {
          const l = listings[g.sporeId]
          return (
            <GearCard key={g.sporeId} gearId={g.gear} pricePerMin={l?.pricePerMin} status={l?.status ?? 'closed'} authentic={true}
              action={
                <div className="row">
                  <label>CKB/min <input type="number" min={0.1} max={10} step={0.1} style={{ width: 72 }}
                    value={prices[g.sporeId] ?? (l ? formatCkb(BigInt(l.pricePerMin)) : '1')}
                    onChange={(e) => setPrices((p) => ({ ...p, [g.sporeId]: e.target.value }))} /></label>
                  <Button loading={busy === g.sporeId} onClick={() => setStall(g, 'open')}>{l?.status === 'open' ? 'Update' : 'Open'}</Button>
                  {l && <Button variant="secondary" disabled={busy === g.sporeId} onClick={() => setStall(g, 'closed')}>Close</Button>}
                </div>
              } />
          )
        })}
      </div>
      {earnings && earnings.ticks.length > 0 && (
        <ul className="mono">{earnings.ticks.slice(0, 8).map((t) => <li key={t.paymentHash}>{new Date(t.paidAt).toLocaleTimeString()} min {t.minute} Paid {formatCkb(BigInt(t.amount))} CKB</li>)}</ul>
      )}
    </Panel>
  )
}
