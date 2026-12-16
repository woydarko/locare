import { formatAsset, type Asset } from '@locare/shared/cwbtc'
import { GEAR_CATALOG, type GearId } from '@locare/shared/gear'
import type { ReactNode } from 'react'
import { GearIcon } from './GearIcon'
import { StatusPill } from './StatusPill'

/** One item on the weapon rack. */
export function GearCard({ gearId, pricePerMin, asset = 'ckb', status, authentic, action }: { gearId: GearId; pricePerMin: string; asset?: Asset; status: 'open' | 'closed'; authentic: boolean | null; action: ReactNode }) {
  const g = GEAR_CATALOG[gearId]
  return (
    <article className={`card card-${status}`}>
      <div className="card-top">
        <GearIcon gearId={gearId} />
        <div>
          <h3>{g.name}</h3>
          <span className={`rarity-${g.rarity}`}>{g.rarity.toUpperCase()}</span>
          <StatusPill status={status} />
        </div>
      </div>
      <p className="card-effect muted">{g.effect}</p>
      <div className="card-status">
        {authentic === true && <span className="badge" title="Verified on CKB: Locare collection">Authentic</span>}
        {authentic === null && <span className="muted">checking chain...</span>}
      </div>
      <span className="price">{formatAsset(asset, BigInt(pricePerMin))} / min</span>
      {action}
    </article>
  )
}
