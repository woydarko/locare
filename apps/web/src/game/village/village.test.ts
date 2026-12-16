import { describe, expect, it } from 'vitest'
import sheet from '../../../public/assets/village/tiles.json'
import { textWidth } from '../pixel-font'
import { TUNING } from '../tuning'
import { AFTER, CAST, linesFor, wrap } from './cast'
import { border, COLS, find, SOLID, SPAWN, tileName, VILLAGE, WAKE } from './map'
import { blocked, findPath, moveFeet } from './walk'

const length = (from: { x: number; y: number }, way: { x: number; y: number }[]) => way.reduce(({ at, sum }, p) => ({ at: p, sum: sum + Math.hypot(p.x - at.x, p.y - at.y) }), { at: from, sum: 0 }).sum

describe('village map', () => {
  it('has rows of equal length and room to stand at both arrival points', () => {
    for (const row of VILLAGE) expect(row).toHaveLength(COLS)
    for (const p of [SPAWN, WAKE]) expect(blocked(SOLID, p.x, p.y)).toBe(false)
  })
  it('lets the player walk from the square to everybody within 6 seconds', () => {
    for (const who of CAST) {
      const to = who.home ?? find(who.at!)[0]
      const way = findPath(SOLID, SPAWN, to)
      const end = way.at(-1)!
      expect(Math.hypot(end.x - to.x, end.y - to.y), who.id).toBeLessThan(24)
      expect(length(SPAWN, way) / TUNING.player.speed, who.id).toBeLessThan(6)
    }
  })
  it('picks borders for ground that stops on some sides', () => {
    const except = (...gaps: string[]) => (dx: number, dy: number) => !gaps.includes(`${dx},${dy}`)
    expect(border(except())).toBe('')
    expect(border(except('0,-1', '-1,-1', '1,-1'))).toBe('edge-n')
    expect(border(except('0,1', '1,0'))).toBe('corner-se')
    expect(border(except('-1,1'))).toBe('inner-sw')
    expect(tileName(17, 22)).not.toMatch(/dirt/)
    expect(tileName(18, 22)).toBe('dirt-edge-w')
  })
})

describe('walking', () => {
  const room = ['.....', '.###.', '.....'].map((r) => [...r].map((c) => c === '#'))
  it('goes around a wall and never through it', () => {
    const from = { x: 40, y: 12 }
    const way = findPath(room, from, { x: 40, y: 44 })
    expect(way.at(-1)).toEqual({ x: 40, y: 44 })
    way.forEach((p, i) => {
      const a = way[i - 1] ?? from
      for (let t = 0; t <= 1; t += 0.05) expect(blocked(room, a.x + (p.x - a.x) * t, a.y + (p.y - a.y) * t)).toBe(false)
    })
  })
  it('stops next to a target that cannot be entered', () => {
    const end = findPath(room, { x: 8, y: 12 }, { x: 40, y: 24 }).at(-1)!
    expect(blocked(room, end.x, end.y)).toBe(false)
    expect(Math.hypot(end.x - 40, end.y - 24)).toBeLessThan(20)
  })
  it('slides along walls', () => {
    const p = moveFeet(room, { x: 24, y: 15 }, 6, 6)
    expect(p).toEqual({ x: 30, y: 16 })
  })
})

it('wraps speech at spaces', () => {
  for (const line of [...CAST.flatMap((who) => who.lines ?? []), ...Object.values(AFTER).flat()]) {
    const rows = wrap(line, 130)
    expect(rows.join(' ')).toBe(line)
    expect(rows.length).toBeLessThanOrEqual(3)
    for (const r of rows) expect(textWidth(r)).toBeLessThanOrEqual(130)
  }
})

it('picks the lines that fit what just happened', () => {
  const who = (id: string) => CAST.find((p) => p.id === id)!
  expect(linesFor(who('tinker'))).toBe(AFTER.settings)
  expect(linesFor(who('blacksmith'), 'death')).toBe(AFTER.armory) // an old run result never leaks into other people
  expect(linesFor(who('merchant'))).toBe(AFTER.stall)
  for (const r of ['victory', 'death', 'quit'] as const) expect(linesFor(who('gatekeeper'), r)).toBe(AFTER[r])
  expect(linesFor(who('gatekeeper'))).toEqual([]) // no run yet: nothing to say
  expect(linesFor(who('cat'))).toContain('Mrow.')
  const all = Object.values(AFTER)
  for (const lines of all) expect(lines).toHaveLength(3)
  expect(new Set(all.flat()).size).toBe(18)
})

it('only uses tiles that exist', () => {
  VILLAGE.forEach((row, y) => [...row].forEach((_, x) => expect(sheet.tiles, `${x},${y}`).toHaveProperty(tileName(x, y))))
})

it('closes hedges on every side', () => {
  expect([5, 6, 7].map((y) => tileName(16, y))).toEqual(['hedge-n', 'hedge-v', 'hedge-s'])
  expect([3, 4, 7, 8].map((x) => tileName(x, 15))).toEqual(['hedge-corner-nw', 'hedge-e', 'hedge-w', 'hedge-corner-ne'])
  expect([3, 5, 8].map((x) => tileName(x, 19))).toEqual(['hedge-corner-sw', 'hedge-h', 'hedge-corner-se'])
})
