import { useEffect, useState } from 'react'
import { GEAR_CATALOG, type GearId } from '@locare/shared/gear'
import { api, type Listing } from '../../api/client'
import { getGear } from '../../chain/gear'
import { Button } from '../components/Button'
import { GearCard } from '../components/GearCard'
import { Panel } from '../components/Panel'

type Row = Listing & { authentic: boolean | null }
const ROW = 3 // cards side by side in the full-width panel

/** Armory (PRD F-05): API listings, each re-checked on CKB (in the Locare cluster, same gear id). Ownership is re-checked by the API at rental start. Refreshes every 10 s. */
export function Armory({ onRent, onClose }: { onRent: (l: Listing) => void; onClose: () => void }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState(false)

  const load = async () => {
    setError(false)
    try {
      const listings = (await api.listGear()).filter((l) => Object.hasOwn(GEAR_CATALOG, l.gearId))
      // The last verdict stays while the item is checked again, so Rent does not go dark every 10 s.
      setRows((old) => listings.map((l) => ({ ...l, authentic: old?.find((r) => r.sporeId === l.sporeId && r.gearId === l.gearId)?.authentic ?? null })))
      for (const l of listings) {
        const onChain = await getGear(l.sporeId as `0x${string}`).catch(() => null)
        setRows((rs) => rs?.map((r) => (r.sporeId === l.sporeId ? { ...r, authentic: !!onChain && onChain.gear === l.gearId } : r)) ?? null)
      }
    } catch { setError(true) }
  }
  useEffect(() => { void load(); const id = setInterval(load, 10_000); return () => clearInterval(id) }, [])

  const visible = rows?.filter((r) => r.authentic !== false) ?? []
  const free = visible.length === 0 ? ROW : (ROW - (visible.length % ROW)) % ROW
  return (
    <Panel title="Armory" person="blacksmith" onClose={onClose}>
      {error && <div className="alert" role="alert"><p>Rentals unavailable right now. You can still play with the Vault Blade.</p><Button onClick={load}>Retry</Button></div>}
      {!error && rows === null && <p className="waiting">Loading gear...</p>}
      {!error && rows !== null && visible.length === 0 && <p className="note">No gear for rent right now. Play with the Vault Blade.</p>}
      <div className="rack">
        {visible.map((r) => (
          <GearCard key={r.sporeId} gearId={r.gearId as GearId} pricePerMin={r.pricePerMin} asset={r.asset} status={r.status} authentic={r.authentic}
            action={<Button wide disabled={r.status !== 'open' || r.authentic !== true} onClick={() => onRent(r)}>{r.status === 'open' ? 'Rent' : 'Unavailable'}</Button>} />
        ))}
        {/* Empty places finish the row, so the rack reads as a rack with one item too. */}
        {Array.from({ length: free }, (_, i) => <div key={i} className="card card-empty" aria-hidden><span className="slot" /></div>)}
      </div>
    </Panel>
  )
}
