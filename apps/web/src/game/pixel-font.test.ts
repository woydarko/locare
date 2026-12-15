import { describe, expect, it } from 'vitest'
import { GLYPHS, layoutFont, textWidth } from './pixel-font'
import { GAME_WIDTH } from './scale'
import { startRun } from './start-run'

describe('pixel font', () => {
  it('has a glyph for every printable ASCII character, with even rows', () => {
    for (let c = 32; c < 127; c++) {
      const rows = GLYPHS[String.fromCharCode(c)]
      expect(rows, `glyph ${String.fromCharCode(c)}`).toBeDefined()
      expect(rows.length).toBeLessThanOrEqual(9)
      expect(new Set(rows.map((r) => r.length)).size, `widths of ${String.fromCharCode(c)}`).toBe(1)
    }
  })
  it('gives look-alike characters different shapes', () => {
    for (const set of ['0O', '1lI', '2Z8B', '5S', 'C0']) expect(new Set([...set].map((c) => GLYPHS[c].join('|'))).size).toBe(set.length)
  })
  it('lays glyphs out without overlap inside the texture', () => {
    const { width, height, chars } = layoutFont()
    const used = new Set<string>()
    for (const g of Object.values(chars)) {
      expect(g.x + g.width).toBeLessThanOrEqual(width)
      expect(g.y + g.height).toBeLessThanOrEqual(height)
      for (let x = g.x; x < g.x + g.width; x++) { expect(used.has(`${x},${g.y}`)).toBe(false); used.add(`${x},${g.y}`) }
    }
  })
  it('keeps the longest in-game lines on screen', () => {
    expect(textWidth('Rental ended: payment failed. No further charges.')).toBeLessThanOrEqual(GAME_WIDTH - 26)
    expect(textWidth('Esc/P/Start: resume    Q/Back: quit run')).toBeLessThan(GAME_WIDTH)
    expect(textWidth('Floor 3: Reliquary') * 2).toBeLessThan(GAME_WIDTH)
  })
})

describe('startRun', () => {
  it('stops the title scene before starting the run, so nothing is drawn over or listens behind the game', () => {
    const calls: string[] = []
    startRun({ stop: (k: string) => { calls.push(`stop ${k}`) }, start: (k: string) => { calls.push(`start ${k}`) } })
    expect(calls).toEqual(['stop Title', 'start Run'])
  })
})
