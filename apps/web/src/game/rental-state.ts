import type { Asset } from '@locare/shared/cwbtc'
import type { GearId } from '@locare/shared/gear'

/** What the game needs to know about the current rental. Written by the rental runtime; the game never imports fiber/. */
export const rentalState: { gearId: GearId | null; asset: Asset; active: boolean; fading: boolean; minutesPaid: number; pending: boolean; spent: bigint; message: string | null } = {
  gearId: null, asset: 'ckb', active: false, fading: false, minutesPaid: 0, pending: false, spent: 0n, message: null,
}

export function resetRentalState() {
  Object.assign(rentalState, { gearId: null, asset: 'ckb', active: false, fading: false, minutesPaid: 0, pending: false, spent: 0n, message: null })
}
