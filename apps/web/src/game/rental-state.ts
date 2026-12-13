import type { GearId } from '@locare/shared/gear'

/** What the game needs to know about the current rental. Written by the rental runtime; the game never imports fiber/. */
export const rentalState: { gearId: GearId | null; active: boolean; fading: boolean; minutesPaid: number; pending: boolean; spent: bigint; message: string | null } = {
  gearId: null, active: false, fading: false, minutesPaid: 0, pending: false, spent: 0n, message: null,
}

export function resetRentalState() {
  Object.assign(rentalState, { gearId: null, active: false, fading: false, minutesPaid: 0, pending: false, spent: 0n, message: null })
}
