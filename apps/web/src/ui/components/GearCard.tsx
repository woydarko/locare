import { formatCkb } from '@locare/shared/amounts'
import { GEAR_CATALOG, type GearId } from '@locare/shared/gear'
import type { ReactNode } from 'react'
import { StatusPill } from './StatusPill'

export function GearCard({ gearId, pricePerMin, status, authentic, action }: { gearId: GearId; pricePerMin?: string; status?: 'open' | 'closed'; authentic: boolean | null; action?: ReactNode }) {
  const g = GEAR_CATALOG[gearId]
  return (
    <article className="card">
      <img src={`/assets/gear/${gearId}@4x.png`} alt="" width={64} height={64} />
      <h3>{g.name}</h3>
      <span className={`rarity-${g.rarity}`}>{g.rarity.toUpperCase()}</span>
      <span className="muted">{g.effect}</span>
      {pricePerMin && <span>{formatCkb(BigInt(pricePerMin))} CKB / min</span>}
      <span className="row">
        {status && <StatusPill status={status} />}
        {authentic === true && <span className="badge" title="Verified on CKB: Locare collection">[Authentic]</span>}
        {authentic === null && <span className="muted">checking chain...</span>}
      </span>
      {action}
    </article>
  )
}
