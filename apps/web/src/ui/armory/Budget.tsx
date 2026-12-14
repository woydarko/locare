import { useEffect, useState } from 'react'
import { formatAsset } from '@locare/shared/cwbtc'
import { GEAR_CATALOG, type GearId } from '@locare/shared/gear'
import { api, ApiError, type Listing } from '../../api/client'
import { maxAffordableMinutes, maxCost, minuteFeeReserve } from '../../rental/budget'
import { ensureChannel, spendable } from '../../fiber/channel'
import type { FiberSession } from '../../fiber/session'
import type { Asset } from '@locare/shared/cwbtc'
import { Button } from '../components/Button'
import { Panel } from '../components/Panel'

export type StartedRental = { rentalId: string; listing: Listing; maxMinutes: number; pricePerMin: bigint; asset: Asset }

/** Budget step (PRD F-06): pick max minutes; shows max cost, fee reserve and channel balance before paying anything. */
export function Budget({ listing, session, onStart, onClose }: { listing: Listing; session: FiberSession; onStart: (r: StartedRental) => void; onClose: () => void }) {
  const price = BigInt(listing.pricePerMin)
  const [balance, setBalance] = useState<bigint | null>(null)
  const [minutes, setMinutes] = useState(5)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [stale, setStale] = useState(false)
  const asset = listing.asset ?? 'ckb'
  const [opening, setOpening] = useState<string | null>(null)
  const readBalance = () => spendable(session.node, asset).then(setBalance).catch(() => setError('Cannot read your channel balance. Close and retry.'))
  useEffect(() => { void readBalance() }, [session, asset])
  // A cWBTC listing is paid from a separate cWBTC channel with Bottle.
  const openCwbtc = async () => {
    setError(null)
    try { await ensureChannel(session.node, (s) => setOpening(s), undefined, 'cwbtc'); await readBalance() }
    catch (e) { setError(`cWBTC channel: ${(e as Error).message}`) } finally { setOpening(null) }
  }

  const cap = balance === null ? 0 : maxAffordableMinutes(balance, price, asset)
  const chosen = Math.min(minutes, cap)
  const start = async () => {
    setBusy(true); setError(null)
    try {
      const r = await api.createRental(listing.sporeId, chosen, asset, listing.pricePerMin)
      onStart({ rentalId: r.rentalId, listing, maxMinutes: chosen, pricePerMin: BigInt(r.pricePerMin), asset: r.asset ?? asset })
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PRICE_CHANGED') setStale(true) // these terms are gone: retrying here would 409 again
      setError(e instanceof ApiError && e.code === 'OWNER_OFFLINE' ? 'The owner just closed their stall.' : (e as Error).message)
    } finally { setBusy(false) }
  }
  return (
    <Panel title={`Rent ${GEAR_CATALOG[listing.gearId as GearId].name}`} onClose={onClose}>
      <label className="row">
        Max minutes
        <input type="range" min={1} max={Math.max(1, cap)} value={chosen || 1} disabled={cap === 0} onChange={(e) => setMinutes(Number(e.target.value))} aria-valuetext={`${chosen} minutes`} />
        <strong>{chosen}</strong>
      </label>
      <p>Max cost: {formatAsset(asset, maxCost(price, chosen))} + fees about {formatAsset(asset, minuteFeeReserve(price, asset) * BigInt(chosen))}. The first minute is paid when the run starts, then one minute per minute of play. Menus and pause are free.</p>
      <p className="muted">Your {asset === 'cwbtc' ? 'cWBTC ' : ''}channel: {balance === null ? 'checking...' : formatAsset(asset, balance)}</p>
      {cap === 0 && balance !== null && asset === 'cwbtc' && (
        <p className="row"><Button variant="secondary" loading={opening !== null} onClick={() => void openCwbtc()}>Open cWBTC channel (10 cWBTC)</Button><span className="muted">{opening ? `Channel: ${opening}` : 'This gear is priced in testnet cWBTC.'}</span></p>
      )}
      {cap === 0 && balance !== null && asset === 'ckb' && <p className="error">Not enough channel balance for one minute.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {stale
        ? <Button onClick={onClose}>Back to Armory</Button>
        : <Button onClick={start} loading={busy} disabled={cap === 0}>Start run</Button>}
    </Panel>
  )
}
