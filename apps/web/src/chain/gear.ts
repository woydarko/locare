import { ccc } from '@ckb-ccc/core'
import { spore } from '@ckb-ccc/spore'
import { parseGearContent, type GearContent } from '@locare/shared/gear'
import type { HexString } from '@locare/shared/amounts'
import { ckbClient } from './client'

export type GearItem = Omit<GearContent, 'game' | 'v'> & { sporeId: HexString; ownerLockHash: HexString }

export function toGearItem(raw: { sporeId: string; ownerLockHash: string; content: Uint8Array }): GearItem | null {
  const parsed = parseGearContent(raw.content)
  if (!parsed) return null
  const { gear, rarity, slot, edition } = parsed
  return { sporeId: raw.sporeId as HexString, ownerLockHash: raw.ownerLockHash as HexString, gear, rarity, slot, edition }
}

/** All Locare gear Spores in the cluster (optionally only those held by one lock). Spores outside the cluster are never returned. */
export async function listLocareGear(clusterId: HexString, lock?: ccc.ScriptLike): Promise<GearItem[]> {
  const items: GearItem[] = []
  for await (const found of spore.findSpores({ client: ckbClient(), clusterId, lock, limit: 100 })) {
    const item = toGearItem({
      sporeId: found.spore.cellOutput.type!.args,
      ownerLockHash: found.cell.cellOutput.lock.hash(),
      content: ccc.bytesFrom(found.sporeData.content),
    })
    if (item) items.push(item)
  }
  return items
}

/** Current owner lock hash of a Spore, or null if it no longer exists. */
export async function getSporeLockHash(sporeId: HexString): Promise<HexString | null> {
  const found = await spore.findSpore(ckbClient(), sporeId)
  return found ? (found.cell.cellOutput.lock.hash() as HexString) : null
}
