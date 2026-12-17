import { expect, it } from 'vitest'
import { heartSpot, ROOM_TEMPLATES } from './templates'

it('drops the heart where the player can stand, in every room', () => {
  ROOM_TEMPLATES.forEach((t, n) => {
    const { x, y } = heartSpot(t)
    // The player's body around its position: 5 px left and right, 4 px up, 8 px down (Player.ts).
    for (const px of [x - 5, x + 4]) for (const py of [y - 4, y + 7]) expect(t[Math.floor(py / 16)][Math.floor(px / 16)], `room ${n}`).toBe('.')
  })
})
