import { fetchSporeCell, fetchSporesByLock, type RpcScript } from '@locare/shared/ckb'
import { parseGearContent, type GearContent } from '@locare/shared/gear'
import type { HexString } from '@locare/shared/amounts'

const CKB_RPC = import.meta.env.VITE_CKB_RPC_URL ?? 'https://testnet.ckbapp.dev/'
// Public config (not a secret): the Locare gear cluster on CKB testnet, created by tools/mint.
export const LOCARE_CLUSTER_ID = (import.meta.env.VITE_LOCARE_CLUSTER_ID ?? '0x38327c2b44839cd3620de2c37118df86ebb360d39fe541bf61f97544e247749f') as HexString

export type GearItem = Omit<GearContent, 'game' | 'v'> & { sporeId: HexString; ownerLockHash: HexString }

export function toGearItem(raw: { sporeId: string; ownerLockHash: string; content: Uint8Array }): GearItem | null {
  const parsed = parseGearContent(raw.content)
  if (!parsed) return null
  const { gear, rarity, slot, edition } = parsed
  return { sporeId: raw.sporeId as HexString, ownerLockHash: raw.ownerLockHash as HexString, gear, rarity, slot, edition }
}

/** Locare gear held by a lock (My Stall). Spores outside the Locare cluster are never returned. */
export async function listOwnerGear(lock: RpcScript, clusterId = LOCARE_CLUSTER_ID): Promise<GearItem[]> {
  const cells = await fetchSporesByLock(CKB_RPC, lock, clusterId)
  return cells.map((c) => toGearItem({ sporeId: c.sporeId, ownerLockHash: c.lockHash, content: c.content })).filter((g): g is GearItem => g !== null)
}

/** One gear item by Spore id (Armory joins API listings with this), or null if gone or not Locare gear. */
export async function getGear(sporeId: HexString, clusterId = LOCARE_CLUSTER_ID): Promise<GearItem | null> {
  const c = await fetchSporeCell(CKB_RPC, sporeId)
  if (!c || c.clusterId?.toLowerCase() !== clusterId.toLowerCase()) return null
  return toGearItem({ sporeId: c.sporeId, ownerLockHash: c.lockHash, content: c.content })
}
