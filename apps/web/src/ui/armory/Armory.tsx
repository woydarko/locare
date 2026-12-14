import { useEffect, useState } from 'react'
import { GEAR_CATALOG, type GearId } from '@locare/shared/gear'
import { api, type Listing } from '../../api/client'
import { getGear } from '../../chain/gear'
import { Button } from '../components/Button'
import { GearCard } from '../components/GearCard'
import { Panel } from '../components/Panel'

type Row = Listing & { authentic: boolean | null }

/** Armory (PRD F-05): API listings, each re-checked on CKB (in the Locare cluster, same gear id). Ownership is re-checked by the API at rental start. Refreshes every 10 s. */
export function Armory({ onRent, onClose }: { onRent: (l: Listing) => void; onClose: () => void }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState(false)

  const load = async () => {
    setError(false)
    try {
      const listings = (await api.listGear()).filter((l) => Object.hasOwn(GEAR_CATALOG, l.gearId))
      setRows(listings.map((l) => ({ ...l, authentic: null })))
      for (const l of listings) {
        const onChain = await getGear(l.sporeId as `0x${string}`).catch(() => null)
        setRows((rs) => rs?.map((r) => (r.sporeId === l.sporeId ? { ...r, authentic: !!onChain && onChain.gear === l.gearId } : r)) ?? null)
      }
    } catch { setError(true) }
  }
  useEffect(() => { void load(); const id = setInterval(load, 10_000); return () => clearInterval(id) }, [])

  const visible = rows?.filter((r) => r.authentic !== false)
  return (
    <Panel title="Armory" onClose={onClose}>
      {error && <div className="error" role="alert"><p>Rentals unavailable right now. You can still play with the Vault Blade.</p><Button onClick={load}>Retry</Button></div>}
      {!error && rows === null && <p className="muted">Loading gear...</p>}
      {!error && visible?.length === 0 && <p>No gear for rent right now. Play with the Vault Blade.</p>}
      <div className="grid">
        {visible?.map((r) => (
          <GearCard key={r.sporeId} gearId={r.gearId as GearId} pricePerMin={r.pricePerMin} asset={r.asset} status={r.status} authentic={r.authentic}
            action={<Button disabled={r.status !== 'open' || r.authentic !== true} onClick={() => onRent(r)}>{r.status === 'open' ? 'Rent' : 'Unavailable'}</Button>} />
        ))}
      </div>
    </Panel>
  )
}
