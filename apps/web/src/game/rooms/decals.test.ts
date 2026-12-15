import { expect, it } from 'vitest'
import { mulberry32 } from '../logic/run-builder'
import { placeDecals } from './decals'
import { ROOM_TEMPLATES } from './templates'

const ALLOWED = { Cellar: /^(puddle|crack|bones|rubble|moss-patch)$/, Forge: /^(ember-crack|crack|rubble|bones)$/, Reliquary: /^(rune|crack|rubble)$/ }

it('puts 4 to 7 fitting decals on free floor in every room, the same ones for the same seed', () => {
  for (const mood of ['Cellar', 'Forge', 'Reliquary'] as const) ROOM_TEMPLATES.forEach((t, n) => {
    for (let seed = 0; seed < 40; seed++) {
      // Like the real floor: only some of the open tiles are plain.
      const plain = mulberry32(seed + n * 1000)
      const grid = t.map((row) => [...row].map((c) => c === '.' && plain() < 7 / 11))
      const place = () => placeDecals(mood, (x, y) => grid[y][x], mulberry32(seed))
      const list = place()
      expect(list.length).toBeGreaterThanOrEqual(4)
      expect(list.length).toBeLessThanOrEqual(7)
      expect(place()).toEqual(list)
      for (const d of list) {
        expect(d.kind).toMatch(ALLOWED[mood])
        for (const x of d.kind === 'puddle' ? [d.x - 8, d.x + 8] : [d.x]) {
          const tx = Math.floor(x / 16), ty = Math.floor(d.y / 16)
          expect(t[ty][tx]).toBe('.')
          expect(ty === 5 && (tx === 1 || tx === 18)).toBe(false)
        }
      }
    }
  })
})

it('gives the boss hall four runes around its centre', () => {
  const runes = placeDecals('Boss', () => true, () => 0)
  expect(runes.map((r) => r.kind)).toEqual(['rune', 'rune', 'rune', 'rune'])
  expect(runes.reduce((s, r) => s + r.x, 0) / 4).toBe(160)
  expect(runes.reduce((s, r) => s + r.y, 0) / 4).toBe(88)
})
