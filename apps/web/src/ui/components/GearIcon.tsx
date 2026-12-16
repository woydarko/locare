import { GEAR_CATALOG, type GearId } from '@locare/shared/gear'

/** Gear sprite in a socket of its rarity. */
export const GearIcon = ({ gearId, small }: { gearId: GearId; small?: boolean }) => (
  <span className={`slot slot-${GEAR_CATALOG[gearId].rarity}${small ? ' slot-small' : ''}`}><img src={`/assets/gear/${gearId}.png`} alt="" /></span>
)
