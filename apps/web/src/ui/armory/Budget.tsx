import { useEffect, useState } from 'react'
import { formatCkb } from '@locare/shared/amounts'
import { GEAR_CATALOG, type GearId } from '@locare/shared/gear'
import { api, ApiError, type Listing } from '../../api/client'
import { maxAffordableMinutes, maxCost, minuteFeeReserve } from '../../rental/budget'
import { spendable } from '../../fiber/channel'
import type { FiberSession } from '../../fiber/session'
import { Button } from '../components/Button'
import { Panel } from '../components/Panel'

export type StartedRental = { rentalId: string; listing: Listing; maxMinutes: number; pricePerMin: bigint }

/** Budget step (PRD F-06): pick max minutes; shows max cost, fee reserve and channel balance before paying anything. */
export function Budget({ listing, session, onStart, onClose }: { listing: Listing; session: FiberSession; onStart: (r: StartedRental) => void; onClose: () => void }) {
  const price = BigInt(listing.pricePerMin)
  const [balance, setBalance] = useState<bigint | null>(null)
  const [minutes, setMinutes] = useState(5)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { void spendable(session.node).then(setBalance).catch(() => setError('Cannot read your channel balance. Close and retry.')) }, [session])

  const cap = balance === null ? 0 : maxAffordableMinutes(balance, price)
  const chosen = Math.min(minutes, cap)
  const start = async () => {
    setBusy(true); setError(null)
    try {
      const r = await api.createRental(listing.sporeId, chosen)
      onStart({ rentalId: r.rentalId, listing, maxMinutes: chosen, pricePerMin: BigInt(r.pricePerMin) })
    } catch (e) {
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
      <p>Max cost: {formatCkb(maxCost(price, chosen))} CKB + fees about {formatCkb(minuteFeeReserve(price) * BigInt(chosen))} CKB. The first minute is paid when the run starts, then one minute per minute of play. Menus and pause are free.</p>
      <p className="muted">Your channel: {balance === null ? 'checking...' : `${formatCkb(balance)} CKB`}</p>
      {cap === 0 && balance !== null && <p className="error">Not enough channel balance for one minute.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <Button onClick={start} loading={busy} disabled={cap === 0}>Start run</Button>
    </Panel>
  )
}
