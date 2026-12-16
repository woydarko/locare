import { describe, expect, it } from 'vitest'
import { clickSound } from './ui-sound'

describe('clickSound', () => {
  it('sounds like leaving only on buttons that leave', () => {
    for (const label of ['Esc', 'Back to Armory', 'Close']) expect(clickSound(label)).toBe('ui-back')
    for (const label of ['Play', 'My Stall', 'Open', 'Escrow', 'Closed stalls']) expect(clickSound(label)).toBe('ui-confirm')
  })
})
